import { useCallback, useSyncExternalStore } from 'react';
import { api } from '../api/client.js';
import { currentOwner } from './playsOutbox.js';
import { AVISO_PISTA_CAMBIO, agregarPista, alCambiarPlaylist, motivoFalloAgregar, quitarPista } from './playlistActions.js';

// FAVORITOS = la playlist "Mis favoritos", la MISMA que usa la app iOS (lib/playlists/favoritos.ts),
// así el corazón del iPhone y el de la web son el mismo. No hay endpoint propio: es una playlist más.
//
// Cuál es (mismo criterio que iOS, `elegirFavoritos`):
//   1. la que este navegador ya usó (id guardado por cuenta), si sigue existiendo;
//   2. si no, la MÁS VIEJA (created_at, id) cuyo nombre recortado sea exactamente "Mis favoritos";
//   3. si no hay ninguna, no existe todavía.
// Se crea PEREZOSAMENTE, recién al guardar el primer corazón (POST /api/playlists { name }, sin
// emoji, igual que iOS), y con UN solo vuelo a la vez: el nombre no es único en la base, y dos
// corazones seguidos crearían dos playlists. Si existe una creada desde el iPhone, se reutiliza.
//
// El conjunto de favoritos vive en memoria POR CUENTA (patrón de api/viewCache.js): si el JWT es de
// otro usuario, se descarta entero antes de devolver nada. El corazón es OPTIMISTA: cambia al
// instante y, si el servidor falla, vuelve a como estaba y avisa con un toast ámbar.
//
// La carga NO ocurre al abrir la app (competía con la carga de la Biblioteca): se pide cuando hace
// falta — al empezar a sonar una pista (FavButton, para pintar el corazón), al abrir el menú
// contextual y, como red, al tocar el corazón si todavía no se cargó.
//
// UNA SOLA FUENTE (1.46.4): el corazón ya no se entera sólo de sus propios toques. Toda alta o baja
// de una pista en una playlist avisa tras el éxito del servidor (utils/playlistActions.js) y este
// módulo escucha: el "+", el menú contextual y "Quitar de esta playlist" mueven el mismo conjunto.
// Y al volver a la pestaña (visibilitychange) se vuelve a pedir, con freno, por lo que hayan cambiado
// otra pestaña o el iPhone.

export const FAV_NAME = 'Mis favoritos';
const ID_KEY = 'sonorarev.favoritos';

let state = { owner: null, ids: new Set(), playlistId: null, loaded: false };
let version = 0;
const listeners = new Set();
const emit = () => { version += 1; listeners.forEach((l) => l()); };
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
const getVersion = () => version;

let loading = null;     // promesa de la carga en curso (una por cuenta)
let enCurso = false;    // hay una carga viajando ahora mismo
let repetir = false;    // llegó un aviso que esa carga puede no ver: se carga otra vez al terminar
let ultimaCarga = 0;    // cuándo empezó la última carga (freno de visibilitychange)
const avisosEnCarga = new Map();   // trackId → on: lo que avisaron MIENTRAS la carga viajaba
export const FRENO_VISIBLE_MS = 30_000;
let resolving = null;   // promesa de "encontrar o crear" en curso (un solo vuelo)
let chain = Promise.resolve();   // los cambios salen al servidor en orden, de a uno
const pendingByTrack = new Map();

function storedId(owner) {
  try {
    const d = JSON.parse(localStorage.getItem(ID_KEY) ?? 'null');
    return d && d.owner === owner && Number.isInteger(d.id) ? d.id : null;
  } catch { return null; }
}
function storeId(owner, id) {
  try {
    if (id == null) localStorage.removeItem(ID_KEY);
    else localStorage.setItem(ID_KEY, JSON.stringify({ owner, id }));
  } catch { /* sin storage: se vuelve a elegir por nombre */ }
}

// Estado de la cuenta ACTUAL: si cambió el usuario, se descarta lo anterior.
function current() {
  const owner = currentOwner();
  if (state.owner !== owner) {
    state = { owner, ids: new Set(), playlistId: null, loaded: false };
    loading = null; resolving = null; pendingByTrack.clear();
    enCurso = false; repetir = false; ultimaCarga = 0; avisosEnCarga.clear();
  }
  return state;
}

// Desde la papelera (PAPELERA-P1) el servidor MARCA la «Mis favoritos» de cada cuenta (es_favoritos = 1
// en GET /api/playlists) y ésa manda: aunque este navegador tenga guardado el id de otra, o la marcada
// se llame distinto. Si el servidor manda el campo y ninguna está marcada, no hay todavía (se crea al
// primer corazón y el servidor la marca). Sin el campo (servidor viejo), la elección de iOS de siempre:
// id guardado si existe; si no, la más vieja con el nombre exacto.
export function pickFavorites(playlists, savedId) {
  const list = Array.isArray(playlists) ? playlists : [];
  if (list.some((p) => p && Object.prototype.hasOwnProperty.call(p, 'es_favoritos'))) {
    return list.find((p) => Number(p?.es_favoritos) === 1) ?? null;
  }
  if (savedId != null) {
    const s = list.find((p) => p.id === savedId);
    if (s) return s;
  }
  const named = list.filter((p) => typeof p.name === 'string' && p.name.trim() === FAV_NAME);
  named.sort((a, b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')) || a.id - b.id);
  return named[0] ?? null;
}

// El id de "Mis favoritos" dentro de una lista de playlists ya cargada (sin pedir nada): la misma
// elección que find(). Lo usa el detalle de playlist: "Mis favoritos" no lleva sección de videos.
export function favoritesIdIn(playlists) {
  return pickFavorites(playlists, storedId(currentOwner()))?.id ?? null;
}

// Busca "Mis favoritos" (sin crearla). Devuelve su id o null.
async function find(owner) {
  const pl = pickFavorites(await api.playlists(), storedId(owner));
  if (currentOwner() !== owner) throw new Error('owner changed');
  storeId(owner, pl?.id ?? null);
  return pl?.id ?? null;
}

// Carga el conjunto (una vez por cuenta). No crea nada.
export function loadFavorites() {
  const s = current();
  if (!s.owner) return Promise.resolve();
  if (loading) return loading;
  const owner = s.owner;
  enCurso = true; repetir = false; ultimaCarga = Date.now(); avisosEnCarga.clear();
  loading = (async () => {
    const id = await find(owner);
    const tracks = id != null ? await api.playlistTracks(id) : [];
    if (currentOwner() !== owner) return;
    // Un corazón tocado MIENTRAS cargaba gana sobre lo que trajo el servidor (todavía viaja), y
    // si "encontrar o crear" ya resolvió la playlist mientras tanto, no se pisa con un null viejo.
    // Pero si la carga SÍ encontró una, manda ella: en una recarga, la guardada pudo ser borrada
    // desde el iPhone (y entonces sus canciones no son las de `ids`). Lo que avisaron el "+", el menú o el detalle mientras tanto también gana: la lectura pudo
    // salir antes de que el servidor lo guardara.
    const ids = new Set(tracks.map((t) => t.id));
    for (const [t, on] of avisosEnCarga) { if (on) ids.add(t); else ids.delete(t); }
    for (const t of pendingByTrack.keys()) { if (state.ids.has(t)) ids.add(t); else ids.delete(t); }
    state = { ...state, playlistId: id ?? state.playlistId, ids, loaded: true };
    emit();
  })().catch(() => { if (state.owner === owner) loading = null; })   // reintenta en el próximo montaje
    .finally(() => {
      if (state.owner !== owner) return;
      enCurso = false; avisosEnCarga.clear();
      if (repetir) { repetir = false; recargarFavoritos(); }
    });
  return loading;
}

// Vuelve a pedir el conjunto al servidor (sólo si ya se había cargado: si no, la primera carga lo
// trae). Con una carga viajando no se lanza otra: se marca para repetir al terminar.
export function recargarFavoritos() {
  const s = current();
  if (!s.owner || !s.loaded) return Promise.resolve();
  if (enCurso) { repetir = true; return loading; }
  loading = null;
  return loadFavorites();
}

// El aviso de playlistActions.js: una pista entró o salió de una playlist (el servidor ya contestó).
function alCambio({ playlistId, trackIds, on }) {
  const s = current();
  if (!s.owner || !s.loaded) return;   // sin cargar no hay corazón pintado: la carga traerá la verdad
  if (s.playlistId == null) {
    // No se sabe cuál es «Mis favoritos» (no existía al cargar): pudo nacer recién, desde el "+"
    // con "Nueva playlist…". Se vuelve a buscar; si no era ella, no cambia nada.
    recargarFavoritos();
    return;
  }
  if (playlistId !== s.playlistId) return;
  let ids = null;
  for (const t of trackIds) {
    if (enCurso) avisosEnCarga.set(t, on);
    // Un toque propio en vuelo manda: ni su propio aviso ni uno viejo lo pisan.
    if (pendingByTrack.has(t)) continue;
    if (on === s.ids.has(t)) continue;
    ids ??= new Set(s.ids);
    if (on) ids.add(t); else ids.delete(t);
  }
  if (ids) { state = { ...s, ids }; emit(); }
}
alCambiarPlaylist(alCambio);

// Volver a la pestaña: lo pudo cambiar otra pestaña o el iPhone. Con freno, para que ir y venir
// entre pestañas no pida la lista cada vez.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - ultimaCarga < FRENO_VISIBLE_MS) return;
    recargarFavoritos();
  });
}

// Encuentra o CREA "Mis favoritos" (un solo vuelo).
function ensurePlaylist(owner) {
  if (state.playlistId != null) return Promise.resolve(state.playlistId);
  if (!resolving) {
    resolving = (async () => {
      let id = await find(owner);
      if (id == null) {
        const created = await api.createPlaylist(FAV_NAME);   // sin emoji, como iOS
        id = created?.id;
        if (!Number.isInteger(id)) throw new Error('no se pudo crear');
        storeId(owner, id);
      }
      if (currentOwner() === owner) state = { ...state, playlistId: id };
      return id;
    })().finally(() => { resolving = null; });
  }
  return resolving;
}

async function send(owner, trackId, on) {
  const run = async (id) => (on ? agregarPista(id, trackId) : quitarPista(id, trackId));
  const id = await ensurePlaylist(owner);
  try {
    await run(id);
  } catch (e) {
    // 404 "Playlist not found": la borraron (desde la web o el iPhone). Se vuelve a resolver UNA vez,
    // como iOS. ⚠️ SÓLO ese 404: el POST también contesta 404 "Track not found" cuando la PISTA ya no
    // existe (un reescaneo le cambió el id), y tomarlo por "la borraron" borraba sonorarev.favoritos
    // y repetía el POST para nada (hallazgo de la playlist 14, v1.43.0). Ése sube tal cual y el
    // corazón se deshace con el aviso de playlistActions.js.
    if (motivoFalloAgregar(e) !== 'playlist') throw e;
    if (currentOwner() === owner) state = { ...state, playlistId: null };
    storeId(owner, null);
    if (!on) return;   // quitar de una playlist que ya no existe: ya no está
    await run(await ensurePlaylist(owner));
  }
}

export function isFavorite(trackId) {
  return current().ids.has(trackId);
}

// Alterna el corazón de una pista. `onError` recibe el texto del aviso si hubo que deshacer.
export function toggleFavorite(trackId, onError, afterLoad = false) {
  const s = current();
  if (!s.owner || trackId == null) return;
  // Sin el conjunto cargado no se sabe si el toque agrega o quita: primero se carga (una vez; si la
  // carga falla, se sigue con lo que hay, como antes).
  if (!s.loaded && !afterLoad) { loadFavorites().then(() => toggleFavorite(trackId, onError, true)); return; }
  const owner = s.owner;
  const on = !s.ids.has(trackId);
  const ids = new Set(s.ids);
  if (on) ids.add(trackId); else ids.delete(trackId);
  state = { ...s, ids };
  emit();
  const mine = (pendingByTrack.get(trackId) ?? 0) + 1;
  pendingByTrack.set(trackId, mine);
  chain = chain.then(() => send(owner, trackId, on)).then(
    () => { if (pendingByTrack.get(trackId) === mine) pendingByTrack.delete(trackId); },
    (err) => {
      if (currentOwner() !== owner || state.owner !== owner) return;
      // Deshacer SÓLO si nadie volvió a tocar ese corazón después (si no, manda el último toque).
      if (pendingByTrack.get(trackId) === mine) {
        pendingByTrack.delete(trackId);
        const back = new Set(state.ids);
        if (on) back.delete(trackId); else back.add(trackId);
        state = { ...state, ids: back };
        emit();
      }
      // La pista que cambió de id tiene su propio aviso (el mismo que el "+"): "no se pudo guardar"
      // haría reintentar algo que no va a salir hasta recargar la página.
      onError?.(motivoFalloAgregar(err) === 'pista' ? AVISO_PISTA_CAMBIO
        : on ? 'No se pudo guardar en «Mis favoritos»' : 'No se pudo quitar de «Mis favoritos»');
    },
  );
}

// Se resuelve cuando ya salieron al servidor (bien o mal) todos los cambios pedidos hasta ahora. Lo
// usa el detalle de "Mis favoritos" para releer la lista DESPUÉS de que el servidor se enteró.
export const favoritesSettled = () => chain;

// Hook: se re-renderiza sólo cuando cambia el conjunto. NO carga nada por sí solo (ver arriba):
// quien lo usa llama a loadFavorites() cuando de verdad lo necesita. `version` sirve de dependencia
// para recalcular lo que dependa del conjunto (p. ej. los ítems del menú).
export function useFavorites() {
  const version = useSyncExternalStore(subscribe, getVersion);
  const toggle = useCallback((trackId, onError) => toggleFavorite(trackId, onError), []);
  return { isFavorite, toggle, version };
}

// Para pruebas: vaciar el estado en memoria.
export function _resetFavorites() {
  state = { owner: null, ids: new Set(), playlistId: null, loaded: false };
  loading = null; resolving = null; pendingByTrack.clear(); chain = Promise.resolve();
  enCurso = false; repetir = false; ultimaCarga = 0; avisosEnCarga.clear();
  emit();
}
