// fav-limpieza-unit.mjs — el CONTRATO de sinFavoritos() (fav-limpieza.mjs), sin servidor ni navegador: quita
// «Mis favoritos» SÓLO en la base de SNAP_DB_COPIA (la ruta que regresion.mjs le pasa a cada suite) y en ninguna otra.
//   · sin SNAP_DB_COPIA: lanza con un mensaje que la nombra, sin llamar a la API y sin abrir ni tocar ninguna base
//     (un SEÑUELO <tmp>/regresion-señuelo-*/music.db, con la misma forma que la copia del runner, queda idéntico);
//   · SNAP_DB_COPIA a un archivo que no existe, o igual a la base de ORIGEN (MUSIC_DB_PATH): lanza sin escribir;
//   · con SNAP_DB_COPIA válida: quita las «Mis favoritos» (viva y en la papelera) de ESA cuenta y nada más (ni las de
//     otra cuenta, ni otras playlists), sus canciones caen por la cascada, y el señuelo y el origen siguen idénticos.
// Todas las bases son temporales y se borran al terminar. La cuenta es la 999999 (no existe en ninguna base real).
// Uso: node fav-limpieza-unit.mjs   (última línea «fav-limpieza-unit: n/m»)
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const R = {};
const ok = (k, v, extra) => { R[k] = extra === undefined ? !!v : { ok: !!v, ...extra }; };
const YO = 999999, OTRO = 999998;
const tokenDe = (id) => `x.${Buffer.from(JSON.stringify({ id })).toString('base64url')}.y`;

// Una base con la forma mínima de la real: playlists + playlist_tracks con la cascada.
function base(dir) {
  const f = join(dir, 'music.db');
  const db = new DatabaseSync(f);
  db.exec(`PRAGMA journal_mode = WAL;
    CREATE TABLE playlists (id INTEGER PRIMARY KEY, user_id INTEGER, name TEXT, deleted_at TEXT, es_favoritos INTEGER DEFAULT 0);
    CREATE TABLE playlist_tracks (playlist_id INTEGER REFERENCES playlists(id) ON DELETE CASCADE, track_id INTEGER);
    INSERT INTO playlists VALUES (1, ${YO}, 'Mis favoritos', NULL, 1), (2, ${YO}, ' Mis favoritos ', '2026-01-01 00:00:00', 0),
      (3, ${YO}, 'Rock', NULL, 0), (4, ${OTRO}, 'Mis favoritos', NULL, 1);
    INSERT INTO playlist_tracks VALUES (1, 10), (1, 11), (2, 12), (3, 13), (4, 14);`);
  db.close();
  return f;
}
const huella = (f) => { const h = createHash('sha256'); for (const s of ['', '-wal', '-shm']) { try { h.update(readFileSync(f + s)); h.update(String(statSync(f + s).mtimeMs)); } catch { h.update('-'); } } return h.digest('hex'); };
const filas = (f) => { const db = new DatabaseSync(f, { readOnly: true }); try { return { pl: db.prepare('SELECT id FROM playlists ORDER BY id').all().map((r) => r.id), tr: db.prepare('SELECT playlist_id AS p, track_id AS t FROM playlist_tracks ORDER BY t').all().map((r) => r.t) }; } finally { db.close(); } };

// API de mentira: registra las llamadas; la lista de playlists sale vacía (lo que vería el servidor después de quitar).
function apiFalsa(id) {
  const llamadas = [];
  return { llamadas, token: tokenDe(id), base: 'http://nadie', j: async (path, opts = {}) => { llamadas.push(`${opts.method ?? 'GET'} ${path}`); return path === '/api/playlists' && !opts.method ? { status: 200, body: [] } : { status: 201, body: { id: 424242 } }; } };
}
const lanza = async (fn) => { try { await fn(); return null; } catch (e) { return String(e.message); } };

const dirs = [];
const temp = (pre) => { const d = mkdtempSync(join(tmpdir(), pre)); dirs.push(d); return d; };
const envAntes = { copia: process.env.SNAP_DB_COPIA, origen: process.env.MUSIC_DB_PATH };
try {
  const SENUELO = base(temp('regresion-señuelo-'));   // forma de la copia del runner: <tmp>/regresion-*/music.db
  const ORIGEN = base(temp('fav-limpieza-origen-'));
  const COPIA = base(temp('fav-limpieza-copia-'));
  process.env.MUSIC_DB_PATH = ORIGEN;
  const { sinFavoritos } = await import('./fav-limpieza.mjs');
  const h0 = { senuelo: huella(SENUELO), origen: huella(ORIGEN) };

  // 1) Sin la variable.
  delete process.env.SNAP_DB_COPIA;
  let api = apiFalsa(YO);
  let e = await lanza(() => sinFavoritos(api));
  ok('sin_variable_falla_sin_escribir', !!e && e.includes('SNAP_DB_COPIA') && api.llamadas.length === 0 && huella(SENUELO) === h0.senuelo && huella(ORIGEN) === h0.origen,
    { error: e, llamadas: api.llamadas, senuelo_igual: huella(SENUELO) === h0.senuelo });

  // 2) Ruta que no existe.
  process.env.SNAP_DB_COPIA = join(tmpdir(), 'fav-limpieza-no-existe', 'music.db');
  api = apiFalsa(YO);
  e = await lanza(() => sinFavoritos(api));
  ok('ruta_inexistente_falla', !!e && e.includes('no existe') && api.llamadas.length === 0 && huella(SENUELO) === h0.senuelo, { error: e });

  // 3) La ruta es la base de ORIGEN.
  process.env.SNAP_DB_COPIA = ORIGEN;
  api = apiFalsa(YO);
  e = await lanza(() => sinFavoritos(api));
  ok('ruta_de_origen_falla', !!e && e.includes('ORIGEN') && api.llamadas.length === 0 && huella(ORIGEN) === h0.origen, { error: e });

  // 4) Con la variable: sólo en ESA base, sólo esa cuenta, sólo «Mis favoritos».
  process.env.SNAP_DB_COPIA = COPIA;
  api = apiFalsa(YO);
  e = await lanza(async () => { R._n = await sinFavoritos(api); });
  const f = filas(COPIA);
  ok('quita_solo_en_la_copia_y_solo_lo_suyo', e === null && R._n === 2 && JSON.stringify(f.pl) === '[3,4]' && JSON.stringify(f.tr) === '[13,14]'
    && huella(SENUELO) === h0.senuelo && huella(ORIGEN) === h0.origen && api.llamadas.join('|') === 'GET /api/playlists',
    { error: e, quitadas: R._n, playlists: f.pl, pistas: f.tr, llamadas: api.llamadas });
  delete R._n;
} finally {
  if (envAntes.copia === undefined) delete process.env.SNAP_DB_COPIA; else process.env.SNAP_DB_COPIA = envAntes.copia;
  if (envAntes.origen === undefined) delete process.env.MUSIC_DB_PATH; else process.env.MUSIC_DB_PATH = envAntes.origen;
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
}

console.log(JSON.stringify(R, null, 1));
const fallan = Object.entries(R).filter(([, v]) => !(v === true || v?.ok === true)).map(([k]) => k);
if (fallan.length) console.log(`fallan: ${fallan.join(', ')}`);
console.log(`\nfav-limpieza-unit: ${Object.keys(R).length - fallan.length}/${Object.keys(R).length}`);
process.exitCode = fallan.length ? 1 : 0;
