// EL ARCHIVO DE NIVELES, versión 1. Es lo que se guarda en disco y lo que manda
// GET /api/tracks/:id/niveles, byte por byte.
//
//   byte    qué
//   0–3     "SNIV" en ASCII
//   4       versión del formato: 1
//   5       cuadros por segundo: 20
//   6       cuántas barras: 12
//   7       bytes por cuadro: 8
//   8–11    cuántos cuadros (entero sin signo, little-endian)
//   12–15   reservado, en 0
//   16–…    los cuadros, uno detrás de otro
//
// El cuadro n cubre desde el segundo n/20 hasta (n+1)/20. Cada uno:
//   0       volumen izquierdo, 0–255: dB = −60 + v · 60/255 (0 = −60 dBFS o menos)
//   1       volumen derecho, igual
//   2–7     las 12 barras, de graves a agudos, 4 bits cada una; la primera de cada par en los bits
//           altos. 0–15: dB = −57 + v · 48/15 (0 = −57 dBFS o menos)
//
// Las bandas van de 40 a 16 000 Hz, todas del mismo ancho en octavas: el borde i es 40 · 400^(i/12).
//
// QUIEN LO LEE: si los 4 primeros bytes no son "SNIV", si la versión no es una que conozca o si el
// largo no es 16 + cuadros · bytesPorCuadro, es como si la canción no tuviera niveles.
// QUIEN LO CAMBIE: cualquier cambio de significado sube VERSION. La versión va también en el nombre
// del archivo (almacen.js), así que subirla hace que el comando los vuelva a calcular todos.
import { BANDAS, CPS } from './calculo.js';

export const VERSION = 1;
export const CABECERA = 16;
export const BYTES_CUADRO = 2 + BANDAS / 2;
const FIRMA = 'SNIV';

/** Los 8 bytes por cuadro de calculo.js, con su cabecera. */
export function empacar(datos) {
  if (datos.length === 0 || datos.length % BYTES_CUADRO !== 0) throw new Error(`datos de ${datos.length} bytes`);
  const cab = Buffer.alloc(CABECERA);
  cab.write(FIRMA, 0, 'latin1');
  cab[4] = VERSION;
  cab[5] = CPS;
  cab[6] = BANDAS;
  cab[7] = BYTES_CUADRO;
  cab.writeUInt32LE(datos.length / BYTES_CUADRO, 8);
  return Buffer.concat([cab, datos]);
}

/** ¿Esta cabecera es de esta versión y le corresponde un archivo de `largo` bytes? */
export function cabeceraValida(buf, largo) {
  return buf.length >= CABECERA
    && buf.toString('latin1', 0, 4) === FIRMA
    && buf[4] === VERSION && buf[5] === CPS && buf[6] === BANDAS && buf[7] === BYTES_CUADRO
    && buf.readUInt32LE(8) > 0
    && largo === CABECERA + buf.readUInt32LE(8) * BYTES_CUADRO;
}
