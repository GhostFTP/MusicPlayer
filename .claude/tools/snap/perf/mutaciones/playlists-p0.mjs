// Mutaciones de control de PLAYLIST-P0 (fix/playlists-p0): confirmación del bote de la TARJETA y
// "Mis favoritos" sin bote ni renombrar (Playlists.jsx, AddToPlaylistMenu.jsx).
// SÓLO DATOS LITERALES (sin lógica), con el formato de mutar.mjs: cada `ancla` tiene que aparecer
// EXACTAMENTE una vez en su archivo; si no, la mutación sale NO APLICÓ y no se toca nada. Las anclas van
// con \n: el driver las adapta si el archivo del árbol está en CRLF.
// ⚠️ mutar.mjs no está en esta rama: se corrieron con un driver fuera del repo (runner con build,
// --solo playlists-p0-func; restaura desde los bytes y verifica el sha256).
// `esperados` = los casos que deberían caer.
export const suites = ['playlists-p0-func'];

export const mutaciones = [
  {
    id: "P1",
    que: "sin confirmación: el bote de la tarjeta borra de un clic (lo de antes)",
    cambios: [
      {
        archivo: "music-client/src/components/Playlists.jsx",
        ancla: "onClick={e => { e.stopPropagation(); setConfirmCardId(pl.id); }}",
        reemplazo: "onClick={e => remove(pl.id, e)}",
      },
    ],
    esperados: ["un_clic_no_borra", "un_clic_abre_confirmacion", "confirmacion_nombra_playlist"],
  },
  {
    id: "P2",
    que: "Cancelar borra igual",
    cambios: [
      {
        archivo: "music-client/src/components/Playlists.jsx",
        ancla: "className=\"pl-del-cancel\" onClick={() => setConfirmCardId(null)}",
        reemplazo: "className=\"pl-del-cancel\" onClick={() => remove(pl.id)}",
      },
    ],
    esperados: ["cancelar_no_borra"],
  },
  {
    id: "P3",
    que: "la tarjeta de «Mis favoritos» muestra el bote",
    cambios: [
      {
        archivo: "music-client/src/components/Playlists.jsx",
        ancla: "{pl.id !== favId && (",
        reemplazo: "{true && (",
      },
    ],
    esperados: ["fav_tarjeta_sin_bote"],
  },
  {
    id: "P4",
    que: "el detalle de «Mis favoritos» muestra renombrar",
    cambios: [
      {
        archivo: "music-client/src/components/Playlists.jsx",
        ancla: "<EmojiPicker value={playlist.emoji || '🎵'} onChange={saveFavEmoji} />",
        reemplazo: "<><button className=\"btn-icon pl-edit\" title=\"Renombrar\" onClick={startRename}><EditIcon /></button><EmojiPicker value={playlist.emoji || '🎵'} onChange={saveFavEmoji} /></>",
      },
    ],
    esperados: ["fav_detalle_sin_renombrar"],
  },
  {
    id: "P5",
    que: "el detalle de «Mis favoritos» muestra el bote",
    cambios: [
      {
        archivo: "music-client/src/components/Playlists.jsx",
        ancla: "{!esFav && (",
        reemplazo: "{true && (",
      },
    ],
    esperados: ["fav_detalle_sin_bote"],
  },
  {
    id: "P6",
    que: "el menú \"+\" muestra renombrar y borrar en «Mis favoritos»",
    cambios: [
      {
        archivo: "music-client/src/components/AddToPlaylistMenu.jsx",
        ancla: "{pl.id !== favId && (",
        reemplazo: "{true && (",
      },
    ],
    esperados: ["fav_menu_sin_renombrar_ni_bote"],
  },
  {
    id: "P7",
    que: "favoritos por NOMBRE y no por la regla de utils/favorites.js (la copia más nueva pierde el bote)",
    cambios: [
      {
        archivo: "music-client/src/components/Playlists.jsx",
        ancla: "{pl.id !== favId && (",
        reemplazo: "{pl.name.trim() !== 'Mis favoritos' && (",
      },
    ],
    esperados: ["fav_copia_tarjeta_con_bote"],
  },
  {
    id: "P8",
    que: "el emoji de «Mis favoritos» deja de poder cambiarse (sin el picker)",
    cambios: [
      {
        archivo: "music-client/src/components/Playlists.jsx",
        ancla: "<EmojiPicker value={playlist.emoji || '🎵'} onChange={saveFavEmoji} />",
        reemplazo: "null",
      },
    ],
    esperados: ["fav_emoji_se_puede_cambiar", "fav_emoji_no_toca_nombre"],
  },
  {
    id: "P9",
    que: "cambiar el emoji de «Mis favoritos» manda también el nombre",
    cambios: [
      {
        archivo: "music-client/src/components/Playlists.jsx",
        ancla: "api.updatePlaylist(id, { emoji: next })",
        reemplazo: "api.updatePlaylist(id, { name: selected.playlist.name, emoji: next })",
      },
    ],
    esperados: ["fav_emoji_no_toca_nombre"],
  },
  {
    id: "P10",
    que: "vuelve el límite de 3 líneas en la pregunta de la tarjeta (se corta el nombre y el «»?»)",
    cambios: [
      {
        archivo: "music-client/src/styles/main.css",
        ancla: ".pl-del-confirm--card .pl-del-confirm-text {\n  overflow-wrap: anywhere;\n}",
        reemplazo: ".pl-del-confirm--card .pl-del-confirm-text {\n  overflow-wrap: anywhere;\n  display: -webkit-box;\n  -webkit-line-clamp: 3;\n  -webkit-box-orient: vertical;\n  overflow: hidden;\n}",
      },
    ],
    esperados: ["largo_completo_375", "largo_completo_344", "sin_espacios_completo_375", "sin_espacios_completo_344"],
  },
  {
    id: "P11",
    que: "sin partir palabras: un nombre largo sin espacios se sale de la tarjeta",
    cambios: [
      {
        archivo: "music-client/src/styles/main.css",
        ancla: ".pl-del-confirm--card .pl-del-confirm-text {\n  overflow-wrap: anywhere;\n}",
        reemplazo: ".pl-del-confirm--card .pl-del-confirm-text {\n}",
      },
    ],
    esperados: ["sin_espacios_completo_375", "sin_espacios_completo_344"],
  },
];
