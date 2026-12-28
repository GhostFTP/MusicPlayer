// tren2-b2.mjs: mutaciones de DJ-TREN-2, bloque 2 (los pads). Las corre mutar.mjs. Todas las ve dj-unit; las H3 y H4, tambien dj-func.
const PADS = 'music-client/src/djrev/hotcues.js', MIDI = 'music-client/src/djrev/motor/midi.js', MOTOR = 'music-client/src/djrev/motor/motor.js';
export const suites = ['dj-unit'];
export const mutaciones = [
  {
    id: 'H1',
    que: 'el arranque deja de redondear a una muestra entera (el salto pierde agudos)',
    cambios: [{ archivo: MOTOR, ancla: 'const desde = Math.round(pedido * ctx.sampleRate) / ctx.sampleRate;', reemplazo: 'const desde = pedido;' }],
    esperados: ['pads_vacio_guarda_lleno_salta_y_suena_shift_borra'],
  },
  {
    id: 'H2',
    que: 'soltar un pad de la DDJ cuenta como apretarlo',
    cambios: [{ archivo: MIDI, ancla: 'if (pad) { if (n.apretar) { try', reemplazo: 'if (pad) { if (n) { try' }],
    esperados: ['midi_pads_por_lado_y_con_shift_borran'],
  },
  {
    id: 'H3',
    que: 'SHIFT en la DDJ no borra: salta',
    cambios: [{ archivo: MIDI, ancla: "9: pads('A', true, false)", reemplazo: "9: pads('A', false, false)" }],
    esperados: ['midi_pads_por_lado_y_con_shift_borran'],
  },
  {
    id: 'H4',
    que: 'el pad salta pero no suena si estaba en pausa',
    cambios: [{ archivo: PADS, ancla: '  if (!deck.estado().sonando) deck.play();\n', reemplazo: '' }],
    esperados: ['pads_vacio_guarda_lleno_salta_y_suena_shift_borra', 'h2_vacio_guarda_lleno_salta_y_suena_shift_borra'],
  },
];
