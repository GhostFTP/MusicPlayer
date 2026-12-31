// seis-b.mjs: mutaciones de la rebanada 6, 6b (rejilla.js, onda.js y ConsolaDj.jsx).
const D = 'music-client/src/djrev/';
export const suites = ['dj-unit', 'dj-func'];
export const mutaciones = [
  {
    id: 'C1',
    que: '«El 1 va aqui» mueve la rejilla a la posicion exacta en vez de al tiempo mas cercano',
    cambios: [{ archivo: D + 'rejilla.js', ancla: 'r.firme ? r.uno + Math.round(tiempoEn(r, s)) * periodo(r) : s', reemplazo: 's' }],
    esperados: ['rejilla_las_correcciones', 'rejilla_el_analisis_afina_los_toques', 'bp3_corregir_vale_en_los_dos_decks', 'bp5_tocar_el_ritmo'],
  },
  {
    id: 'C2',
    que: 'las rayas se dibujan aunque la rejilla no sea firme',
    cambios: [{ archivo: D + 'onda.js', ancla: 'if (rejilla?.firme) dibujarRejilla', reemplazo: 'if (rejilla?.bpm) dibujarRejilla' }],
    esperados: ['onda_vistas_y_rayas'],
  },
  {
    id: 'C3',
    que: 'la onda no se redibuja al corregir la rejilla en pausa',
    cambios: [{ archivo: D + 'ConsolaDj.jsx', ancla: 'h.rejilla !== rejilla || ', reemplazo: '' }],
    esperados: ['bp3_corregir_vale_en_los_dos_decks'],
  },
  {
    id: 'C4',
    que: 'la correccion no llega al almacen',
    cambios: [{ archivo: D + 'rejilla.js', ancla: 'almacen.escribir(claveRitmo(clave), ', reemplazo: 'void (' }],
    esperados: ['rejilla_se_guarda_por_pista', 'bp3_corregir_vale_en_los_dos_decks', 'bp5_tocar_el_ritmo', 'bp7_la_correccion_vuelve_y_sin_ritmo_no_hay_rayas'],
  },
];
