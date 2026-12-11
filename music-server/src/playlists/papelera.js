// PAPELERA DE PLAYLISTS. Borrar una playlist ya no la borra: le pone `deleted_at` y queda en la
// papelera de su dueño RETENCION_DIAS días; desde ahí se restaura o se borra para siempre. Pasado
// ese plazo, la limpieza de acá la borra de verdad, con su cascada (playlist_tracks y
// playlist_videos, por las FK con ON DELETE CASCADE de db/database.js).
//
// ⚠️ UNA PLAYLIST EN LA PAPELERA NO EXISTE PARA NADIE MÁS: toda lectura de una playlist por id pasa
// por `playlistViva` y toda lista filtra `deleted_at IS NULL` (api/playlists.js y el conteo del
// panel de admin en users/service.js). Una lectura nueva que no lo haga resucita las borradas.
//
// «Mis favoritos» la marca el servidor con `es_favoritos = 1` (como mucho UNA viva por cuenta: lo
// asegura un índice único parcial en db/database.js). No se puede borrar ni renombrar; el emoji sí.
import db from '../db/database.js';
import { contarBusy, esBusy } from '../estado/contadores.js';

export const RETENCION_DIAS = 30;

// El nombre se compara RECORTADO, igual que lo eligen la web (utils/favorites.js) y la app iOS
// (lib/playlists/favoritos.ts): así los tres señalan la misma playlist.
export const NOMBRE_FAVORITOS = 'Mis favoritos';
export const NOMBRE_RESTAURADA = 'Mis favoritos (restaurada)';
export const esNombreFavoritos = (nombre) => typeof nombre === 'string' && nombre.trim() === NOMBRE_FAVORITOS;

// La playlist VIVA (no en la papelera) de esa cuenta, o undefined. Es la ÚNICA forma de leer una
// playlist por id: quien la pide sin ser el dueño, o la pide estando en la papelera, recibe lo
// mismo que si no existiera (404).
export function playlistViva(id, userId) {
  return db.prepare('SELECT * FROM playlists WHERE id = ? AND user_id = ? AND deleted_at IS NULL').get(id, userId);
}

// ---- LIMPIEZA ----
//
// Diaria a las 04:15 de la Ciudad de México y una vez al arrancar (+60 s, para no competir con el
// arranque). Borra en TANDAS de 50 y entre una y otra suelta el event loop (setImmediate): node:sqlite
// es síncrono y borrar cientos de playlists con sus canciones de una sola vez detendría la música de
// todos mientras dura. Cada tanda es UNA transacción (un solo commit con su fsync, no cincuenta).
//
// Si la base está ocupada (el escáner tiene el lock), lo ya borrado queda borrado, la tanda en curso
// se deshace entera y se reintenta en 5 minutos. No hay busy_timeout que espere: bloquearía el proceso.
const TANDA = 50;
const AL_ARRANCAR_MS = 60_000;
const REINTENTO_OCUPADA_MS = 5 * 60_000;
const HORA_LIMPIEZA = { h: 4, m: 15 };
// México no tiene horario de verano desde 2022: la hora de la zona es fija (UTC-6). Igual se calcula
// con la zona y no con el desfase, por si eso vuelve a cambiar.
const ZONA_LIMPIEZA = 'America/Mexico_City';

// Una tanda: hasta TANDA playlists vencidas, las más viejas primero. Devuelve cuántas borró. LANZA
// el SQLITE_BUSY con la transacción ya deshecha.
export function purgarTanda() {
  const ids = db.prepare(`
    SELECT id FROM playlists
    WHERE deleted_at IS NOT NULL AND deleted_at <= datetime('now', ?)
    ORDER BY deleted_at, id
    LIMIT ?
  `).all(`-${RETENCION_DIAS} days`, TANDA).map((r) => r.id);
  if (!ids.length) return 0;

  const borrar = db.prepare('DELETE FROM playlists WHERE id = ? AND deleted_at IS NOT NULL');
  // A mano: node:sqlite no tiene db.transaction(). Si falla el BEGIN no hay nada que deshacer; si
  // falla un DELETE o el COMMIT se deshace la tanda entera, y el ROLLBACK va en su propio try para
  // que un segundo error no tape al primero. (La conexión es UNA para todo el servidor: una
  // transacción que quedara abierta bloquearía las escrituras de todos.)
  let abierta = false;
  try {
    db.exec('BEGIN');
    abierta = true;
    for (const id of ids) borrar.run(id);
    db.exec('COMMIT');
    abierta = false;
  } catch (e) {
    if (abierta) {
      try { db.exec('ROLLBACK'); }
      catch (e2) { console.error('[papelera] limpieza: el ROLLBACK también falló:', e2); }
    }
    throw e;
  }
  return ids.length;
}

let corriendo = false;

// Corre tandas hasta vaciar lo vencido. → { borradas, ocupada }. Otro error que no sea de base
// ocupada sale tal cual: quien la llama lo deja en el log.
export async function limpiarPapelera() {
  if (corriendo) return { borradas: 0, ocupada: false };
  corriendo = true;
  let borradas = 0;
  try {
    for (;;) {
      const n = purgarTanda();
      borradas += n;
      if (n < TANDA) break;
      await new Promise((r) => setImmediate(r));
    }
    return { borradas, ocupada: false };
  } catch (e) {
    if (!esBusy(e)) throw e;
    contarBusy(e);
    return { borradas, ocupada: true };
  } finally {
    corriendo = false;
    // Solo el número: nunca nombres ni cuentas.
    if (borradas) console.log(`[papelera] limpieza: ${borradas} playlist(s) de más de ${RETENCION_DIAS} días borrada(s) para siempre.`);
  }
}

// Milisegundos desde `ahora` hasta la próxima h:m en esa zona (siempre > 0: si es justo esa hora,
// la de mañana).
export function msHastaLas(h, m, zona, ahora = new Date()) {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: zona, hourCycle: 'h23', hour: 'numeric', minute: 'numeric', second: 'numeric',
    }).formatToParts(ahora).map((p) => [p.type, p.value]),
  );
  const ahoraS = Number(partes.hour) * 3600 + Number(partes.minute) * 60 + Number(partes.second);
  let faltaS = h * 3600 + m * 60 - ahoraS;
  if (faltaS <= 0) faltaS += 86_400;
  return faltaS * 1000 - ahora.getMilliseconds();
}

function programar(ms, fn) {
  const t = setTimeout(fn, ms);
  t.unref?.();   // un timer de limpieza no mantiene vivo el proceso
}

async function ejecutar() {
  let r = null;
  try {
    r = await limpiarPapelera();
  } catch (e) {
    console.error('[papelera] la limpieza falló:', e);
  }
  if (r?.ocupada) {
    console.warn('[papelera] limpieza: base ocupada, se reintenta en 5 minutos.');
    programar(REINTENTO_OCUPADA_MS, ejecutar);
  }
}

// La llama server.js una vez, al escuchar.
export function iniciarLimpiezaPapelera() {
  programar(AL_ARRANCAR_MS, ejecutar);
  const diaria = () => programar(
    msHastaLas(HORA_LIMPIEZA.h, HORA_LIMPIEZA.m, ZONA_LIMPIEZA),
    async () => { await ejecutar(); diaria(); },
  );
  diaria();
}
