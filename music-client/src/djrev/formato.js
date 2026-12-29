// DJRev / formato de tiempos y frecuencias para la consola (DJ-V2 0c2: salen de dj/DjPage.jsx tal cual).

export function mmss(seg) {
  if (!Number.isFinite(seg) || seg < 0) return '0:00';
  const s = Math.floor(seg);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
export const khz = (hz) => `${String(Math.round(hz / 100) / 10).replace('.', ',')} kHz`;
// Un número con dos decimales, coma decimal y signo menos tipográfico (los valores de la Mezcla y el volumen del cue).
// Vivía en ControlDj.jsx (que lo sigue exportando); desde 1a T4a está acá para que perilla.js, que es puro, lo use.
export const num = (v) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(2).replace('.', ',')}`;
