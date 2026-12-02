# SonoraRev

Reproductor de música self-hosted ("Spotify propio") para una colección FLAC
obtenida legítimamente. Uso interno, equipo autorizado. Repo base de **GhostFTP**;
**Oscar (BASH)** tiene acceso de colaborador.

## Stack
- **Backend:** Node 22 + Express + SQLite (`node:sqlite`). Auth con bcrypt (cost 12).
- **Frontend:** React 18 + Vite.
- **Infra:** Docker + Dokploy + Traefik.
- **Scanner:** `music-server/src/scanner/` usa `music-metadata`.

## Reglas de oro (NO romper)
1. Desarrollo en **`feature/sonorarev-integration`**. `main` es la rama de **PRODUCCIÓN** con
   **auto-deploy activo en Dokploy**: se mergea a `main` con `--no-ff` cuando hay un bloque
   listo. **Mergear a `main` = despliegue automático a producción** → hacerlo solo con OK
   explícito del usuario.
2. Antes de cualquier commit: **`npm run build` debe pasar**.
3. **Siempre** mostrar el diff antes de commitear (`git-commiter` lo incluye en su reporte). **Push:** a ramas de feature (`perf/*`, `feat/*`, `fix/*`, `chore/*`, `feature/*`) lo hace `git-commiter` con OK permanente del usuario; a `main`/`master` **NUNCA** sin OK explícito del usuario.
4. Excluir de los commits salvo indicación: `package-lock.json`. (`.claude/settings.local.json` ya está en `.gitignore`.)
5. **No tocar backend ni scanner** salvo decisión explícita; la mayoría de las tareas son frontend.
6. **Commits locales de Claude Code (regla de Oscar, 2026-12-02; manda sobre la 3 donde choquen).** Claude Code hace
   los commits LOCALES en ramas de trabajo (`feat/*`, `fix/*`), solo si el checkpoint del sub-paso pasó completo.
   Antes de cada commit: rama correcta, HEAD esperado, solo los archivos esperados (ninguno de más), `node --check` en
   los `.js`/`.mjs` tocados, `baseline.json` parsea, y 0 cambios en `config.ts`, `.env`, `package-lock`,
   `PlayerContext` o `music-server` salvo que el sub-paso los pida. Mensaje en español que cierra con las líneas
   `Co-Authored-By` y `Claude-Session` de la sesión. Merge y tag en `main`: solo con OK explícito de Oscar en el
   prompt. **NUNCA push**, ni a `main` ni a ramas. Si algo no cuadra, parar y avisar en vez de commitear.

## Flujo de trabajo
Incremental con aprobación: proponer → explicar el porqué → esperar visto bueno.
Comunicación casual en español. Basarse en **datos reales** (inspeccionar DB/código
antes de recomendar), no en supuestos genéricos. Conservador con producción.

## Convenciones UI / datos
- El panel de Info y los resúmenes muestran **solo datos reales de la DB**. Nunca
  inventar biografías ni traer fuentes externas no acordadas.
- Badge de calidad por tier vía `qualityTier()` en `QualityChip.jsx`: hi-res **cian** /
  lossless **verde** / lossy-high **ámbar** / lossy-low **rojo** / unknown **gris**.
  El color es el tier **nominal del formato**, **no** prueba de lossless genuino
  (eso lo da el análisis espectral en curación).
- Las animaciones respetan `prefers-reduced-motion`.

## Estado actual
- **Producción va en `v1.12.1`** (tag `v1.12.1` → merge `f8ba2bf`, desplegado el 2026-07-31). El
  tag más reciente **es** la versión en producción: `main` con auto-deploy
  despliega directo. Los tags `v1.12.1`, `v1.12.0`, `v1.11.0` y `v1.10.1` están creados y
  **pusheados a `origin`**, y `origin/main` está en `f8ba2bf` — el tag más reciente coincide con
  prod. Para saber la versión real, **leé el tope de `CHANGELOG.md` o
  `git tag --sort=-v:refname | head -1`** — no confíes en versiones citadas en docs o memoria
  (incluida la de este archivo, que va un release atrás por construcción).
- En producción en **https://sonorarev.com** (servidor X99, Dokploy, túnel Cloudflare *Healthy*).
- Auth: Cloudflare Access + Google SSO; auto-login SSO→JWT **desplegado y funcionando**
  (commit `d7a23b6`), con login usuario/contraseña como fallback local. **Registro cerrado**
  (solo por invitación, v1.6.1) y **botón "entrar con Google"** en el login (v1.6.2, usa el
  endpoint público `GET /api/auth/config`). Vista **Ajustes** con **cerrar sesión** (en desktop
  y móvil, v1.6.1). El usuario **ghost** fue descartado y los usuarios de prueba se limpiaron
  de la DB de producción; quedan solo usuarios reales por SSO.
- DB: **~653 pistas FLAC**. Guarda `codec`, `bits_per_sample`, `sample_rate`, `bitrate`,
  `lossless`, `genre` y `disc_number`/`disc_total` (discos dobles, v1.6.0; se pueblan al
  re-escanear). **No** guarda canales ni MBIDs. El viejo bug de filas huérfanas del scanner
  ya está corregido (barrido de huérfanas activo, ver abajo).
- **Scanner: el barrido de huérfanas YA EXISTE** (commit `d5eabe0`, `scanner/index.js:181-216`),
  activo por defecto, con dos guards: aborta si el walk halló 0 archivos (mount caído) y
  aborta si borraría >50% de la tabla Y >10 filas (mount parcial); `--force-prune` fuerza,
  `--no-prune` desactiva. **No volver a listarlo como pendiente.** El scanner **solo corre a
  mano** (`npm run scan`): ni al arrancar, ni por endpoint, ni por cron.
  - **Dónde corre en producción** (leído en el README, "Primer escaneo"): en la terminal del
    contenedor —Dokploy → Terminal, o `docker exec`—, con `cd /app/music-server && npm run scan`.
    Usa `MUSIC_DIR=/music` del compose. Nunca desde el host: la base vive en el volumen.
- **1.25.0 — mover o renombrar archivos YA NO BORRA escuchas ni playlists.** La identidad de
  una pista sigue siendo `file_path`, y antes el barrido borraba la fila vieja con su CASCADE
  (`plays` y `playlist_tracks`, o sea también "Mis favoritos"). Ahora `deleteOrphans`, en la
  misma transacción y antes de borrar:
  1. **reasigna** lo que es el mismo audio (`src/scanner/reasignar.js`, puro): primero por
     `tracks.audio_md5` —el MD5 de STREAMINFO del FLAC, leído a mano en `src/scanner/huella.js`
     porque music-metadata 10.9.1 no lo publica para FLAC— y, para filas SIN md5, por duración
     exacta + `sample_rate` + `bits_per_sample` + (título, o álbum y número de pista). Tiene que
     ser **única de los dos lados**: la misma canción en un álbum y en una recopilación (mismo
     md5, dos vivas) NO se reasigna. `playlist_tracks` va con `UPDATE OR IGNORE`, así que si la
     fila nueva ya estaba en la playlist no se duplica;
  2. **archiva** en `plays_archivo` las escuchas de lo que no tuvo pareja, con título, artista,
     álbum, duración y md5. Nadie la lee todavía.
  - Una línea más en el log: `[PRUNE] Reasignadas: N (md5 a · respaldo b) · escuchas movidas X ·
    filas de playlist movidas Y · escuchas archivadas Z`. Los dos guards no cambian.
  - ⚠️ **EL ORDEN PARA NO PERDER NADA:** (a) respaldo de la base (`npm run respaldar`, o el
    `VACUUM INTO` del README); (b) merge/deploy verificado en Dokploy; (c) UN escaneo para llenar
    `audio_md5` de todo lo que existe; (d) recién entonces mover o renombrar archivos. Un archivo
    movido ANTES de (c) tiene la fila vieja sin md5 y solo lo cubre el respaldo por duración +
    título.
  - Un archivo REEMPLAZADO en la misma ruta (otro audio) sigue en la misma fila con sus
    escuchas, como siempre: la identidad es la ruta. Lo ya perdido antes de la 1.25.0 no vuelve.
  - Pruebas: `npm run test:reasignar` (puro) y `npm run smoke:rescan` (FLAC reales generados con
    ffmpeg, base y carpeta temporales; necesita ffmpeg en el PATH).
  - El ranking de "Tu año" sigue agrupando por `t.id`: agrupar por `audio_md5` es un paso aparte
    (T1b de la app), sin decidir.
- Artistas (lista base curada): Daft Punk, NewJeans, Nujabes, Various Artists, Kali Uchis,
  Metallica, Treyarch Sound. Foto propia por artista vía `GET /image` (`has_image`) + identidad
  MusicBrainz vía `artistInfo`/`artistDetail` (v1.6.0, `artist-lab`). La lista creció al sumar
  música — reverificar el conteo real contra la DB.
- **Frente "auto" (car-lab):** hardware real = **4 carros** — **Mazda 3 2021** (Mazda Connect) y
  **Maverick 2022** (SYNC 4) por **CarPlay/AA**, los dos prioritarios; **RAV4 2016** y
  **Kangoo 2007** por **Bluetooth AVRCP**. Orden pactado **A → C → B**:
  **A) MediaSession ✅ EN PRODUCCIÓN (v1.5.0)** — cubre los 4 carros sin trabajo nuevo, falta
  solo la prueba física; **C) responsivo de teléfono** ← el frente activo; **B) Modo Auto**.
  El contrato completo vive en `.claude/skills/car-lab/SKILL.md` — no duplicar acá.
- **Navegación: Modelo 2 (v1.7.0)** — cada vista y cada detalle (artista/álbum/género/año/
  playlist) tiene su propia URL; deep-linking, F5 restaura, atrás/adelante del navegador.
  Routing **a mano** sobre la History API (sin react-router). Contrato as-built:
  `.claude/skills/nav-lab/SKILL.md`.
- **Cola de reproducción (v1.8.0 → v1.9.0)** — la cola es **estado** en `PlayerContext` con motor
  por `_qid` (no un ref), con `addToQueue`/`playAfterCurrent` + `forcedNext`. En desktop se abre
  como **columna lateral** montada en `.layout` (`showQueue` → `.layout--queue`), y el **expandido
  desktop** se rediseñó alrededor de un **drawer único** (`expPanel`: cola o letra) con grabber
  arrastrable que ajusta el **tamaño** del panel. v1.8.1 arregló la cola en el teléfono (no tapa
  el mini player, respeta la barra de estado, toque y espaciado).
- **Cola móvil = hoja arrastrable (v1.9.0)** — en el teléfono la cola dejó de ser un overlay
  full-screen: es una **hoja anclada abajo que convive con la canción**, sube desde abajo y se
  **arrastra** para agrandarla o cerrarla, con **dos alturas** (al estirar, el bloque de la
  canción pasa a su composición compacta y le cede el alto). Es la **contraparte móvil del
  drawer de desktop**: misma vía (`expPanel`), así que hereda la escalera `dismissTop` de
  nav-lab sin peldaño nuevo. Y es **una sola cola**: la mini barra ya no abre el overlay viejo
  sino que promueve al expandido y abre ahí el mismo drawer → `showQueue` **ya sólo existe en
  desktop**. Contrato del motor: `.claude/skills/actions-lab/SKILL.md`; gestos:
  `.claude/skills/mobile-lab/SKILL.md` — no duplicar acá. **Las dos skills se reescribieron
  as-built en v1.10.0** y ya no van atrasadas.
- **Listas de canciones que se adaptan al ancho (v1.9.0)** — cuando falta ancho, la tabla de
  pistas **reflowea a modo lista** (carátula + título/artista, sin columnas) en las **cuatro
  vistas** (Álbum, Género, Playlists, Biblioteca) y también en **móvil**. Dispara **por CSS**,
  con dos triggers duplicados en `main.css` (no hay container queries): `(max-width:1024px)` y
  `.layout--queue @ (max-width:1344px)` — la cola roba `--queue-w` (320px) **sin** cambiar el
  viewport, y `1344 = 1024 + 320`; ⚠️ **si cambia `--queue-w` hay que recalcular ese 1344**. En
  modo lista **no se muestra la calidad** (el chip inline desbordaba sobre la duración): se
  consulta desde **Info**. Es el trade del patrón, no un olvido.
- **Menú contextual de acciones (v1.10.0)** — **un** solo `ContextMenu.jsx` + provider montado en
  `App.jsx`: las superficies sólo llaman `openMenu(e, {type, item})` y el menú arma sus acciones
  según el tipo. Se pinta de **dos formas, y lo decide QUIÉN lo abrió, no el ancho** (`tiles` se
  congela al abrir → achicar la ventana no le cambia la cara al clic derecho):
  · **desktop** = popover-**lista** glass, disparado por **clic derecho** y por el botón **"⋯"**
  de cada fila, que **reemplazó al "+"** en `.col-actions` y está **siempre visible** (el "+"
  sobrevive en la barra y el expandido, que es donde se renombran/borran playlists);
  · **móvil** = **grid de tiles 2×N** flotante **anclado al toque**, disparado por **long-press**
  (`utils/useLongPress.js`, 500ms / 10px de tolerancia, gate por ancho ≤700). Los tiles van
  **teñidos con su identidad desde el reposo** (morado cola/nav · teal playlist · ámbar info):
  **invierte a propósito** la convención de `ui-polish` ("apagado hasta el hover") porque en el
  teléfono no hay hover que esperar — desktop conserva la suya. **Sin blur** (capas sólidas) y con
  **scrim que SÍ intercepta**: sin él, el toque de "cerrar afuera" seguía viaje y reproducía la
  fila de abajo.
  **Acciones (máx. 6, sobre pista):** a continuación · a la cola · agregar a playlist ▸ · ir al
  artista · ir al álbum · ver info. Por tipo: fila de cola **5** (quitar, en vez de encolar),
  álbum y artista **3**. Las que no aplican **se ocultan, no se deshabilitan**. Navegar
  **siempre** por `album_artist`. La cola y la navegación no se implementan acá, se **reúnen**:
  salen de `PlayerContext` y del host (`Player.jsx` vía `registerHost`).
  **Motor:** se sumó **`removeFromQueue(qid)`** — toma un **`_qid`**, no un índice; se niega
  sobre la que suena, y limpia `forcedNext` (+ su espejo `upNextIds`) y, con aleatorio, `baseRef`
  (en v1.10.0 eran `playedRef`/`historyRef`, que M4 quitó), recomputando `idxRef` por `findIndex`. Es el caso canónico de por qué la cola se keyea por
  `_qid`. **No toca MediaSession.**
  **Ya no falta cablear nada** — lo que v1.10.0 dejó pendiente se cerró en v1.10.1 (abajo).
  Contrato completo: `.claude/skills/actions-lab/SKILL.md`; lo táctil:
  `.claude/skills/mobile-lab/SKILL.md` — no duplicar acá.
- **El menú llega a todas las superficies (v1.10.1)** — `Genres.jsx` y `Playlists.jsx` ya llaman
  `openMenu`, y tienen **long-press** las tarjetas de **álbum** (`AlbumGrid.jsx`, `Albums.jsx`),
  los **retratos** de artista (`Artists.jsx`) y las tarjetas de **género** (`Genres.jsx`). El
  long-press entra por una **puerta explícita**: `via: 'longpress'` en el payload — sin esa marca
  `openMenu` sigue descartando el móvil por `matchMedia`, así que el gate no se aflojó, se le
  abrió una puerta con nombre. En playlists el **"✕" de cada fila lo absorbió el "⋯"** (quitar
  pasó a ser la primera acción del menú); no fue sólo consistencia: con la lista reflowada, en el
  teléfono el "✕" quedaba fuera de la fila y no había otra vía. **Única línea de backend** de toda
  la serie: `GET /api/playlists/:id/tracks` trae ahora **`t.album_artist`** en el SELECT
  (`music-server/src/api/playlists.js:50`) — sin eso, "ir al artista" desde una playlist no tenía
  por dónde navegar.
- **Reordenar la cola arrastrando (v1.11.0) — sólo escritorio** — la **tercera pata** del trípode
  que el keying por `_qid` venía habilitando (insertar, quitar, reordenar):
  **`moveInQueue(qid, toIndex)`** (`PlayerContext.jsx:311`). Permuta el array y **no toca lo que
  suena** — no llama a `playIndex` ni al `<audio>`, y MediaSession (que cuelga de
  `currentTrack`/`isPlaying`) ni se entera: reordenar cambia el **plan**, nunca la reproducción en
  curso. Lo único posicional del motor es `idxRef`, recomputado por `findIndex(_qid)`. `toIndex` es
  la posición **ya sin la pista movida** (splice-remove-then-insert). `baseRef` (el orden original
  del aleatorio) **no** se toca; `forcedNext` **sí**: mover a
  mano una pista marcada "a continuación" **revoca el pill**, porque forcedNext gana sobre el orden
  y si no el arrastre mentiría.
  **Aleatorio con orden fijo (M4, reemplaza el "reorden cosmético" de v1.8.0–v1.11.0):** el motor
  ya no sortea entre no-sonadas. La cola **es** el orden de reproducción también en aleatorio:
  encenderlo baraja lo que viene después de la actual y guarda el orden previo en `baseRef`;
  apagarlo lo devuelve (lo agregado después va al final). `playNext`/`prev` caminan por posición
  (siguiente → anterior → siguiente = la misma), "repetir todo" repite el mismo orden y **arrastrar
  con aleatorio encendido cambia lo que suena después**. `play()` respeta el orden recibido (la
  radio carga `[pista, siguiente]`); `{ vista: true }` = **tocar una fila**: tocada primero + resto
  barajado si el aleatorio está encendido; `{ enOrden: true }` (1.45.0) = **«Reproducir» una lista**
  (el «▶ Reproducir» de Álbum, Género y Playlist, y «Reproducir álbum/todo/género/año» del menú):
  **apaga el aleatorio** si estaba encendido y suena en el orden de la lista — quien pide
  «Reproducir» quiere la lista como se ve, y para barajarla está el Mix; `{ mezclar: true }` = el
  Mix (baraja todo y enciende el aleatorio). Prueba: `mix-orden-func.mjs` (11) y
  `pl-videos-func.mjs`. Contrato: `.claude/skills/actions-lab/SKILL.md`.
  **"A continuación" en dos órdenes (1.45.0):** el menú local **apila** (`playAfterCurrent(t)`: justo
  detrás de la actual, la última pedida suena primero, como Apple Music). Una **petición de la radio**
  (orden `a-continuacion` que aplica el anfitrión: `playAfterCurrent(t, { pedidoPor: idModerador })`)
  va en **orden de llegada**: detrás de la última petición de la radio pendiente, o de la actual si no
  hay. `pedidosRef` (`_qid` → quién) marca de dónde vino; `pendientesDe(id)` cuenta las pendientes de
  esa persona y `planDeOrden` descarta la que pase `PETICIONES_POR_MODERADOR` (3, `radioSync.js`,
  motivo `'tope'`: solo cliente, el servidor no lo sabe). La descartada el anfitrión la **confirma
  sin evento** (`ordenHasta` sin `aplicadas`); quien modera no recibe nada, así que su propio
  temporizador dice "Esperando al anfitrión…" a los 5 s y "No se aplicó" a los 30 s, y mientras
  tanto el menú no le deja mandar otra "a continuación". **Deuda:** el moderador no recibe aviso
  del tope; la mejora es una respuesta del servidor (nivel C).
  `jumpTo` **quita la marca** a lo "a continuación" que queda en la elegida o por encima (ya es
  "anterior"). Pruebas: `radio-anfitrion-mod-func.mjs` 19x y 19ab–19aj, `mix-orden-func.mjs` (10).
  **"A continuación" que YA SONÓ y después se apaga el aleatorio (1.45.0, decidido: se queda así,
  sin cambio de código):** va al **final** de la cola y **vuelve a sonar** cuando la reproducción
  llega ahí. Por qué: al apagar, `toggleShuffle` arma la cola con `baseRef` (el orden de la vista,
  por `_qid`) y pone detrás lo que no está en él; `playAfterCurrent` inserta una **entrada nueva**
  (otro `_qid`) que nunca entra en `baseRef`, igual que "Agregar a la cola". Mientras está
  **pendiente** sigue en `forcedNextRef` y por eso `toggleShuffle` la deja justo detrás de la
  actual; al sonar sale de `forcedNextRef` y desde ahí es "lo agregado después". Sin apagar el
  aleatorio no pasa (lo ya sonado queda arriba de la actual y no se repite). Prueba:
  `mix-orden-func.mjs` (12).
  **El gesto** (`QueueOverlay.jsx`): pointer events **a mano**, sin librerías; handlers en el `<ul>`
  con filtro por target, así las filas memoizadas no reciben ni una prop nueva (sólo un `data-qid`).
  Durante el arrastre **no se pasa por React** —transforms y marcas se escriben sobre los nodos— y
  React se entera **una sola vez, al soltar**: con estado por frame se re-renderizarían las ~650
  filas. Umbral de 6px y el click posterior se traga en fase de **captura**. Gate **desktop-only**
  con doble red: `matchMedia('(min-width: 701px)')` en el pointerdown **y** las reglas CSS dentro
  de su `@media`.
  **Autoscroll de bordes:** franja `EDGE_ZONE` 56px arriba/abajo, velocidad **cuadrática** hasta
  `EDGE_V_MAX` 1600 px/s, continua por rAF. Sin esto el reorden sólo alcanzaba **lo visible**. El
  desplazamiento se mide en **coordenadas de contenido** (puntero + lo que scrolleó la lista): los
  dos `scrollTop` se cancelan para la posición visual y **sí** suman para el índice destino, que es
  lo que permite cruzar cientos de filas. El auto-scroll a la pista actual **se abstiene** mientras
  hay arrastre — los dos mueven el mismo nodo.
  **El asentamiento al soltar:** `SNAP_MS` 170ms con `SNAP_EASE`
  `cubic-bezier(.34, 1.56, .64, 1)` (overshoot en la **curva**, no en keyframes) y `LIFT`
  `scale(1.03) rotate(-1.2deg)` compuesto en el JS —no en la clase CSS, que el transform inline
  pisaría—. Se **anima primero y se commitea al terminar** (mismo truco que `snapQueue`), y el
  destino sale de la **geometría**, no de una medición nueva. Bajo `prefers-reduced-motion` el snap
  cae directo; el autoscroll **sí** corre igual, porque es **funcional, no decorativo**.
  ⚠️ **Que no se malinterprete: no hay FLIP ni reacomodo de vecinas.** Las filas de alrededor
  **no se mueven en ningún momento**; el destino se comunica **sólo** con una línea de 2px
  (`queue-row--drop-before` / `--drop-after`) y se anima **únicamente la fila arrastrada**. El
  reacomodo animado del hueco quedó como **pendiente opcional** (ver abajo).
- **Arrastrar HACIA la cola — drag-to-enqueue (v1.12.0), desktop-only y sólo con la cola abierta** —
  la contraparte del reorden: aquél mueve DENTRO de la cola, éste trae cosas de afuera. Se arrastra
  **una canción** (fila de `TrackTable` —que cubre Álbum y Género—, `Library` y `Playlists`), **un
  álbum** (`AlbumGrid` —Artistas y Años— y `Albums`), **un artista** (`Artists`) o **un género**
  (`Genres`), y soltarlo en la columna de la cola **encola todo al final**; en `dragover` la columna
  **se ilumina** (`queue-panel--drop`) y al soltar sale un **toast con el conteo**.
  ⚠️ **El mecanismo es HTML5 DnD NATIVO, y NO los pointer events del reorden.** No es capricho: el
  gesto **cruza dos subárboles distintos del DOM** —la tabla vive en `.main-content`, la cola es la
  3ª columna del grid— y todo gesto de la casa captura el puntero, con lo cual los eventos se
  **re-targetean al capturador** (el mismo motivo está escrito en el banner de `useLongPress.js`):
  la columna no vería un solo `pointermove` y habría que hacer hit-testing a mano con
  `elementFromPoint` por frame. Además este drop **no tiene posición** (soltar en cualquier parte =
  al final), así que desaparece justo la parte donde el enfoque a mano brillaría. **Los dos
  mecanismos conviven sin verse**: un drop cruzado no genera `pointerdown` (el reorden ni se entera)
  y una fila de cola no dispara `dragstart` (no es draggable).
  **El motor NO se tocó**: `addToQueue` se **invoca** y nada más — MediaSession, `_qid`, `played`/
  `history`/`forcedNext` intactos.
  **Piezas:** `context/DragQueueContext.jsx` (provider montado en `Layout`, `dragProps(item, kind)`
  + `takeDrag()`), y el destino en `QueueOverlay` detrás de la prop **`acceptsDrop`, que pasa SÓLO
  `Layout`** — el mismo componente se monta también en el drawer del expandido y como hoja móvil, y
  ahí no hay arrastre que recibir. El drop cuelga de `.queue-panel` y **no** de `.queue-list`,
  porque con la cola vacía el `<ul>` no se renderiza y ése es justo el caso donde encolar **arranca
  la reproducción**.
  **`utils/itemTracks.js` es ahora la fuente COMPARTIDA** de `albumTracks`/`artistTracks`/
  `genreTracks`: salieron de `ContextMenu.jsx` **tal cual** (movimiento puro, sin cambiar un
  parámetro) porque desde v1.12.0 tienen dos consumidores —el menú y el drop— y copiarlas era
  garantizar que un día una encolara un conjunto distinto del que muestra la vista. Los **textos**
  de los toasts también son los del menú. **`artistTracks` filtra por `album_artist`** (regla dura):
  usa `item.artist`, que en la vista de Artistas **ya ES** `album_artist` porque el backend lo
  aliasea en `GET /browse/artists` → la regla se cumple sola.
  **Gate**, doble red como el reorden: `enabled` = `showQueue` (con la cola cerrada la fila/tarjeta
  **ni se vuelve `draggable`** — no se auto-abre nada) **y** `matchMedia('(min-width: 701px)')` en
  el `dragstart`, que hace `preventDefault()` y cancela si un resize dejó la cola abierta en móvil.
  **Detalles que no son cosméticos:** el MIME propio **`application/x-sonorarev-item`** es lo único
  con lo que el destino distingue un arrastre nuestro de una imagen o un archivo (en `dragover` el
  navegador **no** deja leer los datos, sólo `types`); y **`draggable={false}` en las `<img>`** de
  filas y tarjetas (`TrackTable`, `Library`, `Playlists`, `AlbumGrid`, `Albums`, `ArtistImage`),
  porque una imagen es arrastrable **nativamente** y agarrar por la carátula arrancaba el arrastre
  de la IMAGEN en vez del de la fila. La tarjeta de **género no lo necesita**: su "carátula" es un
  emoji, que es texto. El **ghost** lo pinta el navegador **fuera del DOM** → cero impacto en la
  escalera de z (no hizo falta token nuevo).
  **DOS destinos desde v1.12.1** (ver abajo). Contrato: `.claude/skills/actions-lab/SKILL.md`.
- **La barra del reproductor, 2º destino del drop (v1.12.1)** — soltar sobre `.player-bar` encola
  igual que soltar en la columna. La diferencia entre las dos zonas es de **DISPONIBILIDAD, no de
  conducta**: la columna existe sólo con la cola abierta y **la barra está siempre**, así que
  encolar arrastrando **ya no obliga a abrir la cola**. Ésa es toda la razón de ser de esta zona.
  **El drop es UNO SOLO**: se extrajo a **`useQueueDropTarget()`** (en `DragQueueContext.jsx`,
  junto al resto del contrato), que devuelve `{ dropOver, dropHandlers }`; cada zona sólo aporta su
  nodo y su clase (`queue-panel--drop` / `player-bar--drop`). `DROP_SETS` y el guard del MIME viven
  ahí. `QueueOverlay` pasó de ~70 líneas de drop propio a **una**. Si cambia un texto o entra un
  kind nuevo, cambia en las dos zonas o en ninguna. El parámetro `active` deja que la columna **no**
  acepte sin romper el orden de hooks.
  ⚠️ **CAMBIÓ EL GATE DEL ORIGEN, y es consecuencia directa de lo anterior.** `dragProps` colgaba de
  `enabled = showQueue`: con la cola cerrada **nada era arrastrable**, así que una barra que acepta
  drops con la cola cerrada no habría recibido nunca nada. Hoy `enabled` es **el ancho**, resuelto
  con un `matchMedia` **reactivo** (`useIsDesktop` en el provider — `draggable` es un atributo del
  DOM, así que al cruzar el breakpoint por resize hay que re-renderizar para quitarlo), y `Layout`
  **ya no le pasa `enabled`**. No es un permiso que se aflojó: la premisa que lo justificaba —"sin
  cola abierta no hay dónde soltar"— dejó de ser cierta.
  **TRADE ACEPTADO por el usuario:** como las filas ahora son **siempre** arrastrables en desktop,
  **se perdió seleccionar el título de una fila arrastrando** — el navegador prioriza el arrastre
  del elemento. Antes sólo pasaba con la cola abierta. Revertirlo es volver `enabled` a `showQueue`,
  y ahí la barra sólo serviría con la cola abierta, que es casi no servir.
  **Los controles de la barra no se tocan, por construcción:** `dragover` sólo hace
  `preventDefault()` —el permiso que la API exige— y prende un booleano; lo único que encola es el
  `drop`, al soltar. Pasar por encima no puede activar play/seek/volumen porque no se emite ningún
  evento de puntero, y el `openNowPlaying` de la barra tampoco corre (un `drop` no sintetiza un
  `click`, y el navegador ya suprime el click posterior a un arrastre).
  **El resalte es distinto al de la columna a propósito:** aquélla se tiñe entera porque es una
  lista; la barra está llena de información y controles, y teñirle el fondo taparía la canción que
  suena y sugeriría que algo va a pasarle al play. Va un **filo de 2px en el borde superior** (más
  un tinte apenas morado), en `box-shadow` y no en `border-top` para no correr un píxel del
  contenido al encenderse.
- **Herramienta de snapshots (`.claude/tools/snap/`)** — tooling **local** de verificación visual
  con Playwright headless, nacido en esta serie. `snap.mjs` captura una ruta del Modelo 2 en los
  **tres anchos** que importan de una corrida; `snap-ctx.mjs` abre el **menú contextual móvil**
  (390×844 con `isMobile`+`hasTouch`, el único régimen donde existe) simulando el long-press con el
  puntero —down, esperar >500ms sin moverse, up—, que entra por la misma puerta que el dedo porque
  `useLongPress` no mira `pointerType`. `session.mjs` centraliza la sesión: hace el **mismo
  `POST /api/auth/login`** que haría el formulario y siembra el JWT en `localStorage` — **no**
  fabrica tokens ni lee el secreto de firma. Requiere backend en `:3000` y Vite en `:5173` (o
  `SNAP_BASE`), con credenciales en `.claude/tools/snap/.env` (`SNAP_USER`/`SNAP_PASS`).
  **No entra al bundle ni a la imagen**: no lo importa nadie de la app y `.dockerignore` excluye
  `.claude`. Versionados los `.mjs` + `package.json`; **ignorados** `.env`, `node_modules/`,
  `shots/` y `package-lock.json`. **No reemplaza la prueba física**: en headless
  `env(safe-area-*)` vale 0 y la sensación del gesto real no se mide.
- Env vars (según `docker-compose.yml`): `NODE_ENV`, `PORT`, `MUSIC_DIR`, `VIDEO_DIR`,
  `JWT_SECRET`, `CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD`, `GOOGLE_IOS_CLIENT_ID`,
  `PASSWORD_VIEW_KEY` (servicio `musicplayer`) y `CLOUDFLARE_TUNNEL_TOKEN` (servicio
  `cloudflared`). `JWT_SECRET` y `CLOUDFLARE_TUNNEL_TOKEN` son obligatorias: el arranque falla
  si faltan. (`ALLOW_REGISTRATION` ya no existe: la ruta de registro se quitó, ver
  `src/api/auth.js`.)
  - ⚠️ **TODA variable nueva de Dokploy se agrega a la lista `environment:` del servicio en
    `docker-compose.yml`**, o no llega al contenedor: el compose no tiene `env_file` y solo
    pasa las variables que nombra. Definirla en Dokploy NO alcanza. Pasó con
    `PASSWORD_VIEW_KEY` en la 1.23.0: estaba en Dokploy, el servidor no la veía y avisaba
    "no está puesta" (arreglado en la 1.23.1). Opcional → `${VAR:-}`; obligatoria →
    `${VAR:?mensaje}`, como `JWT_SECRET`.
- **`PASSWORD_VIEW_KEY` (1.23.0), opcional**: la llave con la que se cifra la copia de cada
  contraseña que un admin puede volver a ver (`GET /api/admin/users/:id/password`,
  `music-server/src/users/password-view.js`). AES-256-GCM, el id de la cuenta como dato
  autenticado, en la columna `users.password_view`.
  - **Generarla:** `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`
    (base64 que decodifica a 32 bytes; cualquier otra cosa no sirve).
  - ⚠️ **Vive SOLO en Dokploy**: nunca en el repo, en un `.env` versionado ni en un backup al
    lado de `music.db`. Separada de la base es lo que hace que un backup robado no tenga las
    contraseñas: con la llave al lado, la copia cifrada es como tenerlas en claro.
  - **Sin ella (o con una que no sirve)** el servidor arranca igual y avisa UNA vez en el log
    sin mostrar el valor; las contraseñas nuevas no se guardan (`password_view` queda NULL) y el
    endpoint contesta `{ disponible: false }`. Cambiar contraseñas nunca se bloquea por esto.
  - **Las contraseñas anteriores a 1.23.0 no se pueden ver** (solo existe su hash): se ven a
    partir de su próximo cambio. Cambiar la llave deja ilegibles las copias viejas (salen como no
    disponibles) hasta que cada contraseña se vuelva a poner.
  - **Apagarlo del todo:** quitar la variable de Dokploy, redeploy, y borrar las copias con
    `UPDATE users SET password_view = NULL;` sobre la base.
  - Reglas: un admin ve la de cualquier usuario normal y la suya, **nunca la de otro admin**
    (403). Cada consulta deja `[usuarios] el admin <id> (<nombre>) vio la contraseña de la cuenta
    <id> (<nombre>)` en el log, sin el valor. La respuesta va con `Cache-Control: no-store`.

## Estado de ramas — nada sin mergear

**No hay features pendientes de desplegar**: todo lo desarrollado ya salió en producción —
Artistas Retrato/Prisma + discos dobles (v1.6.0), Ajustes/cerrar sesión + registro cerrado
(v1.6.1), botón Google (v1.6.2), routing Modelo 2 (v1.7.0), cola de reproducción + rediseño
del expandido desktop (v1.8.0, con los arreglos móviles de v1.8.1), cola móvil como hoja
arrastrable + listas que se adaptan al ancho (v1.9.0), el menú contextual de acciones en
escritorio y teléfono (v1.10.0) con su cableado a Géneros/Playlists y a las carátulas del
teléfono (v1.10.1), el reorden de la cola por arrastre (v1.11.0), el drag-to-enqueue completo
—canción, álbum, artista y género (v1.12.0)— y la barra del reproductor como segundo destino
(v1.12.1). Con eso el **ecosistema de la cola queda cerrado**: menú contextual → reordenar
dentro → arrastrar hacia adentro, con o sin la cola abierta.
`feature/sonorarev-integration` arranca limpio para lo próximo — lo único que tiene fuera de
`main` es este mismo commit de docs, que entra en la próxima tanda. **Este archivo siempre va
un release atrás por construcción**: su commit de docs viaja *dentro* de la tanda siguiente
(el de post-v1.8.1 salió con v1.9.0; el de post-v1.9.0 salió con v1.10.0; el de post-v1.10.0
—`431cabf`— salió con v1.10.1; el de post-v1.11.0 —`6f90636`— salió con v1.12.0; el de
post-v1.12.0 —`99c0dda`— salió con v1.12.1), así que después de cada release hay que releerlo
contra los tags. Ojo: la feature branch
**no se pushea** (queda muy por delante de
`origin/feature/sonorarev-integration`); lo que viaja a `origin` es `main` +
tags. La versión real siempre sale del tope de `CHANGELOG.md` o
`git tag --sort=-v:refname | head -1`.

**Deuda de QA de v1.10.0:** de los 6 commits de esa tanda que llegaron a producción, 4 (fases
A1/B/D y el botón "⋯") venían de sesiones anteriores y **no se les corrió un QA funcional
completo** antes del deploy — se verificó build, el popover de desktop y una captura del menú
móvil, no el recorrido entero (encolar/quitar con shuffle, playlist, navegación, cadena de
cierres). El subagente `actions-qa` sigue disponible para auditarlo contra el contrato.

**QA de v1.11.0 — parcial, y se sabe cuál parte falta:** el usuario **validó el arrastre en
escritorio** al cerrar la serie, y los tres commits pasaron build. Lo que **no** se ejercitó es
la interacción del reorden con el resto del motor: mover la pista marcada **"a continuación"**
(que debe hacer desaparecer el pill), reordenar **cruzando la pista actual**, reordenar con
**aleatorio** encendido (cosmético hasta M4; desde M4 cambia lo que suena después), y confirmar que en el
**teléfono** el gesto sigue sin existir. Mismo subagente `actions-qa` para auditarlo.

**QA de v1.12.0 — validado a mano, fase por fase:** el usuario probó en escritorio las tres
tandas antes de commitear cada una (canción, después álbum, después artista/género), y confirmó
que el reorden de la cola **convive** con el arrastre nuevo. Lo que **no** se ejercitó: los
caminos de **error** (álbum/artista/género **sin pistas** → aviso ámbar; fetch caído), soltar
sobre la **cola vacía** (debe arrancar la reproducción), y que el drop **rechace** un arrastre
ajeno (una imagen o un archivo de afuera no debe iluminar la columna).

**QA de v1.12.1 — validado a mano en escritorio:** el usuario confirmó que soltar en la barra
encola **con la cola abierta y cerrada**, que los **controles quedaron intactos** y que el trade
de la selección de texto no molesta. Sigue **sin ejercitarse** lo mismo que en v1.12.0 (caminos de
error, cola vacía, rechazo de un arrastre ajeno) — ahora también **sobre la barra**, que comparte
el handler: lo que se audite en una zona vale para la otra, porque es el mismo hook.

## Pendientes conocidos
- **Peticiones de la radio (1.45.0), dos deudas menores** (`PlayerContext.jsx`):
  (a) `jumpTo` con un índice fuera de rango quita las marcas "a continuación" sin cambiar de pista;
  (b) `pedidosRef` solo se vacía en `play()`, así que las peticiones pendientes de una radio
  anterior siguen contando para el tope de la siguiente.
- **Apagar el aleatorio MIENTRAS suena una "a continuación" corta la cola** (`toggleShuffle`,
  `PlayerContext.jsx`): la que suena no está en `baseRef` (es una entrada nueva de
  `playAfterCurrent`), así que al apagar cae al **final** con lo agregado después, y todo lo que
  queda de la vista termina **por encima** de la actual → después de ella no sigue nada (o, con
  "repetir todo", vuelve a la primera). Medido **sólo leyendo el código**; la sección 12 de
  `mix-orden-func.mjs` lo registra en `medidas.apagar_con_a_continuacion_sonando` (no cuenta).
  Mejora posible, **no implementada**: al apagar, dejar la actual donde estaba en `baseRef`, o
  ponerla de modo que lo que no sonó de la vista quede **debajo** de ella. Distinto de la que ya sonó (va al final y vuelve a sonar:
  decidido, se queda así).
- Agregar 2 correos a la política de Cloudflare Access: `fakkis14@…`, `joana.michelle.riv.so@…`.
- **Novedades sin color:** `Changelog.jsx:95` ya emite el hook por sección
  (`cl-${slug(título)}`), pero `main.css:1752-1753` sólo pinta **`.cl-nuevo`** (verde) y
  **`.cl-mejorado`** (morado). El CHANGELOG real usa **"Añadido"**, que `slug()` normaliza a
  `cl-anadido` — **sin regla** → gris. Lo mismo "Cambiado", "Corregido" y "Técnico". O sea: la
  sección más usada del changelog es justo la que no tiene color. Falta CSS, no markup.
- **Reacomodo animado de las vecinas al arrastrar en la cola** (opcional): hoy el hueco no se abre
  y el destino se comunica sólo con la línea de 2px. La curva del snap (`SNAP_EASE`) ya queda
  lista para reusarse tal cual.
- **Emoji-picker de playlists — alcance sin definir (pendiente del usuario).** Estado real hoy
  (`EmojiPicker.jsx`): lista **fija de 24 emojis** (`PLAYLIST_EMOJIS`), sin búsqueda ni emoji
  libre, y cierra por clic afuera con **`mousedown`** — que **diverge del estándar de la casa**
  (`ContextMenu` usa `pointerdown` a propósito, porque en el teléfono `mousedown` es un evento
  sintetizado). No hay una deuda escrita en el código ni en las skills: **preguntar qué se quiere**
  antes de tocarlo, en vez de suponer que es "agregar más emojis".
- **Modo Auto (car-lab, fase B):** último tramo del orden pactado A → C → B. Contrato en
  `.claude/skills/car-lab/SKILL.md`. Sigue pendiente también la **prueba física** de MediaSession
  en los 4 carros.
- **Fase 1.5:** agregar MBIDs + canales al scanner para habilitar MusicBrainz.
- Subagente **album-curator** + ledger.
- Integración de código con GhostFTP en fase posterior.
- **CURACIÓN DE BIBLIOTECA (tareas del usuario, NO código — no "arreglarlas" desde el repo):**
  - **Red Hot Chili Peppers no aparece en la vista Artistas**: sus 3 pistas están sueltas en
    la raíz de la biblioteca y **sin tag `ALBUMARTIST`**. La vista filtra
    `WHERE album_artist IS NOT NULL AND album_artist <> ''` (`music-server/src/api/browse.js`,
    en `GET /browse/artists` — ojo: es `src/api/`, no `src/routes/`) y el scanner no cae a
    `artist` (`scanner/index.js:140`) → invisibles. Hay una carpeta `Red Hot Chili Peppers` vacía.
    Se resuelve **tageando**, no tocando el scanner.
  - **Metallica a medias**: 8 pistas en su carpeta y **7 sueltas en la raíz**.
  - (Medido contra la DB local el 2026-07-14, que tenía 484 pistas — **no** las ~653 de
    producción de hoy. Reverificar si RHCP/Metallica siguen vigentes tras la música nueva.)
- **`build.target` sin fijar (project-wide, no de una feature):** `music-client/vite.config.js`
  no fija `build.target` → Vite usa el default `'modules'` = **Chrome 87**. Si algún target real
  (HiBy R4 u otro dispositivo con Chrome viejo) queda por debajo, **el bundle entero no arranca**
  (sintaxis ES2020 sin down-level) — no es problema de una feature, es de la app completa.
  Resolver con `@vitejs/plugin-legacy` + bajar el target; decisión aparte. (Pendiente del usuario:
  abrir SonoraRev en el R4 — si carga, Chrome ≥87 y el tema muere; si sale en blanco, se reabre.)

## Locutor — IA local en el backend (1.39.0, presente pero APAGADO)

**Excepción acordada a la regla 5**: este frente SÍ es backend. Todo gratis y de código abierto,
cero APIs de pago. Versión **1.39.0** (CHANGELOG y `music-server/package.json`; los
`package-lock.json` siguen en 1.0.0, igual que en `main`). El backend del locutor está presente
pero **APAGADO**: en producción responde `apagado` mientras `OLLAMA_URL` no llegue al contenedor,
y el encendido sigue pendiente del cambio del compose (el «merge 2») y de definir `OLLAMA_URL`.
Un commit por sub-paso; el push, el merge y los tags los hace el usuario. Contrato del endpoint
y variables: README.

**Arquitectura** (cada pieza solo conoce a la anterior):
`src/locutor/hechos.js` (puro: fila de `tracks` → hechos y `permitidos()`) →
`src/locutor/frase.js` (puro: `construirMensajes`, `ESQUEMA_RESPUESTA`, `extraerFrase`,
`validarFrase`, `plantillaEscuchas`) → `src/ia/ollama.js` (cliente: timeout, lectura de 64 KB,
cortacircuitos 3 fallos / 60 s, `calentar()` de un solo vuelo) → `src/locutor/servicio.js` (cola de
un solo vuelo, caché LRU por pista con huella, cupos, calentamiento perezoso; sin base ni Express,
con reloj inyectable) → `src/api/locutor.js` (router `GET /:id/locutor`, montado en `server.js`
DESPUÉS de `tracks.js`; ahí vive el único cableado a la base).

**Reglas duras (NO romper):**
1. **El modelo solo habla de datos de catálogo** de la base (título, artista, álbum, año, género).
   `pista` y `escuchas` NO se le pasan; si algún día se cambia lo que ve, cambia su huella.
2. **El conteo de escuchas va por `plantillaEscuchas`, nunca por el modelo.** `n` son escuchas
   PREVIAS: la app registra una escucha a la mitad de la pista, no al empezar.
3. **La validación falla cerrado**: si `validarFrase` dice que no, la frase no existe. Rechaza de
   más a propósito (nombres propios, primera palabra, números con letra, ordinales, inglés); sus
   listas están hechas para crecer con frases reales, no para ser exhaustivas. Solo el **año** vale
   como cifra (la pista no se le da al modelo).
4. **Nunca loguear frases ni mensajes** (hay una prueba que lo exige). El cliente solo escribe dos
   líneas por caída (abrir y cerrar el circuito) y una si `OLLAMA_URL` es inválida; el servicio,
   ninguna.
5. **La música nunca espera a la IA**: `consultar()` es síncrono y contesta al instante; la
   generación es segundo plano. El endpoint nunca `await`ea al cliente.
6. **`OLLAMA_URL` vacío = apagado**: ninguna petición, ninguna cola. Una URL inválida también.
7. Cupo: se consulta al encolar y al despachar, y se cobra SOLO si la llamada llegó a Ollama; paga
   quien dispara. La caché positiva no expira por tiempo (solo LRU o cambio de huella) y se pierde
   en cada deploy: aceptado.
8. Una variable nueva va también a `environment:` del compose (ver "Env vars" arriba). Las
   `LOCUTOR_*` y `OLLAMA_URL` todavía NO están ahí.

**Pruebas** (todas desde `music-server/`; al cierre del sub-paso 5: hechos 72, frase 87, ollama 115,
servicio 88, smoke 58): `npm run test:locutor-hechos`, `test:locutor-frase`, `test:locutor-ollama`
(Ollama falso en `node:http`), `test:locutor-servicio` (reloj inyectado, sin dormir) y
`npm run smoke:locutor` (3 servidores reales en 3511-3513, base temporal, Ollama falso con cerrojo).
Antes de commitear: `npm run build` y las cinco.

**Infra pendiente (NO empezada; cada paso con OK del usuario):**
- Red Docker compartida con Ollama: **red compartida a decidir con el dueño** (no hay nombre de red
  decidido; no inventar uno).
- `OLLAMA_URL` y las `LOCUTOR_*` en `environment:` del `docker-compose.yml`, **conservando la red
  default** para `cloudflared`.
- Verificar desde el contenedor `http://<host-ollama>:11434/api/version`.
- Sonda con el modelo real.

**NO MEDIDO (sigue abierto):** `num_predict: 1` en `calentar()` evita realmente generar texto, y
`think: false` y `format` con esquema en gemma4 / Ollama 0.40.3; que `gemma4:12b` exista en ese
Ollama; la carga en frío real (¿150 s sobran?) y la latencia bajo carga de CLASSIFY (¿8 s alcanzan?);
que 25 min sea el umbral correcto de «modelo frío» con `keep_alive: 30m`; cuántas frases reales
pasan el validador; los defaults (60/h, 1500/día, caché 2000, cola 20) y el tamaño en memoria de
la caché; que el cliente web pida la frase al empezar la pista (hoy no existe); cuántas escuchas
offline sin sincronizar hay; concurrencia real contra `NUM_PARALLEL=1`; y todo lo que ocurre dentro
de Docker.

---
_Última actualización: 2026-07-31 (v1.12.1 DESPLEGADO y tagueado el 2026-07-31 — la barra del reproductor como segundo destino del drag-to-enqueue, así encolar arrastrando ya no obliga a abrir la cola. Con eso cierra el ecosistema de la cola: menú contextual → reordenar dentro → arrastrar hacia adentro, con o sin la cola abierta. CLAUDE.md al día: producción = v1.12.1, nada sin mergear)._
