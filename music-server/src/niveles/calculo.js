// LOS NIVELES DE UNA CANCIÓN, el cálculo (puro: sin archivos, sin ffmpeg, sin base).
//
// Entra PCM estéreo de 32 bits flotante a 44 100 Hz, en pedazos de cualquier tamaño; sale un
// cuadro cada 1/20 de segundo con el volumen de cada canal y doce barras. Es para DIBUJAR
// (agujas y barras en la app), no para medir audio: por eso caben en 8 bytes.
//
// LOS NÚMEROS, y por qué:
//   · 2205 muestras por cuadro = 44 100 / 20 exacto: el cuadro n empieza en el segundo n/20, sin
//     deriva aunque la canción dure una hora.
//   · Volumen = RMS del cuadro entero, en dBFS (un seno a tope da −3).
//   · Barras = energía de cada banda en una ventana de Hann de 2048 muestras, centrada en el cuadro.
//     Se SUMA la energía de la banda (no se promedia): con bandas del mismo ancho en octavas, eso
//     compensa que la música tenga menos energía arriba.
//   · Una sola FFT compleja por cuadro: L va en la parte real y R en la imaginaria. La energía de
//     los dos canales sale de |Z[k]|² + |Z[N−k]|², sin mezclarlos antes: una mezcla a mono
//     cancelaría lo que va en contrafase.

export const TASA = 44_100;
export const CPS = 20;                     // cuadros por segundo
export const MUESTRAS = TASA / CPS;        // 2205
export const BANDAS = 12;
export const VOLUMEN_DB = { min: -60, max: 0 };   // 0..255
export const BARRA_DB = { min: -57, max: -9 };    // 0..15, de a 3,2 dB

const N = 2048;
const DESDE_HZ = 40;
const HASTA_HZ = 16_000;

/** Los 13 bordes de las 12 bandas, en Hz: de 40 a 16 000, todas del mismo ancho en octavas. */
export const BORDES_HZ = Array.from({ length: BANDAS + 1 },
  (_, i) => DESDE_HZ * (HASTA_HZ / DESDE_HZ) ** (i / BANDAS));

/** Las casillas de la FFT de cada banda: [primera, última], sin huecos ni repetidas. */
const CASILLAS = BORDES_HZ.slice(0, BANDAS).map((_, i) => [
  Math.ceil((BORDES_HZ[i] * N) / TASA),
  Math.ceil((BORDES_HZ[i + 1] * N) / TASA) - 1,
]);

const HANN = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
const COS = Float64Array.from({ length: N / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / N));
const SEN = Float64Array.from({ length: N / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / N));
const INVERTIDO = (() => {
  const bits = Math.log2(N);
  return Uint16Array.from({ length: N }, (_, i) => {
    let r = 0;
    for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b);
    return r;
  });
})();
// De |Z|² a energía media: 2 (el espejo) / (N² · 3/8, la energía de Hann) / 4 (los dos canales).
const ESCALA = 2 / (N * N * 0.375) / 4;

/** FFT radix 2 en el sitio. `re` e `im` ya vienen en orden invertido. */
function fft(re, im) {
  for (let largo = 2; largo <= N; largo *= 2) {
    const medio = largo / 2;
    const salto = N / largo;
    for (let i = 0; i < N; i += largo) {
      for (let j = 0, k = 0; j < medio; j++, k += salto) {
        const a = i + j;
        const b = a + medio;
        const xr = re[b] * COS[k] - im[b] * SEN[k];
        const xi = re[b] * SEN[k] + im[b] * COS[k];
        re[b] = re[a] - xr;
        im[b] = im[a] - xi;
        re[a] += xr;
        im[a] += xi;
      }
    }
  }
}

/** Energía media → entero de 0 a `tope`, lineal en dB entre `min` y `max`. El silencio es 0. */
function aEntero(energia, { min, max }, tope) {
  if (!(energia > 0)) return 0;
  const db = 10 * Math.log10(energia);
  return Math.max(0, Math.min(tope, Math.round(((db - min) / (max - min)) * tope)));
}

/**
 * Un acumulador: `agregar(Buffer)` cuantas veces haga falta y `terminar()` una vez, que devuelve
 * { cuadros, muestras, datos } — `datos` son los 8 bytes de cada cuadro (el orden, en formato.js).
 * El último cuadro, si queda incompleto, se completa con silencio.
 */
export function crearAcumulador() {
  const izq = new Float64Array(MUESTRAS);
  const der = new Float64Array(MUESTRAS);
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  const barras = new Uint8Array(BANDAS);
  const corrido = Math.floor((MUESTRAS - N) / 2);
  let datos = Buffer.alloc(8 * CPS * 300);   // cinco minutos; crece si hace falta
  let resto = Buffer.alloc(0);               // un pedazo puede cortar una muestra por la mitad
  let llenas = 0;
  let cuadros = 0;
  let muestras = 0;

  function cerrarCuadro() {
    let eIzq = 0;
    let eDer = 0;
    for (let i = 0; i < MUESTRAS; i++) {
      eIzq += izq[i] * izq[i];
      eDer += der[i] * der[i];
    }
    for (let i = 0; i < N; i++) {
      const destino = INVERTIDO[i];
      re[destino] = izq[i + corrido] * HANN[i];
      im[destino] = der[i + corrido] * HANN[i];
    }
    fft(re, im);
    for (let b = 0; b < BANDAS; b++) {
      let e = 0;
      for (let k = CASILLAS[b][0]; k <= CASILLAS[b][1]; k++) {
        e += re[k] * re[k] + im[k] * im[k] + re[N - k] * re[N - k] + im[N - k] * im[N - k];
      }
      barras[b] = aEntero(e * ESCALA, BARRA_DB, 15);
    }
    const en = cuadros * 8;
    if (en + 8 > datos.length) datos = Buffer.concat([datos, Buffer.alloc(datos.length)]);
    datos[en] = aEntero(eIzq / MUESTRAS, VOLUMEN_DB, 255);
    datos[en + 1] = aEntero(eDer / MUESTRAS, VOLUMEN_DB, 255);
    for (let b = 0; b < BANDAS; b += 2) datos[en + 2 + b / 2] = (barras[b] << 4) | barras[b + 1];
    cuadros++;
    llenas = 0;
  }

  return {
    agregar(pedazo) {
      const buf = resto.length ? Buffer.concat([resto, pedazo]) : pedazo;
      const enteras = Math.floor(buf.length / 8);
      const vista = new DataView(buf.buffer, buf.byteOffset, buf.length);
      for (let i = 0, p = 0; i < enteras; i++, p += 8) {
        izq[llenas] = vista.getFloat32(p, true);
        der[llenas] = vista.getFloat32(p + 4, true);
        if (++llenas === MUESTRAS) cerrarCuadro();
      }
      muestras += enteras;
      resto = Buffer.from(buf.subarray(enteras * 8));
    },
    terminar() {
      if (llenas > 0) {
        izq.fill(0, llenas);
        der.fill(0, llenas);
        cerrarCuadro();
      }
      return { cuadros, muestras, datos: Buffer.from(datos.subarray(0, cuadros * 8)) };
    },
  };
}
