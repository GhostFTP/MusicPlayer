// papelera-unit.mjs — prueba de SERVIDOR de la papelera de playlists y de «Mis favoritos» marcada por el
// servidor (music-server/src/playlists/papelera.js, api/playlists.js, db/database.js y el conteo del panel
// de admin en users/service.js). Sin navegador.
//
// BASE TEMPORAL, siempre: MUSIC_DB_PATH se pisa ANTES de importar nada del servidor (db/database.js abre el
// archivo al evaluarse), así que la base que traiga el runner en el entorno NO se toca. La base nace con el
// esquema VIEJO de playlists (sin deleted_at ni es_favoritos) y con varias «Mis favoritos» por cuenta, para
// que la migración real corra sobre ella y se pueda comprobar el marcado inicial.
//
// El router real se monta en un express propio que escucha en 127.0.0.1 y un puerto EFÍMERO (0): no usa
// 3100/4173 del runner ni ningún otro fijo. Todo se borra al terminar.
// Uso: node papelera-unit.mjs   (salida: «papelera-unit: n/m»; PAPELERA_SALIDA=<archivo> guarda el detalle)
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const SRV = join(ROOT, 'music-server');
const mod = (rel) => import(pathToFileURL(join(SRV, rel)).href);

const dir = mkdtempSync(join(tmpdir(), 'sonorarev-papelera-'));
const DB = join(dir, 'papelera.db');
process.env.MUSIC_DB_PATH = DB;
process.env.JWT_SECRET = 'papelera-unit';

const R = {};
const ok = (k, v, extra) => { R[k] = extra === undefined ? !!v : { ok: !!v, ...extra }; };

// ---- 1. Base con el esquema VIEJO, antes de que el servidor la abra ----
const U = { M1: 900101, M2: 900102, M3: 900103, A: 900201, B: 900202, N: 900203, Z: 900204, L: 900205 };
{
  const v = new DatabaseSync(DB);
  v.exec(`
    CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL,
                        password_hash TEXT NOT NULL, created_at TEXT DEFAULT (datetime('now')));
    CREATE TABLE playlists (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL,
                            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                            created_at TEXT DEFAULT (datetime('now')));
  `);
  const u = v.prepare('INSERT INTO users (id, username, password_hash) VALUES (?, ?, ?)');
  for (const [k, id] of Object.entries(U)) u.run(id, `papelera-${k.toLowerCase()}`, 'x');
  const p = v.prepare('INSERT INTO playlists (id, name, user_id, created_at) VALUES (?, ?, ?, ?)');
  // M1: tres «Mis favoritos». La más vieja por created_at es 1002 (aunque su id no es el menor), y 1003
  // empata con ella en fecha: gana 1002 por id.
  p.run(1001, 'Mis favoritos', U.M1, '2026-01-05 10:00:00');
  p.run(1002, 'Mis favoritos', U.M1, '2026-01-01 10:00:00');
  p.run(1003, 'Mis favoritos', U.M1, '2026-01-01 10:00:00');
  p.run(1004, 'Rock', U.M1, '2025-12-01 10:00:00');
  // M2: el nombre con espacios cuenta (mismo criterio recortado que la web y la app).
  p.run(1101, '  Mis favoritos ', U.M2, '2026-02-01 10:00:00');
  // M3: ninguna se llama así.
  p.run(1201, 'Favoritos', U.M3, '2026-02-01 10:00:00');
  p.run(1202, 'Mis favoritos 2', U.M3, '2026-02-01 10:00:00');
  v.close();
}

// ---- 2. El servidor ----
const logs = [];
const logOriginal = console.log;
console.log = (...a) => { logs.push(a.map(String).join(' ')); logOriginal(...a); };

const { default: db } = await mod('src/db/database.js');
const { signToken } = await mod('src/auth/jwt.js');
const { default: playlistRoutes } = await mod('src/api/playlists.js');
const papelera = await mod('src/playlists/papelera.js');
const { getUser } = await mod('src/users/service.js');
const express = createRequire(join(SRV, 'package.json'))('express');

const app = express();
app.use(express.json());
app.use('/api/playlists', playlistRoutes);
const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
const BASE = `http://127.0.0.1:${server.address().port}/api/playlists`;

const token = (id) => signToken({ id, username: `papelera-${id}` });
async function api(uid, metodo, ruta, cuerpo) {
  const r = await fetch(BASE + ruta, {
    method: metodo,
    headers: { Authorization: `Bearer ${token(uid)}`, ...(cuerpo ? { 'Content-Type': 'application/json' } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const txt = await r.text();
  let json = null; try { json = txt ? JSON.parse(txt) : null; } catch { /* no es JSON */ }
  return { status: r.status, json, retry: r.headers.get('retry-after') };
}
const fila = (id) => db.prepare('SELECT * FROM playlists WHERE id = ?').get(id);
const nPistas = (id) => db.prepare('SELECT COUNT(*) n FROM playlist_tracks WHERE playlist_id = ?').get(id).n;
const nVideos = (id) => db.prepare('SELECT COUNT(*) n FROM playlist_videos WHERE playlist_id = ?').get(id).n;
const lista = async (uid) => (await api(uid, 'GET', '/')).json;
const papeleraDe = async (uid) => (await api(uid, 'GET', '/papelera')).json;

// Pistas y videos de prueba.
const insT = db.prepare('INSERT INTO tracks (id, title, file_path) VALUES (?, ?, ?)');
for (let i = 1; i <= 6; i++) insT.run(800000 + i, `Pista ${i}`, `C:/papelera-unit/pista-${i}.flac`);
const pista = (pl, t, pos) => db.prepare('INSERT INTO playlist_tracks (playlist_id, track_id, position) VALUES (?, ?, ?)').run(pl, t, pos);
const video = (pl, vid, pos) => db.prepare('INSERT INTO playlist_videos (playlist_id, video_id, position, title, artist) VALUES (?, ?, ?, ?, ?)').run(pl, vid, pos, 'V', 'A');
const crear = (id, name, uid, extra = '') =>
  db.prepare(`INSERT INTO playlists (id, name, user_id${extra ? ', deleted_at' : ''}) VALUES (?, ?, ?${extra ? ', ?' : ''})`)
    .run(...(extra ? [id, name, uid, extra] : [id, name, uid]));

// Cada bloque, aislado: si una mutación hace que uno lance, los demás corren igual y el fallo queda con nombre.
let nBloque = 0;
async function bloque(fn) {
  const n = ++nBloque;
  try { await fn(); } catch (e) { ok(`bloque_${n}_sin_excepcion`, false, { error: String(e?.stack ?? e) }); }
}

try {
  // ---- Migración y marcado inicial ----
  const cols = new Set(db.prepare('PRAGMA table_info(playlists)').all().map((c) => c.name));
  ok('migracion_columnas', cols.has('deleted_at') && cols.has('es_favoritos'), { cols: [...cols] });
  const marcadas = (uid) => db.prepare('SELECT id FROM playlists WHERE user_id = ? AND es_favoritos = 1').all(uid).map((r) => r.id);
  ok('migracion_marca_la_mas_vieja', JSON.stringify(marcadas(U.M1)) === '[1002]', { marcadas: marcadas(U.M1) });
  ok('migracion_nombre_recortado', JSON.stringify(marcadas(U.M2)) === '[1101]', { marcadas: marcadas(U.M2) });
  ok('migracion_sin_favoritos_no_marca', marcadas(U.M3).length === 0, { marcadas: marcadas(U.M3) });
  ok('migracion_log', logs.some((l) => l.includes('es_favoritos: 2')), { logs: logs.filter((l) => l.includes('migraci')) });
  let duplicada = null;
  try { db.prepare('UPDATE playlists SET es_favoritos = 1 WHERE id = 1001').run(); duplicada = 'aceptada'; }
  catch (e) { duplicada = String(e.message); }
  ok('indice_unico_una_favorita_viva', duplicada !== 'aceptada', { duplicada });

  // ---- GET / suma es_favoritos al final ----
  await bloque(async () => {
    const l = await lista(U.M1);
    const f = l.find((p) => p.id === 1002), r = l.find((p) => p.id === 1004);
    const claves = Object.keys(f ?? {});
    ok('lista_es_favoritos_al_final', claves.at(-1) === 'es_favoritos' && claves.at(-2) === 'video_count'
      && f.es_favoritos === 1 && r.es_favoritos === 0, { claves, f: f?.es_favoritos, r: r?.es_favoritos });
  });

  // ---- POST crea «Mis favoritos» marcada solo si no tiene ninguna ----
  await bloque(async () => {
    const a = await api(U.N, 'POST', '/', { name: 'Mis favoritos' });
    const b = await api(U.N, 'POST', '/', { name: 'Mis favoritos' });
    const l = await lista(U.N);
    const ea = l.find((p) => p.id === a.json?.id)?.es_favoritos, eb = l.find((p) => p.id === b.json?.id)?.es_favoritos;
    ok('post_crea_favoritos_marcada', a.status === 201 && ea === 1 && eb === 0
      && JSON.stringify(Object.keys(a.json)) === '["id","name","emoji"]', { a, b: b.status, ea, eb });
  });

  // ---- Borrar → papelera ----
  crear(2001, 'Para borrar', U.A);
  pista(2001, 800001, 1); pista(2001, 800002, 2); pista(2001, 800003, 3);
  video(2001, 'aaaaaaaaaaaaaaaa', 1); video(2001, 'bbbbbbbbbbbbbbbb', 2);
  const creada = fila(2001).created_at;
  await bloque(async () => {
    logs.length = 0;
    const d = await api(U.A, 'DELETE', '/2001');
    const f = fila(2001);
    const linea = logs.find((l) => l.includes('a la papelera'));
    ok('borrar_204_marca_deleted_at', d.status === 204 && !!f?.deleted_at && nPistas(2001) === 3 && nVideos(2001) === 2,
      { status: d.status, deleted_at: f?.deleted_at });
    ok('borrar_log_id_y_cuenta_sin_nombre', !!linea && linea.includes('2001') && linea.includes(String(U.A))
      && !linea.includes('Para borrar'), { linea });
  });
  await bloque(async () => {
    const l = await lista(U.A);
    ok('borrada_no_sale_en_lista', !l.some((p) => p.id === 2001), { ids: l.map((p) => p.id) });
    const t = await api(U.A, 'GET', '/2001/tracks');
    ok('borrada_no_sale_en_tracks', t.status === 404 && t.json?.error === 'Playlist not found', { t });
    const v = await api(U.A, 'GET', '/2001/videos');
    ok('borrada_no_sale_en_videos', v.status === 404, { status: v.status });
    const pt = await api(U.A, 'POST', '/2001/tracks', { track_id: 800004 });
    ok('borrada_post_tracks_404', pt.status === 404 && nPistas(2001) === 3, { status: pt.status, n: nPistas(2001) });
    const pv = await api(U.A, 'POST', '/2001/videos', { video_id: 'cccccccccccccccc' });
    ok('borrada_post_videos_404', pv.status === 404 && nVideos(2001) === 2, { status: pv.status });
    const dt = await api(U.A, 'DELETE', '/2001/tracks/800001');
    const dv = await api(U.A, 'DELETE', '/2001/videos/aaaaaaaaaaaaaaaa');
    ok('borrada_quitar_404', dt.status === 404 && dv.status === 404 && nPistas(2001) === 3 && nVideos(2001) === 2,
      { dt: dt.status, dv: dv.status });
    const pa = await api(U.A, 'PATCH', '/2001', { emoji: '🔥' });
    ok('borrada_patch_404', pa.status === 404 && fila(2001).emoji == null, { status: pa.status });
    const marca = fila(2001).deleted_at;
    db.prepare("UPDATE playlists SET deleted_at = '2026-01-01 00:00:00' WHERE id = 2001").run();
    const otra = await api(U.A, 'DELETE', '/2001');
    ok('borrada_delete_otra_vez_204_sin_cambio', otra.status === 204 && fila(2001).deleted_at === '2026-01-01 00:00:00', { marca });
    db.prepare('UPDATE playlists SET deleted_at = ? WHERE id = 2001').run(marca);
  });
  await bloque(async () => {
    const p = await api(U.A, 'GET', '/papelera');
    const e = p.json?.playlists?.find((x) => x.id === 2001);
    const purga = db.prepare("SELECT datetime(deleted_at, '+30 days') AS x FROM playlists WHERE id = 2001").get()?.x;
    ok('sale_en_papelera', p.status === 200 && p.json.version === 1 && p.json.retencion_dias === 30 && !!e
      && JSON.stringify(Object.keys(e)) === '["id","name","emoji","created_at","deleted_at","purga_at","track_count","video_count"]'
      && e.name === 'Para borrar' && e.created_at === creada && e.purga_at === purga
      && e.track_count === 3 && e.video_count === 2, { json: p.json, purga });
    const vivas = (await papeleraDe(U.A)).playlists.every((x) => x.deleted_at);
    ok('papelera_solo_borradas', vivas);
  });

  // ---- Restaurar ----
  await bloque(async () => {
    const r = await api(U.A, 'POST', '/papelera/2001/restaurar');
    ok('restaurar_200_contrato', r.status === 200
      && JSON.stringify(Object.keys(r.json)) === '["id","name","emoji","created_at","track_count","video_count","renombrada"]'
      && r.json.id === 2001 && r.json.name === 'Para borrar' && r.json.created_at === creada
      && r.json.track_count === 3 && r.json.video_count === 2 && r.json.renombrada === false, { r });
    const t = await api(U.A, 'GET', '/2001/tracks');
    const v = await api(U.A, 'GET', '/2001/videos');
    const l = await lista(U.A);
    ok('restaurada_vuelve_con_todo', t.status === 200 && t.json.length === 3 && v.status === 200 && v.json.videos.length === 2
      && l.some((p) => p.id === 2001) && fila(2001).deleted_at === null && fila(2001).created_at === creada,
      { tracks: t.json?.length, videos: v.json?.videos?.length });
    ok('restaurada_sale_de_la_papelera', !(await papeleraDe(U.A)).playlists.some((x) => x.id === 2001));
    const otra = await api(U.A, 'POST', '/papelera/2001/restaurar');
    ok('restaurar_una_viva_404', otra.status === 404 && otra.json?.error === 'Playlist not found', { otra });
    const nada = await api(U.A, 'POST', '/papelera/999999/restaurar');
    ok('restaurar_inexistente_404', nada.status === 404);
  });
  await bloque(async () => {
    crear(2002, 'Repetida', U.A); crear(2003, 'Repetida', U.A);
    await api(U.A, 'DELETE', '/2002');
    const r = await api(U.A, 'POST', '/papelera/2002/restaurar');
    ok('restaurar_conserva_nombre_repetido', r.status === 200 && r.json.name === 'Repetida' && r.json.renombrada === false
      && fila(2003).name === 'Repetida', { r: r.json });
  });

  // ---- Borrar para siempre ----
  await bloque(async () => {
    crear(2004, 'Para siempre', U.A);
    pista(2004, 800001, 1); pista(2004, 800002, 2); video(2004, 'dddddddddddddddd', 1);
    const viva = await api(U.A, 'DELETE', '/papelera/2004');
    ok('para_siempre_viva_404', viva.status === 404 && !!fila(2004) && fila(2004).deleted_at === null, { status: viva.status });
    await api(U.A, 'DELETE', '/2004');
    logs.length = 0;
    const d = await api(U.A, 'DELETE', '/papelera/2004');
    const linea = logs.find((l) => l.includes('para siempre'));
    ok('para_siempre_204_con_cascada', d.status === 204 && !fila(2004) && nPistas(2004) === 0 && nVideos(2004) === 0
      && !(await papeleraDe(U.A)).playlists.some((x) => x.id === 2004), { status: d.status });
    ok('para_siempre_log_sin_nombre', !!linea && linea.includes('2004') && linea.includes(String(U.A)) && !linea.includes('Para siempre'), { linea });
    const otra = await api(U.A, 'DELETE', '/papelera/2004');
    ok('para_siempre_dos_veces_404', otra.status === 404, { status: otra.status });
  });

  // ---- Ajenas ----
  await bloque(async () => {
    crear(2005, 'De A en la papelera', U.A); pista(2005, 800005, 1);
    await api(U.A, 'DELETE', '/2005');
    const pB = await papeleraDe(U.B);
    ok('ajena_no_sale_en_papelera', !pB.playlists.some((x) => x.id === 2005), { ids: pB.playlists.map((x) => x.id) });
    const r = await api(U.B, 'POST', '/papelera/2005/restaurar');
    ok('ajena_restaurar_404', r.status === 404 && !!fila(2005).deleted_at, { status: r.status });
    const d = await api(U.B, 'DELETE', '/papelera/2005');
    ok('ajena_para_siempre_404', d.status === 404 && !!fila(2005) && nPistas(2005) === 1, { status: d.status });
    crear(2006, 'Viva de A', U.A);
    const dv = await api(U.B, 'DELETE', '/2006');
    ok('ajena_delete_no_la_borra', dv.status === 204 && fila(2006).deleted_at === null, { status: dv.status });
    const t = await api(U.B, 'GET', '/2006/tracks');
    ok('ajena_tracks_404', t.status === 404);
  });

  // ---- «Mis favoritos» ----
  await bloque(async () => {
    const d = await api(U.M1, 'DELETE', '/1002');
    ok('favoritos_borrar_409', d.status === 409 && d.json?.error === '«Mis favoritos» no se puede borrar.'
      && d.json?.motivo === 'favoritos' && fila(1002).deleted_at === null, { d });
    const n = await api(U.M1, 'PATCH', '/1002', { name: 'Otra cosa' });
    ok('favoritos_renombrar_409', n.status === 409 && n.json?.motivo === 'favoritos' && fila(1002).name === 'Mis favoritos', { n });
    const n2 = await api(U.M1, 'PATCH', '/1002', { name: 'Mis favoritos', emoji: '⭐' });
    ok('favoritos_name_mismo_409_sin_tocar_emoji', n2.status === 409 && fila(1002).emoji == null, { status: n2.status });
    const e = await api(U.M1, 'PATCH', '/1002', { emoji: '💜' });
    ok('favoritos_emoji_200', e.status === 200 && e.json?.emoji === '💜' && e.json?.name === 'Mis favoritos'
      && JSON.stringify(Object.keys(e.json)) === '["id","name","emoji"]', { e });
    const r = await api(U.M1, 'PATCH', '/1004', { name: 'Rock & roll' });
    ok('no_favoritos_renombrar_200', r.status === 200 && r.json?.name === 'Rock & roll', { r });
  });
  await bloque(async () => {
    // 1001 es una «Mis favoritos» VIEJA sin marca: se puede borrar. Al restaurarla con 1002 viva → renombrada.
    const d = await api(U.M1, 'DELETE', '/1001');
    const r = await api(U.M1, 'POST', '/papelera/1001/restaurar');
    const l = await lista(U.M1);
    ok('restaurar_favoritos_vieja_con_otra_activa', d.status === 204 && r.status === 200
      && r.json.name === 'Mis favoritos (restaurada)' && r.json.renombrada === true
      && fila(1001).es_favoritos === 0 && l.find((p) => p.id === 1001)?.es_favoritos === 0
      && l.find((p) => p.id === 1002)?.es_favoritos === 1, { r: r.json });
  });
  await bloque(async () => {
    // Sin otra activa, vuelve como su «Mis favoritos» y con la marca.
    crear(2101, 'Mis favoritos', U.Z, '2026-12-01 10:00:00');
    const r = await api(U.Z, 'POST', '/papelera/2101/restaurar');
    ok('restaurar_favoritos_sin_otra_activa', r.status === 200 && r.json.name === 'Mis favoritos' && r.json.renombrada === false
      && fila(2101).es_favoritos === 1, { r: r.json });
  });

  // ---- Conteo del panel de admin ----
  await bloque(async () => {
    crear(2201, 'Una', U.B); crear(2202, 'Dos', U.B); crear(2203, 'Tres', U.B);
    const antes = getUser(U.B)?.playlists;
    await api(U.B, 'DELETE', '/2202');
    const despues = getUser(U.B)?.playlists;
    ok('admin_conteo_sin_borradas', antes === 3 && despues === 2, { antes, despues });
  });

  // ---- App vieja: el DELETE de siempre ----
  await bloque(async () => {
    crear(2301, 'De la app', U.B);
    const d = await api(U.B, 'DELETE', '/2301');
    const l = await lista(U.B);
    ok('app_vieja_delete_204_y_desaparece', d.status === 204 && d.json === null && !l.some((p) => p.id === 2301), { status: d.status });
  });

  // ---- Base ocupada: 500 Database busy + Retry-After 1, nunca 401 ni 503 ----
  await bloque(async () => {
    crear(2401, 'Ocupada', U.B);
    crear(2402, 'Vencida', U.B);
    db.prepare("UPDATE playlists SET deleted_at = datetime('now', '-31 days') WHERE id = 2402").run();
    const otra = new DatabaseSync(DB);
    otra.exec('BEGIN IMMEDIATE');
    let d, ri, rf, lim;
    try {
      d = await api(U.B, 'DELETE', '/2401');
      ri = await api(U.B, 'POST', '/papelera/2301/restaurar');
      rf = await api(U.B, 'DELETE', '/papelera/2202');
      lim = await papelera.limpiarPapelera();
    } finally { otra.exec('ROLLBACK'); otra.close(); }
    const busy = (x) => x?.status === 500 && x.json?.error === 'Database busy' && x.retry === '1';
    ok('ocupada_500_retry_after', busy(d) && busy(ri) && busy(rf) && fila(2401).deleted_at === null
      && !!fila(2301)?.deleted_at && !!fila(2202)?.deleted_at,
      { d: [d?.status, d?.retry], ri: ri?.status, rf: rf?.status });
    const tras = await papelera.limpiarPapelera();
    ok('ocupada_limpieza_avisa_y_no_borra', lim?.ocupada === true && lim.borradas === 0 && tras.ocupada === false
      && tras.borradas === 1 && !fila(2402), { lim, tras });
  });

  // ---- Limpieza ----
  await bloque(async () => {
    const viejas = [];
    for (let i = 0; i < 3; i++) {
      const id = 2501 + i;
      crear(id, `Vieja ${i}`, U.L, '2000-01-01 00:00:00');
      db.prepare("UPDATE playlists SET deleted_at = datetime('now', '-31 days') WHERE id = ?").run(id);
      pista(id, 800001, 1); pista(id, 800006, 2); video(id, 'eeeeeeeeeeeeeeee', 1);
      viejas.push(id);
    }
    crear(2510, 'Casi', U.L, '2000-01-01 00:00:00');
    db.prepare("UPDATE playlists SET deleted_at = datetime('now', '-29 days') WHERE id = 2510").run();
    pista(2510, 800001, 1); video(2510, 'ffffffffffffffff', 1);
    crear(2511, 'Viva', U.L); pista(2511, 800001, 1);
    logs.length = 0;
    const r = await papelera.limpiarPapelera();
    const quedan = viejas.filter((id) => fila(id));
    const cascada = viejas.reduce((n, id) => n + nPistas(id) + nVideos(id), 0);
    ok('limpieza_borra_las_de_mas_de_30_dias', r.borradas === 3 && quedan.length === 0 && cascada === 0, { r, quedan, cascada });
    ok('limpieza_respeta_las_de_29_dias_y_vivas', !!fila(2510) && nPistas(2510) === 1 && nVideos(2510) === 1
      && fila(2511)?.deleted_at === null && nPistas(2511) === 1 && !!fila(2005) && !!fila(2202), {});
    ok('limpieza_log_solo_numero', logs.some((l) => l.includes('3 playlist(s)')) && !logs.some((l) => l.includes('Vieja')), { logs });
    // Tandas de 50: con 120 vencidas, la primera tanda borra 50 y suelta el event loop antes de seguir.
    for (let i = 0; i < 120; i++) {
      crear(3000 + i, `Lote ${i}`, U.L);
      db.prepare("UPDATE playlists SET deleted_at = datetime('now', '-40 days') WHERE id = ?").run(3000 + i);
    }
    const t1 = papelera.purgarTanda();
    // Agendado ANTES de arrancar la limpieza: corre después de su primera tanda y antes de la segunda
    // solo si la limpieza suelta el event loop entre una y otra.
    let intercalado = false;
    setImmediate(() => { intercalado = db.prepare('SELECT COUNT(*) n FROM playlists WHERE id >= 3000 AND id < 3120').get().n > 0; });
    const prom = papelera.limpiarPapelera();
    const r2 = await prom;
    ok('limpieza_en_tandas_de_50', t1 === 50 && r2.borradas === 70 && intercalado
      && db.prepare('SELECT COUNT(*) n FROM playlists WHERE id >= 3000 AND id < 3120').get().n === 0, { t1, r2, intercalado });
  });

  // ---- Hora de la limpieza: 04:15 de la Ciudad de México (UTC-6, sin horario de verano) ----
  await bloque(async () => {
    const h = (iso) => papelera.msHastaLas(4, 15, 'America/Mexico_City', new Date(iso));
    ok('hora_limpieza_cdmx', h('2026-12-09T10:14:00.000Z') === 60_000 && h('2026-12-09T10:15:00.000Z') === 86_400_000
      && h('2026-07-01T10:16:00.000Z') === 86_340_000 && h('2026-12-09T06:00:00.500Z') === 4.25 * 3600_000 - 500,
      { a: h('2026-12-09T10:14:00.000Z'), b: h('2026-12-09T10:15:00.000Z'), c: h('2026-07-01T10:16:00.000Z') });
  });
} catch (e) {
  ok('sin_excepciones', false, { error: String(e?.stack ?? e) });
} finally {
  console.log = logOriginal;
  server.close();
  try { db.close(); } catch { /* ya cerrada */ }
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* Windows puede tardar en soltar el archivo */ }
}

const fails = Object.entries(R).filter(([, v]) => (typeof v === 'object' ? !v.ok : !v));
if (process.env.PAPELERA_SALIDA) writeFileSync(process.env.PAPELERA_SALIDA, JSON.stringify(R, null, 1));
console.log(JSON.stringify(Object.fromEntries(fails), null, 1));
console.log(`\npapelera-unit: ${Object.keys(R).length - fails.length}/${Object.keys(R).length}`);
process.exit(fails.length ? 1 : 0);
