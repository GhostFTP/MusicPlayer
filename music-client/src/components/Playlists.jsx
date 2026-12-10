import { useState, useEffect, useMemo, useRef } from 'react';
import { api, coverUrl, videoCoverUrl } from '../api/client.js';
import { usePlayer } from '../context/PlayerContext.jsx';
import QualityChip from './QualityChip.jsx';
import ShuffleButton from './ShuffleButton.jsx';
import EmojiPicker from './EmojiPicker.jsx';
import PlaylistCover from './PlaylistCover.jsx';
import { useContextMenu, ContextMenuButton } from './ContextMenu.jsx';
import { useLongPress } from '../utils/useLongPress.js';
import { useDragQueue } from '../context/DragQueueContext.jsx';
import { emojiHue } from '../utils/emojiHue.js';
import { fmtTotal } from '../utils/formatTotal.js';
import BackButton from './BackButton.jsx';
import { useToast } from './Toast.jsx';
import { favoritesIdIn, useFavorites, loadFavorites, isFavorite, toggleFavorite, favoritesSettled } from '../utils/favorites.js';
import {
  estadoFila, notaFila, videoReproducible, itemDeVideo, estadoSeccion, vistaSeccion,
  vistaSinCanciones, renglonSinCanciones, contadorDeLista, avisoVideosOmitidos,
} from '../utils/playlistVideos.js';
import { quitarVideo } from '../utils/videoPlaylistActions.js';
import { quitarPista } from '../utils/playlistActions.js';
import { AVISO_GUARDADA, DESHACER_MS, avisoDeFallo, avisoRestaurada, enSuLugar, filaRestaurada } from '../utils/papelera.js';
import SearchBox from './SearchBox.jsx';
import { useListFilter } from '../utils/useListFilter.js';

// Dónde busca el buscador de la LISTA: el nombre de la playlist (la tarjeta no tiene otro texto propio).
const LIST_SEARCH_FIELDS = ['name'];

export default function Playlists({ target, clearTarget, setDetailOpen, navigate }) {
  const [playlists, setPlaylists] = useState([]);
  const [loadError, setLoadError] = useState(null);
  const [newName,   setNewName]   = useState('');
  const [emoji,     setEmoji]     = useState('🎵');
  const [selected,  setSelected]  = useState(null); // { playlist, tracks, esFav, videos }
  const toast = useToast();
  const [renaming,  setRenaming]  = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false); // paso extra antes de borrar la playlist
  const [confirmCardId, setConfirmCardId] = useState(null);  // la tarjeta de la lista que pregunta antes de borrar
  const [renameVal, setRenameVal] = useState('');
  const [renameEmoji, setRenameEmoji] = useState('🎵');
  const [sortMode,  setSortMode]  = useState('added'); // 'added' | 'title' | 'artist' | 'album'
  const [sortDir,   setSortDir]   = useState('desc');  // 'asc' | 'desc'
  const [query,     setQuery]     = useState('');      // filtro del detalle (título/artista)
  // Buscador de la LISTA (utils/useListFilter.js) — aparte del `query` de arriba, que es el filtro del
  // detalle. Lista y detalle son este mismo componente, así que entrar a una playlist y volver conserva
  // el texto; cambiar de vista desmonta Playlists y lo borra. `shownPlaylists` es lo que se ve.
  const { query: listQuery, setQuery: setListQuery, activeQuery: listActiveQuery, filtered: shownPlaylists, touched: listTouched } = useListFilter(playlists, LIST_SEARCH_FIELDS);
  const { play, currentTrack, isPlaying } = usePlayer();
  // Menú contextual sobre las filas del detalle. Tipo PROPIO ('playlist-track'): es una pista
  // normal más "quitar de ESTA playlist", que sólo esta vista sabe hacer — por eso la función
  // viaja en el payload (`onRemove`) en vez de vivir en el menú o en el host global.
  const { openMenu } = useContextMenu();   // clic derecho (el gate de móvil lo pone el menú)
  const ctxPayload = (track) => ({ type: 'playlist-track', item: track, onRemove: () => removeTrack(track.id) });
  // C1 · long-press = el mismo menú en móvil. Acá importa el doble: en modo lista (que en el
  // teléfono es SIEMPRE) la celda .col-actions es display:none, así que sin esto no había ninguna
  // forma de quitar una pista de una playlist desde el celular.
  const bindPress = useLongPress((track, ev) => openMenu(ev, { ...ctxPayload(track), via: 'longpress' }));
  // Drag-to-enqueue (fase a): misma fila que TrackTable, mismo trato (ver el comentario de allá).
  // Encolar NO saca la pista de la playlist: es la misma copia que ya hace "agregar a la cola".
  const { dragProps } = useDragQueue();
  // Filas de VIDEO (V8e): el mismo menú, con su propio tipo ('playlist-video'). El payload lo arma
  // el detalle (`videoPayload`, más abajo): sabe si se puede ver, si sigue en el índice y cómo
  // quitarlo de ESTA playlist.
  const bindVideoPress = useLongPress((payload, ev) => openMenu(ev, { ...payload, via: 'longpress' }));

  // Función nombrada (no solo inline en el efecto) para poder reusarla desde
  // el botón "Reintentar" del estado de error.
  function loadPlaylists() {
    setLoadError(null);
    api.playlists().then(setPlaylists).catch(setLoadError);
  }

  useEffect(() => {
    loadPlaylists();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Consumo del target de navegación: reset vuelve a la lista; { id } abre el detalle de la
  // playlist (F1.3b: deep-link /playlists/42 y pop de ruta). El id llega como NÚMERO (coerción
  // en pathToState) → matchea p.id (PK INTEGER) con ===.
  useEffect(() => {
    // Con `tab` (tocar la pestaña activa, ver Layout.navigate) además se borra el buscador de la lista;
    // sin él es el atrás desde un detalle, que lo conserva.
    if (target?.reset) { setSelected(null); if (target.tab) setListQuery(''); clearTarget(); return; }
    if (target?.id == null || !playlists.length) return;
    const pl = playlists.find(p => p.id === target.id);
    if (pl) open(pl);
    clearTarget();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, playlists]);

  // SINCRONÍA CON EL CORAZÓN: con el detalle de "Mis favoritos" abierto, la lista sigue al store de
  // favoritos (utils/favorites.js), que es el que mueven el corazón de la barra, el del expandido y
  // el menú. Dos pasos, los dos colgados de `favVersion`:
  //   1. lo que DEJÓ de ser favorito se filtra acá mismo, al instante (el store es optimista);
  //   2. cuando el servidor ya se enteró, se relee la playlist: trae la pista recién agregada con sus
  //      datos y deja la lista como la tiene el servidor (también tras un rollback del store).
  // Sólo se cambia el array de pistas y las filas van por key: no hay parpadeo ni se pierde el scroll.
  const { version: favVersion } = useFavorites();
  const favPlId = selected?.esFav ? selected.playlist.id : null;
  const favTracks = favPlId != null ? selected.tracks : null;
  const favWas = useRef(new Set());   // las del detalle que el store daba por favoritas la última vez
  const favOpen = useRef(null);       // playlist para la que ya corrió el primer efecto (no relee al abrir)
  const favSeq = useRef(0);           // sólo se aplica la última relectura
  useEffect(() => {
    if (!favTracks) { favWas.current = new Set(); return; }
    const gone = new Set(favTracks.filter((t) => favWas.current.has(t.id) && !isFavorite(t.id)).map((t) => t.id));
    favWas.current = new Set(favTracks.filter((t) => isFavorite(t.id)).map((t) => t.id));
    if (gone.size) setSelected((cur) => (cur && cur.playlist.id === favPlId ? { ...cur, tracks: cur.tracks.filter((t) => !gone.has(t.id)) } : cur));
  }, [favVersion, favPlId, favTracks]);
  useEffect(() => {
    if (favPlId == null) { favOpen.current = null; return; }
    if (favOpen.current !== favPlId) { favOpen.current = favPlId; loadFavorites(); return; }
    const seq = ++favSeq.current;
    favoritesSettled().then(() => api.playlistTracks(favPlId)).then((fresh) => {
      if (seq !== favSeq.current) return;
      setSelected((cur) => (cur && cur.playlist.id === favPlId
        && !(cur.tracks.length === fresh.length && cur.tracks.every((t, i) => t.id === fresh[i].id))
        ? { ...cur, tracks: fresh } : cur));
    }).catch(() => {});
  }, [favVersion, favPlId]);
  // El contador de la tarjeta de la lista sigue a lo que muestra el detalle.
  const favCount = favTracks?.length;
  useEffect(() => {
    if (favPlId == null) return;
    setPlaylists((prev) => (prev.some((p) => p.id === favPlId && p.track_count !== favCount)
      ? prev.map((p) => (p.id === favPlId ? { ...p, track_count: favCount } : p)) : prev));
  }, [favPlId, favCount]);

  // Reporta a Layout si hay un detalle abierto (para el Esc de Player). Reactivo a
  // `selected`; el cleanup de desmontaje evita que el flag quede colgado en true.
  useEffect(() => { setDetailOpen(!!selected); }, [selected, setDetailOpen]);
  useEffect(() => () => setDetailOpen(false), [setDetailOpen]);

  async function create(e) {
    e.preventDefault();
    if (!newName.trim()) return;
    const pl = await api.createPlaylist(newName.trim(), emoji);
    setPlaylists(prev => [...prev, { ...pl, track_count: 0 }]);
    setNewName('');
    setEmoji('🎵');
    setListQuery('');   // con el buscador puesto, la nueva podía no coincidir y no verse: se limpia
  }

  // Borrar = mandar a la PAPELERA (PAPELERA-P1): se guarda RETENCION_DIAS días en Ajustes → Playlists
  // borradas. Si falla (500, base ocupada, sin red, o el 409 de «Mis favoritos» desde una pestaña vieja)
  // se avisa y la lista NO cambia. Si sale bien, el aviso trae «Deshacer», que la restaura y la vuelve a
  // poner en su lugar (created_at) sin recargar.
  async function remove(id, e) {
    e?.stopPropagation();
    const antes = playlists.find(p => p.id === id) ?? (selected?.playlist.id === id ? selected.playlist : null);
    try {
      await api.deletePlaylist(id);
    } catch (err) {
      setConfirmCardId(null);
      setConfirmDelete(false);
      toast(avisoDeFallo(err, 'borrar', antes?.name), { variant: 'warning' });
      return;
    }
    setConfirmCardId(null);
    setPlaylists(prev => prev.filter(p => p.id !== id));
    if (selected?.playlist.id === id) window.history.back();   // F1.3b: borrar la abierta = pop de ruta
    toast('Playlist borrada', { duration: DESHACER_MS, action: { label: 'Deshacer', onClick: () => deshacerBorrado(id, antes) } });
  }

  async function deshacerBorrado(id, antes) {
    let vuelta;
    try {
      vuelta = await api.restaurarPlaylist(id);
    } catch (err) {
      toast(avisoDeFallo(err, 'restaurar', antes?.name), { variant: 'warning' });
      if (err?.status === 404) loadPlaylists();   // ya no está en la papelera: la lista, como la tiene el servidor
      return;
    }
    setPlaylists(prev => enSuLugar(prev, filaRestaurada(vuelta, antes)));
    toast(avisoRestaurada(vuelta), vuelta.renombrada ? { variant: 'warning' } : undefined);
  }

  // VIDEOS DE LA PLAYLIST (V8b): se piden EN PARALELO con las canciones y no las frenan; si fallan,
  // sólo la sección muestra su error (con Reintentar). "Mis favoritos" no lleva videos: ni se piden.
  // `videos` es la carga: { status: 'loading'|'ok'|'error', fallo, videos } (utils/playlistVideos.js).
  function fetchVideos(id) {
    return api.playlistVideos(id).then(
      (d) => ({ status: 'ok', fallo: null, videos: Array.isArray(d?.videos) ? d.videos : [] }),
      (e) => ({
        status: 'error',
        fallo: e?.status === 401 ? 'sesion' : e?.status === 404 ? 'playlist-no-existe' : 'error',
        videos: [],
      }),
    );
  }
  // La respuesta sólo se aplica si sigue abierta ESA playlist.
  function applyVideos(id, pending) {
    pending.then((carga) => setSelected((cur) => (cur && cur.playlist.id === id ? { ...cur, videos: carga } : cur)));
  }
  function retryVideos() {
    const id = selected.playlist.id;
    setSelected((cur) => ({ ...cur, videos: { status: 'loading', fallo: null, videos: [] } }));
    applyVideos(id, fetchVideos(id));
  }

  async function open(playlist) {
    const esFav = playlist.id === favoritesIdIn(playlists);
    const pendingVideos = esFav ? null : fetchVideos(playlist.id);
    const tracks = await api.playlistTracks(playlist.id);
    setSelected({ playlist, tracks, esFav, videos: esFav ? null : { status: 'loading', fallo: null, videos: [] } });
    if (pendingVideos) applyVideos(playlist.id, pendingVideos);
    setRenaming(false);
    setConfirmDelete(false); // sin confirmación de borrado a medias al abrir otra playlist
    setConfirmCardId(null);  // ni la de una tarjeta, al volver a la lista
    setSortMode('added');   // cada playlist abre en el default: Añadido ↓
    setSortDir('desc');
    setQuery('');           // y sin filtro (el buscador arranca vacío por playlist)
  }

  function startRename() {
    setConfirmDelete(false); // renombrar y confirmar-borrado son excluyentes
    setRenameVal(selected.playlist.name);
    setRenameEmoji(selected.playlist.emoji || '🎵');
    setRenaming(true);
  }

  async function saveRename(e) {
    e.preventDefault();
    const name = renameVal.trim();
    if (!name) return;
    const updated = await api.updatePlaylist(selected.playlist.id, { name, emoji: renameEmoji });
    setSelected(s => ({ ...s, playlist: { ...s.playlist, name: updated.name, emoji: updated.emoji } }));
    setPlaylists(prev => prev.map(p => (p.id === updated.id ? { ...p, name: updated.name, emoji: updated.emoji } : p)));
    setRenaming(false);
  }

  // "Mis favoritos" no se renombra ni se borra, pero su emoji se sigue pudiendo cambiar: antes vivía
  // dentro del formulario de renombrar, así que acá queda el picker solo y se guarda SÓLO el emoji
  // (el PATCH acepta { emoji } sin nombre). Si falla, el emoji se queda como estaba.
  async function saveFavEmoji(next) {
    const id = selected.playlist.id;
    const updated = await api.updatePlaylist(id, { emoji: next }).catch(() => null);
    if (!updated) return;
    setSelected(s => (s && s.playlist.id === id ? { ...s, playlist: { ...s.playlist, emoji: updated.emoji } } : s));
    setPlaylists(prev => prev.map(p => (p.id === id ? { ...p, emoji: updated.emoji } : p)));
  }

  // `e` es opcional: cuando la corre el menú contextual no hay evento de fila que frenar (el
  // menú ya paró la propagación al abrirse); cuando la corría el botón "✕" de la fila, sí.
  async function removeTrack(trackId, e) {
    e?.stopPropagation();
    // En "Mis favoritos" quitar ES apagar el corazón: va por el store (optimista, con rollback y su
    // aviso) y la fila se va por el efecto de arriba. Si el store no la tiene por favorita (quedó
    // viejo), sigue el camino directo de siempre — que pasa por quitarPista para que el aviso de
    // playlistActions.js también llegue al corazón (1.46.4).
    if (selected.esFav) {
      await loadFavorites();
      if (isFavorite(trackId)) { toggleFavorite(trackId, (msg) => toast(msg, { variant: 'warning' })); return; }
    }
    await quitarPista(selected.playlist.id, trackId);
    setSelected(s => ({ ...s, tracks: s.tracks.filter(t => t.id !== trackId) }));
    setPlaylists(prev => prev.map(p =>
      p.id === selected.playlist.id ? { ...p, track_count: Math.max(0, (p.track_count ?? 1) - 1) } : p
    ));
  }

  // Quitar un VIDEO de la playlist abierta (V8e), como la hoja de iOS: el aviso sale siempre
  // ("Quitado de la playlist" o el error), y sólo con un 204 la fila se va y bajan los contadores.
  // Si era el último y no hay canciones, el detalle pasa solo a "Playlist vacía". La cola no se toca.
  async function removeVideo(videoId) {
    const plId = selected.playlist.id;
    const r = await quitarVideo(plId, videoId, toast);
    if (r !== 'ok') return;
    setSelected((cur) => (cur && cur.playlist.id === plId && cur.videos?.status === 'ok'
      ? { ...cur, videos: { ...cur.videos, videos: cur.videos.videos.filter((v) => v.id !== videoId) } }
      : cur));
    setPlaylists((prev) => prev.map((pl) => (pl.id === plId ? { ...pl, video_count: Math.max(0, (pl.video_count ?? 1) - 1) } : pl)));
  }

  // Cambiar de modo arranca en su dirección natural (texto A-Z asc, Añadido desc);
  // tocar el modo YA activo voltea la dirección (toggle asc/desc fusionado).
  function cycleSort(key) {
    if (sortMode === key) {
      setSortDir(d => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortMode(key);
      setSortDir(key === 'added' ? 'desc' : 'asc');
    }
  }

  // Array FILTRADO + ORDENADO derivado UNA vez: lo usa tanto el .map() como el
  // índice de play(), para que la pista que suena coincida con la fila visible.
  // El buscador reduce (filtro sobre título/artista, acento/case-insensible), el
  // Riel ordena. .filter() devuelve array nuevo y sortTracks copia con [...tracks]
  // → selected.tracks NUNCA se muta.
  const sortedTracks = useMemo(() => {
    if (!selected) return [];
    const q = norm(query.trim());
    const base = q
      ? selected.tracks.filter(t => norm(t.title).includes(q) || norm(t.artist).includes(q))
      : selected.tracks;
    return sortTracks(base, sortMode, sortDir);
  }, [selected, sortMode, sortDir, query]);

  // ── Detalle de una playlist ──────────────────────────────
  if (selected) {
    const { playlist, tracks } = selected;
    // Duración total: derivada 100% en cliente sumando track.duration (dato ya
    // cargado, el mismo que usa fmt() en la tabla). Tolera null/0. Si el total
    // da 0 → null y el segmento de duración no se muestra (evita "0 min").
    const totalLabel = fmtTotal(tracks.reduce((s, t) => s + (t.duration || 0), 0));
    // Portada del hero: primeras 4 pistas CON carátula, en orden de `selected.tracks`
    // (NO `sortedTracks`, que reordena por el Riel y filtra por el buscador → la
    // portada debe ser ESTABLE). .filter().slice().map() son lecturas: no mutan.
    const heroCoverIds = tracks.filter(t => t.cover_path != null).slice(0, 4).map(t => t.id);

    // Videos (V8b/V8c), con las reglas de la pantalla de iOS (utils/playlistVideos.js). Reproducir =
    // las canciones visibles (buscador + Riel, como hoy) y AL FINAL los videos reproducibles en su
    // orden; Mix = todo barajado. El buscador y el Riel no tocan los videos. Los que no se pueden
    // ver quedan afuera, con el aviso de iOS.
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const { esFav } = selected;
    const carga = selected.videos;
    const estado = esFav ? 'vacia' : estadoSeccion({ offline, carga });
    const vista = vistaSeccion({ esFav, estado, fallo: carga?.fallo ?? null });
    const filasVideo = carga?.status === 'ok' ? carga.videos : [];
    const itemsVideo = filasVideo.filter((v) => videoReproducible(v, offline)).map(itemDeVideo);
    const omitidos = filasVideo.length - itemsVideo.length;
    const avisarOmitidos = () => {
      const texto = avisoVideosOmitidos(omitidos, offline);
      if (texto) toast(texto, { variant: 'warning' });
    };
    // El "· N videos" del encabezado, como iOS (playlist.tsx:293-298): con la sección en lista, los
    // cargados; mientras carga, el video_count de la lista (así no aparece tarde); en cualquier otro
    // estado (error, vacía, sin red, "Mis favoritos"), nada.
    const nVideos = vista === 'lista' ? filasVideo.length : (!esFav && estado === 'cargando' ? (playlist.video_count ?? 0) : 0);
    const sinCanciones = tracks.length === 0 ? vistaSinCanciones({ esFav, estado, vista }) : null;
    const playVideoRow = (id) => play(itemsVideo, itemsVideo.findIndex((it) => it.id === id), { vista: true });
    // El payload del menú de una fila de video (ContextMenu, case 'playlist-video').
    const videoPayload = (v) => ({
      type: 'playlist-video',
      item: itemDeVideo(v),
      playable: videoReproducible(v, offline),
      disponibilidad: v.available === true ? 'si' : v.available === false ? 'no' : 'desconocida',
      fromPlaylistId: playlist.id,
      onRemoveVideo: () => removeVideo(v.id),
      onPlaylistsChanged: loadPlaylists,   // agregó a OTRA playlist o creó una: la lista se refresca
    });
    const videoRowPress = (v, tocable) => bindVideoPress(videoPayload(v), {
      onClick: tocable ? () => playVideoRow(v.id) : undefined,
      onContextMenu: (e) => openMenu(e, videoPayload(v)),
    });
    return (
      <div>
        <BackButton label="Todas las playlists" view="playlists" onList={() => navigate('playlists')} />

        <div className="detail-hero pl-hero" style={{ '--h': emojiHue(playlist.emoji) }}>
          <div className="detail-hero-cover placeholder pl-hero-cover">
            <PlaylistCover ids={heroCoverIds} emoji={playlist.emoji} />
          </div>
          <div className="detail-hero-info">
            {renaming ? (
              <form className="pl-rename" onSubmit={saveRename}>
                <EmojiPicker value={renameEmoji} onChange={setRenameEmoji} />
                <input
                  value={renameVal}
                  onChange={e => setRenameVal(e.target.value)}
                  placeholder="Nombre de la playlist"
                  autoFocus
                />
                <button className="btn-primary" type="submit">Guardar</button>
                <button className="btn-icon" type="button" title="Cancelar" onClick={() => setRenaming(false)}>
                  ✕
                </button>
              </form>
            ) : (
              <>
                <div className="detail-kicker pl-kicker">Playlist</div>
                <h1 className="detail-title pl-detail-title">
                  {playlist.name}
                  {esFav ? (
                    <EmojiPicker value={playlist.emoji || '🎵'} onChange={saveFavEmoji} />
                  ) : (
                    <button className="btn-icon pl-edit" title="Renombrar" onClick={startRename}>
                      <EditIcon />
                    </button>
                  )}
                </h1>
                <div className="detail-meta">
                  {contadorDeLista(tracks.length, nVideos)}
                  {totalLabel && <> · {totalLabel}</>}
                </div>
                <div className="pl-detail-actions">
                  {confirmDelete ? (
                    <div className="pl-del-confirm" role="alertdialog" aria-label="Confirmar borrado de la playlist">
                      <div className="pl-del-confirm-cuerpo">
                        <span className="pl-del-confirm-text">¿Seguro que quieres borrar esta playlist?</span>
                        <span className="pl-del-confirm-nota">{AVISO_GUARDADA}</span>
                      </div>
                      <button
                        type="button"
                        className="pl-del-cancel"
                        onClick={() => setConfirmDelete(false)}
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        className="pl-del-confirm-btn"
                        onClick={() => remove(playlist.id)}
                      >
                        Borrar
                      </button>
                    </div>
                  ) : (
                    <>
                      {(tracks.length > 0 || filasVideo.length > 0) && (
                        <>
                          <button
                            className="btn-primary"
                            onClick={() => { play([...sortedTracks, ...itemsVideo], 0, { enOrden: true }); avisarOmitidos(); }}
                            disabled={sortedTracks.length + itemsVideo.length === 0}
                          >
                            ▶ Reproducir
                          </button>
                          <ShuffleButton tracks={[...(query.trim() ? sortedTracks : tracks), ...itemsVideo]} onPlayed={avisarOmitidos} />
                        </>
                      )}
                      {!esFav && (
                        <button
                          className="btn-icon pl-del-action"
                          title="Eliminar playlist"
                          onClick={() => setConfirmDelete(true)}
                        >
                          <TrashIcon />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {tracks.length === 0 ? (
          // Cero canciones, como la pantalla de iOS: mientras cargan los videos, spinner y ningún
          // texto de vacío; con videos, sólo la sección de abajo (el encabezado ya dice
          // "0 canciones · N videos"); "Sin canciones." con la sección en error o si de los videos
          // no se sabe nada; "Playlist vacía" sólo si se confirmó que tampoco hay videos.
          sinCanciones === 'spinner' ? (
            <div className="spinner">Cargando…</div>
          ) : sinCanciones === 'sin-canciones' || (sinCanciones === 'con-videos' && renglonSinCanciones(vista)) ? (
            <div className="pl-sin-canciones">Sin canciones.</div>
          ) : sinCanciones === 'con-videos' ? null : (
          <div className="empty-state">
            <div className="empty-icon">🎶</div>
            <div className="empty-title">Playlist vacía</div>
            <div className="empty-sub">Busca canciones en la Biblioteca y añádelas con el botón “+”.</div>
          </div>
          )
        ) : (
          <>
          <div
            className="pl-search"
            role="search"
            style={{ '--h': emojiHue(playlist.emoji) }}
          >
            <SearchIcon />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              // El Esc se queda acá (como en SearchBox.jsx): si siguiera hasta el Esc global de
              // Player, además de limpiar el filtro cerraría la cola o el expandido.
              onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setQuery(''); } }}
              placeholder="Filtrar en esta playlist…"
              aria-label="Filtrar canciones de la playlist"
            />
            {query && (
              <button
                type="button"
                className="pl-search-clear"
                aria-label="Limpiar filtro"
                onClick={() => setQuery('')}
              >
                <XIcon />
              </button>
            )}
          </div>
          <div
            className="pl-sortbar"
            role="group"
            aria-label="Ordenar pistas"
            style={{ '--h': emojiHue(playlist.emoji) }}
          >
            {SORT_MODES.map(m => {
              const isActive = sortMode === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  className={`pl-sort-seg${isActive ? ' active' : ''}`}
                  aria-pressed={isActive}
                  aria-label={isActive
                    ? `${m.label}, ${sortDir === 'asc' ? 'ascendente' : 'descendente'} (tocar para invertir)`
                    : `Ordenar por ${m.label}`}
                  onClick={() => cycleSort(m.key)}
                >
                  <span className="pl-sort-label">{m.label}</span>
                  {isActive && (
                    <span className="pl-sort-arrow" key={sortDir} aria-hidden="true">
                      {sortDir === 'asc' ? '↑' : '↓'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {sortedTracks.length === 0 ? (
            <div className="empty-state pl-search-empty">
              <div className="empty-icon">🔎</div>
              <div className="empty-title">Sin coincidencias</div>
              <div className="empty-sub">Ninguna canción coincide con «{query.trim()}».</div>
            </div>
          ) : (
          <table className="track-table">
            <thead>
              <tr>
                <th className="col-num">#</th>
                <th>Título</th>
                <th className="col-artist">Artista</th>
                <th className="col-album">Álbum</th>
                <th className="col-quality">Calidad</th>
                <th className="col-time">⏱</th>
                <th className="col-actions"></th>
              </tr>
            </thead>
            <tbody>
              {sortedTracks.map((track, i) => {
                const active = currentTrack?.id === track.id;
                return (
                  <tr
                    key={track.id}
                    className={`track-row${active ? ' playing' : ''}`}
                    {...bindPress(track, {
                      onClick: () => play(sortedTracks, i, { vista: true }),
                      onContextMenu: (e) => openMenu(e, ctxPayload(track)),
                    })}
                    {...dragProps(track)}
                  >
                    <td className="col-num">
                      <span className={`track-num${active ? ' active' : ''}`}>
                        {active && isPlaying ? '▶' : i + 1}
                      </span>
                      <span className="track-play-icon">▶</span>
                    </td>
                    <td>
                      <div className="track-info-cell">
                        {/* draggable={false}: ver TrackTable — si no, agarrar por la carátula
                            arrancaría el arrastre nativo de la imagen en vez del de la fila. */}
                        {track.cover_path
                          ? <img className="track-art" src={coverUrl(track.id, { thumb: true })} alt="" loading="lazy" draggable={false} />
                          : <div className="track-art-placeholder">♪</div>
                        }
                        <div className="track-text">
                          <div className={`track-title${active ? ' active' : ''}`}>
                            {track.title ?? 'Sin título'}
                          </div>
                          <div className="track-sub">
                            <span className="track-artist">{track.artist ?? '—'}</span>
                            <QualityChip track={track} className="chip-inline" />
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="col-artist track-artist">{track.artist ?? '—'}</td>
                    <td className="col-album track-album">{track.album ?? '—'}</td>
                    <td className="col-quality"><QualityChip track={track} /></td>
                    <td className="col-time">{fmt(track.duration)}</td>
                    {/* El "✕" de quitar se ABSORBIÓ en el "⋯", igual que el "+" en las otras
                        vistas: un solo botón por fila que abre todas las acciones, y "quitar de
                        esta playlist" pasa a ser el primer ítem del menú. Así Playlists deja de
                        ser la excepción con botón propio. */}
                    <td className="col-actions">
                      <ContextMenuButton
                        type="playlist-track"
                        item={track}
                        extra={{ onRemove: () => removeTrack(track.id) }}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          )}
          </>
        )}

        {vista !== 'oculta' && (
          <SeccionVideos
            vista={vista}
            filas={filasVideo}
            offline={offline}
            currentId={currentTrack?.kind === 'video' ? currentTrack.id : null}
            rowPress={videoRowPress}
            onRetry={retryVideos}
          />
        )}
      </div>
    );
  }

  // ── Lista de playlists ───────────────────────────────────
  const favId = favoritesIdIn(playlists);   // su tarjeta no lleva bote
  return (
    <div>
      <div className="section-header">
        <h1 className="section-title">Playlists</h1>
        {/* Sólo si hay playlists: sin ninguna no hay nada que buscar y el vacío queda como siempre.
            Va FUERA del <form> de abajo: Enter acá no crea nada. */}
        {playlists.length > 0 && (
          <SearchBox value={listQuery} onChange={setListQuery} placeholder="Buscar playlist…" label="Buscar en playlists" />
        )}
      </div>

      <form className="new-playlist-form" onSubmit={create}>
        <EmojiPicker value={emoji} onChange={setEmoji} />
        <input
          value={newName}
          onChange={e => setNewName(e.target.value)}
          placeholder="Nueva playlist…"
          aria-label="Nombre de la playlist nueva"
        />
        <button className="btn-primary" type="submit">Crear</button>
      </form>

      {loadError ? (
        <div className="empty-state">
          <div className="empty-icon">⚠️</div>
          <div className="empty-title">No se pudieron cargar las playlists</div>
          <div className="empty-sub">Intenta de nuevo en un momento.</div>
          <button className="btn-primary" onClick={loadPlaylists}>Reintentar</button>
        </div>
      ) : playlists.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🎶</div>
          <div className="empty-title">Sin playlists</div>
          <div className="empty-sub">Crea una playlist para organizar tu música.</div>
        </div>
      ) : (
        <>
        <div className="view-actions">
          <span className="section-count">{shownPlaylists.length} {shownPlaylists.length === 1 ? 'playlist' : 'playlists'}</span>
        </div>
        {shownPlaylists.length === 0 ? (
        // Hay playlists pero ninguna coincide: la cabecera, el buscador y "Nueva playlist…" siguen arriba.
        <div className="empty-state">
          <div className="empty-icon">🎶</div>
          <div className="empty-title">Sin resultados para «{listActiveQuery}»</div>
        </div>
        ) : (
        // --still: ya se usó el buscador → sin entrada escalonada (ver `touched` en useListFilter).
        <ul className={listTouched ? 'playlist-list playlist-list--still' : 'playlist-list'}>
          {shownPlaylists.map((pl, idx) => {
            const n = pl.track_count ?? 0;
            const confirmando = confirmCardId === pl.id;
            return (
              <li
                key={pl.id}
                className={confirmando ? 'playlist-item playlist-item--confirm' : 'playlist-item'}
                style={{ '--h': emojiHue(pl.emoji), '--i': idx }}
                onClick={() => navigate('playlists', { id: pl.id })}
              >
                {confirmando ? (
                  // El bote de la tarjeta borraba de un clic. Ahora pregunta, con el mismo patrón que el
                  // detalle y nombrando la playlist. Los clics de adentro no llegan a la tarjeta (no abren).
                  <div
                    className="pl-del-confirm pl-del-confirm--card"
                    role="alertdialog"
                    aria-label={`Confirmar borrado de la playlist ${pl.name}`}
                    onClick={e => e.stopPropagation()}
                  >
                    <div className="pl-del-confirm-cuerpo">
                      <span className="pl-del-confirm-text">¿Seguro que quieres borrar «{pl.name}»?</span>
                      <span className="pl-del-confirm-nota">{AVISO_GUARDADA}</span>
                    </div>
                    <button type="button" className="pl-del-cancel" onClick={() => setConfirmCardId(null)}>
                      Cancelar
                    </button>
                    <button type="button" className="pl-del-confirm-btn" onClick={() => remove(pl.id)}>
                      Borrar
                    </button>
                  </div>
                ) : (
                  <>
                    <span className="playlist-medallion">
                      <PlaylistCover ids={parseCovers(pl.sample_covers)} emoji={pl.emoji} lazy />
                    </span>
                    <div className="playlist-card-text">
                      <div className="playlist-name">{pl.name}</div>
                      <div className="playlist-meta">{contadorDeLista(n, pl.video_count)}</div>
                    </div>
                    {/* "Mis favoritos" no se borra (la misma regla que el corazón: utils/favorites.js). */}
                    {pl.id !== favId && (
                      <button
                        className="playlist-del"
                        title="Eliminar playlist"
                        aria-label={`Eliminar playlist ${pl.name}`}
                        onClick={e => { e.stopPropagation(); setConfirmCardId(pl.id); }}
                      >
                        <TrashIcon />
                      </button>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
        )}
        </>
      )}
    </div>
  );
}

// Sección "Videos · N" al pie del detalle (V8b). vista 'lista' → las filas; 'error' → el aviso con
// Reintentar (que vuelve a pedir SÓLO los videos). Una fila que no se puede ver queda apagada, con la
// nota de iOS en lugar de año/duración, y no reacciona al toque. Tocar una que sí arma la cola con
// los videos reproducibles de la playlist, desde la tocada (como tocar una canción en un listado).
function SeccionVideos({ vista, filas, offline, currentId, rowPress, onRetry }) {
  return (
    <section className="pl-videos" aria-label="Videos">
      <h2 className="pl-videos-title">{vista === 'lista' ? `Videos · ${filas.length}` : 'Videos'}</h2>
      {vista === 'error' ? (
        <div className="pl-videos-error">
          <span>No se pudieron cargar los videos</span>
          <button type="button" className="btn-primary" onClick={onRetry}>Reintentar</button>
        </div>
      ) : (
        <ul className="pl-video-list">
          {filas.map((v) => {
            const e = estadoFila(v, offline);
            const tocable = videoReproducible(v, offline);
            const nota = notaFila(e);
            const meta = nota ?? [v.year, v.duration ? fmt(v.duration) : null].filter(Boolean).join(' · ');
            return (
              <li
                key={v.id}
                className={`pl-video-row${tocable ? '' : ' off'}${currentId === v.id ? ' playing' : ''}`}
                {...rowPress(v, tocable)}
                aria-disabled={tocable ? undefined : 'true'}
              >
                <span className="pl-video-cover">
                  {v.has_cover && e === 'disponible'
                    ? <img src={videoCoverUrl(v.id)} alt="" loading="lazy" draggable={false} />
                    : <span className="pl-video-ph">🎬</span>}
                </span>
                <span className="pl-video-text">
                  <span className="pl-video-title">{v.title ?? 'Sin título'}</span>
                  <span className="pl-video-artist">{v.artist ?? '—'}</span>
                  {meta && <span className="pl-video-meta">{meta}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// Modos del "Riel Prisma". 'added' usa pt.position (proxy real de fecha de agregado,
// ya viene en cada track); el resto son campos de texto nullable.
const SORT_MODES = [
  { key: 'added',  label: 'Añadido', field: 'position' },
  { key: 'title',  label: 'Título',  field: 'title' },
  { key: 'artist', label: 'Artista', field: 'artist' },
  { key: 'album',  label: 'Álbum',   field: 'album' },
];

// Parsea `pl.sample_covers` del backend: array de track-ids de las primeras 4
// pistas CON carátula (por `position`). Llega como string JSON ("[12,45,78]"),
// puede venir null/ausente. Guarda con try/catch → [] si falla (el collage cae
// al fallback del emoji). Tolera un array ya parseado por si acaso.
function parseCovers(raw) {
  if (Array.isArray(raw)) return raw;
  try { return JSON.parse(raw || '[]'); } catch { return []; }
}

// Normaliza para el filtro del buscador: minúsculas + sin diacríticos (NFD +
// quitar el bloque de combining marks). Conserva espacios/dígitos → "nujabes" ==
// "Nujabes", "daft" matchea "Daft Punk". Puro, cero backend.
function norm(s) {
  return (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// Ordena una COPIA (nunca muta el original). Comparadores tolerantes a null:
// title/artist/album vacíos van SIEMPRE al final, en ambas direcciones (no se
// invierten con el toggle). localeCompare con acentos/ñ y orden numérico natural.
function sortTracks(tracks, mode, dir) {
  const arr = [...tracks];
  const sign = dir === 'asc' ? 1 : -1;

  if (mode === 'added') {
    arr.sort((a, b) => sign * ((a.position ?? 0) - (b.position ?? 0)));
    return arr;
  }

  const field = mode === 'artist' ? 'artist' : mode === 'album' ? 'album' : 'title';
  arr.sort((a, b) => {
    const av = a[field];
    const bv = b[field];
    const aEmpty = av == null || av === '';
    const bEmpty = bv == null || bv === '';
    if (aEmpty && bEmpty) return 0;
    if (aEmpty) return 1;   // null/vacío al fondo, sin importar la dirección
    if (bEmpty) return -1;
    return sign * av.localeCompare(bv, undefined, { sensitivity: 'base', numeric: true });
  });
  return arr;
}

function fmt(s) {
  if (!s) return '—';
  return `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, '0')}`;
}

function TrashIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <polyline points="3,6 5,6 21,6"/><path d="M19,6l-1,14H6L5,6"/><path d="M10,11v6"/><path d="M14,11v6"/><path d="M9,6V4h6v2"/>
    </svg>
  );
}

function EditIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/>
    </svg>
  );
}

function XIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
    </svg>
  );
}
