// MODO DJ · el tempo de un deck (DJ-TREN-2, bloque 3). PURO: sin imports, sin DOM y sin audio (lo prueba dj-unit con node). Lo usan el
// motor (la velocidad de las fuentes) y la consola (el fader y su texto).
//
// El fader va de 0 a 1: 0,5 es la velocidad de la pista, 1 lo mas rapido y 0 lo mas lento del rango (6, 10 o 16 %). En el centro
// hay una zona muerta chica que da 0 EXACTO: solo a velocidad 1 el navegador no interpola (con cualquier otra pierde agudos:
// medido, -1,5 dB a 10 kHz y -3,9 a 16 kHz, igual con 2 % que con 16 %). Sin key-lock: el tono cambia con la velocidad.

export const RANGOS_TEMPO = Object.freeze([6, 10, 16]);   // en %
export const TEMPO_INICIAL = Object.freeze({ pos: 0.5, rango: 10 });
const ZONA_MUERTA = 0.01;   // de la media carrera

// Posicion del fader y rango → velocidad (1 = la de la pista). Continua al salir de la zona muerta.
export function tasaTempo(pos, rango) {
  const d = Math.min(1, Math.max(0, pos)) * 2 - 1, m = Math.abs(d);
  if (m <= ZONA_MUERTA) return 1;
  return 1 + (Math.sign(d) * ((m - ZONA_MUERTA) / (1 - ZONA_MUERTA)) * rango) / 100;
}
// Al reves: la posicion que da esa velocidad con ese rango, o null si no alcanza. Tan cerca de 1 que no se nota (3 ms por minuto): el centro.
export function posTempo(tasa, rango) {
  const y = ((tasa - 1) * 100) / rango, x = Math.min(1, Math.max(-1, y));
  if (!(Math.abs(y - x) < 1e-9)) return null;
  return Math.abs(tasa - 1) < 0.00005 ? 0.5 : (1 + Math.sign(x) * (Math.abs(x) * (1 - ZONA_MUERTA) + ZONA_MUERTA)) / 2;
}
export const siguienteRango = (rango) => RANGOS_TEMPO[(RANGOS_TEMPO.indexOf(rango) + 1) % RANGOS_TEMPO.length];
// 1.0213 → «+2,1 %»; 1 → «0,0 %».
export function textoTempo(tasa) {
  const v = Math.round((tasa - 1) * 1000) / 10;
  return `${v > 0 ? '+' : v < 0 ? '\u2212' : ''}${Math.abs(v).toFixed(1).replace('.', ',')} %`;
}
