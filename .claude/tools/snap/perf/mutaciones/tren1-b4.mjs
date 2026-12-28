// DJ-TREN-1, bloque 4: las ondas. Dos reglas que ningun caso veia antes de on3 (sin mover la posicion) y on6.
export const suites = ['dj-func'];
export const mutaciones = [
  { id: 'O1', que: 'cambiar el color no repinta la onda en pausa',
    cambios: [{ archivo: 'music-client/src/djrev/ConsolaDj.jsx', ancla: 'h.picos !== o.picos || h.color !== color || h.ancho', reemplazo: 'h.picos !== o.picos || h.ancho' }],
    esperados: ['on3_el_color_elegido_repinta_la_onda'] },
  { id: 'O2', que: 'otra pista no corta el calculo de la anterior',
    cambios: [{ archivo: 'music-client/src/djrev/ConsolaDj.jsx', ancla: '{ vigente: () => motorRef.current === m && onda.gen === gen }', reemplazo: '{ vigente: () => true }' }],
    esperados: ['on6_otra_pista_corta_el_calculo_de_la_anterior'] },
];
