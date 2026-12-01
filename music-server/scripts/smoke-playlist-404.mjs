// Smoke del CONTRATO de los 404 de las pistas de una playlist (hallazgo de la playlist 14, v1.43.0).
//
// CÓMO SE CORRE
//   node scripts/smoke-playlist-404.mjs        (desde music-server/)
// Levanta SU PROPIO servidor (puerto 3994) sobre una BASE TEMPORAL, como smoke-renovar.mjs:
// MUSIC_DB_PATH y JWT_SECRET se ponen ANTES de importar nada del servidor.
//
// QUÉ FIJA. El web (music-client/src/utils/playlistActions.js, motivoFalloAgregar) decide el aviso
// por el CUERPO del 404, así que ese cuerpo es contrato:
//   · POST /api/playlists/:id/tracks con UN id que no está en `tracks` → 404 { error: 'Track not found' }
//     (la playlist sí es tuya: un reescaneo le cambió el id a la pista);
//   · la playlist no existe o es de OTRA cuenta → 404 { error: 'Playlist not found' }, en GET, POST y DELETE;
//   · una pista borrada que ya estaba en la playlist NO hace fallar el GET (el JOIN la omite);
//   · BASE OCUPADA (1.46.2): con otra conexión dueña del lock de escritura, agregar NO es 404 ni un
//     201 con `skipped`: reintenta sin detener el proceso y, si no se suelta, contesta
//     500 { error: 'Database busy' } sin escribir nada.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(join(tmpdir(), 'sonorarev-pl404-'));
process.env.MUSIC_DB_PATH = join(dir, 'test.db');
const SECRETO = 'smoke-playlist-404';
process.env.JWT_SECRET = SECRETO;

const { default: db } = await import('../src/db/database.js');

const PUERTO = '3994';
const BASE = `http://localhost:${PUERTO}`;

let pass = 0;
let fail = 0;
function check(ok, label, detalle = '') {
  if (ok) { pass++; console.log(`  ok    ${label}`); }
  else { fail++; console.log(`  FALLA ${label}${detalle ? `  → ${detalle}` : ''}`); }
}
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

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
    await new Promise((r) => setTimeout(r, 100));
  }
  console.error(`[SMOKE-PL404] El servidor no levantó:\n${salida}`);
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
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- Preparación: dos cuentas y tres pistas, directo en la base temporal ----
console.log(`[SMOKE-PL404] base temporal: ${process.env.MUSIC_DB_PATH}`);
const insU = db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)');
const ana = Number(insU.run('ana', 'x').lastInsertRowid);
const beto = Number(insU.run('beto', 'x').lastInsertRowid);
const admin = Number(db.prepare("INSERT INTO users (username, password_hash, role) VALUES ('adela', 'x', 'admin')").run().lastInsertRowid);
const insT = db.prepare('INSERT INTO tracks (title, artist, album, file_path) VALUES (?, ?, ?, ?)');
const t1 = Number(insT.run('Uno', 'Grimes', 'Geidi Primes', '/tmp/smoke/uno.flac').lastInsertRowid);
const t2 = Number(insT.run('Dos', 'Grimes', 'Geidi Primes', '/tmp/smoke/dos.flac').lastInsertRowid);
const t3 = Number(insT.run('Tres', 'Grimes', 'Geidi Primes', '/tmp/smoke/tres.flac').lastInsertRowid);
const NO_EXISTE = 999999;
const tokAna = jwt.sign({ id: ana, username: 'ana' }, SECRETO, { expiresIn: '1h' });
const tokBeto = jwt.sign({ id: beto, username: 'beto' }, SECRETO, { expiresIn: '1h' });
const tokAdmin = jwt.sign({ id: admin, username: 'adela' }, SECRETO, { expiresIn: '1h' });

const PISTA = { error: 'Track not found' };
const PLAYLIST = { error: 'Playlist not found' };

try {
  if (!(await listo())) throw new Error('el servidor no levantó');

  const c = await pedir('POST', '/api/playlists', tokAna, { name: 'De Ana' });
  check(c.status === 201 && Number.isInteger(c.data?.id), 'ana crea su playlist → 201', `${c.status} ${JSON.stringify(c.data)}`);
  const pl = c.data?.id;

  console.log('\n[1] la pista no existe (la playlist es tuya) → 404 Track not found');
  {
    const r = await pedir('POST', `/api/playlists/${pl}/tracks`, tokAna, { track_id: NO_EXISTE });
    check(r.status === 404 && igual(r.data, PISTA), 'POST { track_id } inexistente → 404 { error: "Track not found" }', `${r.status} ${JSON.stringify(r.data)}`);
    const g = await pedir('GET', `/api/playlists/${pl}/tracks`, tokAna);
    check(g.status === 200 && igual(g.data, []), 'y no dejó nada en la playlist', `${g.status} ${JSON.stringify(g.data)}`);
  }

  console.log('\n[2] el camino feliz no cambia');
  {
    const r = await pedir('POST', `/api/playlists/${pl}/tracks`, tokAna, { track_id: t1 });
    check(r.status === 201 && igual(r.data, { position: 1 }), 'POST { track_id } existente → 201 { position: 1 }', `${r.status} ${JSON.stringify(r.data)}`);
    const otra = await pedir('POST', `/api/playlists/${pl}/tracks`, tokAna, { track_id: t1 });
    check(otra.status === 200 && igual(otra.data, { already: true }), 'repetida → 200 { already: true }, no 404', `${otra.status} ${JSON.stringify(otra.data)}`);
  }

  console.log('\n[3] la playlist es de OTRA cuenta → 404 Playlist not found');
  {
    const p = await pedir('POST', `/api/playlists/${pl}/tracks`, tokBeto, { track_id: t2 });
    check(p.status === 404 && igual(p.data, PLAYLIST), 'POST ajeno (pista existente) → 404 Playlist not found', `${p.status} ${JSON.stringify(p.data)}`);
    const p2 = await pedir('POST', `/api/playlists/${pl}/tracks`, tokBeto, { track_id: NO_EXISTE });
    check(p2.status === 404 && igual(p2.data, PLAYLIST), 'POST ajeno con pista inexistente → gana Playlist not found', `${p2.status} ${JSON.stringify(p2.data)}`);
    const g = await pedir('GET', `/api/playlists/${pl}/tracks`, tokBeto);
    check(g.status === 404 && igual(g.data, PLAYLIST), 'GET ajeno → 404 Playlist not found', `${g.status} ${JSON.stringify(g.data)}`);
    const d = await pedir('DELETE', `/api/playlists/${pl}/tracks/${t1}`, tokBeto);
    check(d.status === 404 && igual(d.data, PLAYLIST), 'DELETE ajeno → 404 Playlist not found', `${d.status} ${JSON.stringify(d.data)}`);
    const g2 = await pedir('GET', `/api/playlists/${pl}/tracks`, tokAna);
    check(g2.status === 200 && igual(g2.data.map((t) => t.id), [t1]), 'y la de ana quedó como estaba', `${g2.status} ${JSON.stringify(g2.data)}`);
  }

  console.log('\n[4] la playlist no existe → 404 Playlist not found');
  {
    const g = await pedir('GET', `/api/playlists/${NO_EXISTE}/tracks`, tokAna);
    check(g.status === 404 && igual(g.data, PLAYLIST), 'GET inexistente → 404 Playlist not found', `${g.status} ${JSON.stringify(g.data)}`);
    const p = await pedir('POST', `/api/playlists/${NO_EXISTE}/tracks`, tokAna, { track_id: t2 });
    check(p.status === 404 && igual(p.data, PLAYLIST), 'POST inexistente → 404 Playlist not found', `${p.status} ${JSON.stringify(p.data)}`);
  }

  console.log('\n[5] el lote no es 404: cuenta la omitida');
  {
    const r = await pedir('POST', `/api/playlists/${pl}/tracks`, tokAna, { track_ids: [t2, NO_EXISTE] });
    check(r.status === 201 && igual(r.data, { added: 1, already: 0, skipped: 1 }), 'POST { track_ids } con una inexistente → 201 { added 1, skipped 1 }', `${r.status} ${JSON.stringify(r.data)}`);
  }

  console.log('\n[6] una pista que se borra DESPUÉS no rompe el GET');
  {
    await pedir('POST', `/api/playlists/${pl}/tracks`, tokAna, { track_id: t3 });
    db.prepare('DELETE FROM tracks WHERE id = ?').run(t3);   // como el PRUNE de un reescaneo sin pareja
    const g = await pedir('GET', `/api/playlists/${pl}/tracks`, tokAna);
    check(g.status === 200 && igual(g.data.map((t) => t.id), [t1, t2]), 'GET → 200 sin la borrada', `${g.status} ${JSON.stringify(g.data?.map?.((t) => t.id))}`);
    const r = await pedir('POST', `/api/playlists/${pl}/tracks`, tokAna, { track_id: t3 });
    check(r.status === 404 && igual(r.data, PISTA), 'y agregarla otra vez (id viejo en la pestaña) → 404 Track not found', `${r.status} ${JSON.stringify(r.data)}`);
  }

  // El servidor es OTRO proceso (el hijo), así que la conexión de acá le toma el lock como se lo
  // toma el escáner. El servidor reintenta 250 ms (api/playlists.js, OCUPADA_TOPE_MS).
  const ids = async () => (await pedir('GET', `/api/playlists/${pl}/tracks`, tokAna)).data.map((t) => t.id);
  const busy = async () => (await pedir('GET', '/api/admin/servidor', tokAdmin)).data?.sqlite_busy;
  const OCUPADA = { error: 'Database busy' };
  const esOcupada = (r) => r.status === 500 && igual(r.data, OCUPADA) && r.retryAfter === '1';
  const t4 = Number(insT.run('Cuatro', 'Grimes', 'Geidi Primes', '/tmp/smoke/cuatro.flac').lastInsertRowid);
  const t5 = Number(insT.run('Cinco', 'Grimes', 'Geidi Primes', '/tmp/smoke/cinco.flac').lastInsertRowid);
  const t6 = Number(insT.run('Seis', 'Grimes', 'Geidi Primes', '/tmp/smoke/seis.flac').lastInsertRowid);
  // "Mis favoritos": el corazón es el mismo POST, sobre la playlist con ese nombre.
  const fav = (await pedir('POST', '/api/playlists', tokAna, { name: 'Mis favoritos' })).data.id;

  console.log('\n[7] base ocupada y no se suelta → 500 Database busy, sin escribir nada');
  {
    const antes = await busy();
    let una, lote, mezcla, corazon, ocho, ms, masLento = 0, sondas = 0;
    db.exec('BEGIN IMMEDIATE');
    try {
      const t0 = performance.now();
      una = await pedir('POST', `/api/playlists/${pl}/tracks`, tokAna, { track_id: t4 });
      ms = performance.now() - t0;
      lote = await pedir('POST', `/api/playlists/${pl}/tracks`, tokAna, { track_ids: [t4, t5, t6] });
      mezcla = await pedir('POST', `/api/playlists/${pl}/tracks`, tokAna, { track_ids: [NO_EXISTE, t4] });
      corazon = await pedir('POST', `/api/playlists/${fav}/tracks`, tokAna, { track_id: t4 });
      // Ocho esperando a la vez, y mientras tanto el servidor tiene que seguir contestando: con una
      // espera que bloquea (busy_timeout), /api/health tardaría lo que esperan todas.
      let sigue = true;
      const todas = Promise.all(Array.from({ length: 8 }, () => pedir('POST', `/api/playlists/${pl}/tracks`, tokAna, { track_id: t5 })))
        .finally(() => { sigue = false; });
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
    check(esOcupada(una), 'POST { track_id } → 500 { error: "Database busy" } y Retry-After: 1 (no 404)', `${una.status} ${JSON.stringify(una.data)} ${una.retryAfter}`);
    check(ms >= 230 && ms < 800, 'después de reintentar unos 250 ms', `${ms.toFixed(0)} ms`);
    check(esOcupada(lote), 'POST { track_ids } → 500 (no 201 con skipped)', `${lote.status} ${JSON.stringify(lote.data)}`);
    check(esOcupada(mezcla), 'un lote que además trae una inexistente → 500, no la cuenta como omitida', `${mezcla.status} ${JSON.stringify(mezcla.data)}`);
    check(esOcupada(corazon), 'el corazón (Mis favoritos) → 500 Database busy', `${corazon.status} ${JSON.stringify(corazon.data)}`);
    check(ocho.every(esOcupada), 'ocho a la vez → las ocho 500', JSON.stringify(ocho.map((r) => r.status)));
    check(sondas >= 5 && masLento < 150, 'y mientras esperan el servidor contesta (/api/health < 150 ms)', `${sondas} sondas, la más lenta ${masLento.toFixed(0)} ms`);
    check(igual(await ids(), [t1, t2]), 'no quedó nada escrito', JSON.stringify(await ids()));
    const despues = await busy();
    check(despues - antes === 12, 'sqlite_busy +12: uno por respuesta, no por reintento', `${antes} → ${despues}`);
  }

  console.log('\n[8] suelto el lock → la misma petición entra');
  {
    const antes = await busy();
    const r = await pedir('POST', `/api/playlists/${pl}/tracks`, tokAna, { track_id: t4 });
    check(r.status === 201 && igual(r.data, { position: 3 }), 'POST { track_id } → 201 { position: 3 }', `${r.status} ${JSON.stringify(r.data)}`);
    const f = await pedir('POST', `/api/playlists/${fav}/tracks`, tokAna, { track_id: t4 });
    check(f.status === 201 && igual(f.data, { position: 1 }), 'el corazón → 201 { position: 1 }', `${f.status} ${JSON.stringify(f.data)}`);
    check(igual(await ids(), [t1, t2, t4]) && (await busy()) === antes, 'está en la playlist y el contador no se movió');
  }

  console.log('\n[9] ocupada un momento (120 ms) → reintenta y entra sola');
  {
    const antes = await busy();
    const conLock = async (body) => {
      db.exec('BEGIN IMMEDIATE');
      const t0 = performance.now();
      const pedido = pedir('POST', `/api/playlists/${pl}/tracks`, tokAna, body);
      await dormir(120);
      db.exec('ROLLBACK');
      return { ...(await pedido), ms: performance.now() - t0 };
    };
    const una = await conLock({ track_id: t5 });
    check(una.status === 201 && igual(una.data, { position: 4 }) && una.ms >= 110, 'POST { track_id } → 201 { position: 4 }', `${una.status} ${JSON.stringify(una.data)} ${una.ms.toFixed(0)} ms`);
    const lote = await conLock({ track_ids: [t5, NO_EXISTE, t6] });
    check(lote.status === 201 && igual(lote.data, { added: 1, already: 1, skipped: 1 }), 'POST { track_ids } → 201 { added 1, already 1, skipped 1 }', `${lote.status} ${JSON.stringify(lote.data)}`);
    const no = await conLock({ track_id: NO_EXISTE });
    check(no.status === 404 && igual(no.data, PISTA), 'y una inexistente sigue siendo 404 Track not found', `${no.status} ${JSON.stringify(no.data)}`);
    const quedan = await ids();
    check(igual(quedan, [t1, t2, t4, t5, t6]) && (await busy()) === antes, 'nada duplicado y el contador no se movió', JSON.stringify(quedan));
  }

  console.log('\n[10] la playlist se borra DURANTE la espera → 404 Playlist not found');
  {
    const c2 = await pedir('POST', '/api/playlists', tokAna, { name: 'Efimera' });
    db.exec('BEGIN IMMEDIATE');
    const pedido = pedir('POST', `/api/playlists/${c2.data.id}/tracks`, tokAna, { track_id: t1 });
    await dormir(80);
    db.prepare('DELETE FROM playlists WHERE id = ?').run(c2.data.id);
    db.exec('COMMIT');
    const r = await pedido;
    check(r.status === 404 && igual(r.data, PLAYLIST), 'cada intento vuelve a mirar que exista', `${r.status} ${JSON.stringify(r.data)}`);
  }

  console.log('\n[11] un error que NO es base ocupada no tumba el servidor');
  {
    db.exec('ALTER TABLE playlist_tracks RENAME TO playlist_tracks_x');
    const t0 = performance.now();
    const r = await pedir('POST', `/api/playlists/${pl}/tracks`, tokAna, { track_id: t1 });
    const ms = performance.now() - t0;
    db.exec('ALTER TABLE playlist_tracks_x RENAME TO playlist_tracks');
    check(r.status === 500 && !igual(r.data, OCUPADA) && ms < 200, 'sin la tabla → 500, sin reintentar y sin decir "Database busy"', `${r.status} ${ms.toFixed(0)} ms`);
    const g = await pedir('GET', `/api/playlists/${pl}/tracks`, tokAna);
    check(hijo.exitCode === null && g.status === 200 && g.data.length === 5, 'y el servidor sigue en pie', `${g.status}`);
  }
} catch (e) {
  fail++;
  console.error('[SMOKE-PL404] se cortó:', e);
} finally {
  if (hijo.exitCode === null) {
    hijo.kill();
    await new Promise((r) => hijo.on('exit', r));
  }
  db.close();
  rmSync(dir, { recursive: true, force: true });
}

console.log(`\n[SMOKE-PL404] ${pass} ok, ${fail} fallas\n`);
process.exit(fail ? 1 : 0);
