// mapa-suites.mjs — qué suites del baseline corre la REGRESIÓN RÁPIDA según los archivos tocados (lo lee rapida.mjs).
// SÓLO DATOS. Reglas (las aplica rapida.mjs, no este archivo):
//   · Rutas relativas a la raíz del repo, con «/». Una ruta que termina en «/» es una CARPETA (todo lo que cuelga);
//     si no, es un ARCHIVO exacto.
//   · COMPARTIDOS: tocar cualquiera ⇒ regresión COMPLETA (lo usa casi todo, ningún grupo alcanza).
//   · baseline.json NO es compartido: rapida.mjs lo compara contra el de la base. Agregar suites o cambiar sus entradas
//     corre esas suites (+ el humo); borrar o renombrar alguna ⇒ completa.
//   · HUMO: corre SIEMPRE, toque lo que toque.
//   · GRUPOS: cada archivo tocado suma las suites de TODOS los grupos que lo nombran.
//   · Código de la app (music-client/ o music-server/) que no está en ningún grupo ni en compartidos ⇒ COMPLETA
//     (lo nuevo y sin mapear no se adivina). Fuera de la app (docs, skills, CHANGELOG…) ⇒ sólo humo.
//   · Tooling de pruebas (.claude/tools/snap/perf/): una suite tocada se corre ella; un ayudante tocado corre las
//     suites que lo importan (también de forma indirecta); los de COMPARTIDOS ⇒ completa.
//   · Validación (rapida.mjs falla con código 3 si no se cumple): toda suite del baseline está en al menos un GRUPO
//     (el humo no cuenta) y toda suite que nombra este mapa existe en el baseline.
// Si se agrega una suite al baseline, hay que sumarla acá: si no, rapida.mjs no arranca.

const C = 'music-client/src/';
const S = 'music-server/src/';
const P = '.claude/tools/snap/perf/';

export const compartidos = [
  `${C}context/PlayerContext.jsx`, `${C}context/RadioContext.jsx`, `${C}styles/main.css`,
  `${C}App.jsx`, `${C}components/Layout.jsx`, `${C}main.jsx`, `${C}api/client.js`,
  'music-client/index.html', 'music-client/vite.config.js', 'music-client/package.json', 'music-client/package-lock.json',
  'music-server/server.js', 'music-server/package.json', 'music-server/package-lock.json',
  `${S}db/`, `${S}auth/jwt.js`,
  `${P}regresion.mjs`, `${P}video-fixtures.mjs`, '.claude/tools/snap/session.mjs', '.claude/tools/snap/package.json',
];

// 13 suites, ~3 min (tiempos de TESTS-RAPIDOS-0): reproductor, búsqueda local, navegación, rutas, radio (lógica),
// servidor (lógica), playlists, videos y novedades.
export const humo = [
  'func', 'func2', 'func-search', 'nav-real', 'back-func', 'albview-func', 'routes-unit', 'radio-unit',
  'servidor-unit', 'radio-inicio-func', 'playlists-p0-func', 'video-grid-func', 'search-changelog-func',
];

export const grupos = {
  reproductor: {
    archivos: [
      `${C}components/Player.jsx`, `${C}components/QueueOverlay.jsx`, `${C}components/LyricsPanel.jsx`,
      `${C}components/InfoPanel.jsx`, `${C}components/QualityChip.jsx`, `${C}components/ContextMenu.jsx`,
      `${C}components/ShuffleButton.jsx`, `${C}context/DragQueueContext.jsx`,
      `${C}utils/itemTracks.js`, `${C}utils/mixPlayback.js`, `${C}utils/useMixShortcut.js`, `${C}utils/trackMeta.js`,
      `${C}utils/useWindowedRows.js`, `${C}utils/viewTracks.js`,
      `${S}stream/`, `${S}lyrics/`, `${S}api/tracks.js`,
    ],
    suites: [
      'func', 'func2', 'expandido-hit-func', 'mix-func', 'mix-a11y', 'mix-shortcut', 'mix-orden-func',
      'fin-de-cola-func', 'queue-func', 'motor-func', 'teclado-func', 'rows', 'drag-touch-func', 'tablet-longpress-func',
      'touch-areas-func', 'share-func', 'year-menu-func',
    ],
  },
  escuchas: {
    archivos: [`${C}utils/playCounter.js`, `${C}utils/usePlayLogger.js`, `${C}utils/playsOutbox.js`, `${S}api/plays.js`],
    suites: ['plays-unit', 'plays-func'],
  },
  compartir: {
    archivos: [`${C}utils/share.js`, `${C}components/ShareButton.jsx`],
    suites: ['share-unit', 'share-func'],
  },
  playlists: {
    archivos: [
      `${C}components/Playlists.jsx`, `${C}components/AddToPlaylistMenu.jsx`, `${C}components/FavButton.jsx`,
      `${C}components/EmojiPicker.jsx`, `${C}components/PlaylistCover.jsx`,
      `${C}utils/favorites.js`, `${C}utils/playlistActions.js`, `${C}utils/emojiHue.js`,
      `${C}utils/playlistVideos.js`, `${C}utils/videoPlaylistActions.js`,
      `${C}components/PapeleraPlaylists.jsx`, `${C}utils/papelera.js`,
      `${S}api/playlists.js`, `${S}playlists/`,
    ],
    suites: [
      'papelera-unit', 'papelera-web-func',
      'fav-func', 'fav-bar-desktop-func', 'fav-bar-apilado-func', 'fav-bar-mobile-func', 'fav-sync-func', 'fav-caminos-func', 'fav-limpieza-unit',
      'playlist-404-func', 'playlists-p0-func', 'pl-videos-func', 'search-lists-func', 'video-menu-func',
    ],
  },
  navegacion: {
    archivos: [
      `${C}utils/routes.js`, `${C}components/BackButton.jsx`, `${C}components/Sidebar.jsx`,
      `${C}components/SearchFab.jsx`, `${C}components/SettingsFab.jsx`,
    ],
    suites: ['routes-unit', 'back-func', 'nav-real', 'buscar-func', 'teclado-func'],
  },
  biblioteca: {
    archivos: [
      `${C}components/Library.jsx`, `${C}components/TrackTable.jsx`, `${C}api/viewCache.js`, `${C}utils/libraryLoader.js`,
    ],
    suites: [
      'func', 'func2', 'rows', 'func-search', 'search-library-func', 'library-full-func', 'cache-func',
      'genre-limit-func', 'recientes-func', 'mix-func',
    ],
  },
  vistas: {
    archivos: [
      `${C}components/Albums.jsx`, `${C}components/AlbumGrid.jsx`, `${C}components/AlbumViewSelector.jsx`,
      `${C}components/AlbumsFilter.jsx`, `${C}components/Artists.jsx`, `${C}components/ArtistImage.jsx`,
      `${C}components/Genres.jsx`, `${C}components/Years.jsx`,
      `${C}utils/albumsFilter.js`, `${C}utils/albumsView.js`, `${C}utils/artistMatch.js`, `${C}utils/genreEmoji.js`,
      `${C}utils/formatTotal.js`,
      `${S}api/browse.js`, `${S}api/albums.js`, `${S}api/info.js`, `${S}covers/`,
    ],
    suites: [
      'albview-func', 'albums-filter-func', 'back-func', 'nav-real', 'genre-limit-func', 'year-menu-func',
      'search-years-func', 'search-views-func', 'search-browse-func', 'recientes-vistas-func',
      'recientes-vistas-carga-func', 'video-artista-func', 'video-artist-link-func', 'mix-shortcut', 'cache-func',
    ],
  },
  busqueda: {
    archivos: [
      `${C}components/Search.jsx`, `${C}components/SearchBox.jsx`, `${C}components/SearchFab.jsx`,
      `${C}utils/searchAll.js`, `${C}utils/searchSources.js`, `${C}utils/searchText.js`, `${C}utils/useListFilter.js`,
    ],
    suites: [
      'func-search', 'search-views-func', 'search-browse-func', 'search-lists-func', 'search-library-func',
      'search-changelog-func', 'search-years-func', 'buscar-func', 'inputs-16-func',
    ],
  },
  recientes: {
    archivos: [`${C}components/RecientesChip.jsx`, `${C}utils/recientes.js`, `${C}utils/useRecientes.js`],
    suites: ['recientes-func', 'recientes-vistas-func', 'recientes-vistas-carga-func'],
  },
  videos: {
    archivos: [
      `${C}components/Videos.jsx`, `${C}components/VideoCard.jsx`, `${C}components/VideoFullscreenControls.jsx`,
      `${C}utils/videoList.js`, `${C}utils/useVideoFullscreenShortcut.js`, `${C}utils/playlistVideos.js`,
      `${C}utils/videoPlaylistActions.js`, `${S}videos/`,
    ],
    suites: [
      'videos-v3', 'video-queue-func', 'video-ui-func', 'video-menu-func', 'pl-videos-func', 'video-fullscreen-func',
      'video-grid-func', 'video-mix-func', 'video-artist-link-func', 'video-artista-func', 'video-firstframe-func',
      'mix-orden-func', 'search-lists-func',
    ],
  },
  radio: {
    archivos: [
      `${C}components/Radio.jsx`, `${C}components/RadioAnfitrion.jsx`, `${C}components/RadioCasillas.jsx`,
      `${C}components/RadioChip.jsx`, `${C}components/RadioEventos.jsx`, `${C}components/RadioInicio.jsx`,
      `${C}components/RadioOyente.jsx`, `${C}components/RadioPasos.jsx`,
      `${C}utils/radioSync.js`, `${C}utils/radioInicio.js`, `${S}api/radio.js`, `${S}radio/`,
    ],
    suites: [
      'radio-unit', 'radio-func', 'radio-inicio-func', 'radio-vista-anfitrion-func', 'radio-vista-oyente-func',
      'radio-unirse-func', 'radio-anfitrion-mod-func', 'radio-oyente-func', 'radio-oyente-sondeo-func',
      'radio-oyente-aleatorio-func', 'radio-oyente-avisos-func', 'radio-barra-func', 'radio-ordenes-func',
      'radio-menu-func', 'radio-mod-api', 'radio-mod-func', 'radio-e2e-func',
    ],
  },
  login: {
    archivos: [
      `${C}components/Login.jsx`, `${C}context/AuthContext.jsx`,
      `${S}api/auth.js`, `${S}auth/google.js`, `${S}auth/cloudflare.js`, `${S}auth/rate-limit.js`,
    ],
    suites: ['login-eleccion-func', 'login-sso-func', 'cache-func'],
  },
  ajustes: {
    archivos: [
      `${C}components/Settings.jsx`, `${C}components/EstadoServidor.jsx`, `${C}utils/estadoServidor.js`,
      `${C}utils/sondeoServidor.js`, `${S}api/servidor.js`, `${S}api/admin-servidor.js`, `${S}estado/`,
    ],
    suites: ['servidor-unit', 'servidor-func', 'login-eleccion-func'],
  },
  novedades: {
    archivos: [`${C}components/Changelog.jsx`, `${C}components/ChangelogBell.jsx`, `${S}api/changelog.js`, 'CHANGELOG.md'],
    suites: ['search-changelog-func'],
  },
  tactil: {
    archivos: [`${C}utils/useLongPress.js`, `${C}components/ContextMenu.jsx`],
    suites: ['tablet-longpress-func', 'inputs-16-func', 'drag-touch-func', 'touch-areas-func', 'share-func'],
  },
  // El conteo de playlists del panel de admin (sin las de la papelera). El resto de users/ sigue en «sin-suites».
  'conteo-admin': {
    archivos: [`${S}users/service.js`],
    suites: ['papelera-unit'],
  },
  avisos: {
    archivos: [`${C}components/Toast.jsx`],
    suites: ['playlist-404-func', 'fav-func', 'radio-oyente-avisos-func', 'mix-a11y', 'albums-filter-func', 'papelera-web-func'],
  },
  // Modo DJ (/dj): su carpeta, la carga diferida y lo que lo pone en el menú y en la URL. Layout.jsx y main.css, que
  // también tienen su parte, ya son COMPARTIDOS (completa).
  // 0c3: el arnes de DJRev (perf/djrev-arnes/) lo construye y lo sirve dj-func; rapida.mjs no ve imports de subcarpetas.
  dj: {
    archivos: [`${C}dj/`, `${C}djrev/`, `${C}components/DjDiferido.jsx`, `${C}utils/routes.js`, `${C}components/Sidebar.jsx`, `${P}djrev-arnes/`],
    suites: ['dj-unit', 'dj-func', 'dj-matriz', 'dj-render'],
  },
  // El propio runner: eleccion de puertos y bloqueo (A3).
  runner: {
    archivos: [`${P}puertos-runner.mjs`],
    suites: ['puertos-runner-test'],
  },
  // Lo que NINGUNA suite ejercita (servidor: usuarios/CLI, locutor, IA, scanner; los scripts smoke/test propios del
  // servidor; estáticos de public/ como íconos y manifest): sólo el humo, y rapida.mjs lo avisa. Están mapeados para
  // que no caigan en «código sin grupo ⇒ completa».
  'sin-suites': {
    archivos: [
      `${S}api/users.js`, `${S}api/admin-users.js`, `${S}api/me.js`, `${S}api/handle.js`, `${S}api/locutor.js`,
      `${S}admin/`, `${S}users/`, `${S}locutor/`, `${S}ia/`, `${S}scanner/`,
      'music-server/scripts/', 'music-server/.env.example', 'music-client/public/',
    ],
    suites: [],
  },
};
