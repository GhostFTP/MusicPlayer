// MODO DJ · las cuentas del plato de un deck (DJ-V2 rebanada 1, sub-paso 1). PURO: no importa nada; sin Math.random,
// Date ni performance (lo prueba dj-unit con node). Todavía no lo importa nadie: el plato las usa en un sub-paso posterior.
//   · anguloPlato: el giro de la marca, derivado de la POSICIÓN de la pista (nunca del reloj): el mismo seek da el mismo
//     ángulo y una pista en pausa no gira. A RPM_PLATO, 200 grados por segundo.
//   · fraccionProgreso / offsetAnillo: el anillo de progreso exterior (stroke-dashoffset del círculo SVG).
//   · debeEscribirAnillo: escribir el DOM sólo si el offset cambió más del umbral (como el ultimoTxt del tiempo).

export const RPM_PLATO = 100 / 3;

const finito = (x) => typeof x === 'number' && Number.isFinite(x);

// Grados en [0, 360). pos inválida, NaN o negativa → 0; rpm inválida → 0.
export function anguloPlato(pos, rpm = RPM_PLATO) {
  if (!finito(pos) || pos < 0 || !finito(rpm)) return 0;
  const g = ((pos * rpm) / 60 * 360) % 360;
  const r = g < 0 ? g + 360 : g;
  return r >= 360 || r === 0 ? 0 : r;
}

// Fracción reproducida en [0, 1]. dur <= 0, NaN o no finita → 0; pos NaN → 0; nunca NaN.
export function fraccionProgreso(pos, dur) {
  if (!finito(dur) || dur <= 0) return 0;
  if (typeof pos !== 'number' || Number.isNaN(pos)) return 0;
  return Math.min(1, Math.max(0, pos / dur));
}

// stroke-dashoffset del anillo: la circunferencia entera sin reproducir, 0 al final. Circunferencia inválida → 0.
export function offsetAnillo(pos, dur, circunferencia) {
  if (!finito(circunferencia) || circunferencia < 0) return 0;
  return circunferencia * (1 - fraccionProgreso(pos, dur));
}

// true si hay que escribir el offset nuevo: la primera vez (sin último válido) o si cambió MÁS del umbral.
export function debeEscribirAnillo(actualPx, ultimoPx, umbralPx = 0.5) {
  if (!finito(actualPx)) return false;
  if (!finito(ultimoPx)) return true;
  return Math.abs(actualPx - ultimoPx) > umbralPx;
}
