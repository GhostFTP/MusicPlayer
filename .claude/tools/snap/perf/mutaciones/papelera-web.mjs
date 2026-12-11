// Mutaciones de control de PAPELERA-P2 (la papelera en la web): cada una rompe UNA regla y tiene que caer en
// papelera-web-func, en el caso que la cuida. Mismo formato que fav-limpieza.mjs (SÓLO DATOS; cada `ancla`
// aparece EXACTAMENTE una vez; si no, NO APLICÓ y no se toca nada). Todas tocan la web y llevan build.
// Se corrieron con un driver fuera del repo (regresion.mjs --solo papelera-web-func, restaura los bytes y
// verifica el sha256 después de cada una; al final, un build limpio).
const PL = 'music-client/src/components/Playlists.jsx';
const PP = 'music-client/src/components/PapeleraPlaylists.jsx';
const FV = 'music-client/src/utils/favorites.js';
const PA = 'music-client/src/utils/playlistActions.js';   // borrarConDeshacer: el flujo de tarjeta, detalle y «+» (MERGE-1470)
const AM = 'music-client/src/components/AddToPlaylistMenu.jsx';
const prueba = { solo: ['papelera-web-func'], build: true };

export const mutaciones = [
  {
    id: 'W1a',
    que: 'restaurar sin refrescar la lista: Deshacer restaura en el servidor pero la tarjeta no vuelve a Playlists',
    prueba,
    cambios: [{ archivo: PL, ancla: '      alRestaurar: (fila) => setPlaylists(prev => enSuLugar(prev, fila)),', reemplazo: '      alRestaurar: () => {},' }],
    esperados: ['deshacer_restaura_en_su_lugar'],
  },
  {
    id: 'W1b',
    que: 'restaurar sin refrescar la lista: Restaurar en Ajustes avisa pero la fila se queda en «Playlists borradas»',
    prueba,
    cambios: [{ archivo: PP, ancla: '      const vuelta = await api.restaurarPlaylist(pl.id);', reemplazo: "      const vuelta = await api.restaurarPlaylist(pl.id);\n      if (vuelta) { toast(avisoRestaurada(vuelta)); return; }" }],
    esperados: ['restaurar_vuelve_a_la_lista_en_su_lugar'],
  },
  {
    id: 'W2',
    que: 'Deshacer que no restaura: el botón del aviso cierra el aviso y nada más',
    prueba,
    cambios: [{ archivo: PA, ancla: 'onClick: () => deshacerBorrado(id, antes, toast, { alRestaurar, alPerderla })', reemplazo: 'onClick: () => {}' }],
    esperados: ['deshacer_restaura_en_su_lugar', 'mas_borra_con_30_dias_y_deshacer'],
  },
  {
    id: 'W3',
    que: 'borrar para siempre sin confirmación: el botón de la fila purga de una',
    prueba,
    cambios: [{ archivo: PP, ancla: 'onClick={() => setConfirmando(pl.id)}', reemplazo: 'onClick={() => borrarParaSiempre(pl)}' }],
    esperados: ['borrar_para_siempre_pregunta_y_cancelar_no_borra'],
  },
  {
    id: 'W4a',
    que: 'tragarse el error 500 al borrar: el catch no avisa',
    prueba,
    cambios: [{ archivo: PA, ancla: "    toast(avisoDeFallo(err, 'borrar', antes?.name), { variant: 'warning' });", reemplazo: '    void err;' }],
    esperados: ['borrar_500_avisa_y_nada_cambia', 'mas_500_avisa_y_nada_cambia'],
  },
  {
    id: 'W4b',
    que: 'tragarse el error al restaurar (500, sin red, 404) en Ajustes',
    prueba,
    cambios: [{ archivo: PP, ancla: "      toast(avisoDeFallo(err, 'restaurar', pl.name), { variant: 'warning' });", reemplazo: '      void err;' }],
    esperados: ['restaurar_500_avisa_y_nada_cambia', 'restaurar_sin_red_avisa_y_nada_cambia', 'restaurar_404_relee_la_lista'],
  },
  {
    id: 'W5',
    que: 'tragarse el 409 de «Mis favoritos» al borrar (los demás errores siguen avisando)',
    prueba,
    cambios: [{ archivo: PA, ancla: "    toast(avisoDeFallo(err, 'borrar', antes?.name), { variant: 'warning' });", reemplazo: "    if (err?.status === 409) return false;\n    toast(avisoDeFallo(err, 'borrar', antes?.name), { variant: 'warning' });" }],
    esperados: ['favoritos_409_avisa_y_nada_cambia'],
  },
  {
    id: 'W6',
    que: 'ignorar es_favoritos: vuelve la regla vieja (id guardado, o la más vieja por nombre) aunque el servidor marque',
    prueba,
    cambios: [{ archivo: FV, ancla: "  if (list.some((p) => p && Object.prototype.hasOwnProperty.call(p, 'es_favoritos'))) {", reemplazo: '  if (false) {' }],
    esperados: ['favoritos_por_marca_aunque_guarde_otra', 'favoritos_por_marca_con_otro_nombre'],
  },
  {
    id: 'W7',
    que: 'mostrar las borradas en la lista de Playlists: tras borrar, la tarjeta se queda',
    prueba,
    cambios: [{ archivo: PL, ancla: '        setPlaylists(prev => prev.filter(p => p.id !== id));', reemplazo: '        void 0;' }],
    esperados: ['borrar_avisa_con_deshacer_y_sale_de_la_lista'],
  },
  // ── El «+» (MERGE-1470) ──
  {
    id: 'W8',
    que: 'el «+» borra como antes (directo a la API): sin aviso «Playlist borrada» ni «Deshacer»',
    prueba,
    cambios: [{ archivo: AM, ancla: '      await borrarConDeshacer(pl.id, pl, toast, {', reemplazo: '      await api.deletePlaylist(pl.id); setPlaylists(prev => prev.filter(p => p.id !== pl.id)); setConfirmId(null);\n      if (false) await borrarConDeshacer(pl.id, pl, toast, {' }],
    esperados: ['mas_borra_con_30_dias_y_deshacer'],
  },
  {
    id: 'W9',
    que: 'el «+» se traga el 500: los avisos de fallo (warning) no se muestran',
    prueba,
    cambios: [{ archivo: AM, ancla: '      await borrarConDeshacer(pl.id, pl, toast, {', reemplazo: "      await borrarConDeshacer(pl.id, pl, (t, o) => { if (o?.variant !== 'warning') toast(t, o); }, {" }],
    esperados: ['mas_500_avisa_y_nada_cambia'],
  },
  {
    id: 'W9b',
    que: 'el «+» saca la playlist de su lista ANTES de saber si se borró: tras un 500 ya no está',
    prueba,
    cambios: [{ archivo: AM, ancla: '      await borrarConDeshacer(pl.id, pl, toast, {', reemplazo: '      setPlaylists(prev => prev.filter(p => p.id !== pl.id));\n      await borrarConDeshacer(pl.id, pl, toast, {' }],
    esperados: ['mas_500_avisa_y_nada_cambia'],
  },
];
