// tren3-b2.mjs: mutaciones de DJ-TREN-3, bloque 2 (los bucles). Las corre mutar.mjs.
const MOTOR = 'music-client/src/djrev/motor/motor.js', CUE = 'music-client/src/djrev/motor/cue.js';
export const suites = ['dj-unit', 'dj-render'];
export const mutaciones = [
  {
    id: 'Q1',
    que: 'los audifonos no dan la vuelta',
    cambios: [{ archivo: CUE, ancla: '  offset = envolver(offset, bucle);\n', reemplazo: '' }],
    esperados: ['bucle_los_audifonos_dan_la_misma_vuelta'],
  },
  {
    id: 'Q2',
    que: 'saltar afuera no apaga el bucle',
    cambios: [{ archivo: MOTOR, ancla: '      if (gira(bucle) && !adentro(enMuestra(t, buffer.sampleRate), bucle)) bucle = { ...bucle, activo: false };\n', reemplazo: '' }],
    esperados: ['bucle_in_out_reloop_reglas', 'bucle_lo_que_suena_es_la_posicion', 'bucle_no_se_sale_y_la_vuelta_mide_justo'],
  },
  {
    id: 'Q3',
    que: 'al cambiar de bucle la cuenta no se rebasa a donde esta sonando',
    cambios: [{ archivo: MOTOR, ancla: 'base = nuevo === bucle ? lineal : envolverMuestra(lineal, bucle, fs);', reemplazo: 'base = lineal;' }],
    esperados: ['bucle_entra_y_sale_con_un_relevo_en_muestra_entera', 'bucle_no_se_sale_y_la_vuelta_mide_justo'],
  },
  {
    id: 'Q4',
    que: 'la fuente nueva no lleva el bucle',
    cambios: [{ archivo: MOTOR, ancla: '    if (gira(b)) { f.loop = true; f.loopStart = b.a; f.loopEnd = b.b; }\n', reemplazo: '' }],
    esperados: ['bucle_entra_y_sale_con_un_relevo_en_muestra_entera', 'bucle_la_posicion_es_la_que_suena', 'bucle_lo_que_suena_es_la_posicion', 'bucle_no_se_sale_y_la_vuelta_mide_justo'],
  },
  {
    id: 'Q5',
    que: 'el jog en pausa apaga el bucle en vez de dar la vuelta',
    cambios: [{ archivo: MOTOR, ancla: 'deck.seek(gira(bucle) ? darVuelta(segundos, bucle) : segundos);', reemplazo: 'deck.seek(segundos);' }],
    esperados: ['bucle_redondeo_y_jog_en_pausa_dan_la_vuelta'],
  },
];
