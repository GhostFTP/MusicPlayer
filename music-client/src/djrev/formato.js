// DJRev / formato de tiempos y frecuencias para la consola (DJ-V2 0c2: salen de dj/DjPage.jsx tal cual).

export function mmss(seg) {
  if (!Number.isFinite(seg) || seg < 0) return '0:00';
  const s = Math.floor(seg);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
export const khz = (hz) => `${String(Math.round(hz / 100) / 10).replace('.', ',')} kHz`;
