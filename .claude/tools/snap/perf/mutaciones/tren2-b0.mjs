// tren2-b0.mjs: mutaciones de DJ-TREN-2, bloque 0 (el CUE tras perder el foco y las notas para el lector). Las corre mutar.mjs.
const MIDI = 'music-client/src/djrev/motor/midi.js', CONSOLA = 'music-client/src/djrev/ConsolaDj.jsx';
export const suites = ['dj-unit', 'dj-func'];
export const mutaciones = [
  {
    id: 'P1',
    que: 'olvidarCues no olvida: tras el blur, el siguiente apretar de la DDJ se pierde',
    cambios: [{ archivo: MIDI, ancla: 'function olvidarCues() { cueApretado.A = false; cueApretado.B = false; }', reemplazo: 'function olvidarCues() {}' }],
    esperados: ['midi_nota_tras_olvidar_el_siguiente_apretar_vale', 'kt10_tras_perder_el_foco_el_siguiente_toque_vale'],
  },
  {
    id: 'P2',
    que: 'la consola suelta el CUE en el blur pero no le avisa a la DDJ',
    cambios: [{ archivo: CONSOLA, ancla: ' midiRef.current?.olvidarCues();', reemplazo: '' }],
    esperados: ['kt10_tras_perder_el_foco_el_siguiente_toque_vale'],
  },
  {
    id: 'P3',
    que: 'el lector solo oye la nota de A',
    cambios: [{ archivo: CONSOLA, ancla: "{textos[lado].esNota ? `Deck", reemplazo: "{textos[lado].esNota && lado === 'A' ? `Deck" }],
    esperados: ['ce4b_el_lector_anuncia_las_notas_de_a_y_b'],
  },
  {
    id: 'P4',
    que: 'el click de un lector de pantalla se traga si el blur dejo pendiente el del raton',
    cambios: [{ archivo: CONSOLA, ancla: 'if (e.detail !== 0) return; }', reemplazo: 'return; }' }],
    esperados: ['kt10_tras_perder_el_foco_el_siguiente_toque_vale'],
  },
];
