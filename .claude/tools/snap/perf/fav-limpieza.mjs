// fav-limpieza.mjs — la LIMPIEZA de «Mis favoritos» que comparten las suites de favoritos (fav-func,
// fav-sync-func, fav-caminos-func y fav-bar-mobile-func). No es una suite: no está en baseline.json.
//
// Desde la papelera (PAPELERA-P1) el servidor MARCA una «Mis favoritos» por cuenta (es_favoritos) y
// no la deja borrar (DELETE → 409 motivo:"favoritos"). Las suites la borraban para empezar de cero;
// ahora hay dos limpiezas:
//
// 1) limpiarFavoritos(api) — la de todos los días, SÓLO POR LA API:
//    · la MARCADA se VACÍA (se le quitan las canciones, una por una, por la misma ruta que la web);
//    · las demás playlists de prueba —duplicados de «Mis favoritos» sin marca y las que la suite
//      nombre en `otras`— se mandan a la papelera Y se borran para siempre, para que la copia quede
//      como quedaba antes (sin filas de más en la papelera).
//
// 2) sinFavoritos(api) — para los casos que necesitan la cuenta SIN «Mis favoritos» (la primera
//    creación, crearla desde el «+», el reuso de la del iPhone, el vuelo único). Ninguna ruta la quita
//    ya, así que se quita DIRECTO EN LA COPIA de la base que arma el runner (regresion.mjs), nunca en
//    otra. Por qué así y no con una cuenta nueva: la cuenta de prueba (SNAP_USER) no es admin en la
//    copia (POST /api/admin/users → 403), el registro está cerrado, y las cuentas extra del runner
//    (SNAP2/SNAP3) son dos, las comparten otras suites y se gastan al primer uso.
//    La ruta es SÓLO la que el runner le pasa a cada suite en SNAP_DB_COPIA (la de la copia que sirve
//    su backend): no se busca ninguna base en el disco ni se abre otra. Si la variable falta, la ruta
//    no existe o es la base de ORIGEN (MUSIC_DB_PATH, o la de desarrollo music-server/data/music.db),
//    lanza sin escribir nada. Fuera del runner no hay copia: lanza y el caso falla.
// ⚠️ ESCRIBE: sólo contra un backend con la COPIA de la base.
import { existsSync, realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

export const FAV = 'Mis favoritos';

// Un cliente mínimo de la API con un token. `j` devuelve { status, body } (body null en 204).
export function clienteApi(base, token) {
  const H = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
  const j = async (path, opts = {}) => {
    const r = await fetch(base + path, { ...opts, headers: { ...H, ...(opts.headers ?? {}) } });
    return { status: r.status, body: r.status === 204 ? null : await r.json().catch(() => null) };
  };
  return { base, token, j };
}

const esFav = (p) => typeof p.name === 'string' && p.name.trim() === FAV;

async function borrarDelTodo(api, id) {
  const a = await api.j(`/api/playlists/${id}`, { method: 'DELETE' });
  if (a.status !== 204) throw new Error(`limpieza: DELETE /api/playlists/${id} → ${a.status}`);
  const b = await api.j(`/api/playlists/papelera/${id}`, { method: 'DELETE' });
  if (b.status !== 204) throw new Error(`limpieza: DELETE /api/playlists/papelera/${id} → ${b.status}`);
}

async function vaciar(api, id) {
  const t = await api.j(`/api/playlists/${id}/tracks`);
  if (t.status !== 200) throw new Error(`limpieza: GET /api/playlists/${id}/tracks → ${t.status}`);
  for (const tr of t.body) {
    const r = await api.j(`/api/playlists/${id}/tracks/${tr.id}`, { method: 'DELETE' });
    if (r.status !== 204) throw new Error(`limpieza: quitar la pista ${tr.id} de ${id} → ${r.status}`);
  }
  return t.body.length;
}

// Deja la cuenta con, a lo sumo, UNA «Mis favoritos» (la marcada) VACÍA y sin las playlists `otras`.
// Lanza si algo no sale: una limpieza a medias contamina el caso siguiente sin decirlo.
export async function limpiarFavoritos(api, { otras = [] } = {}) {
  const l = await api.j('/api/playlists');
  if (l.status !== 200) throw new Error(`limpieza: GET /api/playlists → ${l.status}`);
  let favorita = null, vaciadas = 0, borradas = 0;
  for (const p of l.body) {
    if (esFav(p) && p.es_favoritos === 1) { favorita = p.id; vaciadas += await vaciar(api, p.id); }
    else if (esFav(p) || otras.includes(p.name.trim())) { await borrarDelTodo(api, p.id); borradas++; }
  }
  return { favorita, vaciadas, borradas };
}

// «Mis favoritos» vacía y lista para usar: la marcada si existe; si no, la crea (sale marcada).
export async function favoritaVacia(api, opts) {
  const { favorita } = await limpiarFavoritos(api, opts);
  if (favorita != null) return favorita;
  const c = await api.j('/api/playlists', { method: 'POST', body: JSON.stringify({ name: FAV }) });
  if (c.status !== 201 && c.status !== 200) throw new Error(`limpieza: POST /api/playlists → ${c.status}`);
  return c.body.id;
}

// La copia de la base que sirve el backend: SÓLO la ruta de SNAP_DB_COPIA (la pasa regresion.mjs).
const ORIGEN_DESARROLLO = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'music-server', 'data', 'music.db');
const misma = (a, b) => { try { return realpathSync(a).toLowerCase() === realpathSync(b).toLowerCase(); } catch { return resolve(a).toLowerCase() === resolve(b).toLowerCase(); } };
export function copiaDelRunner() {
  const v = process.env.SNAP_DB_COPIA;
  if (!v) throw new Error('sinFavoritos: falta SNAP_DB_COPIA (la pasa regresion.mjs a cada suite): no escribo nada');
  const f = resolve(v);
  if (!existsSync(f)) throw new Error(`sinFavoritos: SNAP_DB_COPIA apunta a un archivo que no existe (${f}): no escribo nada`);
  for (const origen of [process.env.MUSIC_DB_PATH, ORIGEN_DESARROLLO].filter(Boolean)) {
    if (existsSync(origen) && misma(f, origen)) throw new Error(`sinFavoritos: SNAP_DB_COPIA es la base de ORIGEN (${origen}): no escribo nada`);
  }
  return f;
}

// El id de la cuenta, del payload del JWT que ya se tiene (no se verifica ni se fabrica nada).
const idDeCuenta = (token) => JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')).id;

// Deja la cuenta SIN ninguna «Mis favoritos» (viva o en la papelera), quitándolas en la COPIA.
// Devuelve cuántas quitó. Las canciones caen por la cascada (foreign_keys en esta conexión).
export async function sinFavoritos(api) {
  const ruta = copiaDelRunner();
  const yo = idDeCuenta(api.token);
  if (!Number.isInteger(yo)) throw new Error('sinFavoritos: el token no trae un id de cuenta');
  const db = new DatabaseSync(ruta);
  let n;
  try {
    db.exec('PRAGMA busy_timeout = 5000');
    db.exec('PRAGMA foreign_keys = ON');
    n = db.prepare('DELETE FROM playlists WHERE user_id = ? AND trim(name) = ?').run(yo, FAV).changes;
  } finally { db.close(); }
  const quedan = (await api.j('/api/playlists')).body.filter(esFav).length;
  if (quedan) throw new Error(`sinFavoritos: quedan ${quedan} «Mis favoritos» después de quitarlas`);
  return n;
}
