// Mutaciones de control de FAV-CORAZON-1 (fav-caminos-func.mjs): el aviso de playlistActions.js tras el éxito y la
// escucha de utils/favorites.js. Mismo formato que tests-rapidos-2.mjs (SÓLO DATOS; cada `ancla` aparece EXACTAMENTE
// una vez; si no, NO APLICÓ y no se toca nada). Todas tocan la app, así que llevan build.
//   desdeGit: { ref, archivos } = en vez de cambios, esos archivos vuelven a como estaban en `ref` (el código de
//             ANTES del arreglo: control negativo de la suite entera).
// Se corrieron con un driver fuera del repo (restaura desde los bytes y verifica el sha256 después de cada una; al
// final, un build limpio).
const PA = 'music-client/src/utils/playlistActions.js';
const FV = 'music-client/src/utils/favorites.js';
const PRUEBA = { solo: ['fav-caminos-func'], build: true };

export const mutaciones = [
  {
    id: 'M0',
    que: 'el código de ANTES (79ec492): playlistActions.js, favorites.js y Playlists.jsx sin el arreglo',
    prueba: PRUEBA,
    desdeGit: { ref: '79ec492', archivos: [PA, FV, 'music-client/src/components/Playlists.jsx'] },
    esperados: [
      'A1_mas_barra_enciende', 'A1_no_antes_del_servidor', 'A1_junto_con_añadida', 'A1_expandido_y_menu_fila',
      'A2_mas_expandido_enciende', 'A3_375_barra_mini_enciende', 'B_menu_contextual_enciende',
      'D_crear_desde_el_mas_enciende', 'E_otra_pestana_se_entera', 'C_quitar_del_detalle_apaga',
      'C_modulo_quitar_avisa_tras_el_exito', 'C_modulo_agregar_avisa_tras_el_exito', 'C_modulo_fallo_no_avisa',
    ],
  },
  {
    id: 'M1',
    que: 'agregarPista no avisa',
    prueba: PRUEBA,
    cambios: [{ archivo: PA, ancla: '  avisar(playlistId, [trackId], true);', reemplazo: '' }],
    esperados: ['A1_mas_barra_enciende', 'A2_mas_expandido_enciende', 'A3_375_barra_mini_enciende', 'B_menu_contextual_enciende', 'D_crear_desde_el_mas_enciende', 'C_modulo_agregar_avisa_tras_el_exito'],
  },
  {
    id: 'M2',
    que: 'quitarPista no avisa',
    prueba: PRUEBA,
    cambios: [{ archivo: PA, ancla: '  avisar(playlistId, [trackId], false);', reemplazo: '' }],
    esperados: ['C_modulo_quitar_avisa_tras_el_exito'],
  },
  {
    id: 'M3',
    que: 'el aviso pisa un toque propio en vuelo (sin el guard de pendingByTrack)',
    prueba: PRUEBA,
    cambios: [{ archivo: FV, ancla: '    if (pendingByTrack.has(t)) continue;', reemplazo: '' }],
    esperados: ['I_si_no_rapido_no_vuelve'],
  },
  {
    id: 'M4',
    que: 'el aviso se aplica sin comparar la playlist',
    prueba: PRUEBA,
    cambios: [{ archivo: FV, ancla: '  if (playlistId !== s.playlistId) return;', reemplazo: '' }],
    esperados: ['H_otra_playlist_no_enciende'],
  },
  {
    id: 'M5',
    que: 'visibilitychange no recarga',
    prueba: PRUEBA,
    cambios: [{ archivo: FV, ancla: "    if (document.visibilityState !== 'visible') return;", reemplazo: '    return;' }],
    esperados: ['E_otra_pestana_se_entera'],
  },
  {
    id: 'M6',
    que: 'freno en 0',
    prueba: PRUEBA,
    cambios: [{ archivo: FV, ancla: 'export const FRENO_VISIBLE_MS = 30_000;', reemplazo: 'export const FRENO_VISIBLE_MS = 0;' }],
    esperados: ['G_dentro_del_freno_no_pide', 'G_dos_seguidas_una_sola_vez'],
  },
  {
    id: 'M7',
    que: 'agregarPista avisa ANTES de que el servidor conteste',
    prueba: PRUEBA,
    cambios: [{ archivo: PA, ancla: '  let res;', reemplazo: '  let res;\n  avisar(playlistId, [trackId], true);' }],
    esperados: ['A1_no_antes_del_servidor', 'F_fallo_no_enciende', 'C_modulo_agregar_avisa_tras_el_exito', 'C_modulo_fallo_no_avisa'],
  },
];
