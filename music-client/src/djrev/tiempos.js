import { esFirme, periodo, tiempoEn } from './rejilla.js';

// MODO DJ - bucles y saltos medidos en tiempos (rebanada 7, 7a). PURO (lo prueba dj-unit con node): dice donde; lo hace el deck
// (motor.js: fijarBucle y saltar). Piden una rejilla firme: sin ella un «4» no caeria en el ritmo.

export const BUCLES_T = Object.freeze([0.25, 0.5, 1, 2, 4, 8, 16, 32]);
export const SALTOS_T = Object.freeze([-1, 1, -2, 2, -4, 4, -8, 8]);   // en pares: atras y adelante
const CASI = 0.02;   // de tiempo: con el bucle de este largo ya puesto, «es el mismo»

// El bucle de `n` tiempos desde `pos`: entra en el tiempo mas cercano (los de menos de un tiempo, en la fraccion mas cercana), asi un
// toque apenas tarde o apenas antes cae igual. Con uno ya girando se conserva su entrada y solo cambia el largo.
// -> { a, b } en segundos, o { error: 'calculando' | 'sinRejilla' | 'final' }.
export function bucleDe({ rejilla, pos, n, duracion, bucle = null }) {
  if (!rejilla) return { error: 'calculando' };
  if (!esFirme(rejilla)) return { error: 'sinRejilla' };
  const p = periodo(rejilla), paso = Math.min(1, n);
  let a = bucle?.activo && bucle.b !== null ? bucle.a : rejilla.uno + Math.round(tiempoEn(rejilla, pos) / paso) * paso * p;
  if (a < 0) a += Math.ceil(-a / (paso * p)) * paso * p;
  const b = a + n * p;
  return b > duracion ? { error: 'final' } : { a, b };
}
// Cual de BUCLES_T esta girando (-1 = ninguno, o uno hecho a mano de otro largo).
export function cualGira({ rejilla, bucle }) {
  if (!esFirme(rejilla) || !bucle?.activo || bucle.b === null) return -1;
  const n = (bucle.b - bucle.a) / periodo(rejilla);
  return BUCLES_T.findIndex((x) => Math.abs(x - n) <= CASI * Math.min(1, x));
}
// Un salto de `n` tiempos (negativo = atras), en segundos. -> { ds } o { error }.
export function saltoDe({ rejilla, n }) {
  if (!rejilla) return { error: 'calculando' };
  return esFirme(rejilla) ? { ds: n * periodo(rejilla) } : { error: 'sinRejilla' };
}

export const textoSalto = (n) => (n < 0 ? `◀ ${-n}` : `${n} ▶`);
export const textoTiempos = (n) => (n === 0.25 ? '1/4' : n === 0.5 ? '1/2' : String(n));
export const textoErrorTiempos = (error, lado) => ({
  calculando: `Todavía se está calculando el BPM del deck ${lado}. Prueba en un momento.`,
  sinRejilla: `El ritmo del deck ${lado} no es claro. Toca su BPM y corrígelo para usar bucles y saltos por tiempos.`,
  final: 'Ese bucle no cabe antes del final de la canción.',
  salto: 'Ese salto se sale de la canción.',
})[error];
