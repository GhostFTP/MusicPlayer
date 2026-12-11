import { api } from '../api/client.js';
import { currentOwner } from './playsOutbox.js';
import { DESHACER_MS, avisoDeFallo, avisoRestaurada, filaRestaurada } from './papelera.js';

// Acciones de "añadir a playlist", compartidas por las DOS superficies que las ofrecen:
// el botón "+" (AddToPlaylistMenu) y el menú contextual (fase D). Vivían dentro del "+"
// y no se exportaban — al necesitarlas el menú, la alternativa era duplicarlas, y con
// ellas el aviso: el "ya está" es la variante WARNING (ámbar, más grande, dura más) para
// que se note que NO se añadió de nuevo. Esa distinción es parte del comportamiento, no
// del widget, así que el toast se emite acá y no en cada llamador.
//
// El `toast` llega por parámetro (no por hook) para que este módulo sea plano: lo usan un
// componente y un provider, y los dos ya tienen el suyo por useToast().

// ── BASE OCUPADA (1.46.2) ──
//
// Mientras el escáner escribe, agregar puede contestar 500 { error: 'Database busy' } con Retry-After
// (music-server/src/estado/ocupada.js): no se escribió nada y en un momento entra. Se reintenta UNA
// vez, callado; si vuelve a fallar, el error sale como cualquier otro. El 404 "Track not found" y los
// demás 500 NO se reintentan: repetirlos no cambia nada.
//
// Lo usan las tres formas de agregar una pista: el "+", el menú contextual y el corazón
// (utils/favorites.js). Si en la espera cambió la cuenta, no se reintenta: saldría con el token de otra.
const ESPERA_MS = 1000;
const ESPERA_MAX_MS = 3000;

function esperaSiOcupada(e) {
  if (e?.status !== 500 || e?.body?.error !== 'Database busy') return null;
  const s = Number(e.retryAfter);
  return s > 0 ? Math.min(s * 1000, ESPERA_MAX_MS) : ESPERA_MS;
}

// ── AVISOS DE CAMBIO (1.46.4) ──
//
// Toda alta y toda baja de una pista en una playlist pasa por agregarPista / quitarPista. Cuando el
// servidor contestó BIEN —nunca antes— se avisa { playlistId, trackIds, on } a quien se suscribió.
// Lo escucha utils/favorites.js: sin esto el corazón sólo se enteraba de sus propios toques, y
// agregar a «Mis favoritos» con el "+" o el menú contextual lo dejaba apagado hasta recargar.
// Un "ya está" ({ already: true }) también avisa: la pista ESTÁ en la playlist.
// Un oyente que lanza no rompe la acción: el servidor ya la guardó.
const oyentes = new Set();
export function alCambiarPlaylist(fn) {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}
function avisar(playlistId, trackIds, on) {
  for (const fn of oyentes) {
    try { fn({ playlistId, trackIds, on }); } catch { /* el cambio ya quedó guardado */ }
  }
}

export async function agregarPista(playlistId, trackId) {
  const owner = currentOwner();
  let res;
  try {
    res = await api.addToPlaylist(playlistId, trackId);
  } catch (e) {
    const ms = esperaSiOcupada(e);
    if (ms == null) throw e;
    await new Promise((r) => setTimeout(r, ms));
    if (currentOwner() !== owner) throw e;
    res = await api.addToPlaylist(playlistId, trackId);
  }
  avisar(playlistId, [trackId], true);
  return res;
}

// Quita una pista de una playlist. Lo usan el corazón (utils/favorites.js) y "Quitar de esta
// playlist" (Playlists.jsx). Sin reintento por base ocupada: quitar nunca lo tuvo.
export async function quitarPista(playlistId, trackId) {
  const res = await api.removeFromPlaylist(playlistId, trackId);
  avisar(playlistId, [trackId], false);
  return res;
}

// Añade una pista a una playlist YA existente. Devuelve la respuesta del backend
// ({ already: true } si la pista ya estaba — la DB impide duplicados, esto sólo lo cuenta).
export async function addTrackToPlaylist(playlist, trackId, toast) {
  const res = await agregarPista(playlist.id, trackId);
  if (res?.already) toast(`Ya está en «${playlist.name}»`, { variant: 'warning' });
  else toast(`Añadida a «${playlist.name}»`);
  return res;
}

// Crea una playlist y le añade la pista de una. Devuelve la playlist creada.
//
// Si la playlist se creó y lo que falló fue AGREGAR, el error sale con `creada` (la playlist nueva):
// quien llama sabe así que ya existe —vacía— y no la vuelve a crear con el mismo nombre.
export async function createPlaylistWithTrack(name, emoji, trackId, toast) {
  const pl = await api.createPlaylist(name, emoji);
  try {
    await agregarPista(pl.id, trackId);
  } catch (e) {
    throw Object.assign(e ?? new Error('agregar'), { creada: pl });
  }
  toast(`Añadida a «${pl.name ?? name}»`);
  return pl;
}

// ── POR QUÉ FALLÓ AGREGAR (hallazgo de la playlist 14, v1.43.0) ──
//
// `POST /api/playlists/:id/tracks` (music-server/src/api/playlists.js) contesta 404 por DOS motivos
// distintos, y sólo el cuerpo los separa:
//   · `{ error: 'Track not found' }` — la playlist es tuya pero la PISTA ya no existe: un reescaneo
//     movió o renombró el archivo y le dio otro id (scanner/index.js, ON CONFLICT(file_path)), y la
//     pestaña sigue con el id viejo en la cola. Recargar la página trae el id nuevo.
//   · `{ error: 'Playlist not found' }` — la playlist no existe o no es tuya.
// Cualquier otro fallo (red, 5xx, 401) es "otro". request() (api/client.js) deja el cuerpo en
// `e.body` y el status en `e.status`.
export const AVISO_PISTA_CAMBIO = 'Esta canción cambió en la biblioteca. Recarga la página para agregarla.';
export const AVISO_PLAYLIST_NO_EXISTE = 'Esa playlist ya no existe.';
export const AVISO_NO_SE_PUDO = 'No se pudo agregar a la playlist.';
// El texto que el menú contextual ya daba cuando lo que falla es CREAR la playlist (no agregar).
export const AVISO_NO_SE_PUDO_CREAR = 'No se pudo crear la playlist';

export function motivoFalloAgregar(e) {
  if (e?.status !== 404) return 'otro';
  if (e?.body?.error === 'Track not found') return 'pista';
  if (e?.body?.error === 'Playlist not found') return 'playlist';
  return 'otro';
}

const AVISOS = { pista: AVISO_PISTA_CAMBIO, playlist: AVISO_PLAYLIST_NO_EXISTE, otro: AVISO_NO_SE_PUDO };
export const avisoFalloAgregar = (e) => AVISOS[motivoFalloAgregar(e)];

// "Crear y agregar": si ni siquiera se creó, es el aviso de crear; si se creó y falló agregar, el
// de agregar.
export const avisoFalloCrearYAgregar = (e) => (e?.creada ? avisoFalloAgregar(e) : AVISO_NO_SE_PUDO_CREAR);

// ── BORRAR UNA PLAYLIST (PAPELERA-P2; el «+» desde MERGE-1470) ──
//
// Borrar = mandar a la PAPELERA: se guarda RETENCION_DIAS días en Ajustes → Playlists borradas. Lo
// comparten la tarjeta y el detalle (Playlists.jsx) y el «+» (AddToPlaylistMenu.jsx), así los tres
// avisan igual. Si falla (500, base ocupada, sin red, o el 409 de «Mis favoritos» desde una pestaña
// vieja) se avisa y la lista NO cambia. Si sale bien, el aviso trae «Deshacer», que la restaura.
// Cada vista pone sólo lo suyo:
//   alFallar()         el borrado falló: cerrar la pregunta (la lista no se toca)
//   alBorrar()         se borró: sacarla de la lista que muestra
//   alRestaurar(fila)  «Deshacer» la devolvió: ponerla en su lugar (fila = lo de antes + lo nuevo)
//   alPerderla()       «Deshacer» dio 404 (ya no está en la papelera): releer la lista
// `antes` es la fila como estaba (para el nombre de los avisos y para rearmarla). Devuelve true si se borró.
export async function borrarConDeshacer(id, antes, toast, { alFallar, alBorrar, alRestaurar, alPerderla } = {}) {
  try {
    await api.deletePlaylist(id);
  } catch (err) {
    alFallar?.();
    toast(avisoDeFallo(err, 'borrar', antes?.name), { variant: 'warning' });
    return false;
  }
  alBorrar?.();
  toast('Playlist borrada', { duration: DESHACER_MS, action: { label: 'Deshacer', onClick: () => deshacerBorrado(id, antes, toast, { alRestaurar, alPerderla }) } });
  return true;
}

export async function deshacerBorrado(id, antes, toast, { alRestaurar, alPerderla } = {}) {
  let vuelta;
  try {
    vuelta = await api.restaurarPlaylist(id);
  } catch (err) {
    toast(avisoDeFallo(err, 'restaurar', antes?.name), { variant: 'warning' });
    if (err?.status === 404) alPerderla?.();
    return;
  }
  alRestaurar?.(filaRestaurada(vuelta, antes));
  toast(avisoRestaurada(vuelta), vuelta.renombrada ? { variant: 'warning' } : undefined);
}
