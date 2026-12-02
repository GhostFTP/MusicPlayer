// Smoke de las rutas async que sólo LEEN (1.46.2): un error ahí da 500 y no tumba el proceso.
//
// CÓMO SE CORRE
//   node scripts/smoke-rutas-async.mjs        (desde music-server/)
// Levanta SU PROPIO servidor (puerto 3992) sobre una BASE TEMPORAL, como smoke-playlist-404.mjs:
// MUSIC_DB_PATH y JWT_SECRET se ponen ANTES de importar nada del servidor. El servidor corre sin
// red hacia afuera (ver PRELUDIO): LRCLIB y MusicBrainz nunca se tocan.
//
// POR QUÉ. Express 4 no mira la promesa de un handler async: si se rechaza sin dueño, Node 22 mata
// el proceso. Las cuatro rutas de acá (letra, carátula, avatar, artista) iban sin `handle`. En las
// tres primeras la falla se fuerza en la base (una columna que desaparece un momento); la del
// artista no la usa, así que se fuerza en su caché desde el PRELUDIO.
//
// Al final, `handle` solo: si el error llega con la respuesta ya mandada, tampoco tumba nada.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(join(tmpdir(), 'sonorarev-async-'));
process.env.MUSIC_DB_PATH = join(dir, 'test.db');
const SECRETO = 'smoke-rutas-async';
process.env.JWT_SECRET = SECRETO;

const { default: db } = await import('../src/db/database.js');
const { handle } = await import('../src/api/handle.js');
const { UserError } = await import('../src/users/service.js');

const PUERTO = '3992';
const BASE = `http://localhost:${PUERTO}`;

let pass = 0;
let fail = 0;
function check(ok, label, detalle = '') {
  if (ok) { pass++; console.log(`  ok    ${label}`); }
  else { fail++; console.log(`  FALLA ${label}${detalle ? `  → ${detalle}` : ''}`); }
}

// ---- El servidor ----
const PRELUDIO = `data:text/javascript,${encodeURIComponent(`
  globalThis.fetch = async () => { throw new TypeError('sin red (smoke)'); };
  const get = Map.prototype.get;
  Map.prototype.get = function (k) { if (k === 'smoke-falla') throw new Error('falla forzada'); return get.call(this, k); };
`)}`;
const env = { ...process.env };
for (const k of ['GOOGLE_IOS_CLIENT_ID', 'GOOGLE_FAKE', 'CF_ACCESS_TEAM_DOMAIN', 'CF_ACCESS_AUD', 'PORT']) delete env[k];
let hijo = null;
let salida = '';
async function levantar() {
  hijo = spawn(process.execPath, ['--import', PRELUDIO, 'server.js'], {
    cwd: RAIZ,
    env: { ...env, NODE_ENV: 'development', JWT_SECRET: SECRETO, MUSIC_DB_PATH: process.env.MUSIC_DB_PATH, PORT: PUERTO },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  hijo.stdout.on('data', (d) => { salida += d; });
  hijo.stderr.on('data', (d) => { salida += d; });
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(`${BASE}/api/health`)).ok) return; } catch { /* todavía no escucha */ }
    if (hijo.exitCode !== null) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`el servidor no levantó:\n${salida}`);
}
async function apagar() {
  if (!hijo || hijo.exitCode !== null) return;
  const salio = new Promise((r) => hijo.once('exit', r));
  hijo.kill();
  await salio;
}

async function pedir(ruta, token) {
  try {
    const res = await fetch(`${BASE}${ruta}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) });
    return { status: res.status, tipo: res.headers.get('content-type') ?? '', texto: await res.text() };
  } catch (e) {
    return { status: 0, tipo: '', texto: `sin respuesta (${e.cause?.code ?? e.name})` };
  }
}
// Si un caso tumba el servidor, se vuelve a levantar para que los demás digan lo suyo.
async function sigueVivo(label) {
  await new Promise((r) => setTimeout(r, 150));
  let ok = hijo.exitCode === null;
  if (ok) ok = await fetch(`${BASE}/api/health`).then((r) => r.ok, () => false);
  check(ok, label, `exit ${hijo.exitCode}`);
  if (!ok) { await apagar(); await levantar(); }
}

// ---- Preparación ----
console.log(`[SMOKE-ASYNC] base temporal: ${process.env.MUSIC_DB_PATH}`);
const ana = Number(db.prepare("INSERT INTO users (username, password_hash) VALUES ('ana', 'x')").run().lastInsertRowid);
const tok = jwt.sign({ id: ana, username: 'ana' }, SECRETO, { expiresIn: '1h' });
const portada = join(dir, 'portada.jpg');
writeFileSync(portada, 'portada');
const insT = db.prepare('INSERT INTO tracks (title, artist, file_path, cover_path, lrc_path, vocals) VALUES (?, ?, ?, ?, ?, ?)');
const t1 = Number(insT.run('Uno', 'A', join(dir, 'uno.flac'), portada, null, null).lastInsertRowid);
const t2 = Number(insT.run('Dos', 'A', join(dir, 'dos.flac'), null, null, 'instrumental').lastInsertRowid);

const ERROR500 = '{"error":"Internal error"}';

try {
  await levantar();

  console.log('\n[1] lo de siempre');
  const b = {
    letra: await pedir(`/api/tracks/${t1}/lyrics`, tok),
    instrumental: await pedir(`/api/tracks/${t2}/lyrics`, tok),
    letra404: await pedir('/api/tracks/999999/lyrics', tok),
    caratula: await pedir(`/api/tracks/${t1}/cover`, tok),
    caratula404: await pedir(`/api/tracks/${t2}/cover`, tok),
    avatar404: await pedir(`/api/users/${ana}/avatar`, tok),
    avatar400: await pedir('/api/users/abc/avatar', tok),
    artista: await pedir('/api/info/artist/Grimes', tok),
  };
  check(b.letra.status === 200 && b.letra.texto === '{"instrumental":false,"synced":false,"lyrics":null}', 'letra → 200 sin letra', `${b.letra.status} ${b.letra.texto}`);
  check(b.instrumental.status === 200 && b.instrumental.texto === '{"instrumental":true,"synced":false,"lyrics":null}', 'instrumental → 200', `${b.instrumental.status} ${b.instrumental.texto}`);
  check(b.letra404.status === 404 && b.caratula404.status === 404 && b.avatar404.status === 404, 'lo que no existe → 404', [b.letra404, b.caratula404, b.avatar404].map((r) => r.status).join(' '));
  check(b.caratula.status === 200 && b.caratula.texto === 'portada' && b.caratula.tipo === 'image/jpeg', 'carátula → 200 image/jpeg', `${b.caratula.status} ${b.caratula.tipo}`);
  check(b.avatar400.status === 400, 'avatar con un id que no es entero → 400', `${b.avatar400.status}`);
  check(b.artista.status === 200 && b.artista.texto === '{"found":false}', 'artista sin red → 200 { found: false }', `${b.artista.status} ${b.artista.texto}`);

  console.log('\n[2] falla forzada → 500 y el proceso vivo');
  const conColumna = async (tabla, columna, ruta) => {
    db.exec(`ALTER TABLE ${tabla} RENAME COLUMN ${columna} TO ${columna}_x`);
    const r = await pedir(ruta, tok);
    db.exec(`ALTER TABLE ${tabla} RENAME COLUMN ${columna}_x TO ${columna}`);
    return r;
  };
  for (const [nombre, hacer] of [
    ['letra', () => conColumna('tracks', 'lrc_path', `/api/tracks/${t1}/lyrics`)],
    ['carátula', () => conColumna('tracks', 'cover_path', `/api/tracks/${t1}/cover`)],
    ['miniatura', () => conColumna('tracks', 'cover_path', `/api/tracks/${t1}/cover?size=thumb`)],
    ['avatar', () => conColumna('users', 'avatar_updated_at', `/api/users/${ana}/avatar`)],
    ['artista', () => pedir('/api/info/artist/smoke-falla', tok)],
  ]) {
    const r = await hacer();
    check(r.status === 500 && r.texto === ERROR500, `${nombre} → 500 { error: "Internal error" }`, `${r.status} ${r.texto.slice(0, 80)}`);
    await sigueVivo(`${nombre}: el servidor sigue vivo`);
  }

  // Una ruta de carátula relativa hace LANZAR a sendFile: sin base rota, sólo una fila mala.
  db.prepare('UPDATE tracks SET cover_path = ? WHERE id = ?').run('relativa.jpg', t2);
  const rel = await pedir(`/api/tracks/${t2}/cover`, tok);
  check(rel.status === 500 && rel.texto === ERROR500, 'carátula con una ruta relativa en la base → 500', `${rel.status} ${rel.texto.slice(0, 80)}`);
  await sigueVivo('ruta relativa: el servidor sigue vivo');

  const despues = [await pedir(`/api/tracks/${t1}/lyrics`, tok), await pedir(`/api/tracks/${t1}/cover`, tok)];
  check(despues[0].texto === b.letra.texto && despues[1].texto === 'portada', 'y después todo contesta como antes', despues.map((r) => r.status).join(' '));

  console.log('\n[3] handle: el error llega con la respuesta ya mandada');
  {
    const sueltas = [];
    const alSoltar = (e) => sueltas.push(e);
    process.on('unhandledRejection', alSoltar);
    const errores = console.error;
    console.error = () => {};
    const casos = {
      '/error': handle(async (_q, res) => { res.writeHead(200, { 'Content-Length': 100 }); res.write('a'); throw new Error('tarde'); }),
      '/usererror': handle(async (_q, res) => { res.writeHead(200, { 'Content-Length': 100 }); res.write('a'); throw new UserError(409, 'tarde'); }),
    };
    // Un http pelado con lo justo de Express que usa handle.
    const s = createServer((q, res) => {
      res.status = (c) => { if (res.headersSent) throw new Error('ERR_HTTP_HEADERS_SENT'); res.statusCode = c; return res; };
      res.json = (o) => res.end(JSON.stringify(o));
      casos[q.url](q, res);
    });
    await new Promise((r) => s.listen(0, '127.0.0.1', r));
    const cortadas = [];
    for (const ruta of Object.keys(casos)) {
      // Cortada es que la conexión se caiga: si se queda colgada (TimeoutError), no lo está.
      cortadas.push(await fetch(`http://127.0.0.1:${s.address().port}${ruta}`, { signal: AbortSignal.timeout(1500) })
        .then((r) => r.text()).then(() => false, (e) => e.name !== 'TimeoutError'));
    }
    await new Promise((r) => setTimeout(r, 100));
    s.close();
    s.closeAllConnections();
    console.error = errores;
    process.off('unhandledRejection', alSoltar);
    check(sueltas.length === 0, 'ninguna promesa queda sin dueño', sueltas.map((e) => e.message).join(' | '));
    check(cortadas.every(Boolean), 'y la respuesta a medias se corta', cortadas.join(' '));
  }
} catch (e) {
  fail++;
  console.error('[SMOKE-ASYNC] se cortó:', e);
} finally {
  await apagar();
  db.close();
  rmSync(dir, { recursive: true, force: true });
}

console.log(`\n[SMOKE-ASYNC] ${pass} ok, ${fail} fallas\n`);
process.exit(fail ? 1 : 0);
