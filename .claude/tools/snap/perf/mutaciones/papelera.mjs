// Mutaciones de control de la papelera de playlists (papelera-unit.mjs). SÓLO DATOS, mismo formato que
// fav-caminos.mjs: cada `ancla` aparece EXACTAMENTE una vez en el archivo (con los finales de línea pasados a LF
// antes de buscarla); si no, NO APLICÓ y no se toca nada. Todas son de servidor: no llevan build, y la suite
// corre sola contra su base temporal (no necesita el runner ni sus puertos).
// Se corrieron con un driver fuera del repo que restaura desde los bytes y verifica el sha256 después de cada una.
const PL = 'music-server/src/api/playlists.js';
const PP = 'music-server/src/playlists/papelera.js';
const DB = 'music-server/src/db/database.js';
const US = 'music-server/src/users/service.js';
const PRUEBA = { solo: ['papelera-unit'], build: false };

export const mutaciones = [
  {
    id: 'M1',
    que: 'DELETE /:id vuelve a borrar de verdad',
    prueba: PRUEBA,
    cambios: [{
      archivo: PL,
      ancla: `db.prepare("UPDATE playlists SET deleted_at = datetime('now') WHERE id = ? AND user_id = ? AND deleted_at IS NULL")`,
      reemplazo: `db.prepare("DELETE FROM playlists WHERE id = ? AND user_id = ? AND deleted_at IS NULL")`,
    }],
    esperados: ['borrar_204_marca_deleted_at', 'sale_en_papelera', 'restaurar_200_contrato', 'restaurada_vuelve_con_todo', 'para_siempre_204_con_cascada'],
  },
  {
    id: 'M2',
    que: 'GET / sin el filtro de la papelera',
    prueba: PRUEBA,
    cambios: [{ archivo: PL, ancla: '    WHERE p.user_id = ? AND p.deleted_at IS NULL\n', reemplazo: '    WHERE p.user_id = ?\n' }],
    esperados: ['borrada_no_sale_en_lista', 'app_vieja_delete_204_y_desaparece'],
  },
  {
    id: 'M3',
    que: 'GET /:id/tracks sin el filtro de la papelera',
    prueba: PRUEBA,
    cambios: [{
      archivo: PL,
      ancla: "router.get('/:id/tracks', (req, res) => {\n  const pl = playlistViva(req.params.id, req.user.id);",
      reemplazo: "router.get('/:id/tracks', (req, res) => {\n  const pl = db.prepare('SELECT * FROM playlists WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);",
    }],
    esperados: ['borrada_no_sale_en_tracks'],
  },
  {
    id: 'M4',
    que: 'POST /:id/tracks sin el filtro de la papelera',
    prueba: PRUEBA,
    cambios: [{
      archivo: PL,
      ancla: "  const pl = playlistViva(req.params.id, req.user.id);\n  if (!pl) return res.status(404).json({ error: 'Playlist not found' });\n\n  // Enteros",
      reemplazo: "  const pl = db.prepare('SELECT * FROM playlists WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);\n  if (!pl) return res.status(404).json({ error: 'Playlist not found' });\n\n  // Enteros",
    }],
    esperados: ['borrada_post_tracks_404'],
  },
  {
    id: 'M5',
    que: 'la limpieza borra sin mirar la edad',
    prueba: PRUEBA,
    cambios: [{
      archivo: PP,
      ancla: "WHERE deleted_at IS NOT NULL AND deleted_at <= datetime('now', ?)",
      reemplazo: 'WHERE deleted_at IS NOT NULL AND ? IS NOT NULL',
    }],
    esperados: ['limpieza_respeta_las_de_29_dias_y_vivas'],
  },
  {
    id: 'M6',
    que: 'sin el 409 al borrar «Mis favoritos»',
    prueba: PRUEBA,
    cambios: [{ archivo: PL, ancla: "  if (pl?.es_favoritos) return res.status(409).json(NO_FAVORITOS('borrar'));\n", reemplazo: '' }],
    esperados: ['favoritos_borrar_409'],
  },
  {
    id: 'M7',
    que: 'sin el 409 al renombrar «Mis favoritos»',
    prueba: PRUEBA,
    cambios: [{ archivo: PL, ancla: "  if (hasName && antes.es_favoritos) return res.status(409).json(NO_FAVORITOS('renombrar'));\n", reemplazo: '' }],
    esperados: ['favoritos_renombrar_409', 'favoritos_name_mismo_409_sin_tocar_emoji'],
  },
  {
    id: 'M8',
    que: 'restaurar sin la regla de «Mis favoritos» (vuelve con su nombre y sin marca)',
    prueba: PRUEBA,
    cambios: [{ archivo: PL, ancla: '  if (pl.es_favoritos || esNombreFavoritos(pl.name)) {', reemplazo: '  if (false) {' }],
    esperados: ['restaurar_favoritos_vieja_con_otra_activa'],
  },
  {
    id: 'M9',
    que: 'restaurar sin comprobar user_id',
    prueba: PRUEBA,
    cambios: [
      {
        archivo: PL,
        ancla: "'SELECT * FROM playlists WHERE id = ? AND user_id = ? AND deleted_at IS NOT NULL')\n    .get(req.params.id, req.user.id);",
        reemplazo: "'SELECT * FROM playlists WHERE id = ? AND deleted_at IS NOT NULL')\n    .get(req.params.id);",
      },
      {
        archivo: PL,
        ancla: "es_favoritos = ? WHERE id = ? AND user_id = ? AND deleted_at IS NOT NULL')\n    .run(name, fav, pl.id, req.user.id);",
        reemplazo: "es_favoritos = ? WHERE id = ? AND deleted_at IS NOT NULL')\n    .run(name, fav, pl.id);",
      },
      {
        archivo: PL,
        ancla: 'FROM playlists p WHERE p.id = ? AND p.user_id = ?`)\n    .get(pl.id, req.user.id);',
        reemplazo: 'FROM playlists p WHERE p.id = ?`)\n    .get(pl.id);',
      },
    ],
    esperados: ['ajena_restaurar_404'],
  },
  {
    id: 'M10',
    que: 'el panel de admin cuenta las de la papelera',
    prueba: PRUEBA,
    cambios: [{ archivo: US, ancla: 'p.user_id = u.id AND p.deleted_at IS NULL) AS playlists', reemplazo: 'p.user_id = u.id) AS playlists' }],
    esperados: ['admin_conteo_sin_borradas'],
  },
  {
    id: 'M11',
    que: 'el marcado inicial elige la MÁS NUEVA',
    prueba: PRUEBA,
    cambios: [{ archivo: DB, ancla: 'ORDER BY p2.created_at, p2.id', reemplazo: 'ORDER BY p2.created_at DESC, p2.id DESC' }],
    esperados: ['migracion_marca_la_mas_vieja'],
  },
];
