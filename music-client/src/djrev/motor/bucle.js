// MODO DJ - la cuenta de un bucle (DJ-TREN-3, bloque 2). PURA (la prueba dj-unit con node); la usan motor.js y cue.js.
//
// Un bucle = { a, b, activo }: la entrada (IN) y la salida (OUT) en segundos de pista, las dos en una muestra ENTERA, asi la vuelta
// dura siempre lo mismo y no se corre nunca. b null = solo se marco IN. Los objetos no se modifican: cada cambio es otro.
//
// LA POSICION SIGUE LINEAL: el motor cuenta como si la pista no volviera (cero, tasa, empujones y tempo no se enteran) y recien
// al mostrarla se ENVUELVE. Por eso el jog, el tempo y los audifonos valen igual adentro.

export const BUCLE_MIN_S = 0.05;   // uno mas corto es un zumbido: OUT no lo cierra

export const enMuestra = (s, fs) => Math.round(s * fs) / fs;
export const gira = (bucle) => !!bucle && bucle.activo && bucle.b !== null;
// La posicion lineal -> la que suena. Antes de la salida es la misma (se puede entrar desde antes de IN).
export function envolver(pos, bucle) {
  if (!gira(bucle) || pos < bucle.b) return pos;
  return bucle.a + ((pos - bucle.a) % (bucle.b - bucle.a));
}
// Lo mismo, en una muestra entera y siempre antes de la salida.
export function envolverMuestra(pos, bucle, fs) {
  const p = enMuestra(envolver(pos, bucle), fs);
  return gira(bucle) && p >= bucle.b ? bucle.a : p;
}
// El jog en pausa: da la vuelta para los dos lados (antes de la entrada = cerca de la salida).
export function darVuelta(pos, bucle) {
  const L = bucle.b - bucle.a;
  return bucle.a + ((((pos - bucle.a) % L) + L) % L);
}
export const adentro = (pos, bucle) => pos >= bucle.a && pos < bucle.b;
