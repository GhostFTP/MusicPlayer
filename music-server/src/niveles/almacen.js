// DÓNDE VIVEN LOS NIVELES: data/niveles/, hermano de data/covers/ y data/thumbs/. Es el volumen
// nombrado `musicplayer-data` (docker-compose.yml), que sobrevive a los deploys. La música no sirve
// para esto: está montada de solo lectura.
//
// EL NOMBRE sale del AUDIO, no del id: la huella `audio_md5` del FLAC (scanner/huella.js), que no
// cambia al mover, renombrar ni retaguear. Así un archivo movido no se recalcula, dos copias de la
// misma grabación comparten sus niveles, y no hace falta guardar nada en la base. Sin huella (un MP3,
// o una fila escaneada antes de la 1.25.0) sale de la ruta, el tamaño y la fecha del archivo.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { open, readFile, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CABECERA, cabeceraValida, VERSION } from './formato.js';

// La misma regla que db/database.js. No se importa de ahí porque ese módulo abre la base para
// escribir y corre las migraciones, y el comando de niveles solo la lee.
export const RUTA_BASE = process.env.MUSIC_DB_PATH
  ?? join(dirname(fileURLToPath(import.meta.url)), '../../data/music.db');
export const CARPETA = join(dirname(RUTA_BASE), 'niveles');
const FALLIDAS = join(CARPETA, 'fallidas.json');

const rutaDe = (clave) => join(CARPETA, `${clave}.v${VERSION}.sniv`);
const sello = (s) => `${s.size}-${Math.floor(s.mtimeMs)}`;

/**
 * La clave de una fila de `tracks` ({ file_path, audio_md5 }), o null si no tiene huella y su
 * archivo no está. La usan el comando y la ruta: tienen que dar lo mismo.
 */
export async function claveDe({ file_path: ruta, audio_md5: md5 }) {
  if (/^[0-9a-f]{32}$/.test(md5 ?? '')) return md5;
  try {
    const s = await stat(ruta);
    return `r-${createHash('sha1').update(`${ruta}\n${sello(s)}`).digest('hex')}`;
  } catch {
    return null;
  }
}

/** El archivo de niveles entero, o null si no hay o no es válido. */
export async function leerNiveles(clave) {
  try {
    const buf = await readFile(rutaDe(clave));
    return cabeceraValida(buf, buf.length) ? buf : null;
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw e;
  }
}

/** ¿Ya están hechos? Mira solo la cabecera y el tamaño. */
export async function hayNiveles(clave) {
  let fd;
  try {
    fd = await open(rutaDe(clave), 'r');
    const cab = Buffer.alloc(CABECERA);
    const { bytesRead } = await fd.read(cab, 0, CABECERA, 0);
    return cabeceraValida(cab.subarray(0, bytesRead), (await fd.stat()).size);
  } catch (e) {
    if (e.code === 'ENOENT') return false;
    throw e;
  } finally {
    await fd?.close();
  }
}

/** Escribe a un temporal y renombra: el servidor nunca ve un archivo a medias. */
function escribirEntero(destino, contenido) {
  mkdirSync(CARPETA, { recursive: true });
  const tmp = `${destino}.${process.pid}.tmp`;
  try {
    writeFileSync(tmp, contenido);
    renameSync(tmp, destino);
  } catch (e) {
    rmSync(tmp, { force: true });
    throw e;
  }
}

export const guardarNiveles = (clave, archivo) => escribirEntero(rutaDe(clave), archivo);

// LAS DAÑADAS (fallidas.json): { [ruta]: { sello, motivo, fecha } }. Solo sirve para no volver a
// intentarlas en cada corrida. El sello es el tamaño y la fecha del archivo y la duración que dice la
// base: si el archivo se reemplaza o se vuelve a escanear con otra duración, se intenta otra vez.
export function leerFallidas() {
  try {
    const f = JSON.parse(readFileSync(FALLIDAS, 'utf8'));
    return new Map(Object.entries(f && typeof f === 'object' ? f : {}));
  } catch {
    return new Map();
  }
}

export const guardarFallidas = (mapa) =>
  escribirEntero(FALLIDAS, `${JSON.stringify(Object.fromEntries(mapa), null, 1)}\n`);

/** El sello de un archivo de música, o null si no está. */
export async function selloDe(ruta) {
  try { return sello(await stat(ruta)); } catch { return null; }
}
