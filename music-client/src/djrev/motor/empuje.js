// MODO DJ · la cuenta de un empujon de velocidad (DJ-TREN-1, bloque 3). PURO (lo prueba dj-unit con node).
//
// Empujar = llevar playbackRate de su valor de ese momento (r0) a `v` con una rampa exponencial (setTargetAtTime, TAU) y, unos
// 0,12 s despues, devolverlo a 1 con otra igual. Las dos se programan JUNTAS en el AudioParam: la vuelta a la velocidad
// normal no depende de ningun temporizador de la pagina, asi que el deck no puede quedarse acelerado.
// Como la forma de las rampas se conoce, la posicion es su integral y no hace falta leer el AudioParam:
//   avance(dt) = v dt + (r0 - v) TAU (1 - e^(-dt/TAU)).
// EXACTA AL TERMINAR: playbackRate se evalua una vez por BLOQUE de 128 muestras. Cada rampa arranca a MITAD de un bloque (nunca
// en el borde, donde el redondeo decide si entra en ese o en el siguiente) y dura BLOQUES enteros: lo que el escalonado
// corre la posicion al subir se compensa al bajar. Medido en Chromium: 41 bloques al 10 % = 524,80 muestras reales y
// calculadas; con horas cualesquiera la diferencia llegaba a 13 muestras.
// LA BASE (DJ-TREN-2): la velocidad normal del deck es 1 + su tempo, y ahi vuelve un empujon. Un cambio de TEMPO es lo mismo sin el
// empujon (0 bloques): una sola rampa a la base nueva. Como no vuelve a donde salio, el escalonado no se compensa: medido en
// Chromium, la posicion real queda a 0,3 muestras de la cuenta con un salto del 10 % y a 0,5 con uno del 16 (dj-render,
// tempo_*); el relevo la vuelve a fijar.
// Se programan GUARDA_EMPUJE s mas adelante: con una hora ya pasada la rampa empezaria tarde y su vuelta no.

const BLOQUE = 128;
export const EMPUJE_BLOQUES = 41;     // 0,119 s a 44 100
export const GUARDA_EMPUJE = 0.01;

const tramo = (r0, v, dt, tau) => {
  const e = Math.exp(-dt / tau);
  return { avance: v * dt + (r0 - v) * tau * (1 - e), tasa: v + (r0 - v) * e };
};

// `emp` = { t0, dur, p0, r0, v, base } (instante y duracion, posicion y tasa en que arranca la rampa, la tasa pedida y la base) →
// { pos, tasa } en el instante `t`. Antes de t0 (la guarda): a la tasa r0.
export function enEmpuje(emp, t, tau) {
  const dt = t - emp.t0;
  if (dt <= 0) return { pos: emp.p0 + emp.r0 * dt, tasa: emp.r0 };
  const a = tramo(emp.r0, emp.v, Math.min(dt, emp.dur), tau);
  if (dt <= emp.dur) return { pos: emp.p0 + a.avance, tasa: a.tasa };
  const b = tramo(a.tasa, emp.base ?? 1, dt - emp.dur, tau);
  return { pos: emp.p0 + a.avance + b.avance, tasa: b.tasa };
}

// Bloques que le faltan en `t` a un empujon en curso (0 si ya vuelve, o si `emp` era solo un cambio de tempo).
export const bloquesRestantes = (emp, t, fs) => (emp && emp.v !== emp.base ? Math.max(0, Math.round(((emp.t0 + emp.dur - t) * fs) / BLOQUE)) : 0);

// El instante en que la vuelta a la base ya termino (12 TAU: queda menos del 0,001 % del empujon).
export const finEmpuje = (emp, tau) => emp.t0 + emp.dur + 12 * tau;

// Programa el empujon en un playbackRate. `desde` = lo antes que puede arrancar, en el reloj de SU contexto, y `fs` la tasa de
// ese contexto. Lo que quedaba programado de un empujon anterior a partir de ese instante se quita. `bloques` 0 =
// directo a la base. → { t0, dur }.
export function programarEmpuje(param, desde, v, tau, fs, base = 1, bloques = EMPUJE_BLOQUES) {
  const q = BLOQUE / fs;
  const t0 = (Math.floor(desde / q) + 1.5) * q, dur = bloques * q;
  param.cancelScheduledValues(t0 - q / 4);
  if (bloques > 0) param.setTargetAtTime(v, t0, tau);
  param.setTargetAtTime(base, t0 + dur, tau);
  return { t0, dur };
}
