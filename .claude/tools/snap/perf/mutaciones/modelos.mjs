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
];
