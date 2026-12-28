// Los niveles, lo puro: el cálculo (src/niveles/calculo.js) y el formato (src/niveles/formato.js),
// con señales de las que se sabe la respuesta. Sin ffmpeg, sin base y sin archivos.
//   npm run test:niveles
import { BANDAS, BARRA_DB, BORDES_HZ, CPS, crearAcumulador, MUESTRAS, TASA } from '../src/niveles/calculo.js';
import { BYTES_CUADRO, CABECERA, cabeceraValida, empacar } from '../src/niveles/formato.js';

let pass = 0;
let fail = 0;
function check(ok, label, detalle = '') {
  if (ok) { pass++; console.log(`  ok    ${label}`); }
  else { fail++; console.log(`  FALLA ${label}${detalle !== '' ? `  → ${detalle}` : ''}`); }
}

/** PCM estéreo f32le de `seg` segundos; `f(t)` devuelve [izquierda, derecha]. */
function pcm(seg, f) {
  const n = Math.round(seg * TASA);
  const b = Buffer.alloc(n * 8);
  for (let i = 0; i < n; i++) {
    const [l, r] = f(i / TASA);
    b.writeFloatLE(l, i * 8);
    b.writeFloatLE(r, i * 8 + 4);
  }
  return b;
}
const seno = (hz, amp = 1) => (t) => amp * Math.sin(2 * Math.PI * hz * t);
function calcular(buf, corte = buf.length) {
  const a = crearAcumulador();
  for (let i = 0; i < buf.length; i += corte) a.agregar(buf.subarray(i, i + corte));
  return a.terminar();
}
const cuadro = (r, n) => {
  const d = r.datos.subarray(n * 8, n * 8 + 8);
  return { l: d[0], r: d[1], barras: [...d.subarray(2)].flatMap((x) => [x >> 4, x & 15]) };
};
const cerca = (a, b, m = 1) => Math.abs(a - b) <= m;

console.log('[cálculo]');
{
  const r = calcular(pcm(2, () => [0, 0]));
  check(r.cuadros === 2 * CPS && r.datos.every((x) => x === 0), 'silencio: 40 cuadros en 2 s, todo en cero', r.cuadros);
}
{
  const s = seno(1000);
  const c = cuadro(calcular(pcm(1, (t) => [s(t), 0])), 5);
  // Un seno a tope son −3,01 dBFS: (60 − 3,01) / 60 · 255 = 242.
  check(cerca(c.l, 242), 'un seno a tope da −3 dBFS en su canal', c.l);
  check(c.r === 0, 'y el otro canal queda en cero', c.r);
}
{
  const s = seno(1000, 0.1);
  const c = cuadro(calcular(pcm(1, (t) => [s(t), s(t)])), 5);
  check(cerca(c.l, 157) && c.l === c.r, '20 dB menos son 85 pasos menos, igual en los dos', `${c.l} ${c.r}`);
}
{
  let bien = true;
  const malas = [];
  for (let b = 0; b < BANDAS; b++) {
    const hz = Math.sqrt(BORDES_HZ[b] * BORDES_HZ[b + 1]);
    const s = seno(hz, 0.5);
    const { barras } = cuadro(calcular(pcm(0.5, (t) => [s(t), s(t)])), 4);
    const max = Math.max(...barras);
    if (barras[b] !== max || barras.some((v, i) => Math.abs(i - b) > 1 && v > max - 6)) { bien = false; malas.push(`${hz.toFixed(0)} Hz → ${barras}`); }
  }
  check(bien, 'un tono en el centro de cada banda prende esa barra y no las lejanas', malas.join(' | '));
}
{
  const s = seno(1000, 0.5);
  const igual = cuadro(calcular(pcm(0.5, (t) => [s(t), s(t)])), 4).barras;
  const contra = cuadro(calcular(pcm(0.5, (t) => [s(t), -s(t)])), 4).barras;
  check(igual.join() === contra.join(), 'en contrafase las barras no se cancelan', `${igual} / ${contra}`);
  // −6 dB de amplitud y −3 del seno: −9,03 dBFS, el tope de la escala.
  check(Math.max(...igual) === 15 && BARRA_DB.max === -9, 'la energía de la barra es la del tono', Math.max(...igual));
}
{
  // Empieza a sonar justo en el segundo 1: el cuadro 19 está callado y el 20 no.
  const s = seno(500);
  const r = calcular(pcm(2, (t) => (t < 1 ? [0, 0] : [s(t), s(t)])));
  check(cuadro(r, 19).l === 0 && cuadro(r, 20).l > 235, 'el cuadro n empieza en el segundo n/20', `${cuadro(r, 19).l} ${cuadro(r, 20).l}`);
}
{
  let x = 7;
  const azar = () => ((x = (x * 16807) % 2147483647) / 2147483647) - 0.5;
  const buf = pcm(1.23, () => [azar(), azar() / 3]);
  const uno = calcular(buf);
  check([1021, 4096, 65536].every((c) => calcular(buf, c).datos.equals(uno.datos)), 'da lo mismo en pedazos de cualquier tamaño, también cortando una muestra');
  check(uno.cuadros === 25 && uno.muestras === Math.round(1.23 * TASA), 'el último cuadro incompleto cuenta', `${uno.cuadros} ${uno.muestras}`);
}
{
  const largo = Buffer.alloc(MUESTRAS * 8 * CPS * 60);
  const a = crearAcumulador();
  for (let m = 0; m < 6; m++) a.agregar(largo);
  check(a.terminar().cuadros === 6 * 60 * CPS, 'una canción de más de cinco minutos crece sin perder cuadros');
}
{
  const r = calcular(pcm(0.2, () => [NaN, Infinity]));
  check(r.datos.length === 4 * 8, 'un PCM con NaN o infinito no lanza');
}

console.log('[formato]');
{
  const datos = calcular(pcm(1, (t) => [seno(300)(t), 0])).datos;
  const f = empacar(datos);
  check(f.length === CABECERA + CPS * BYTES_CUADRO && f.length === 176, 'un segundo son 16 + 160 bytes', f.length);
  check(f.subarray(0, 8).equals(Buffer.from([0x53, 0x4e, 0x49, 0x56, 1, 20, 12, 8])), 'la cabecera: SNIV, versión 1, 20 por segundo, 12 barras, 8 bytes', f.subarray(0, 8).toString('hex'));
  check(f.readUInt32LE(8) === 20 && f.readUInt32LE(12) === 0 && f.subarray(16).equals(datos), 'la cuenta de cuadros, el reservado y los datos');
  check(cabeceraValida(f, f.length), 'el archivo entero es válido');
  check(!cabeceraValida(f, f.length - 1) && !cabeceraValida(f, f.length + 8), 'cortado o con sobra, no');
  const otra = Buffer.from(f); otra[4] = 2;
  check(!cabeceraValida(otra, otra.length), 'de otra versión, no');
  check(!cabeceraValida(Buffer.from('<!DOCTYPE html><html>'), 21) && !cabeceraValida(Buffer.alloc(0), 0), 'una página HTML o un archivo vacío, no');
  let lanzo = 0;
  for (const malo of [Buffer.alloc(0), Buffer.alloc(9)]) try { empacar(malo); } catch { lanzo++; }
  check(lanzo === 2, 'no empaca datos vacíos ni a medias');
}

console.log(`\ntest-niveles: ${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
