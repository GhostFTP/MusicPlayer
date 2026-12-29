// tren2-b3.mjs: mutaciones de DJ-TREN-2, bloque 3 (el tempo). Las corre mutar.mjs; todas las ve dj-unit.
const MOTOR = 'music-client/src/djrev/motor/motor.js', EMPUJE = 'music-client/src/djrev/motor/empuje.js';
export const suites = ['dj-unit'];
export const mutaciones = [
  {
    id: 'V1',
    que: 'la posicion ignora el tempo mientras suena',
    cambios: [{ archivo: MOTOR, ancla: '    if (!emp) return (t - cero) * tasa;', reemplazo: '    if (!emp) return t - cero;' }],
    esperados: ['tempo_la_posicion_es_exacta_a_cualquier_velocidad'],
  },
  {
    id: 'V2',
    que: 'un empujon vuelve a velocidad 1 y no a la del deck',
    cambios: [{ archivo: EMPUJE, ancla: '  param.setTargetAtTime(base, t0 + dur, tau);', reemplazo: '  param.setTargetAtTime(bloques ? 1 : base, t0 + dur, tau);' }],
    esperados: ['tempo_la_posicion_es_exacta_a_cualquier_velocidad', 'tempo_los_audifonos_van_a_la_misma_velocidad_y_en_fase'],
  },
  {
    id: 'V3',
    que: 'la fuente de los audifonos nace a velocidad 1',
    cambios: [{ archivo: MOTOR, ancla: '      if (r.tasa !== 1) f.playbackRate.value = r.tasa;', reemplazo: '      if (r.tasa === null) f.playbackRate.value = r.tasa;' }],
    esperados: ['tempo_los_audifonos_van_a_la_misma_velocidad_y_en_fase'],
  },
  {
    id: 'V4',
    que: 'con desfase, la rampa del cue va a la vez que la del master',
    cambios: [{ archivo: MOTOR, ancla: 'GUARDA_EMPUJE + d, cue.cuando', reemplazo: 'GUARDA_EMPUJE, cue.cuando' }],
    esperados: ['tempo_los_audifonos_van_a_la_misma_velocidad_y_en_fase'],
  },
  {
    id: 'V5',
    que: 'los audifonos no reciben el cambio de tempo',
    cambios: [{ archivo: MOTOR, ancla: "    avisarCue('empuje', { v, base, bloques });", reemplazo: "    if (bloques !== 0) avisarCue('empuje', { v, base, bloques });" }],
    esperados: ['tempo_los_audifonos_van_a_la_misma_velocidad_y_en_fase'],
  },
];
