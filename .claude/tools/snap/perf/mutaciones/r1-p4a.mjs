// Mutaciones de control del sub-paso 4 (4a) de la rebanada 1 del Modo DJ web: PLAY y CUE de la DDJ mueven el transporte
// de cada deck (alTransporte en ConsolaDj, accionMidi, el gesto 'midi' y el onBlur del boton CUE). Se corren con:
//   node mutar.mjs mutaciones/r1-p4a.mjs
// ConsolaDj.jsx SI lo sirve Vite (va en el chunk DjPage): avisar a Oscar antes de correrlas para que cierre /dj.
// Corre solo dj-func. SOLO DATOS LITERALES (sin logica), con el formato de mutar.mjs. Archivo en ASCII.
// M1 = 'cue-soltar' no suelta.
// M2 = A y B intercambiados al despachar.
// M3 = 'play' llama deck.play() directo, sin pasar por el transporte (rompe D6 y el alternar).
// M4 = el CUE de la DDJ no marca gesto = 'midi'.
// M5 = el onBlur del boton CUE sin restringir (suelta tambien el CUE de la DDJ).
// M6 = sin render despues de la accion del MIDI.
// M7 = el MIDI llama asegurarContexto (abre contexto sin gesto).
// M8 = se pasa un mapaNotas con las 4 notas en verificado: false (DJ-TREN-1: ya no responden sin ?diag=1).
// M9 = soltarTodos (ventana sin foco) ignora el gesto 'midi'.
// M10 = 'cue-apretar' sin la guarda de gesto en curso (la DDJ pisa el gesto del raton).
export const suites = ['dj-func'];
const CONSOLA = 'music-client/src/djrev/ConsolaDj.jsx';
const DESPACHO = 'alTransporte: (lado, accion) => { if (accionMidi(transportes[lado], accion)) setVersion((v) => v + 1); },';
export const mutaciones = [
  {
    id: 'M1',
    que: "'cue-soltar' no suelta",
    cambios: [{
      archivo: CONSOLA,
      ancla: "  if (accion === 'cue-soltar') return soltarGesto(c, 'midi', false);\n",
      reemplazo: "  if (accion === 'cue-soltar') return false;\n",
    }],
    esperados: ['kt1_cue_de_la_ddj_en_pausa_suena_y_vuelve'],
  },
  {
    id: 'M2',
    que: 'A y B intercambiados al despachar',
    cambios: [{
      archivo: CONSOLA,
      ancla: DESPACHO,
      reemplazo: "alTransporte: (lado, accion) => { if (accionMidi(transportes[lado === 'A' ? 'B' : 'A'], accion)) setVersion((v) => v + 1); },",
    }],
    esperados: ['kt2_cada_canal_mueve_solo_su_deck'],
  },
  {
    id: 'M3',
    que: "'play' llama deck.play() directo, sin pasar por el transporte",
    cambios: [{
      archivo: CONSOLA,
      ancla: DESPACHO,
      reemplazo: "alTransporte: (lado, accion) => { if (accion === 'play') { m.decks[lado].play(); setVersion((v) => v + 1); return; } if (accionMidi(transportes[lado], accion)) setVersion((v) => v + 1); },",
    }],
    esperados: ['kt3_play_con_cue_de_la_ddj_sigue_al_soltar'],
  },
  {
    id: 'M4',
    que: "el CUE de la DDJ no marca gesto = 'midi'",
    cambios: [{
      archivo: CONSOLA,
      ancla: "    apretarGesto(c, 'midi');\n",
      reemplazo: '    c.t.apretarCue();\n',
    }],
    esperados: ['kt4_raton_ddj_y_foco_no_se_cortan_entre_si'],
  },
  {
    id: 'M5',
    que: 'el onBlur del boton CUE sin restringir',
    cambios: [{
      archivo: CONSOLA,
      ancla: "onBlur={() => { if (c?.gesto === 'puntero' || c?.gesto === 'enter') soltar(c.gesto, false); }}",
      reemplazo: 'onBlur={() => { if (c?.gesto) soltar(c.gesto, false); }}',
    }],
    esperados: ['kt4_raton_ddj_y_foco_no_se_cortan_entre_si'],
  },
  {
    id: 'M6',
    que: 'sin render despues de la accion del MIDI',
    cambios: [{
      archivo: CONSOLA,
      ancla: DESPACHO,
      reemplazo: 'alTransporte: (lado, accion) => { accionMidi(transportes[lado], accion); },',
    }],
    esperados: ['kt5_data_apretado_sigue_al_midi'],
  },
  {
    id: 'M7',
    que: 'el MIDI llama asegurarContexto',
    cambios: [{
      archivo: CONSOLA,
      ancla: DESPACHO,
      reemplazo: 'alTransporte: (lado, accion) => { m.asegurarContexto(); if (accionMidi(transportes[lado], accion)) setVersion((v) => v + 1); },',
    }],
    esperados: ['kt6_sin_pista_la_ddj_no_abre_contexto'],
  },
  {
    id: 'M8',
    que: 'mapaNotas con las 4 notas sin verificar (no responden sin ?diag=1)',
    cambios: [{
      archivo: CONSOLA,
      ancla: '      // Sub-paso 4: los transportes LOCALES de este efecto',
      reemplazo: "      mapaNotas: { '1:n11': { funcion: 'transporte_play', lado: 'A', verificado: false }, '1:n12': { funcion: 'transporte_cue', lado: 'A', verificado: false }, '2:n11': { funcion: 'transporte_play', lado: 'B', verificado: false }, '2:n12': { funcion: 'transporte_cue', lado: 'B', verificado: false } },\n      // Sub-paso 4: los transportes LOCALES de este efecto",
    }],
    esperados: ['kt7_sin_diag_la_ddj_mueve_el_transporte'],
  },
  {
    id: 'M9',
    que: "soltarTodos ignora el gesto 'midi'",
    cambios: [{
      archivo: CONSOLA,
      ancla: 'const soltarTodos = () => { let hubo = false; for (const lado of LADOS) hubo = cortarCue(transportes[lado]) || hubo;',
      reemplazo: "const soltarTodos = () => { let hubo = false; for (const lado of LADOS) if (transportes[lado].gesto !== 'midi') hubo = cortarCue(transportes[lado]) || hubo;",
    }],
    esperados: ['kt8_ventana_sin_foco_suelta_el_cue_de_la_ddj'],
  },
  {
    id: 'M10',
    que: "'cue-apretar' sin la guarda de gesto en curso",
    cambios: [{
      archivo: CONSOLA,
      ancla: "  if (accion === 'cue-apretar') {\n    if (c.gesto) return false;\n",
      reemplazo: "  if (accion === 'cue-apretar') {\n",
    }],
    esperados: ['kt4_raton_ddj_y_foco_no_se_cortan_entre_si'],
  },
];
