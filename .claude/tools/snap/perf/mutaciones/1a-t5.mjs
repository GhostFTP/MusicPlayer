// Mutaciones de control del sub-paso DJ-V2 1a T5 (MIDI por canal y marca "sin sincronizar": motor/midi.js, PerillaDj.jsx,
// ConsolaDj.jsx, perilla.js y dj.css). Se corren con:
//   node mutar.mjs mutaciones/1a-t5.mjs
// SOLO DATOS LITERALES (sin logica), con el formato de mutar.mjs. Archivo en ASCII (las anclas tambien).
// Caso con nombre que tiene que detectar cada una:
// T1 = Trim del canal 1 va al lado B                     -> midi_mapa_ddj400_al_setter_correcto (dj-unit), k12 (dj-func)
// T2 = 7:24 (CFX deck 2) va al Filtro A                  -> midi_mapa_ddj400_al_setter_correcto, k1_cada_control_llega_a_su_audioparam
// T3 = los no verificados se escuchan sin ?diag=1        -> midi_sin_diag_solo_los_verificados (SOLO UNIT: desde el cierre
//      de T5 los 13 del mapa real estan verificados, asi que en la pagina no cambia nada; dj-unit lo ve con un mapa propio)
// T4 = invertir se ignora                                -> midi_invertir_da_la_vuelta
// T5 = el setter de una perilla NO va en silencio        -> midi_diag_cada_perilla_su_setter_en_silencio_y_luego_pinta, k13
// T6 = el primer mensaje no sincroniza (marca eterna)    -> midi_marca_sin_sincronizar_hasta_el_primer_mensaje, k11, k12
// T7 = reenganchar la entrada no vuelve a marcar         -> midi_marca_sin_sincronizar_hasta_el_primer_mensaje, k5
// T8 = el MIDI no pinta la perilla (alPerilla no se llama) -> midi_diag_cada_perilla_..., k1b, k12
// T9 = el teclado parte de la prop y no de la ref        -> k14_teclado_parte_del_valor_que_dejo_el_midi
// T10 = sin el aro punteado en dj.css                    -> k11_marca_sin_diag_al_conectar_y_se_limpia_por_perilla
// T11 = aria-valuetext sin la coletilla de la marca      -> midi_texto_accesible_con_la_marca, k11
// T12 = la consola no pasa el registro de pintores       -> k1b, k12
// T13 = una entrada de EQ (Medios B, 2:11) vuelve a verificado: false -> k15_sin_diag_trim_y_eq_responden (dj-func, sin
//      ?diag=1) y midi_mapa_ddj400_datos_verificado_e_invertir (dj-unit)
export const suites = ['dj-unit', 'dj-func'];
export const mutaciones = [
  {
    id: 'T1',
    que: 'Trim del canal 1 va al lado B',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/midi.js',
      ancla: "  '1:4': ctl('trim', 'A', true),",
      reemplazo: "  '1:4': ctl('trim', 'B', true),",
    }],
    esperados: ['midi_mapa_ddj400_al_setter_correcto', 'k12_diag_cada_mensaje_mueve_solo_su_perilla_y_su_lado'],
  },
  {
    id: 'T2',
    que: '7:24 (CFX deck 2) va al Filtro A',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/midi.js',
      ancla: "'7:24': ctl('filtro', 'B', true),",
      reemplazo: "'7:24': ctl('filtro', 'A', true),",
    }],
    esperados: ['midi_mapa_ddj400_al_setter_correcto', 'k1_cada_control_llega_a_su_audioparam'],
  },
  {
    id: 'T3',
    que: 'los no verificados se escuchan sin diag',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/midi.js',
      ancla: 'filter(([, c]) => diag || c.verificado)',
      reemplazo: 'filter(([, c]) => true || c.verificado)',
    }],
    esperados: ['midi_sin_diag_solo_los_verificados'],
  },
  {
    id: 'T4',
    que: 'invertir se ignora',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/midi.js',
      ancla: '  return control?.invertir ? 1 - pos : pos;\n',
      reemplazo: '  return pos;\n',
    }],
    esperados: ['midi_invertir_da_la_vuelta'],
  },
  {
    id: 'T5',
    que: 'el setter de una perilla no va en silencio',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/midi.js',
      ancla: 'const ok = perilla ? silencio(() => aplicar(motor, c, r.pos)) : aplicar(motor, c, r.pos);',
      reemplazo: 'const ok = aplicar(motor, c, r.pos);',
    }],
    esperados: ['midi_diag_cada_perilla_su_setter_en_silencio_y_luego_pinta', 'k13_midi_de_perilla_cero_renders'],
  },
  {
    id: 'T6',
    que: 'el primer mensaje no sincroniza la perilla',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/midi.js',
      ancla: '      sincronizadas.add(`${c.lado}:${c.funcion}`);\n',
      reemplazo: '',
    }],
    esperados: ['midi_marca_sin_sincronizar_hasta_el_primer_mensaje', 'k11_marca_sin_diag_al_conectar_y_se_limpia_por_perilla'],
  },
  {
    id: 'T7',
    que: 'reenganchar la entrada no vuelve a marcar',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/midi.js',
      ancla: '    if (sincronizadas.size) { sincronizadas.clear(); alCambiar(); }\n',
      reemplazo: '',
    }],
    esperados: ['midi_marca_sin_sincronizar_hasta_el_primer_mensaje', 'k5_desconecta_y_reconecta'],
  },
  {
    id: 'T8',
    que: 'el MIDI no pinta la perilla',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/midi.js',
      ancla: '      alPerilla(c.lado, c.funcion);\n',
      reemplazo: '',
    }],
    esperados: ['midi_diag_cada_perilla_su_setter_en_silencio_y_luego_pinta', 'k1b_aria_valuetext_de_cada_perilla_tras_midi'],
  },
  {
    id: 'T9',
    que: 'el teclado parte de la prop y no de la ref',
    cambios: [{
      archivo: 'music-client/src/djrev/PerillaDj.jsx',
      ancla: '          const v0 = valorRef.current;\n',
      reemplazo: '          const v0 = valor;\n',
    }],
    esperados: ['k14_teclado_parte_del_valor_que_dejo_el_midi'],
  },
  {
    id: 'T10',
    que: 'sin el aro punteado en dj.css',
    cambios: [{
      archivo: 'music-client/src/djrev/dj.css',
      ancla: '.dj-perilla-dial[data-sin-sync] { border: 2px dotted var(--dj-text-muted, #888888); }\n',
      reemplazo: '',
    }],
    esperados: ['k11_marca_sin_diag_al_conectar_y_se_limpia_por_perilla'],
  },
  {
    id: 'T11',
    que: 'aria-valuetext sin la coletilla de la marca',
    cambios: [{
      archivo: 'music-client/src/djrev/perilla.js',
      ancla: '  return sinSync ? `${t}, ${TEXTO_SIN_SYNC}` : t;\n',
      reemplazo: '  return t;\n',
    }],
    esperados: ['midi_texto_accesible_con_la_marca', 'k11_marca_sin_diag_al_conectar_y_se_limpia_por_perilla'],
  },
  {
    id: 'T12',
    que: 'la consola no pasa el registro de pintores',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      // A1 (2026-12-21): reanclada; desde e3/3a-1 la linea sigue con cue={cue} y cueFalta.
      ancla: 'conexion={midiRef.current} registro={perillasRef.current} cue={cue}',
      reemplazo: 'conexion={midiRef.current} registro={null} cue={cue}',
    }],
    esperados: ['k1b_aria_valuetext_de_cada_perilla_tras_midi', 'k12_diag_cada_mensaje_mueve_solo_su_perilla_y_su_lado'],
  },
  {
    id: 'T13',
    que: 'Medios B (2:11) vuelve a verificado false',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/midi.js',
      ancla: "'2:11': ctl('medios', 'B', true),",
      reemplazo: "'2:11': ctl('medios', 'B', false),",
    }],
    esperados: ['k15_sin_diag_trim_y_eq_responden', 'midi_mapa_ddj400_datos_verificado_e_invertir'],
  },
];
