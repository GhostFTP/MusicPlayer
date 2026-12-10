// PAPELERA DE PLAYLISTS (web, PAPELERA-P2). Borrar una playlist ya no la borra: el servidor la manda a
// la papelera (music-server/src/api/playlists.js, rutas /papelera) y ahí queda RETENCION_DIAS días, de
// donde se restaura o se borra para siempre. Acá viven las piezas PURAS que comparten Ajustes
// (PapeleraPlaylists.jsx) y Playlists.jsx: los textos de los avisos, las fechas y el lugar de una
// playlist restaurada en la lista.

// Los días que el servidor la guarda (src/playlists/papelera.js: RETENCION_DIAS). Ajustes muestra el
// valor que manda GET /papelera (`retencion_dias`); este es sólo para la pregunta de antes de borrar,
// que no pide nada al servidor.
export const RETENCION_DIAS = 30;

export const AVISO_GUARDADA = `Se guarda ${RETENCION_DIAS} días en Ajustes → Playlists borradas.`;
// El 409 con motivo "favoritos" (por ejemplo, desde una pestaña que todavía no sabe cuál es la marcada).
export const AVISO_FAVORITOS = '"Mis favoritos" no se puede borrar ni renombrar';
// Cuánto dura el aviso «Playlist borrada» con su «Deshacer».
export const DESHACER_MS = 6000;

/** ¿Es el 409 de «Mis favoritos»? */
export function esNoFavoritos(err) {
  return err?.status === 409 && err?.body?.motivo === 'favoritos';
}

/** El aviso de un fallo, nunca en silencio. `verbo`: 'borrar', 'restaurar' o 'borrar para siempre'. */
export function avisoDeFallo(err, verbo, nombre) {
  if (esNoFavoritos(err)) return AVISO_FAVORITOS;
  const quien = nombre ? `«${nombre}»` : 'la playlist';
  // 404 en la papelera: ya la restauró otra pestaña o la limpieza ya pasó (quien llama relee la lista).
  if (err?.status === 404 && verbo !== 'borrar') return `${nombre ? quien : 'La playlist'} ya no está en la papelera`;
  const por = err?.status
    ? (err.status === 503 || /busy/i.test(err.message ?? '') ? 'el servidor está ocupado' : 'el servidor respondió con un error')
    : 'no hubo respuesta del servidor';
  return `No se pudo ${verbo} ${quien}: ${por}. Inténtalo de nuevo.`;
}

/** El aviso de un restaurar que salió bien. Con `renombrada` (otra «Mis favoritos» ya estaba viva),
 *  dice con qué nombre volvió. */
export function avisoRestaurada(pl) {
  return pl?.renombrada ? `Se restauró como "${pl.name}"` : `«${pl?.name ?? 'La playlist'}» volvió a Playlists`;
}

// Las fechas del servidor van en UTC con el formato de created_at ('AAAA-MM-DD HH:MM:SS').
function aFecha(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}/.test(s)) return null;
  const d = new Date(`${s.slice(0, 10)}T${s.slice(11, 19)}Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}
/** «9 de diciembre de 2026», en la hora local; '—' si la fecha no se entiende. */
export function fechaLarga(s) {
  const d = aFecha(s);
  return d ? d.toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }) : '—';
}

/** La lista con `pl` en su lugar: el orden de GET /api/playlists (created_at, id). Si ya estaba, la
 *  reemplaza. */
export function enSuLugar(lista, pl) {
  const sin = lista.filter((p) => p.id !== pl.id);
  const clave = (p) => String(p.created_at ?? '');
  const i = sin.findIndex((p) => clave(p) > clave(pl) || (clave(p) === clave(pl) && p.id > pl.id));
  return i < 0 ? [...sin, pl] : [...sin.slice(0, i), pl, ...sin.slice(i)];
}

/** La fila de la lista de Playlists a partir de lo que devuelve restaurar (que no trae la portada ni la
 *  marca): lo que ya se sabía de ella (`antes`, si se borró desde esta vista) más lo nuevo. */
export function filaRestaurada(vuelta, antes) {
  return {
    ...(antes ?? {}),
    id: vuelta.id, name: vuelta.name, emoji: vuelta.emoji, created_at: vuelta.created_at,
    track_count: vuelta.track_count, video_count: vuelta.video_count,
    es_favoritos: vuelta.renombrada ? 0 : (antes?.es_favoritos ?? 0),
  };
}
