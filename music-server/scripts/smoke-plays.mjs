// Smoke de POST /api/plays: las escuchas, y qué pasa con la BASE OCUPADA (1.46.2).
//
// CÓMO SE CORRE
//   node scripts/smoke-plays.mjs        (desde music-server/)
// Levanta SU PROPIO servidor (puerto 3993) sobre una BASE TEMPORAL, como smoke-playlist-404.mjs:
// MUSIC_DB_PATH y JWT_SECRET se ponen ANTES de importar nada del servidor.
//
// QUÉ FIJA. La app (lib/plays/outbox.ts) y el web (music-client/src/utils/playsOutbox.js) sacan
// escuchas de su bandeja con CUALQUIER 2xx y las conservan con lo demás. Así que:
//   · base ocupada → 500 { error: 'Database busy' } y nada escrito; NUNCA un 201 con `skipped`;
//   · lo que no se va a poder guardar nunca (fila inválida, pista borrada) sigue siendo `skipped`
//     en un 201: con un 500 la bandeja no se vaciaría jamás.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(join(tmpdir(), 'sonorarev-plays-'));
process.env.MUSIC_DB_PATH = join(dir, 'test.db');
const SECRETO = 'smoke-plays';
process.env.JWT_SECRET = SECRETO;

const { default: db } = await import('../src/db/database.js');

const PUERTO = '3993';
const BASE = `http://localhost:${PUERTO}`;

let pass = 0;
let fail = 0;
function check(ok, label, detalle = '') {
  if (ok) { pass++; console.log(`  ok    ${label}`); }
  else { fail++; console.log(`  FALLA ${label}${detalle ? `  → ${detalle}` : ''}`); }
}
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- El servidor ----
const env = { ...process.env };
for (const k of ['GOOGLE_IOS_CLIENT_ID', 'GOOGLE_FAKE', 'CF_ACCESS_TEAM_DOMAIN', 'CF_ACCESS_AUD', 'PORT']) delete env[k];
const hijo = spawn(process.execPath, ['server.js'], {
  cwd: RAIZ,
  env: { ...env, NODE_ENV: 'development', JWT_SECRET: SECRETO, MUSIC_DB_PATH: process.env.MUSIC_DB_PATH, PORT: PUERTO },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let salida = '';
hijo.stdout.on('data', (d) => { salida += d; });
hijo.stderr.on('data', (d) => { salida += d; });

async function listo() {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(`${BASE}/api/health`)).ok) return true; } catch { /* todavía no escucha */ }
    if (hijo.exitCode !== null) break;
    await dormir(100);
  }
  console.error(`[SMOKE-PLAYS] El servidor no levantó:\n${salida}`);
  return false;
}

async function pedir(metodo, ruta, token, body) {
  const res = await fetch(`${BASE}${ruta}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: res.status, data, retryAfter: res.headers.get('retry-after') };
}

// ---- Preparación ----
console.log(`[SMOKE-PLAYS] base temporal: ${process.env.MUSIC_DB_PATH}`);
const insU = db.prepare('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)');
const ana = Number(insU.run('ana', 'x', 'user').lastInsertRowid);
const admin = Number(insU.run('adela', 'x', 'admin').lastInsertRowid);
const t1 = Number(db.prepare("INSERT INTO tracks (title, file_path) VALUES ('Uno', '/tmp/smoke/uno.flac')").run().lastInsertRowid);
const NO_EXISTE = 999999;
const tok = (id, username) => jwt.sign({ id, username }, SECRETO, { expiresIn: '1h' });
const tokAna = tok(ana, 'ana');
const tokAdmin = tok(admin, 'adela');

let n = 0;
const escucha = (extra = {}) => ({ track_id: t1, played_at: 1_700_000_000_000 + ++n, ms_played: 90_000, client_id: `smoke-${n}`, ...extra });
const mandar = (plays) => pedir('POST', '/api/plays', tokAna, { plays });
const guardadas = () => db.prepare('SELECT client_id FROM plays ORDER BY id').all().map((r) => r.client_id);
const busy = async () => (await pedir('GET', '/api/admin/servidor', tokAdmin)).data?.sqlite_busy;
const esOcupada = (r) => r.status === 500 && igual(r.data, { error: 'Database busy' }) && r.retryAfter === '1';

try {
  if (!(await listo())) throw new Error('el servidor no levantó');

  console.log('\n[1] lo de siempre');
  {
    const a = escucha();
    const r = await mandar([a]);
    check(r.status === 201 && igual(r.data, { added: 1, already: 0, skipped: 0 }), 'una escucha → 201 { added 1 }', `${r.status} ${JSON.stringify(r.data)}`);
    const rep = await mandar([a]);
    check(rep.status === 201 && igual(rep.data, { added: 0, already: 1, skipped: 0 }), 'la misma otra vez → 201 { already 1 }: no cuenta doble', `${rep.status} ${JSON.stringify(rep.data)}`);
    const mala = await mandar([escucha({ track_id: 'x' }), escucha({ played_at: 'x' }), escucha({ client_id: '  ' }), null, escucha({ track_id: NO_EXISTE }), escucha()]);
    check(mala.status === 201 && igual(mala.data, { added: 1, already: 0, skipped: 5 }), 'inválidas y pista que ya no existe → 201 { added 1, skipped 5 }', `${mala.status} ${JSON.stringify(mala.data)}`);
    const bordes = [(await mandar([])).status, (await pedir('POST', '/api/plays', tokAna, {})).status, (await mandar(Array.from({ length: 501 }, () => escucha()))).status];
    check(igual(bordes, [201, 400, 413]), 'vacío → 201, sin plays → 400, 501 → 413', bordes.join(' '));
  }

  console.log('\n[2] base ocupada y no se suelta → 500 Database busy, sin guardar nada');
  // El servidor es OTRO proceso, así que la conexión de acá le toma el lock como se lo toma el escáner.
  const pendientes = [escucha(), escucha(), escucha()];
  {
    const antes = await busy();
    const filas = guardadas();
    let una, lote, mezcla, ocho, ms, masLento = 0, sondas = 0;
    db.exec('BEGIN IMMEDIATE');
    try {
      const t0 = performance.now();
      una = await mandar([pendientes[0]]);
      ms = performance.now() - t0;
      lote = await mandar(pendientes);
      mezcla = await mandar([escucha({ client_id: '' }), escucha({ track_id: NO_EXISTE }), pendientes[0]]);
      // Ocho esperando a la vez, y mientras tanto el servidor tiene que seguir contestando.
      let sigue = true;
      const todas = Promise.all(Array.from({ length: 8 }, () => mandar([escucha()]))).finally(() => { sigue = false; });
      await dormir(20);
      while (sigue) {
        const h = performance.now();
        await fetch(`${BASE}/api/health`);
        masLento = Math.max(masLento, performance.now() - h);
        sondas++;
        await dormir(10);
      }
      ocho = await todas;
    } finally {
      db.exec('ROLLBACK');
    }
    check(esOcupada(una), 'una → 500 { error: "Database busy" } y Retry-After: 1 (no 201 skipped)', `${una.status} ${JSON.stringify(una.data)} ${una.retryAfter}`);
    check(ms >= 230 && ms < 800, 'después de reintentar unos 250 ms', `${ms.toFixed(0)} ms`);
    check(esOcupada(lote), 'un lote → 500', `${lote.status} ${JSON.stringify(lote.data)}`);
    check(esOcupada(mezcla), 'un lote con inválidas e inexistentes → 500, no las cuenta', `${mezcla.status} ${JSON.stringify(mezcla.data)}`);
    check(ocho.every(esOcupada), 'ocho a la vez → las ocho 500', JSON.stringify(ocho.map((r) => r.status)));
    check(sondas >= 5 && masLento < 150, 'y mientras esperan el servidor contesta (/api/health < 150 ms)', `${sondas} sondas, la más lenta ${masLento.toFixed(0)} ms`);
    check(igual(guardadas(), filas), 'no se guardó nada');
    const despues = await busy();
    check(despues - antes === 11, 'sqlite_busy +11: uno por respuesta, no por reintento', `${antes} → ${despues}`);
  }

  console.log('\n[3] suelto el lock → las mismas escuchas entran, una sola vez');
  {
    const antes = await busy();
    const r = await mandar(pendientes);
    check(r.status === 201 && igual(r.data, { added: 3, already: 0, skipped: 0 }), 'el mismo lote → 201 { added 3 }', `${r.status} ${JSON.stringify(r.data)}`);
    const filas = guardadas();
    check(pendientes.every((p) => filas.filter((c) => c === p.client_id).length === 1) && (await busy()) === antes, 'las tres guardadas una vez y el contador no se movió');
  }

  console.log('\n[4] ocupada un momento (120 ms) → reintenta y entra sola');
  {
    const antes = await busy();
    const e = escucha();
    db.exec('BEGIN IMMEDIATE');
    const t0 = performance.now();
    const pedido = mandar([e, escucha({ track_id: NO_EXISTE }), pendientes[0]]);
    await dormir(120);
    db.exec('ROLLBACK');
    const r = await pedido;
    const ms = performance.now() - t0;
    check(r.status === 201 && igual(r.data, { added: 1, already: 1, skipped: 1 }) && ms >= 110, '201 { added 1, already 1, skipped 1 }', `${r.status} ${JSON.stringify(r.data)} ${ms.toFixed(0)} ms`);
    check(guardadas().filter((c) => c === e.client_id).length === 1 && (await busy()) === antes, 'guardada una vez y el contador no se movió');
  }

  console.log('\n[5] un error que NO es base ocupada no tumba el servidor ni se reintenta');
  {
    db.exec('ALTER TABLE plays RENAME TO plays_x');
    const t0 = performance.now();
    const r = await mandar([escucha()]);
    const ms = performance.now() - t0;
    db.exec('ALTER TABLE plays_x RENAME TO plays');
    check(r.status === 500 && !igual(r.data, { error: 'Database busy' }) && ms < 200, 'sin la tabla → 500, sin decir "Database busy"', `${r.status} ${ms.toFixed(0)} ms`);
    const ok = await mandar([escucha()]);
    check(hijo.exitCode === null && ok.status === 201 && ok.data.added === 1, 'y el servidor sigue en pie', `${ok.status}`);
  }
} catch (e) {
  fail++;
  console.error('[SMOKE-PLAYS] se cortó:', e);
} finally {
  if (hijo.exitCode === null) {
    hijo.kill();
    await new Promise((r) => hijo.on('exit', r));
  }
  db.close();
  rmSync(dir, { recursive: true, force: true });
}

console.log(`\n[SMOKE-PLAYS] ${pass} ok, ${fail} fallas\n`);
process.exit(fail ? 1 : 0);
