// Mutaciones de los modelos de controladora: node mutar.mjs mutaciones/modelos.mjs --solo dj-unit
const M = 'music-client/src/djrev/motor/midi.js';
export const suites = ['dj-unit'];
export const mutaciones = [
  {
    id: 'Q1',
    que: 'el despacho ignora los canales del modelo',
    cambios: [{ archivo: M, ancla: 'pad = modo ? delModelo.canales[n.canal] : null;', reemplazo: 'pad = modo ? MAPA_PADS[n.canal] : null;' }],
    esperados: ['midi_modelos_cada_uno_con_lo_suyo'],
  },
  {
    id: 'Q2',
    que: 'las notas de la capa 3 y 4 no pasan al deck A y B',
    cambios: [{ archivo: M, ancla: 'canal: delModelo.capas[nota.canal] ?? nota.canal', reemplazo: 'canal: nota.canal' }],
    esperados: ['midi_modelos_decks_3_y_4_y_efectos'],
  },
  {
    id: 'Q3',
    que: 'el fader de la capa 3 y 4 no mueve nada',
    cambios: [{ archivo: M, ancla: 'm.canal = delModelo.capas[m.canal] ?? m.canal;', reemplazo: '' }],
    esperados: ['midi_modelos_decks_3_y_4_y_efectos'],
  },
  {
    id: 'Q4',
    que: 'los filtros de la capa 3 y 4 no se leen',
    cambios: [{ archivo: M, ancla: 'r.clave = delModelo.alias[r.clave] ?? r.clave;', reemplazo: '' }],
    esperados: ['midi_modelos_decks_3_y_4_y_efectos'],
  },
  {
    id: 'Q5',
    que: 'la otra familia se lee con la mezcla de siempre',
    cambios: [{ archivo: M, ancla: 'activos = controlesActivos(diag, delModelo.propio?.mapa ?? mapa);', reemplazo: '' }],
    esperados: ['midi_modelos_otras_familias'],
  },
  {
    id: 'Q6',
    que: 'el plato en complemento a dos se lee alrededor de 64',
    cambios: [{ archivo: M, ancla: '(propio ? (conSigno(valor) * 360) / propio.pasos : ', reemplazo: '(false ? 0 : ' }],
    esperados: ['midi_plato_de_otras_familias'],
  },
  {
    id: 'Q7',
    que: 'al reconectar no se olvida el modo de los pads',
    cambios: [{ archivo: M, ancla: '    modoPad = {};', reemplazo: '' }],
    esperados: ['midi_cambiar_de_familia_no_deja_nada_pegado'],
  },
  {
    id: 'Q8',
    que: 'soltar CUE con SHIFT en la otra familia no lo suelta',
    cambios: [{ archivo: M, ancla: "{ 6: 'transporte_cue_soltar' }", reemplazo: '{}' }],
    esperados: ['midi_cambiar_de_familia_no_deja_nada_pegado'],
  },
];
