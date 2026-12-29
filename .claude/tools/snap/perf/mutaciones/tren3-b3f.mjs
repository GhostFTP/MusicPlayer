// tren3-b3f.mjs: mutaciones de DJ-TREN-3, bloque 3, las que solo ve el navegador. Con: --solo bd --cortar.
const CONSOLA = 'music-client/src/djrev/ConsolaDj.jsx';
export const suites = ['dj-func'];
export const mutaciones = [
  {
    id: 'R4',
    que: 'LOAD crea el contexto de audio sin un gesto',
    cambios: [
      { archivo: CONSOLA, ancla: 'const contexto = ddj ? m?.contexto() : m?.asegurarContexto();', reemplazo: 'const contexto = m?.asegurarContexto();' },
      { archivo: CONSOLA, ancla: '      else if (!m.contexto()) avisar(TEXTOS_DDJ.sinAudio);\n', reemplazo: '' },
    ],
    esperados: ['bd1_sin_un_clic_no_crea_audio_y_avisa'],
  },
  {
    id: 'R5',
    que: 'la carga de LOAD pisa un deck que empezo a sonar mientras bajaba',
    cambios: [{ archivo: CONSOLA, ancla: 'if (ddj && m.decks[lado].estado().sonando) {', reemplazo: 'if (false) {' }],
    esperados: ['bd3_nunca_sobre_un_deck_que_suena'],
  },
  {
    id: 'R6',
    que: 'el CUE de audifonos de la DDJ abre el contexto de cue sin un clic',
    cambios: [{ archivo: CONSOLA, ancla: '      else if (!e.activo[lado] && !m.contextoCue()) avisar(TEXTOS_DDJ.sinAudifonos(lado));\n', reemplazo: '' }],
    esperados: ['bd7_salida_recordada_sin_un_clic_no_abre_nada'],
  },
];
