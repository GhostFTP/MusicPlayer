// seis-a.mjs: mutaciones de la rebanada 6, 6a (motor/ritmo.js). Las ve dj-unit.
const RITMO = 'music-client/src/djrev/motor/ritmo.js';
export const suites = ['dj-unit'];
export const mutaciones = [
  {
    id: 'B1',
    que: 'la fase no compensa la ventana: la rejilla queda 40 ms antes del golpe',
    cambios: [{ archivo: RITMO, ancla: 'fase * periodo + (RETRASO * N) / fs', reemplazo: 'fase * periodo' }],
    esperados: ['ritmo_bpm_y_primer_tiempo', 'ritmo_la_rejilla_va_con_el_bombo'],
  },
  {
    id: 'B2',
    que: 'la fase sale de todas las bandas y no de los graves',
    cambios: [{ archivo: RITMO, ancla: 'bajo.m >= COHERENCIA_MIN ? bajo.fase : total.fase', reemplazo: 'total.fase' }],
    esperados: ['ritmo_la_rejilla_va_con_el_bombo'],
  },
  {
    id: 'B3',
    que: 'firme no mira cuanto se corren los tramos',
    cambios: [{ archivo: RITMO, ancla: 'deriva !== null && deriva <= DERIVA_MAX_S && ', reemplazo: 'deriva !== null && ' }],
    esperados: ['ritmo_lo_que_casi_pasa_no_es_firme'],
  },
  {
    id: 'B4',
    que: 'un tempo rapido se queda a la mitad',
    cambios: [{ archivo: RITMO, ancla: '> 2 * COHERENCIA_MIN) bpm *= 2;', reemplazo: '> 2 * COHERENCIA_MIN) bpm *= 1;' }],
    esperados: ['ritmo_bpm_y_primer_tiempo'],
  },
  {
    id: 'B5',
    que: 'firme no mira los tramos corridos ni los que no tienen ritmo',
    cambios: [{ archivo: RITMO, ancla: ' && fuera <= FUERA_MAX * tramos && corridos.length - fuera >= TRAMOS_MIN * tramos;', reemplazo: ';' }],
    esperados: ['ritmo_lo_que_casi_pasa_no_es_firme'],
  },
];
