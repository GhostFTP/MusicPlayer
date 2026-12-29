// Mutaciones de control del bloque 1 de DJ-TREN-1: PLAY y CUE de la DDJ encendidos sin ?diag=1 y las notas con SHIFT.
//   node mutar.mjs mutaciones/tren1-b1.mjs --solo kt7,kt9 --cortar
// SOLO DATOS LITERALES, con el formato de mutar.mjs. Archivo en ASCII.
export const suites = ['dj-unit', 'dj-func'];
const MIDI = 'music-client/src/djrev/motor/midi.js';
export const mutaciones = [
  {
    id: 'B1',
    que: 'soltar 0x48 no suelta el CUE (queda pegado)',
    cambios: [{ archivo: MIDI, ancla: "    if (!aprieta && c.funcion !== 'transporte_cue_soltar') return;\n", reemplazo: '    if (!aprieta) return;\n' }],
    esperados: ['midi_nota_shift_soltar_suelta_el_cue', 'kt9_shift_no_aprieta_y_su_soltar_suelta_el_cue'],
  },
  {
    id: 'B2',
    que: 'apretar 0x48 (SHIFT+CUE) aprieta el CUE',
    cambios: [{ archivo: MIDI, ancla: 'if (aprieta && !cueApretado[c.lado])', reemplazo: 'if (!cueApretado[c.lado])' }],
    esperados: ['midi_nota_shift_apretar_no_hace_nada', 'kt9_shift_no_aprieta_y_su_soltar_suelta_el_cue'],
  },
  {
    id: 'B3',
    que: 'PLAY A vuelve a quedar sin verificar (solo con ?diag=1)',
    cambios: [{ archivo: MIDI, ancla: "'1:n11': boton('transporte_play', 'A', true)", reemplazo: "'1:n11': boton('transporte_play', 'A', false)" }],
    esperados: ['midi_nota_mapa_datos_aparte_verificadas', 'kt7_sin_diag_la_ddj_mueve_el_transporte'],
  },
  {
    id: 'B4',
    que: 'el soltar con SHIFT del canal 1 suelta el CUE de B',
    cambios: [{ archivo: MIDI, ancla: "'1:n72': boton('transporte_cue_soltar', 'A', true)", reemplazo: "'1:n72': boton('transporte_cue_soltar', 'B', true)" }],
    esperados: ['midi_nota_mapa_datos_aparte_verificadas', 'midi_nota_shift_soltar_suelta_el_cue', 'kt9_shift_no_aprieta_y_su_soltar_suelta_el_cue'],
  },
];
