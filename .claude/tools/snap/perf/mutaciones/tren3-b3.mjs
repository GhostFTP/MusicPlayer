// tren3-b3.mjs: mutaciones de DJ-TREN-3, bloque 3 (BROWSE, LOAD y el CUE de audifonos de la DDJ). Las corre mutar.mjs.
const MIDI = 'music-client/src/djrev/motor/midi.js';
export const suites = ['dj-unit'];
export const mutaciones = [
  {
    id: 'R1',
    que: 'BROWSE a la izquierda se lee como un paso enorme a la derecha',
    cambios: [{ archivo: MIDI, ancla: '(valor < 64 ? valor : valor - 128)', reemplazo: '(valor)' }],
    esperados: ['midi_browse_complemento_a_dos', 'midi_botones_y_browse_se_despachan_una_vez'],
  },
  {
    id: 'R2',
    que: 'soltar un boton tambien lo dispara',
    cambios: [{ archivo: MIDI, ancla: 'if (b) { if (n.apretar) { try', reemplazo: 'if (b) { { try' }],
    esperados: ['midi_botones_y_browse_se_despachan_una_vez'],
  },
  {
    id: 'R3',
    que: 'LOAD A y B cruzados',
    cambios: [
      { archivo: MIDI, ancla: "'7:n70': accionBoton('cargar', 'A', false)", reemplazo: "'7:n70': accionBoton('cargar', 'X', false)" },
      { archivo: MIDI, ancla: "'7:n71': accionBoton('cargar', 'B', false)", reemplazo: "'7:n71': accionBoton('cargar', 'A', false)" },
    ],
    esperados: ['midi_botones_datos', 'midi_botones_y_browse_se_despachan_una_vez'],
  },
];
