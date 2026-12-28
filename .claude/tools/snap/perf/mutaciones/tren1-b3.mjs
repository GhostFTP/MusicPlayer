// tren1-b3.mjs: mutaciones de DJ-TREN-1, bloque 3 (el plato y el jog): reglas de audio y de MIDI. Las corre mutar.mjs.
const MIDI = 'music-client/src/djrev/motor/midi.js', MOTOR = 'music-client/src/djrev/motor/motor.js', EMPUJE = 'music-client/src/djrev/motor/empuje.js';
export const suites = ['dj-unit', 'dj-func'];
export const mutaciones = [
  {
    id: 'J1',
    que: 'el sentido del giro invertido (64+ = hacia atras)',
    cambios: [{ archivo: MIDI, ancla: 'export const SENTIDO_JOG = 1;', reemplazo: 'export const SENTIDO_JOG = -1;' }],
    esperados: ['midi_jog_mayor_que_64_es_adelante', 'js2_jog_de_la_ddj_en_pausa_busca_en_su_lado'],
  },
  {
    id: 'J2',
    que: 'el empujon no programa la vuelta a la velocidad normal (el deck queda acelerado)',
    cambios: [{ archivo: EMPUJE, ancla: '  param.setTargetAtTime(1, t0 + dur, tau);\n', reemplazo: '' }],
    esperados: ['empuje_posicion_es_la_integral_y_vuelve_a_1', 'js3_jog_sonando_empuja_y_vuelve_a_la_normal'],
  },
  {
    id: 'J3',
    que: 'la posicion no cuenta el empujon (se despega de lo que suena)',
    cambios: [{ archivo: MOTOR, ancla: '    if (!emp) return t - cero;\n', reemplazo: '    if (!emp || emp) return t - cero;\n' }],
    esperados: ['empuje_posicion_es_la_integral_y_vuelve_a_1', 'js6_tras_el_empujon_la_pista_termina_donde_dice_la_posicion'],
  },
  {
    id: 'J4',
    que: 'el cue a audifonos no recibe el empujon (se desfasa del master)',
    cambios: [{ archivo: MOTOR, ancla: "      if (f && cue.ctx) programarEmpuje(f.playbackRate, Math.max(cue.ctx.currentTime + GUARDA_EMPUJE, cue.cuando[lado]), dato, TAU, cue.ctx.sampleRate);\n", reemplazo: '' }],
    esperados: ['empuje_el_cue_recibe_la_misma_rampa_y_sigue_en_fase'],
  },
  {
    id: 'J5',
    que: 'el plato tocado queda pegado al desconectar la DDJ',
    cambios: [{ archivo: MIDI, ancla: '      tocar(lado, false);\n', reemplazo: '' }],
    esperados: ['midi_jog_toque_y_se_suelta_al_desconectar'],
  },
];
