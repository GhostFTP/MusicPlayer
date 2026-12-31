// MODO DJ - la rejilla de una pista y sus correcciones (rebanada 6, 6b). PURO: sin imports, sin DOM y sin reloj (lo prueba dj-unit con
// node). La automatica sale de motor/ritmo.js; la usan las rayas de la onda, el BPM de la pantalla y (en 6c) SYNC.
//
// Una rejilla = { bpm, uno, firme }: tempo a la velocidad original, un «1» de compas en segundos de pista (los demas salen de el, cada
// 4 tiempos, para los dos lados) y si vale para dibujarla. Los objetos no se modifican: cada correccion es otra.
//   · La automatica no sabe cual es el 1: pone el primer tiempo de la pista.
//   · Una corregida es de la PISTA, como los pads: se guarda con el almacen bajo 'ritmo:<clave>' y manda sobre la automatica en los dos
//     decks y en otra sesion. «Automatico» la borra.

export const TIEMPOS_COMPAS = 4;
export const BPM_TOPE_MIN = 40, BPM_TOPE_MAX = 240;
export const PASO_REJILLA_S = 0.01;
export const TOQUES_MIN = 4;
const FUERA_TOQUE = 0.2;   // de un tiempo
export const PAUSA_TOQUES_MS = 1800;   // sin tocar este rato: se termino de marcar el ritmo
const VERSION = 1;
export const claveRitmo = (clave) => `ritmo:${clave}`;

const finito = (x) => typeof x === 'number' && Number.isFinite(x);
const esBpm = (b) => finito(b) && b >= BPM_TOPE_MIN && b <= BPM_TOPE_MAX;
const crear = (bpm, uno, firme) => Object.freeze({ bpm, uno, firme });
export const SIN_REJILLA = crear(null, null, false);

export const esFirme = (r) => !!r && r.firme && esBpm(r.bpm);
// El resultado de analizarRitmo -> una rejilla.
export const deAnalisis = (r) => (r && esBpm(r.bpm) && finito(r.primero) ? crear(r.bpm, r.primero, r.firme === true) : SIN_REJILLA);

export const periodo = (r) => 60 / r.bpm;
// El numero de tiempo (con decimales) en `s`: 0 = el 1 de referencia; multiplo de 4 = un 1.
export const tiempoEn = (r, s) => (s - r.uno) / periodo(r);

// Las correcciones: devuelven la rejilla nueva, o null si no se puede.
export const porDos = (r) => (esBpm(r.bpm * 2) && r.bpm ? crear(r.bpm * 2, r.uno, r.firme) : null);
export const entreDos = (r) => (r.bpm && esBpm(r.bpm / 2) ? crear(r.bpm / 2, r.uno, r.firme) : null);
export const correr = (r, ds) => (r.firme && finito(ds) ? crear(r.bpm, r.uno + ds, true) : null);
// El 1 va aca. Con la rejilla a la vista es el tiempo mas cercano (no la mueve); sin ella, la posicion exacta, y desde ahi se dibuja.
export function unoAqui(r, s) {
  if (!r.bpm || !finito(s)) return null;
  return crear(r.bpm, r.firme ? r.uno + Math.round(tiempoEn(r, s)) * periodo(r) : s, true);
}
// Las posiciones de pista de unos toques seguidos -> el tempo y un tiempo: la recta que mejor pasa por ellas (minimos cuadrados). null con
// menos de TOQUES_MIN, si no van siempre hacia adelante, si alguno cae lejos de la recta (un golpe salteado, un salto en la pista) o si el
// tempo no es razonable.
export function deToques(ps) {
  const n = ps.length;
  if (n < TOQUES_MIN || !ps.every((p, i) => finito(p) && (i === 0 || p > ps[i - 1]))) return null;
  const mi = (n - 1) / 2, mp = ps.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0;
  ps.forEach((p, i) => { sxy += (i - mi) * (p - mp); sxx += (i - mi) ** 2; });
  const paso = sxy / sxx, bpm = 60 / paso, parejos = ps.every((p, i) => Math.abs(p - mp - (i - mi) * paso) <= FUERA_TOQUE * paso);
  return esBpm(bpm) && parejos ? crear(bpm, mp - mi * paso, true) : null;
}

// Los toques, afinados para toda la pista: `analizar({ bpm, tiempo })` = analizarRitmo con `cerca`. Si a ese tempo no hay rejilla se prueba al
// doble y se parte (quien toca la mitad de los golpes). Si tampoco es firme pero el ritmo se nota (FUERZA_MIN), el tempo es el del analisis
// (el de unos toques se corre a lo largo de la pista) y el lugar, el de los toques. Si no, valen los toques. El 1 es el primer toque.
// FUERZA_MIN, medida en 6 canciones sin rejilla firme (30 dic 2026): cerca de su tempo 0,06 a 0,13 (y una de 0,02); lejos, 0,03 o menos.
const FUERZA_MIN = 0.05;
export async function afinar(base, analizar) {
  let tempo = null;
  for (const n of [1, 2]) {
    const a = await analizar({ bpm: base.bpm * n, tiempo: base.uno }), r = deAnalisis(a);
    if (r.firme) { const u = unoAqui(r, base.uno); return esBpm(u.bpm / n) ? crear(u.bpm / n, u.uno, true) : base; }
    if (tempo === null && r.bpm && a.fuerza >= FUERZA_MIN) tempo = r.bpm / n;
  }
  return !esBpm(tempo) ? base : crear(tempo, base.uno, true);
}

// texto guardado (string o null) -> una rejilla o null. Nunca lanza.
export function leerRejilla(texto) {
  let o = null;
  try { o = JSON.parse(texto); } catch { return null; }
  return o?.v === VERSION && esBpm(o.bpm) && finito(o.uno) ? crear(o.bpm, o.uno, o.firme === true) : null;
}
export function crearRejillas(almacen) {
  const vistas = new Map();   // clave de pista -> la corregida, o null
  const esClave = (c) => typeof c === 'string' && c !== '';
  const de = (clave) => {
    if (!esClave(clave)) return null;
    if (!vistas.has(clave)) vistas.set(clave, leerRejilla(almacen.leer(claveRitmo(clave))));
    return vistas.get(clave);
  };
  return {
    de,
    // Un almacen que no escribe no rompe nada: vale en esta sesion.
    guardar(clave, r) {
      if (!esClave(clave) || !r || !esBpm(r.bpm)) return false;
      vistas.set(clave, r);
      almacen.escribir(claveRitmo(clave), JSON.stringify({ v: VERSION, bpm: r.bpm, uno: r.uno, firme: r.firme }));
      return true;
    },
    borrar(clave) {
      if (!de(clave)) return false;
      vistas.set(clave, null);
      almacen.borrar(claveRitmo(clave));
      return true;
    },
  };
}

// Lo que dice la pantalla. `r`: la rejilla (null = todavia se calcula), `tasa`: la velocidad del deck y `pct`, su texto.
const coma = (x) => (Math.round(x * 10) / 10).toFixed(1).replace('.', ',');
export function textosBpm({ cargado, r, tasa = 1, corregida = false, pct = '' }) {
  if (!cargado) return { numero: '–', nota: 'BPM' };
  if (!r) return { numero: '…', nota: 'calculando' };
  if (!r.bpm) return { numero: '?', nota: 'sin ritmo' };
  const numero = `${r.firme ? '' : '≈'}${coma(r.bpm * tasa)}`;
  return { numero, nota: !r.firme ? 'sin rejilla' : tasa !== 1 ? `${coma(r.bpm)} · ${pct}` : corregida ? 'corregido' : 'BPM' };
}
