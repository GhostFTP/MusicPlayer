---
name: dj-lab
description: Contrato as-built del Modo DJ web de SonoraRev (/dj) — motor de dos AudioContext (master y cue a audífonos), canales 3-4 opt-in, lo que se guarda en localStorage (djCue) y lo que nunca, salidas que faltan y vuelven, teclado tapado en /dj, alcance, qué prueban dj-unit/dj-func y qué no, la matriz visual (dj-matriz: 11 estados × 10 ventanas, 7 métricas, capturas y hojas de contacto), cómo usar mutar.mjs, límites de V1 y checklist manual con la DDJ-400. Úsala SIEMPRE antes de tocar, revisar o auditar cualquier cosa de music-client/src/dj/ (DjPage.jsx, proveedorSonoraRev.js) y music-client/src/djrev/ (index.js, dj.css, proveedor.js, ConsolaDj.jsx, BibliotecaDj.jsx, CueDj.jsx, ControlDj.jsx, motor/*.js), el CSS de /dj, la frontera djrev/ vs src/dj/ (frontera-djrev.mjs, el arnés djrev-arnes/), o sus suites (dj-unit.mjs, dj-func.mjs, dj-matriz.mjs, mutaciones/*.mjs).
---

# DJ Lab — contrato del Modo DJ (as-built)

Fuente de verdad de **cómo es** el Modo DJ en el commit en que se escribió (`93ce180`, sub-paso h1, rama
`feat/web-dj`, worktree `C:\Dev\MusicPlayer-dj`). Cada regla cita `archivo:línea`: los números son de ese commit
y se mueven con el código; el **texto citado** es el ancla. Si una línea ya no dice lo que la regla afirma, manda el
código: se corrige la skill (ver «Cómo mantenerla»). Lo marcado **[no verificado]** no tiene una línea en el repo
que lo pruebe.

Reglas generales de trabajo, niveles de autonomía, runner y formato de reporte: `sonorarev-trabajo`. Mediciones
con hardware y prototipos: `sonorarev-dj-audio`. Esta skill no las repite.

## Archivos del sistema

### La frontera: `djrev/` es el producto, `src/dj/` es el anfitrión (DJ-V2 0c1–0c3 y 0a)

- **`music-client/src/djrev/` = DJRev, el producto**: el motor, la consola, el cue y la Biblioteca. No sabe quién lo
  monta. Sólo importa `djrev/` (relativo, a un archivo que existe) y exactamente `react` / `react-dom`
  (`frontera-djrev.mjs:26`). Lo que antes tomaba de SonoraRev son **copias** (`util/*.js`; decisión 1: copiar, no
  importar). En su código —sin comentarios— no aparece nada del anfitrión ni red propia: `/api/`, `/stream/`,
  `location`, `localStorage`, `sessionStorage`, `fetch(`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`,
  `sonorarev`, `Bearer` ni `djCue` salvo `window.__djCue` (`frontera-djrev.mjs:45`). **Sin excepciones desde 1a T6:**
  se quitó el getter por defecto de `crearAlmacen` en `cue.js` y el almacén lo da siempre el proveedor. La tabla de
  excepciones está vacía (`frontera-djrev.mjs:54`): abrir una puerta nueva es una decisión a mano, con su caso.
- **`music-client/src/dj/` = SonoraRev como anfitrión**: la página `/dj` y su proveedor. Entra a DJRev **sólo** por
  `djrev/index.js`, la API pública (`index.js:8`). Fuera de `src/dj/`, nadie en `music-client/src` importa `djrev/`.
  `proveedorSonoraRev.js` no importa nada de `djrev/` (`proveedorSonoraRev.js:26`): su almacén de `localStorage` es una
  copia de `crearAlmacen` (`proveedorSonoraRev.js:166`) porque `index.js` trae JSX y dj-unit importa el proveedor con
  node. dj-unit compara las dos implementaciones caso por caso.
- **Lo que cruza la frontera es el PROVEEDOR** (contrato en `proveedor.js`, validado por `validarProveedor`,
  `proveedor.js:34`): `nombre`; `biblioteca.listar()` → `PistaDj[]` (y `suscribir`, opcional);
  `bajar(pista, { signal, onProgreso })` → `{ ok: true, bytes }` o `{ ok: false, error }`, con el mensaje listo para
  mostrar; `almacen` (`leer`/`escribir`/`borrar` con claves LÓGICAS, `'cue'`…; el proveedor elige el nombre real); y
  `anfitrion`, opcional (`alActivar`, `alDesactivar`, `insignia`; `portada` reservada). La consola no le cree:
  envuelve el almacén con `almacenSeguro` (`proveedor.js:52`) y los ganchos con `llamarGancho` (`proveedor.js:70`).
  Con `ocupado` no monta nada, y no hay AudioContext (`ConsolaDj.jsx:1128`).
- **La guarda** (`.claude/tools/snap/perf/frontera-djrev.mjs`; la corre dj-unit; falla cerrada). Lee cada archivo con
  el esbuild del worktree, sin comentarios (`frontera-djrev.mjs:76`; la misma dependencia que trae vite, ninguna nueva).
  Extrae cada `import`, `export … from`, `import()` y `new URL(…, import.meta.url)`. Da FALLA si:
  - no puede clasificar uno (template literal, variable, `import.meta` suelto, `require`);
  - un archivo no se lee o no parsea;
  - hay una extensión que no es `.js`/`.jsx`;
  - `djrev/` tiene menos de `MINIMO_DJREV` archivos (`frontera-djrev.mjs:27`): una carpeta vacía no pasa.

  Casos: los `frontera_*` de dj-unit. Cada regla tiene controles en archivos falsos en memoria que tienen que dar,
  cada uno, su regla exacta: 61 de `djrev/` (`dj-unit.mjs:2625`), 11 de la inversa, 10 del CSS del anfitrión y 18 de
  los tokens (`dj-unit.mjs:2695`). Es un cable trampa sobre el texto, no un sandbox: una cadena armada por partes no
  la ve.
- **La hoja de DJRev (0a C3–C4).** El CSS de la consola vive en `djrev/dj.css` y la guarda acepta **una sola** hoja,
  importada **sólo** desde `index.js` y **sólo** como `'./dj.css?inline'` (`frontera-djrev.mjs:32`). Es obligatoria:
  sin ella, FALLA `hoja-falta` (`frontera-djrev.mjs:35`). Cualquier otro `.css`, otro importador o el mismo archivo
  sin `?inline` es FALLA.
  - `index.js` la importa como texto (`index.js:15`) y la inyecta al evaluar el módulo como `<style data-djrev>` al
    final del `<head>` (`index.js:21`), después del CSS del anfitrión. Viaja dentro del chunk del Modo DJ: sin
    `<link>`, sin petición propia y sin tocar el JS inicial. Si el módulo se evalúa otra vez (HMR), reusa la etiqueta.
  - `revisarHoja` (`frontera-djrev.mjs:123`) la lee con el postcss del worktree, sin comentarios. FALLA si: una
    at-regla no es `@media`/`@keyframes` (`@import`, `@font-face`, `@property`…); un `@keyframes` no es `dj-*`;
    aparece `url(`; un selector no es de clases `dj-` (o toca `html`, `body`, `:root`, `#id` o `*`); o aparece una
    de las cadenas prohibidas.
  - **Al revés** (`revisarCssAnfitrion`, `frontera-djrev.mjs:185`): en el CSS de `music-client/src` fuera de
    `djrev/` sólo quedan las clases `dj-` del anfitrión (`.dj-page`, `.dj-nota-normal`, `.dj-solo-escritorio`,
    `.dj-cargando` y su `@keyframes`, y `.dj-error-carga`). Ninguna regla de DJRev en el anfitrión (`frontera-djrev.mjs:43`).
- **Los tokens `--dj-*` (0a C5).** `dj.css` no lee ninguna variable de SonoraRev: cada color sale de
  `var(--dj-<nombre>, <respaldo literal>)`. El respaldo es el valor que esa variable tiene HOY en el `:root` de
  `main.css`. Los colores literales propios de DJRev (el fondo, el borde y el texto ámbar de los avisos, el borde lavanda del deck que suena) no son tokens; tampoco los tonos del texto secundario (DJ-TREN-2, bloque 1: **en /dj no hay texto gris**: lila `#c4b5fd` para rótulos, casi blanco `#ddd6fe` para datos y explicaciones, el color del deck para su artista, su estado y su volumen; 12 px o más y 4.5:1 o más, también lo deshabilitado, que ya no usa opacity). Los dos colores de deck tampoco: desde 3a-3c-2 no viven en `dj.css` sino en `colores.js` y llegan como estilo inline (D26).
  - **El anfitrión mapea** los 7 tokens (DJ-TREN-2 quitó los dos grises de texto) SÓLO en la regla `.dj-page` de `main.css` (`main.css:6852`), con la forma
    `--dj-x: var(--x)` (`main.css:6855`). Dentro de `/dj` manda el mapeo; el respaldo sólo se ve donde no hay mapeo
    (DJRev montado por otro anfitrión, o el arnés).
  - **La guarda de la hoja** (`frontera-djrev.mjs:142`) da FALLA si: un `var(` no es `--dj-*`; no tiene respaldo; tiene
    respaldo vacío o con otro `var()` adentro; aparece fuera de un valor; o la hoja define una variable que no es
    `--dj-*`.
  - **La consistencia del lado del anfitrión** (`revisarTokensDj`, `frontera-djrev.mjs:216`; caso
    `dj-unit.mjs:2667`):
    - (a) los `--dj-*` que lee `dj.css` son EXACTAMENTE los que mapea `.dj-page`;
    - (b) cada mapeo apunta a su variable (`--dj-border` → `--border`);
    - (c) cada respaldo es igual al valor de hoy en `:root`, y esa variable se define UNA sola vez. **Si SonoraRev
      cambia su tema** (o un tema/`@media` redefine la variable), (c) FALLA **a propósito**: el respaldo se actualiza
      con intención, en el mismo commit (decisión de Oscar en C5: la regla queda estricta).
  - En pantalla un token mal puesto **no siempre se ve**: un respaldo distinto o un mapeo que falta quedan tapados por
    el mapeo (mutaciones T1/T2). Por eso los atrapa dj-unit, y el arnés (ar4) mira los respaldos sin mapeo.
- **El arnés** (`.claude/tools/snap/perf/djrev-arnes/`) monta SÓLO `djrev/index.js` con un proveedor falso (WAV
  deterministas generados en memoria y almacén en un `Map`).
  - Lo construye `construir.mjs`, con el vite y el plugin de React del worktree, hacia `djrev-arnes/salida/`
    (`construir.mjs:22`). Esa carpeta la ignora el `.gitignore` de la carpeta. Nunca escribe en `music-client/dist`,
    que es lo que sirve el `vite preview` del runner en el puerto web que elige, 4173 por defecto (`regresion.mjs:22`). El 4310 no sirve `dist`: es el
    servidor de desarrollo de Vite del ambiente manual de Oscar (`.dj-local\ambiente`, fuera de git) y sirve el código
    fuente del worktree en vivo.
  - dj-func lo sirve con `ctx.route` desde un origen falso, sin abrir puertos (`dj-func.mjs:3863`). Lo que no sea de
    ese origen se aborta y se anota.
  - **Base propia (0a C6):** `djrev-arnes/index.html` trae lo mínimo que DJRev hereda del anfitrión: el reset `*`,
    `font-family` y `color-scheme: dark`, fondo y color del body, la fuente heredada de los controles, el slider con la
    perilla visible y las barras de scroll. Va escrito a mano, con valores literales y un comentario con la regla de
    `main.css` de la que sale cada bloque. No importa nada de `src/` y **no define ningún `--dj-*`**: la consola se ve
    con sus respaldos (DJRev standalone). `main.jsx` del arnés la monta dentro de un `.dj-page` sólo como contenedor
    (la consola es un fragmento).
  - Casos `ar1`–`ar4`:
    - `ar1`: carga por `proveedor.bajar` y suena.
    - `ar2`: ninguna petición ni WebSocket sale del origen falso.
    - `ar3`: el bundle no trae nada de SonoraRev: ningún módulo de `src/` fuera de `djrev/`, ni `sonorarev`, `/api/`,
      `/stream/`, `Bearer` o `djCue` (`dj-func.mjs:3947`).
    - `ar4` (`dj-func.mjs:3949`, caso `dj-func.mjs:3996`): con las dos pistas cargadas, a 1280 px los dos decks en la
      misma fila, sin scroll horizontal (documento y `.dj-page`), ningún elemento fuera de `.dj-page`, fondo del deck =
      respaldo de `--dj-surface` y texto del botón play = respaldo de `--dj-text`; a 1024 px otra vez el layout.
      **No depende de la base:** sin el reset o sin `color-scheme` sigue pasando (G4/G5).

### Tabla

| Archivo | Rol |
|---|---|
| `music-client/src/dj/DjPage.jsx` | La página `/dj` de SonoraRev: convivencia con el reproductor normal y la radio, teclas tapadas; monta `<ConsolaDjRev>` (importado de `djrev/index.js`) con su proveedor (la pausa son sus ganchos `alActivar`/`alDesactivar`; la radio es `ocupado`). |
| `music-client/src/dj/proveedorSonoraRev.js` | (0c2) SonoraRev como proveedor de DJRev: `bajar` (el fetch a `/stream` con Bearer, `clasificarRespuesta` y `leerCuerpo`, salidos de `carga.js` tal cual), `/api/tracks` → `PistaDj` (clave `id:` + id: el listado no trae `audio_md5`), el almacén (`cue` → `djCue`, lo demás → `djrev:sonorarev:<k>`; desde 0c3, sobre su propia copia `crearAlmacenLocal`). Puro y sin imports de `djrev/`: lo prueba dj-unit. |
| `music-client/src/djrev/index.js` · `proveedor.js` | (0c2) La API pública (`ConsolaDjRev` y los ayudantes del contrato: la única puerta del anfitrión) y el contrato del proveedor (`validarProveedor`, `almacenSeguro`, `llamarGancho`; puro). |
| `music-client/src/djrev/ConsolaDj.jsx` | (0c2) `ConsolaDj` (crea el motor, `cargar`, `alternarCue` y, desde 3a-2, `tocarPlay`), `Deck`, `MezclaDj`; desde 3a-3, `PlatoDj` (el plato de cada deck, abajo en `plato.js`); desde 3a-2, `CueTransporte` (el botón CUE de cada deck, a la izquierda de PLAY; «Al inicio» ya no está) y un transporte por lado en un ref (abajo, sección 5.7); desde la rebanada 1, 3a-1, `CanalDj` (la tira de un lado y, debajo, su botón «Audífonos A» / «Audífonos B» ; desde DJ-TREN-1 su nota o su motivo va en `NotaCanal`, en una fila propia bajo las tres columnas). Salió de DjPage tal cual. Desde 1a T4b, `MezclaDj` = tira A, Volumen A, Crossfader, Volumen B, tira B (`TiraDj`: 5 perillas por canal, cada una a SU setter, `ConsolaDj.jsx:983`); el slider «Filtro» único ya no está; desde 1a T5 tampoco el MIDI llama `fijarFiltro`, y desde 1a T6 el motor ya no lo tiene. Desde DJ-TREN-1 `.dj-decks` es la rejilla de los tres: deck A, mezclador al centro (perillas apiladas, faders de volumen verticales, crossfader al pie) y deck B; con poco ancho PROPIO el mezclador baja (`data-cols` = `tres`, `dos`, `una` o `pila` —los decks uno sobre otro—: desde DJ-TREN-3 manda el plato, que nunca baja de 200 px; escrito sobre el nodo por un `ResizeObserver`; umbrales `ConsolaDj.jsx:992` y `ConsolaDj.jsx:995`). Al final, `ConsolaDjRev`: valida el proveedor, no monta nada con `ocupado` y llama los ganchos del anfitrión. |
| `music-client/src/djrev/BibliotecaDj.jsx` · `formato.js` · `util/*.js` | (0c2) La Biblioteca de la consola; `mmss`/`khz` (y `num` desde 1a T4a; `ControlDj.jsx` lo reexporta); COPIAS de `useListFilter`, `useWindowedRows` y `foldForSearch` (djrev/ no importa nada de SonoraRev). |
| `music-client/src/components/DjDiferido.jsx` | (p0) Fuera de `src/dj/` a propósito: carga DjPage con `lazy` (su chunk se pide al abrir `/dj` por primera vez), «Cargando el Modo DJ…» a los 300 ms, `ErrorDj` si el chunk no llega (aviso + «Recargar», y `PausaSinDj` pausa lo que sonaba, salvo con radio) y la lectura de `?diag=1`, que pasa a DjPage como prop `diag`. No importa NADA de `src/dj/` ni de `src/djrev/`: lo metería en la entrada. |
| `music-client/src/djrev/CueDj.jsx` | «Audífonos» (hasta 3a-1b, «Audífonos (cue)»): lista de salidas, «Usar»/«Quitar salida», avisos, la salida que falta y vuelve, volumen y desfase, recordar en el almacén del proveedor. |
| `music-client/src/djrev/ControlDj.jsx` | El control deslizante de la Mezcla y del cue. |
| `music-client/src/djrev/PerillaDj.jsx` | (1a T4b) La perilla de la tira de canal: `role="slider"` (`PerillaDj.jsx:73`) con el valor en `aria-valuetext` (no hay valor visible), teclado (`PerillaDj.jsx:79`), arrastre vertical, doble clic al centro (`PerillaDj.jsx:101`), sin rueda. Lo puro vive en `perilla.js`. Desde 1a T5 deja su pintor en un registro de la consola y el MIDI la pinta SIN render; el valor vigente vive en una ref (teclado y arrastre parten de ahí) y la marca «sin sincronizar» es `data-sin-sync` (aro punteado, dj.css) más una coletilla en `aria-valuetext` (`textoAccesible`, `perilla.js`). |
| `music-client/src/djrev/perilla.js` | (1a T4a) PURO (lo prueba dj-unit con node): ángulo (±135°), teclado (flechas ±0,01; Mayús+flecha y RePág/AvPág ±0,1; Inicio/Fin; Espacio y Enter → `null`), arrastre vertical (200 px = el rango, hacia arriba sube, Mayús ×0,1) y el texto accesible de cada perilla con las curvas de `canal.js`. También `textoFiltro`, el texto del slider Filtro de V1, que salió de `ConsolaDj.jsx` sin cambiar su salida (desde 1a T4b no lo usa ninguna pantalla: sólo dj-unit). Sólo importa `motor/canal.js` y `formato.js`. |
| `music-client/src/djrev/transporte.js` | (rebanada 1, sub-paso 1) PURO (lo prueba dj-unit, reglas R1–R13): el CUE de transporte de un deck (`puntoCue`, nada que ver con el cue a audífonos). Desde 3a-2 lo cablea la consola: un transporte por lado creado con el motor (`ConsolaDj.jsx:219`), PLAY pasa por él (`ConsolaDj.jsx:450`) y cargar otra pista lo reinicia (`ConsolaDj.jsx:380`). Desde el sub-paso 4 también lo mueve la DDJ: midi.js despacha `alTransporte` y la consola lo lleva a estas mismas instancias (`accionMidi`), con el CUE como gesto `'midi'`, sin `?diag=1` desde DJ-TREN-1. |
| `music-client/src/djrev/plato.js` | (rebanada 1, sub-paso 1) PURO (lo prueba dj-unit): las cuentas del plato. Desde 3a-3 las usa `PlatoDj` (`ConsolaDj.jsx:706`), escritas por ref en el MISMO rAF del tiempo de los decks, sin un segundo `requestAnimationFrame` ni React por cuadro: la marca gira con `anguloPlato` de la POSICIÓN, nunca del reloj (`ConsolaDj.jsx:489`), y el anillo con `offsetAnillo` sólo cuando `debeEscribirAnillo` lo pide (`ConsolaDj.jsx:492`). Con `prefers-reduced-motion: reduce` la marca queda en 0 grados y el anillo sigue (`ConsolaDj.jsx:471`, oyente quitado al desmontar, `ConsolaDj.jsx:517`). El color de deck llega como estilo inline, al anillo (`ConsolaDj.jsx:744`: el `style` lleva sólo `stroke`; `stroke-dashoffset` sigue siendo el atributo que escribe el rAF) y a la letra (`ConsolaDj.jsx:886`); el plato mide lo que deja el fader de tempo, hasta 240 px o 300 en tres columnas, nunca menos de 200 (DJ-TREN-3: antes de achicarlo bajan las columnas); a 1024 × 768, 202 (`dj.css:165`). Lo fijan dj-func pl1 a pl8 (`dj-func.mjs:1205`, `dj-func.mjs:1298`). |
| `music-client/src/djrev/jog.js` · `motor/empuje.js` | (DJ-TREN-1) El giro del plato, PURO: el mismo para el ratón (`PlatoDj`) y el jog de la DDJ (`midi.js`, `MAPA_JOG`: CC 33 y 34 RELATIVOS, 64 = quieto). En pausa busca (1,8 s por vuelta); sonando llama `deck.empujar(v)`: `playbackRate` hasta ±10 % y vuelta a 1 programadas JUNTAS en el AudioParam, sin temporizadores. La posición es la integral de esa rampa y el cue a audífonos recibe la misma. Al parar de girar, un RELEVO cambia la fuente en una muestra entera (si no, el navegador interpola y se pierden agudos: hasta −4,4 dB a 16 kHz, medido). El scratch va aparte (`tomar`). **NO medidos en el aparato:** `SENTIDO_JOG` (el sentido del giro) y `PASOS_POR_VUELTA`. |
| `music-client/src/djrev/motor/tempo.js` · `TempoDj.jsx` | (DJ-TREN-2, bloque 3) El tempo de cada deck. `tempo.js` es PURO: fader de 0 a 1 (0,5 = 0 %, 1 = lo más rápido), rango 6, 10 o 16 % (10 al abrir) y una zona muerta chica que da velocidad 1 EXACTA. Es del deck, no de la pista, y no se guarda. El motor lleva `tasa` por deck: `cero` cumple pos = (t − cero) · tasa, una fuente nueva NACE a esa velocidad (`.value` antes de sonar) y sonando va con una rampa (un empujón de 0 bloques, `empuje.js`), que el cue recibe igual; el empujón del jog se SUMA y vuelve al tempo; `planCue` recibe `tasa`; con desfase, la rampa del cue va ese tiempo después (con uno negativo no se puede: queda corrido desfase × cambio hasta el relevo); un relevo a los 400 ms realinea todo. El fader está del lado de afuera del plato, vertical, BAJAR = más rápido, y se pinta sin renders (`pintarTempo`). La DDJ: CC 0 y 32 por canal, medidos; `SENTIDO_TEMPO` (`midi.js`) **sin medir**. Las ondas muestran `SEGUNDOS_VISTA · tasa`. Cambia el tono, salvo con TONO encendido (`tono.js`). Medido en Chromium (dj-render `tempo_*`): la posición real a menos de 1 muestra de la cuenta, y con CUALQUIER tempo distinto de 0 se pierden agudos por la interpolación del navegador: −0,4 dB a 5 kHz, −1,5 a 10 y −3,9 a 16 (igual con 2 % que con 16 %). |
| `music-client/src/djrev/motor/bucle.js` · `BucleDj.jsx` | (DJ-TREN-3, bloque 2) El bucle manual de cada deck: IN, OUT y RELOOP en la fila de CUE y Play (el estado del deck pasó al centro del plato). `bucle.js` es PURO: `{ a, b, activo }` en muestras enteras, y `envolver`. La fuente repite sola (`loop`, `loopStart`, `loopEnd`, puestos ANTES de `start`): entrar, salir o acortar sonando es un RELEVO de 30 ms. El motor cuenta la posición LINEAL y la envuelve al leerla; los audífonos (`planCue`) envuelven igual. Un `seek` afuera (pad, barra, CUE) lo apaga pero queda marcado para RELOOP; el jog en pausa (`deck.buscar`) da la vuelta; otra pista o descargar lo borra; OUT a menos de 50 ms de IN no hace nada. La zona se pinta en la onda (`dibujarOnda`, violeta). DDJ: `MAPA_BOTONES` (notas 16, 17 y 77 por deck; de la lista oficial, sin medir). Límite: con desfase, si se sale justo después de dar la vuelta, los audífonos pueden oír un instante lo anterior a IN. |
| `music-client/src/djrev/AvisoDdj.jsx` | (DJ-TREN-3, bloque 3) Lo que la DDJ no pudo hacer, en un aviso que flota arriba y se va a los 6 s (`role="status"`). Los números de la DDJ son datos de `midi.js`: `MAPA_BOTONES` (LOAD = notas 70 y 71 del canal 7; CUE de audífonos = nota 84 por deck; de la lista oficial, sin medir) y `CLAVE_BROWSE` (`7:64`, relativo en complemento a dos, medido). BROWSE mueve la elegida de `BibliotecaDj` (`mando`, `aria-current`, sin un render por paso) y la deja a la vista; LOAD carga la elegida con el contexto que YA existe (`cargar(…, { ddj: true })`: ni lo crea ni abre la salida de audífonos) y nunca sobre un deck que suena, tampoco si empezó mientras bajaba. Si falta un clic, se avisa. |
| `music-client/src/djrev/motor/medidor.js` · `MedidorDj.jsx` | (DJ-TREN-3, bloque 1) Los medidores: uno por canal (a la salida del canal: después de EQ y filtro, antes del volumen), pegado a su fader, y el master estéreo entre los dos. `armarMedidor` cuelga una rama LATERAL (Gain a 2 canales → splitter → un AnalyserNode por lado) que no llega al destination: el audio sale idéntico muestra por muestra (dj-render). `motor.niveles()` da los picos y no crea contexto; el rAF de la consola pinta con `pintarMedidores`, sin React. −48 a 0 dBFS, ámbar desde −12, rojo desde −3, baja 20 dB/s. SATURA (role="status") cuando el master llega a 0 dBFS, y queda 1,5 s. MASTER LEVEL, HEADPHONES MIXING y HEADPHONES LEVEL de la DDJ (canal 7, CC 8, 12 y 13) NO se mapean: según la documentación los resuelve el aparato (no medido). |
| `music-client/src/djrev/hotcues.js` · `PadsDj.jsx` | (El modo Sampler funciona sin pista y su clic si abre el contexto.) (DJ-TREN-2, bloque 2) Los 8 pads por deck (A a H, 4 x 2 bajo el transporte). `hotcues.js` es PURO: los puntos son de la PISTA (`PistaDj.clave`, clave lógica `pads:<clave>` del almacén, un JSON con versión; sin puntos se borra), y `tocarPad` hace todo: vacío guarda la posición, lleno salta y suena (antes corta un CUE en curso, si no al soltarlo volvería al punto cue), borrar vacía. Entran por `tocarPadDe` el ratón (Shift+clic borra), el teclado (Enter; Supr borra; Espacio nada) y la DDJ (`MAPA_PADS`: notas 0 a 7 en 0x97 A y 0x99 B, medidas; con SHIFT 0x98 y 0x9A, **sin medir**, borran; tampoco está medido el orden físico). Sin pista no hacen nada y nunca crean un contexto. En la interfaz se llaman «Pads», nunca cue. Límites: un punto pasado del final (el archivo cambió) salta a 0,05 s del final; con dos pestañas abiertas gana la última que escribe. Sin LEDs. |
| `music-client/src/djrev/onda.js` | (DJ-TREN-1) Las ondas: `calcularPicos` saca un pico por 1/150 s del AudioBuffer YA decodificado, por partes de 6 ms que ceden el hilo y se cortan con otra pista; `dibujarOnda` pinta 8 s con la posición al centro. `OndasDj` (ConsolaDj) pone los dos canvas arriba de los decks y los dibuja el MISMO rAF, sólo si algo cambió. No vuelve a bajar ni a decodificar nada. (rebanada 6, 6b) `VISTAS`: las diez formas (`PINTORES`), la elegida en la clave `onda`; las que llevan `bandas: true` usan `calcularBandas` (graves, medios y agudos), que se pide sólo con una de ésas a la vista. Encima, las rayas de la rejilla si es firme. Las columnas de 1 px se pintan con `fillRect`: un path de miles de rectángulos va a tirones sin GPU. |
| `music-client/src/djrev/VistasDj.jsx` | (rebanada 6, 6b) El botón «Onda» y su menú de diez muestras (`dibujarMuestra`, el mismo código que la onda). Elegir no lo cierra. |
| `music-client/src/djrev/rejilla.js` · `RitmoDj.jsx` | (rebanada 6, 6b) `rejilla.js` es PURO: la rejilla `{ bpm, uno, firme }` y sus correcciones. Una corregida es de la PISTA (clave lógica `ritmo:<clave>`, un JSON con versión), manda sobre la automática en los dos decks y «Automático» la borra. El 1 automático es el primer tiempo: no se sabe cuál es el del compás. `afinar`: los toques dan el tempo aproximado y el análisis lo afina. `RitmoDj.jsx`: el BPM junto a cada onda, escrito por el rAF (`pintarBpm`, 0 renders con el fader de tempo), y los botones. Un solo menú abierto a la vez (`menuOndas`). |
| `music-client/src/djrev/sincro.js` | (rebanada 6, 6c) SYNC, PURO: `planSync` dice el tempo (el doble y la mitad valen igual; si no alcanza, sube el rango; si ni así, no toca nada) y `posSync`, a dónde salta para juntar los golpes (a lo sumo medio). UNA VEZ por toque, sin enganche. El salto lo hace el motor (`acomodar` → `_mover`): un relevo en una muestra exacta, con los dos decks leídos en el mismo instante, y los audífonos lo siguen. Sólo con los dos sonando; en pausa cambia el BPM y nada más. Junta golpes, NO el 1 del compás. En la controladora, nota 88 (lista oficial, SIN medir), y después el fader físico de tempo espera a pasar por el valor nuevo (`esperarTempo` en `midi.js`) |
| `music-client/src/djrev/tiempos.js` | (rebanada 7, 7a) Bucles y saltos en tiempos, PURO: donde va el bucle (el tiempo mas cercano; girando, conserva la entrada y cambia el largo) y cuanto se salta. Pide rejilla firme. Lo hacen `fijarBucle` y `saltar` del deck, con un relevo; girando, el bucle se muda con el salto. El deck no conoce el CUE apretado: el que llame debe cortarlo antes, como los pads. Los llaman los modos de los pads (`PadsDj.jsx`, `tocarPadDe`): hot cue, bucles y saltos; un pad de la DDJ trae su modo en la nota (`MODOS_PAD`, lista oficial SIN medir) y la pantalla lo sigue |
| `music-client/src/djrev/motor/efectos.js` | (rebanada 7, 7c) El grafo de un efecto al ritmo (eco, reverb, flanger, corte, filtro) en un punto de la mezcla. Apagado es identico (dos ganancias en 1); eco y reverb se suman y dejan cola, corte y filtro reemplazan. Uno a la vez (`fijarEfecto` del motor), sobre A o B despues del crossfader o sobre el master; los audifonos no lo llevan. El cuadro lo revisa cada 200 ms (`aplicarEfecto`) y lo vuelve a poner en ritmo si cambio el tempo o el lugar. Un eco apagado no pasa de 6 s. Lo elegido no se guarda. Panel: `EfectosDj.jsx`; DDJ: botones `fx-*` y `CLAVE_INTENSIDAD`, SIN medir. Lo prueba dj-render |
| `music-client/src/djrev/motor/grabacion.js` | (rebanada 7, 7e) Graba el master en un WAV de 16 bits con un AudioWorklet lateral (no suena ni cambia nada), que va como URL de Blob. Lo que pasa de 0 dBFS se recorta. Panel: `GrabarDj.jsx`, que tambien puede abrir el contexto, dentro del clic. Salir del Modo DJ grabando baja lo grabado (`rescatarGrabacion`). Lo prueba dj-render en vivo y dj-func sy9 y sy10 |
| `music-client/src/djrev/motor/sampler.js` | El sampler (rebanada 7, 7d): 8 sonidos del usuario, los mismos desde los dos decks (`tocarSonido`), que entran en el bus: los llevan el master, sus efectos y la grabacion, no los audifonos. Un sonido corto vuelve a empezar; uno de mas de 10 s que suena, se para. Decodifica en un OfflineAudioContext; el contexto del motor lo abre un clic en el pad, nunca la DDJ. EXCEPCION DECIDIDA a que todo lo guardado pase por el proveedor: los archivos viven en IndexedDB (`djrev-sampler`), por navegador y no por cuenta. Topes: 20 MB y 60 s. Notas de la DDJ SIN medir. Lo prueban dj-unit (`sampler_pads`) y dj-func sy11 y sy12 |
| `music-client/src/djrev/motor/aguja.js` · `motor/modulo.js` | El scratch (rebanada 7, 7f): un AudioWorklet por deck que lee la cancion a la velocidad de la mano, tambien hacia atras. Lo toman el centro del plato con el raton o el dedo (`CENTRO_SCRATCH`; mas afuera se empuja) y tocar el plato de la DDJ, por `jog.js` (`tomar`, `girar`, `soltar`) y el deck (`rascar`, `mover`, `soltarPlato`). Mientras se rasca no hay fuente; al soltar, la aguja llega a la velocidad del deck, avisa la posicion exacta y la fuente la releva en una muestra entera. Todo lo que mueva la pista pasa por `soltarFuente` y corta el rasco. Audifonos: otra aguja en su contexto, sin el desfase; en pausa tambien suena ahi (la regla «deck en pausa = sin fuente de cue» habla de fuentes, no de la aguja). `modulo.js` carga el codigo desde un Blob: una CSP sin `blob:` lo apagaria (sin el, girar empuja). Soltar con SHIFT (`SUELTA_CON_SHIFT`), SIN medir. Lo prueban dj-unit (`aguja_del_scratch`), dj-render (`scratch_*`, en vivo) y dj-func js8 y js9 |
| `music-client/src/djrev/motor/tono.js` | TONO (rebanada 7, 7g): la nota no cambia con el tempo. Por deck, apagado al abrir, no se guarda. Usa la libreria `signalsmith-stretch` 1.3.2 (MIT; la unica dependencia de DJRev, con permiso del usuario el 2026-12-31), que se baja en su propio trozo la primera vez y se importa como TEXTO (`?raw`): minificada se romperia. La fuente del deck pasa por ese nodo, que la atrasa 120 ms exactos; `motor.js` la alimenta esos 120 ms antes (`atraso`) y `cero`, `inicio` y `emp` van en el reloj de la FUENTE, asi que la posicion es siempre la que se OYE. Play y seek arrancan directo y un relevo la pasa al nodo unos 170 ms despues; con TONO, un salto o SYNC se oye esos ms mas tarde. Encendido va por el nodo tambien a velocidad normal (transparente: 123 dB). Un empujon si dobla la nota mientras dura. Audifonos: otro nodo en su contexto (`cue.tonal`). La DDJ-400 no tiene boton para esto. Lo prueban dj-render (`tono_*`, en vivo) y dj-func sy13 |
| `music-client/src/djrev/motor/ritmo.js` | (rebanada 6, 6a) PURO (lo prueba dj-unit, `ritmo_*`): `analizarRitmo(buffer)` saca del AudioBuffer ya decodificado el BPM, el primer tiempo (`primero`, en segundos) y si la rejilla es `firme`, por partes de 6 ms que ceden el hilo y se cortan con otra pista. Rejilla CONSTANTE: tiempo n = primero + n · 60 / bpm. Con `firme` en false no se dibuja ni se usa. **No sabe:** cuál es el 1 del compás, y el tempo puede salir a la mitad, al doble o 3:2. (6b) Con `cerca = { bpm, tiempo }` busca sólo alrededor de lo que marcó una persona. Lo pide `pedirRitmo` (ConsolaDj) después de los picos, si la pista no trae una corregida. |
| `music-client/src/djrev/colores.js` | (rebanada 1, 3a-3c-1/2) PURO (lo prueba dj-unit, `colores_*`, con el contraste WCAG de toda la paleta en `dj-unit.mjs:3505`): la PALETA de 12, `POR_DEFECTO` A verde y B azul (`colores.js:30`, D24), `elegirColor` con intercambio y 'predeterminado' (`colores.js:47`, D30), leer/serializar y `fondoLetra`. Desde 3a-3c-2 el estado vive en `ConsolaDj`: se lee UNA vez en un inicializador puro (`ConsolaDj.jsx:100`) y se escribe sólo desde `elegirColorDeck` cuando cambió (`ConsolaDj.jsx:108`), por el almacén del proveedor con la clave lógica 'colores' (en SonoraRev, 'djrev:sonorarev:colores'); un almacén que falla no impide cambiar el color en la sesión. La puerta `window.__djColores` = { elegir, leer } existe sólo con ?diag=1, como `__djCue` (`ConsolaDj.jsx:113`). Lo fijan dj-func pe1 a pe9 (`dj-func.mjs:4038`, `dj-func.mjs:4059`). |
| `music-client/src/djrev/ConsolaDj.jsx` (menú de colores) | (rebanada 1, 3a-3c-3, D32 y D33) La letra del deck es un `<button>` con el mismo aspecto cerrado (`ConsolaDj.jsx:886`): `aria-label` «Color del deck A», `aria-expanded` y `title`. Es un DISCLOSURE: `aria-controls` = `dj-colores-A` (el `id` del grupo) sólo con el menú abierto, porque cerrado no existe en el DOM. SIN `aria-haspopup`: "true" equivale a "menu" y el panel no lo es (grupo de botones, sin flechas ni `role="menu"`); tampoco "dialog" (no es modal ni atrapa el foco). El menú `SelectorColor` (`ConsolaDj.jsx:767`) existe sólo abierto, `position: absolute` bajo la letra con `z-index: 2` (`dj.css:120`; sin él el plato lo tapa): un `role="group"` «Colores del deck A» con las 12 muestras de la PALETA (botones con `aria-pressed` sólo en el color actual; la que usa el otro deck se anuncia «…, lo usa el deck B: se intercambian», texto de `nombreMuestra`, `colores.js:76`) y «Predeterminado». No es un radiogroup y no hay flechas. Toda elección pasa por `elegirColorDeck`. UN solo menú en toda la consola: el estado `menuColor` vive en `ConsolaDj` (`ConsolaDj.jsx:119`). Cierra: elegir y Escape (devuelven el foco a la letra; Escape hace `stopPropagation` para que el Escape del anfitrión no cierre además la cola), un pointerdown fuera y el Tab que sale (sin robar el foco). El Espacio lo tapan la letra y cada muestra por su cuenta (`tapaEspacio`, `ConsolaDj.jsx:759`, el patrón del CUE); Enter abre y elige. Lo fijan dj-func pm1 a pm13 (`dj-func.mjs:4173`; dentro de lo visible a 1280 y con la cola a 900, pm11 en `dj-func.mjs:4296`) y dj-unit `colores_nombre_muestra_*`. |
| `music-client/src/djrev/motor/motor.js` | El motor: AudioContext del master (decks, mezcla) y el SEGUNDO AudioContext del cue. Nunca lanza. |
| `music-client/src/djrev/motor/cue.js` | PURO (lo prueba dj-unit con node): desfase, volumen, relojes, salidas, canales, textos, estado del botón de audífonos, y todo lo de `djCue`. |
| `music-client/src/djrev/motor/salidas.js` | La lista de salidas del navegador (permiso de micrófono sólo para leer nombres, `devicechange`). |
| `music-client/src/djrev/motor/carga.js` | Decodificar lo que baja el proveedor (`antesDeBajar` sobre la `PistaDj`, `cargarPista`, `MAX_SEG`). |
| `music-client/src/djrev/motor/mezcla.js` · `midi.js` | Crossfader/filtro · Web MIDI del DDJ-400. Las NOTAS van en un mapa aparte (`MAPA_NOTAS`), encendidas sin `?diag=1` desde DJ-TREN-1: 11 = PLAY y 12 = CUE en el canal del deck; con SHIFT llegan 71 y 72, que al apretarse no hacen nada, pero soltar la 72 también suelta el CUE (nunca queda pegado). Desde 1a T5 el mapa son DATOS (`midi.js:62`): 13 controles por canal, cada uno con `verificado` e `invertir`; uno no verificado sólo se escucharía con `?diag=1` (`midi.js:187`). Desde el cierre de T5 (2026-12-16) los 13 están verificados: Oscar probó Trim y EQ con la DDJ-400 real. Un mensaje de perilla: setter en silencio y después la perilla, sobre el DOM (`midi.js:411`); la marca «sin sincronizar» sale de `sinSincronizar` (`midi.js:506`). Los MODELOS (rebanada 8) también son datos (`MODELOS`): se eligen por el nombre de la entrada MIDI y llevan sus botones y los modos y los `canales` de sus pads (en la SB3 y la SB2, 0x98 es el deck B y no el SHIFT de A); lo demás es igual en toda la familia. `capas` lleva los decks 3 y 4 a A y B (`alias`, una perilla suelta) e `intensidad` dice qué perillas mueven el efecto. Las otras familias traen todo su mapa en `propio`; con `padsSueltos` el modo de los pads sólo se sabe por el último botón de modo de ese canal, y mientras no llegue vale el de la pantalla. `fuente: 'documentacion'` = números de mapas públicos, sin probar en el aparato (todos menos el DDJ-400). |
| `.claude/tools/snap/perf/dj-unit.mjs` · `dj-func.mjs` | Las dos suites del DJ (en `baseline.json`). |
| `.claude/tools/snap/perf/frontera-djrev.mjs` | (0c3) La guarda de frontera (la importa dj-unit; no es una suite). |
| `.claude/tools/snap/perf/djrev-arnes/` | (0c3) El arnés: `index.html` (desde 0a C6 con su base propia) + `main.jsx` (sólo `djrev/index.js`, dentro de un `.dj-page`), `proveedorFalso.js`, `construir.mjs`; `salida/` ignorada. En el grupo `dj` de `mapa-suites.mjs`. |
| `.claude/tools/snap/perf/dj-matriz.mjs` · `dj-biblioteca-fija.mjs` · `dj-falsos.mjs` · `dj-hojas.mjs` | La matriz visual de `/dj` (en `baseline.json`), su biblioteca fija, la copia de los falsos de dj-func y las hojas de contacto (sección 9). |
| `music-client/src/djrev/dj.css` | (0a C4–C5) La hoja de la consola: la importa sólo `index.js` con `?inline`; colores por tokens `--dj-*` con respaldo (salvo los literales propios, arriba, entre ellos los dos de deck desde 3a-3). |
| `.claude/tools/snap/perf/dj-matriz-identidad.mjs` · `dj-identico.mjs` | (0a C2) El modo de capturas deterministas y la comparación de identidad (sección 9). |
| `.claude/tools/snap/perf/mutar.mjs` · `mutaciones/*.mjs` | Mutaciones de control por sub-paso (`c3.mjs`: las de la frontera). |

## 1. Motor (dos AudioContext)

1. **El master nunca recibe `setSinkId`.** Queda en la salida predeterminada (`motor.js:53`). Se crea en
   `asegurarContexto` sin `sinkId` (`motor.js:892`); el ÚNICO `setSinkId` del motor es sobre el contexto de cue
   (`motor.js:847`). dj-func lo cuenta (`sinksMaster`, cs9).
2. **El cue es un SEGUNDO AudioContext, perezoso**, creado con `sinkId: { type: 'none' }` (no abre ningún
   dispositivo) y a `TASA_DJ` (`motor.js:754`, `motor.js:758`); después `setSinkId(id)` y se espera `'running'`
   (`esperarRunning`, `motor.js:733`) con tope `ESPERA_CUE_MS = 2000` (`motor.js:129`). Si `setSinkId` falla, el
   contexto queda mudo y se cierra: nunca suena por la predeterminada (`motor.js:70`–`72`).
3. **Sin gesto del usuario nunca se abre un contexto.** Los que abren son `asegurarContexto` (`motor.js:885`, el
   master), `fijarSalidaCue(…, { abrir: true })` (`motor.js:1041`), `fijarCue` (`motor.js:1086`) y `abrirSalidaCue`
   (`motor.js:1079`). Sólo se llaman desde clics:
   - `asegurarContexto` y `abrirSalidaCue` en `cargar` (`ConsolaDj.jsx:349`, `ConsolaDj.jsx:353`), que llaman los botones
     «A»/«B» y «Cargar igual» (`BibliotecaDj.jsx:91`, `BibliotecaDj.jsx:92`, `ConsolaDj.jsx:955`);
   - `fijarCue` en `alternarCue` (`ConsolaDj.jsx:455`), desde el botón «Audífonos A» / «Audífonos B» de la Mezcla (`ConsolaDj.jsx:1052`);
   - `abrir: true` en `aplicar` (`CueDj.jsx:249`), que sólo llaman `usar` y `usarIgual` (`CueDj.jsx:263`,
     `CueDj.jsx:271`), desde «Usar» y «Usarla igual» (`CueDj.jsx:357`, `CueDj.jsx:395`).
   - Restaurar al montar y rearmar la que vuelve llaman `fijarSalidaCue` SIN `abrir` (`CueDj.jsx:223`,
     `CueDj.jsx:161`): en `'sin-salida'` no hay contexto de cue (lo cierra `fijarSalidaCue(null)`), así que no abren
     nada [leído, no hay un test que lo aísle salvo el conteo de cr1/cr5].
   - Excepción a propósito: con `?diag=1`, `window.__djCue` expone `fijarSalidaCue` y `fijarCue` para la consola
     (`ConsolaDj.jsx:263`, `ConsolaDj.jsx:264`).
   - Un mensaje MIDI NO es un gesto y nunca crea un contexto (`midi.js:62`). Desde DJ-TREN-3 dos botones de la DDJ llegan a funciones de esta lista, con guarda en `accionDdj`: LOAD exige `m.contexto()` ya creado, y el CUE de audífonos exige `m.contextoCue()` para encender. Sin él se avisa y no se abre nada (dj-func bd1 y bd7).
4. **Deck en pausa o terminado = sin fuente de cue** (`motor.js:75`, `motor.js:621`). Por eso la nota de V1
   (`cue.js:290`).
5. **Una sola resincronización al cambiar de salida con «Usar».** `aplicar` llama `fijarSalidaCue` y, en el mismo
   clic, `fijarDesfaseCue` con el desfase guardado de esa salida (`CueDj.jsx:249`, `CueDj.jsx:252`,
   `CueDj.jsx:257`). Como el motor ya está en `'abriendo'`, eso sólo para las fuentes; la que arranca es la de
   `abrirCue` al quedar lista (`motor.js:875`). Razonamiento en `CueDj.jsx:65`. Medido en dj-func (registro
   `cue_usar_con_cue_sonando`, fuera del conteo): 1 fuente nueva, 1 `setSinkId`, 0 contextos.
6. **Fallos del cue** (rechazo, no llega a `'running'`, `sinkchange` no pedido, `'closed'`): cue apagado, contexto
   cerrado, `'error'` con aviso, master intacto (`motor.js:76`, `fallaCue` en `motor.js:726`, oyente de
   `sinkchange` en `motor.js:772`).
7. **La tira de canal (DJ-V2 1a T2/T3) va en los DOS contextos, con un solo estado.** `armarCanal` (cadena.js: trim,
   aislador LR4 250/2500 y CFX) arma un canal por deck en el master (`motor.js:902`) y otro en el cue al crear sus nodos,
   con los valores de `mezcla.canal` y la tasa de ESE contexto (`motor.js:863`); la fuente de cue entra al canal y el
   canal sale a cueA/cueB, así que el cue sigue PRE-fader: ni vol, ni xf, ni bus (`motor.js:635`, `motor.js:59`).
   `rampaCanal` (`motor.js:567`) lleva el master si está vivo y el cue si tiene nodos, encendido o apagado, con la tasa
   y el reloj de cada uno (`motor.js:574`). planCue, K y el desfase no se compensan: el retardo del aislador (~2,2 ms a
   60 Hz, render) es el mismo en los dos caminos. Lo prueban `motor_cue_canal_topologia` (`dj-unit.mjs:935`), la tasa
   propia (`dj-unit.mjs:989`) y la respuesta analítica del cue igual a la del master (`dj-func.mjs:2957`).

## 2. Canales

1. **'3-4' es opt-in** y **nunca se deduce de `maxChannelCount`** (`cue.js:155`): una Sound Blaster reporta 6 u 8
   canales y ahí los 3-4 son centro y subwoofer.
2. `validarCanales` (`cue.js:157`): `undefined` → '1-2'; '1-2' o '3-4' → ése; lo demás → `null` (inválido).
3. `maxChannelCount` se lee SÓLO al montar la etapa '3-4' (`montarSalidaCue`, `motor.js:783`); con menos de 4 →
   fallo `'sin-canales-3-4'` (`motor.js:793`), con su aviso (`cue.js:178`).

**Nota: hoy 2.1 se cumple porque el dato no llega.** `filtrarSalidas` (`cue.js:108`–`122`) arma cada salida como
`{ id, nombre, grupo, esMaster }` (`cue.js:119`) y no copia `maxChannelCount`; ésa es la lista que la página le pasa
a `decidirRestauracion` (`salidas.js:50`, `CueDj.jsx:208`). La mutación e4a M2a (deducir '3-4' de
`salida.maxChannelCount` en `cue.js:511`) sólo ejercita esa rama con los datos falsos de dj-unit, que agregan
`maxChannelCount: 4` a mano a las salidas (`dj-unit.mjs:1969`, caso `cue_e4_restaurar_permiso_master_y_canales`,
`dj-unit.mjs:1972`). Si algún día `filtrarSalidas` copia ese campo, 2.1 necesita un caso en dj-func.

**Canales simulados en las pruebas (m0).** El `maxChannelCount` real del destination es el de la tarjeta de la PC (6
el 2026-11-14, 2 el 2026-12-01) y con menos de 4 el motor rechaza '3-4': dj-func dependía de qué salida tenía Windows.
Desde m0 las suites de navegador lo FINGEN sólo en los contextos de CUE (los creados con `sinkId`): 4 por defecto
(`dj-falsos.mjs:59`), u otro número con `{ canales: n }` en `__fdCfg`; `channelCount` acepta hasta ese número y, si
no, lanza `IndexSizeError` como el nativo (`dj-falsos.mjs:75`). El master no se toca. El falso está DOS veces y se
cambian juntas: `simularCanales` al final de dj-func (`dj-func.mjs:4376`, instalado en `dj-func.mjs:333`) y su copia
`instalarCanales` para la matriz (`dj-falsos.mjs:56`–`57`). El fallo `'sin-canales-3-4'` en la página lo cubre
`cs10b_con_2_canales_rechaza_34` (`dj-func.mjs:3786`): con 2 canales y la preescucha de A sonando por 1-2, «Usar» con 3-4 da el
aviso exacto, cierra el contexto de cue, apaga y deshabilita los botones de audífonos, deja el master intacto y no pisa lo guardado.
cs4, cs10 y cs12 ya no dependen de la tarjeta. **No prueba** el `maxChannelCount` real de ninguna salida: eso sigue
siendo de Edge con la DDJ-400.

## 3. Estado y almacenamiento (`djCue`)

1. **El volumen del cue no se guarda** y arranca en 0,5 (`cue.js:32`, `cue.js:34`, `motor.js:544`).
2. **El cue arranca apagado** en los dos decks (`motor.js:543`) y tampoco se guarda.
3. **Esquema** (`cue.js:345`): clave LÓGICA `CLAVE_CUE = 'cue'` (0c2; el proveedor de SonoraRev la guarda en `localStorage` `'djCue'`, la de siempre: `proveedorSonoraRev.js:133`; lo guardado antes de 0c2 se sigue leyendo, lo prueba dj-unit), `VERSION_CUE = 1`, `TOPE_SALIDAS = 8`
   (`cue.js:355`–`357`), `{ v, actual: { id, nombre CRUDO, canales } | null, salidas: [{ id, nombre, desfaseMs,
   usada }] }`. Lo que nunca se guarda ni se lee (cue encendido, volumen, `maxChannelCount`): `cue.js:351`.
   `serializarCue` escribe sólo esos campos (`cue.js:440`); `leerCueGuardado` ignora lo ilegible o de otra versión
   sin borrarlo (`cue.js:431`). El almacén nunca lanza y no tiene getter por defecto: el `obtener` lo da
   siempre el proveedor, y sin él es un almacén vacío (`crearAlmacen`, `cue.js:362`); la consola envuelve el almacén del proveedor con `almacenSeguro` (`proveedor.js:52`): un almacén que lanza no la rompe.
4. **Un «Usar» que falla no pisa lo guardado**: `actual` se escribe sólo si la promesa resuelve `ok`
   (`CueDj.jsx:260`).
5. **Una desconexión nunca borra nada** (`CueDj.jsx:31`): la rama de desconexión de `revisar` llama
   `fijarSalidaCue(null)` (`CueDj.jsx:177`) y no escribe.
6. **Los avisos sólo se cierran.** El de error del motor y el de la página tienen sólo «Cerrar» (`CueDj.jsx:403`,
   `CueDj.jsx:409`), que no borra nada ni cancela el rearme. **El único botón que olvida** es «Quitar salida» de la
   fila (`CueDj.jsx:358`, y en la lista `'vacia'`), visible también en `'error'` y con la que falta
   (`hayQuitar`, `CueDj.jsx:242`); `quitar` olvida `actual` y conserva los desfases (`CueDj.jsx:282`,
   `olvidarActual` en `cue.js:451`).
7. **La guardada se empareja con `elegirGuardada`** (`cue.js:136`): por id; si no, por nombre CRUDO sólo si es
   único; con dos iguales, `'ambigua'`. Nunca por el nombre visible («Headphones (2)» depende del orden del
   navegador, `cue.js:346`).
8. Al abrir `/dj` (una vez por motor, con la lista leída y el motor sin salida): `decidirRestauracion`
   (`cue.js:505`). Ambigua o ausente → aviso y lo guardado intacto (`CueDj.jsx:209`); si no, `fijarSalidaCue`
   SIN abrir (`CueDj.jsx:223`). El primer «Cargar» abre esa salida (`ConsolaDj.jsx:353`).
9. **Desfase al «Usar»**: el guardado de esa salida si existe y es otro; sin guardado, el actual queda (nunca 0)
   (`desfaseAlUsar`, `cue.js:490`).

## 4. Salidas

1. **Con '1-2' en la salida del master se pide confirmación** («Usarla igual»): `decidirEleccion` →
   `'confirmar-misma-salida'` (`cue.js:216`, `cue.js:219`; `esMaster` por `groupId`, `cue.js:101`); en la página,
   `CueDj.jsx:268`. Con '3-4' no se pregunta (la DDJ-400: master y audífonos en la misma salida).
2. **La que vuelve con el MISMO id se rearma sola**, sin abrir y con los cues apagados: `decidirVuelta` →
   `'rearmar'` (`cue.js:524`; página `CueDj.jsx:157`, `CueDj.jsx:161`, aviso «Audífonos listos (apagados)»
   `CueDj.jsx:162`). Con '1-2' y ahora del master → la confirmación.
3. **Con OTRO id y el mismo nombre crudo** se preselecciona y se pide «Usar» (`CueDj.jsx:168`).
4. **El botón de audífonos de cada lado** («Audífonos A» / «Audífonos B»; desde la rebanada 1, 3a-1 vive bajo la tira de su
   canal en la Mezcla, ya no en el deck, que conserva `data-cue`) se habilita sólo con el cue en `'abriendo'` o `'lista'` (`estadoBotonCue`,
   `cue.js:280`, `cue.js:281`). Deshabilitado, su motivo se ve en una línea bajo las tres columnas
   (`ConsolaDj.jsx:1030`, unida al botón con `aria-describedby`, `ConsolaDj.jsx:1050`). El motivo lo decide
   `estadoBotonCue` (`ConsolaDj.jsx:1019`, en `textosCanal`), en este orden:
   - **Con la que falta** (la guardada ausente al abrir o la recién desconectada: CueDj sube su nombre visible con
     `alFaltar`, `CueDj.jsx:109`, y la consola lo guarda como `cueFalta`, `ConsolaDj.jsx:542`, y arma el texto de cada lado; si los dos dicen lo mismo se ve uno solo, «A y B»; para el lector de pantalla hay una región viva por lado, `LectorNotas`, y la nota visible va `aria-hidden`):
     `Audífonos no disponibles: conecta «X» o elige otra salida.`, con X = ese nombre (`motivoCueAusente`, `cue.js:279`).
     Gana sobre `'error'` y sobre sin salida (`cue.js:282`). **Éste es el motivo que la regla exige:** con la que
     falta, mostrar cualquiera de los otros dos no la cumple.
   - En `'error'` sin la que falta: `Audífonos no disponibles: la salida falló. Quítala o elige otra.`
     (`MOTIVO_CUE_ERROR`, `cue.js:278`, `cue.js:283`).
   - Si no, el **genérico** (sin salida): `Para usar los audífonos, elige una salida abajo, en «Audífonos».`
     (`MOTIVO_CUE_SIN_SALIDA`, `cue.js:277`, `cue.js:284`).

## 5. Teclado en `/dj`

1. **Espacio, ←, →, M y F se tapan** con un `keydown` en fase de CAPTURA (`DjPage.jsx:66`, `DjPage.jsx:129`,
   `DjPage.jsx:131`): los atajos globales miran `e.defaultPrevented` y se callan.
2. **Espacio sobre un botón NO lo activa, a propósito; Enter sí** (`DjPage.jsx:57`; Enter no está en el conjunto,
   `DjPage.jsx:66`). Lo fija dj-func ce10 (`dj-func.mjs:3054`, `dj-func.mjs:3055`). Decisión de diseño: no se cambia.
3. **Sobre un `<input type="range">` pasan Espacio y flechas** (son del control); M y F se siguen tapando
   (`DjPage.jsx:68`, `DjPage.jsx:124`, `DjPage.jsx:125`). En campos de texto y `select` no se tapa nada
   (`DjPage.jsx:126`); con Ctrl, Alt o Meta tampoco (`DjPage.jsx:122`).
4. **Con radio activa no se tapa nada** (`DjPage.jsx:119`).
5. **Las perillas (1a T4b) no son un `<input type="range">`**: son un `div` con `role="slider"`, así que la captura les tapa
   Espacio, ← y → como a cualquier otro elemento; su `onKeyDown` las sigue leyendo (`preventDefault` no corta la
   propagación). Espacio y Enter no las mueven (Espacio lleva `preventDefault`, `PerillaDj.jsx:80`). Lo fija dj-func p2
   (`dj-func.mjs:1460`).
6. **Sin React por cuadro al arrastrar una perilla**: cada cuadro escribe el giro y el `aria-*` sobre el nodo y llama al
   setter EN SILENCIO (`ConsolaDj.jsx:1006`; la suscripción a `avisar` se calla, `ConsolaDj.jsx:231`); React se entera una
   vez, al soltar (`PerillaDj.jsx:66`). Lo fija dj-func p3 con el contador de commits (`dj-func.mjs:1490`).
7. **CUE de transporte (3a-2): momentáneo, sin `aria-pressed`** (`ConsolaDj.jsx:653`). Puntero principal con captura o
   Enter sin repetición (`ConsolaDj.jsx:673`); Espacio no hace nada (D15): desde 3a-3 el botón tapa él mismo su keydown y su keyup (`ConsolaDj.jsx:676`; lo fija dj-func sp1, `dj-func.mjs:1326`). Soltar, `pointercancel`, perder la captura o el
   foco, la ventana sin foco o la pestaña oculta sueltan una vez por gesto (`ConsolaDj.jsx:227`, `ConsolaDj.jsx:278`), y la DDJ olvida lo apretado (`olvidarCues`): sin su soltar, el toque siguiente también vale. El
   click sólo actúa sin un gesto antes (D17, tecnología asistiva: con `detail` 0 actúa aunque haya quedado pendiente el del ratón) y es un toque rápido (`ConsolaDj.jsx:684`). Lo fijan
   dj-func tp1 a tp12 (`dj-func.mjs:965`, `dj-func.mjs:1150`).

## 6. Alcance

1. **No se toca `PlayerContext`.** `DjPage` sólo lo LEE (`usePlayer`: `isPlaying` y `pause`, `DjPage.jsx:71`)
   para pausar el reproductor normal al entrar, y `FrenoDj` (en Layout.jsx, f1) lee lo mismo para el freno del punto 5. `git log main..HEAD -- music-client/src/context/PlayerContext.jsx`
   da 0 commits en `feat/web-dj`.
2. **Tope de 900 s por pista** (`MAX_SEG`, `carga.js:12`).
3. **Contexto a 44 100 Hz** (`TASA_DJ`, `motor.js:115`), el del master y el del cue (`motor.js:758`).
4. **Con radio activa** `/dj` muestra «Sal de la radio para usar el Modo DJ» y no monta la consola
   (`DjPage.jsx:150`; `ocupado`, `ConsolaDj.jsx:1128`), ni pausa nada (`ConsolaDj.jsx:1124`: con `ocupado` no se llama `alActivar`).
5. **Sin radio, el reproductor normal no suena encima del DJ (f1).** `FrenoDj` (`Layout.jsx:347`), un componente sin UI
   montado con `activo = djActivo` (`Layout.jsx:281`; la misma condición que oculta la barra), lo pausa en cuanto
   `isPlaying` PASA a true, venga de donde venga (una fila de la cola, la tecla multimedia play o siguiente vía
   MediaSession), y DjPage muestra la nota neutra (no ámbar, `main.css:6865`) «El Modo DJ está abierto: el reproductor
   normal no suena aquí.» a la derecha del título (`DjPage.jsx:144`). Lo que ya sonaba al entrar NO es suyo: lo pausa
   DjPage, que guarda el «Reanuda con play». Al activarse el Modo DJ, Layout cierra la cola (`Layout.jsx:183`; con la
   barra oculta no queda botón para cerrarla); al dejar de estar activo borra la nota. Con radio o fuera de `/dj` no hace
   nada. Parpadeo medido con un script FUERA del repo (headless, WAV local, 10 intentos por camino): ≤ 22 ms del
   `play()` a la pausa por la cola y ≤ 4 ms por la tecla, con 0 ms de avance del audio. Lo fijan dj-func f1_1 a f1_5.
6. **El DJ se carga aparte (p0) y eso abre una ventana la primera vez.** Lo que no depende del chunk sigue en Layout
   (`.layout--dj`, FrenoDj, HayRadio). Lo que vive en DjPage (la pausa de lo que ya sonaba, las teclas tapadas del
   punto 5, «Sal de la radio») empieza recién cuando llega el chunk: hasta entonces la barra ya está oculta y lo que
   sonaba sigue sonando, y Espacio, flechas, M y F llegan a los atajos normales. Medido en local (dj-func, registro
   `p0_ms_primera_entrada`): ~57 ms hasta la página y ~59 ms hasta la pausa; en producción no está medido. Las visitas
   siguientes no tienen ventana (el módulo queda cargado). Si el chunk no llega, `ErrorDj` avisa y `PausaSinDj` pausa
   (p0_3, p0_4); con radio el aviso de error reemplaza a «Sal de la radio», sin efecto en el audio. Lo fijan dj-func
   p0_1 a p0_4.

## 7. Pruebas

| Qué | Prueba | No prueba |
|---|---|---|
| `dj-unit.mjs` (node, sin navegador) | Lo puro: `mezcla.js`, `carga.js`, `motor.js` con un AudioContext falso, `midi.js` y `cue.js` (`dj-unit.mjs:1`–`12`). | Nada de DOM ni de navegador. |
| `dj-func.mjs` (Chromium headless, build de producción) | La página entera con `mediaDevices`, `setSinkId` y los canales del cue falsos (sección 2): cuenta contextos de cue, `setSinkId` y fuentes. | El sonido, el corte al resincronizar, clics (`dj-func.mjs:68`); que el audio salga por otro dispositivo y los eventos reales al desenchufar (`dj-func.mjs:56`); el getter de `window.localStorage` que lanza, dos pestañas, «sólo esta vez» de Edge (`dj-func.mjs:79`–`80`). |
| `dj-matriz.mjs` (Chromium headless, build de producción, biblioteca fija) | El LAYOUT de `/dj`: 11 estados × 10 ventanas con 8 métricas (sección 9); en `baseline.json` con 761/761 (`baseline.json:104`). | El sonido, el `setSinkId` real, Edge, el dedo real, el texto dentro de un select o un botón, solapes entre elementos que no son hermanos (sección 9). |
| `regresion.mjs` | Build + las suites del baseline contra `vite preview` (`regresion.mjs:22`, `regresion.mjs:380`). | — |

- **El flag de autoplay es de la suite, no del runner:** dj-func lanza Chromium con
  `--autoplay-policy=no-user-gesture-required` (`tablet-util.mjs:26`, en `.claude/tools/snap/perf/`). Un
  contexto sin gesto NO queda `'suspended'` ahí: «no se abrió nada» se mide **contando** (`dj-func.mjs:3468`).
- **StrictMode no se ejercita:** la app lo monta (`main.jsx:10`) pero el runner usa el build de producción
  (`vite preview`, `regresion.mjs:380`), sin doble montaje.
- **`mutar.mjs`** (`.claude/tools/snap/perf/`): `node mutar.mjs mutaciones/<sub-paso>.mjs [--ids A,B] [--revisar]`
  y `node mutar.mjs --restaurar [--sin-build]` (`mutar.mjs:4`, `mutar.mjs:5`). `--revisar` sólo cuenta las anclas;
  `--restaurar` vuelve a dejar los archivos de una corrida cortada (`mutar.mjs:32`). Estados y códigos:
  `mutar.mjs:36`, `mutar.mjs:42`. **No uses Ctrl+C durante dj-func:** el manejador restaura de inmediato
  (`mutar.mjs:27`) pero ese camino no está probado y el `dist` puede quedar con la mutación; si hace falta cortar,
  después `--restaurar`. Pasá `MUSIC_DB_PATH` si el worktree no tiene base.
- **`mutar.mjs --suites a,b`** corre ESAS suites en lugar de las que exporta el archivo de mutaciones; `dj-matriz` =
  build + la matriz por el runner con el baseline normal (`regresion.mjs --solo dj-matriz`, `mutar.mjs:220`). Con
  `--suites` o con `dj-matriz` el estado es genérico: DETECTADA (la vieron todas las suites corridas, aunque sea
  una) · SOLO … · SOBREVIVE · POR EXCEPCIÓN (`mutar.mjs:44`–`48`). Los controles de la matriz:
  `node mutar.mjs mutaciones/h5.mjs --suites dj-matriz` (sección 9).
- **Mutaciones de la serie DJ-V2 0a** (resultados medidos; hash restaurado y verificado en todas):
  - `c3.mjs` (la frontera): F1, F2, F3 y F6 las ven dj-unit y dj-func; F4 (un `import()` que no se puede
    clasificar) y F5 (DjPage saltándose el índice) **sólo dj-unit**.
  - `h5.mjs`, retargeteada a `dj.css` en C4 y con D4 reescrita en C5: D1 176 casos, D2 sobrevive, D3 70, D4 80,
    D5 20, D6 30 (sección 9).
  - `c5.mjs` (tokens, `c5.mjs:39`): T1 respaldo distinto, T2 falta un mapeo, T3 mapeo a la variable equivocada, T4
    `var(--text-muted)` viejo y T5 sin respaldo. **Las cinco las ve dj-unit; en pantalla sólo T3.** Ninguna la ve
    sólo la identidad en pantalla: T1 y T2 quedan tapadas por el mapeo, T4 y T5 resuelven al mismo color.
  - `c6.mjs` (arnés, `c6.mjs:15`): G1 (un respaldo distinto) la ven ar4 y dj-unit; G2 (decks en una columna) y G3
    (biblioteca de 1400 px) las ve ar4 y otros casos de dj-func. G4/G5 (la base del arnés sin el reset o sin
    `color-scheme`) se corren a mano porque mutar sólo acepta `music-client/src/` (`mutar.mjs:146`); **ninguna
    suite las ve**.
- **Deudas de las pruebas (abiertas):**
  - **26 anclas externas sin medir:** papelera M2 M3 M4 M6 M7 M9; s3a S1 S2 S3 S4 S6a S6b; s3b T1 T2 T4 T5 T6 T7; s3c
    U4; s3d V1–V5; playlists-p0 P10 P11. Son mutaciones de suites que no son del DJ; `mutar.mjs` sólo corre las del
    DJ, así que su detección no se midió (decisión de Oscar en 0a: deuda anotada).
  - **share-unit no corre desde el 2026-11-20:** `compartir.ts:27` del repo `sonorarev-ios` importa `"./enlaces"` sin
    extensión y node no lo resuelve (`ERR_MODULE_NOT_FOUND`). Sale NO CORRIÓ en cada regresión completa; no es del
    DJ. **Advertencia:** desde esa fecha nadie verificó que el texto de «Compartir» sea el mismo en la web y en iOS.
    Se arregla en `sonorarev-ios`, no acá.
- **Puertos:** el runner usa por defecto 3100 y 4173 (`regresion.mjs:50`, `regresion.mjs:51`) y, si otro los ocupa, el primero libre de su rango, decidido con una prueba de enlace y no por HTTP; un bloqueo de toda la maquina en `os.tmpdir()` deja correr un solo runner a la vez (`puertos-runner.mjs:28`, `puertos-runner.mjs:31`). Los runners de otros worktrees que no tengan este modulo no ven el bloqueo: no correr dos a la vez. El 3000 es de otro proyecto y
  no se toca (`regresion.mjs:9`); 3310 y 4310 son del ambiente manual de Oscar (`.dj-local\ambiente`, fuera de
  git: `vite-dev-manual.config.mjs` y `levantar.ps1`; por eso sin cita verificable) y no se usan.

### Nivel de rigor

| Nivel | Qué se corre |
|---|---|
| 1 · visual | build y hashes, dj-unit, routes-unit, dj-func y citas en una corrida final sin mutar. Sin mutaciones. Identidad de píxeles sólo si se toca CSS o maquetado de estados que ya existían. |
| 2 · lógica de UI o estado | Lo del nivel 1, más 3 a 5 mutaciones de las reglas nuevas con `--solo` y `--cortar`, y `--revisar` de las anclas tocadas. |
| 3 · audio, MIDI, invariantes, motor | Rigor completo: mutaciones sin banderas, píxeles si hay UI, dj-matriz y prueba física de Oscar. |
| Cierre de rebanada | dj-matriz completo, citas, piso nuevo con OK de Oscar y guía de testers al día. |

- **`mutar.mjs --solo <prefijos>` y `--cortar` (A1):** `--solo` corre en dj-func sólo los bloques con casos de esos
  prefijos y cuenta sólo esos casos; `--cortar` da la mutación por detectada en el primer caso que cae. La corrida
  es **PARCIAL**: imprime el detector y no da aviso COLATERAL. Vale como evidencia de entrega **sólo en nivel 2**;
  en nivel 3 la tabla de mutaciones sale de la corrida completa, sin banderas. Con `--solo`, `pm12` queda **no
  evaluable** si no corrió el bloque principal, por ejemplo con `--solo pm` (lee los resultados de los pl y los pe).
  Una familia de casos nueva en dj-func se suma a `soloCfg()`, al final de `dj-func.mjs`; si falta, mutar no sigue.

## 8. Límites de V1 y pruebas manuales

**Límites conocidos:**
- El cue **no suena con el deck en pausa** (`cue.js:290`).
- **Cada cambio de desfase corta la preescucha un instante** (resincroniza; `CueDj.jsx:77`).
- **El desfase es manual, a oído:** el navegador reporta la misma latencia para todas las salidas (`cue.js:29`).
- **Deriva de ~2 ms/min** entre los relojes del master y del cue: [no verificado] (no hay una línea con ese
  número). Se puede medir con `window.__djCue.diag()` y `?diag=1` (`derivaMs`, `motor.js:1128`, `motor.js:1151`).
- Al desenchufar con un cue sonando, que no siga por la salida predeterminada depende de los eventos reales de
  Edge, que dj-func no reproduce (`dj-func.mjs:56`).

**Checklist manual en Edge con la DDJ-400** (resumen; cómo medir latencia, MIDI y salidas: `sonorarev-dj-audio`):
1. `/dj`, «Ver salidas de audio», dar el permiso de micrófono.
2. Elegir «Línea (2- DDJ-400)» con canales 3-4 y «Usar»: no pide confirmación.
3. Cargar en A y B, play en A, «Audífonos A»: se oye en los audífonos y no por el master.
4. Desfase a oído con ±1; cada cambio corta un instante.
5. Desenchufar el USB con el cue sonando: aviso, «Audífonos A» deshabilitado con «conecta "X"» y **nada por los altavoces**.
6. Volver a enchufar: «Volvió… Audífonos listos (apagados)»; al volver a pulsar «Audífonos A», suena.
7. Recargar: la salida y el desfase se restauran sin abrir nada; el primer «Cargar» la abre.
8. «Quitar salida» y recargar: no se restaura nada.

## 9. Matriz visual (`dj-matriz`)

`dj-matriz.mjs` (`.claude/tools/snap/perf/`) mide el **layout** de `/dj` en Chromium headless contra el build de
producción. No lee la base real: la biblioteca son 40 pistas fijas servidas con `ctx.route`
(`dj-biblioteca-fija.mjs:48`), y el audio, el MIDI y `mediaDevices` son una COPIA de los falsos de dj-func, con un
`setSinkId` falso (`dj-falsos.mjs:42`) y los canales del cue falsos (`dj-falsos.mjs:57`, sección 2). Está en el baseline normal con 761/761 y la cuenta en su nota
(`baseline.json:104`).

**Cómo correrla**
- `node regresion.mjs --solo dj-matriz` (`--solo` sólo acepta nombres del baseline, `regresion.mjs:291`; el build
  corre igual salvo `--sin-build`, `regresion.mjs:366`). Con `MUSIC_DB_PATH` si el worktree no tiene base.
- **Capturas** para revisión humana: `DJ_MATRIZ_CAPTURAS=1` (`dj-matriz.mjs:155`) guarda PNG del viewport en
  `.claude/tools/snap/shots/dj-matriz/<fecha-hora>/`, sólo si `git check-ignore` confirma que la carpeta está ignorada
  (`dj-matriz.mjs:166`); por defecto un subconjunto, con `DJ_MATRIZ_CAPTURAS_TODAS=1` todo (`dj-matriz.mjs:157`). Sin
  la variable no se escribe nada. **Hojas de contacto:** `node dj-hojas.mjs <carpeta>` (una hoja por estado) y
  `node dj-hojas.mjs --comparar <limpio> <otra>` (`dj-hojas.mjs:5`, `dj-hojas.mjs:7`).
- **Identidad en pantalla (0a C2)**, para cambios que NO deben verse (mover CSS, tokens…):
  - **Flags:** `DJ_MATRIZ_CAPTURAS=1` + `DJ_MATRIZ_CAPTURAS_TODAS=1` (138 capturas) + `DJ_MATRIZ_ESTILOS=1`
    (`dj-matriz-identidad.mjs:25`), y `DJ_MATRIZ_CAPTURAS_SUFIJO=-<nombre>` para reconocer la carpeta.
  - En ese modo dj-matriz lanza Chromium con 5 flags de raster determinista (`--disable-partial-raster`,
    `--disable-gpu`, `--disable-gpu-rasterization`, `--disable-lcd-text`, `--force-color-profile=srgb`;
    `dj-matriz-identidad.mjs:26`).
  - Antes de capturar congela el registro del deck (desde DJ-TREN-2 sólo existe con `?diag=1`; sin él no hay nada que congelar): los ms medidos de bajada y decodificación pasan a 100
    (`dj-matriz-identidad.mjs:27`); el elemento no se oculta.
  - Con `DJ_MATRIZ_ESTILOS=1` vuelca, de cada elemento de `.dj-page`, su caja y su estilo computado RESUELTO,
    **sin** las propiedades `--*` (los tokens son entradas, no resultado).
  - **Comparar:** `node dj-identico.mjs <antes> <despues>` (`dj-identico.mjs:3`; carpetas de `shots/dj-matriz/`). Meta:
    **0 px y 0 diferencias de estilo**, sin tolerancia. Exit 0 idéntico, 1 distinto, 2 uso.
  - **La corrida «antes» de referencia** es `2026-12-13-013553-piso-3`, hecha en este worktree con HEAD en
    `a19c424` (tres corridas, piso-1..3, comparadas entre sí con 0). **Si se pierde,** se rehace desde `a19c424`:
    1. `git worktree add --detach <scratch> a19c424`;
    2. dar `node_modules` a su `music-client` (con un enlace: **al quitar el worktree, nunca `--force`**, primero
       `rmdir` del enlace);
    3. correr dos veces desde ese scratch `node regresion.mjs --solo dj-matriz` con los flags de arriba y
       `MUSIC_DB_PATH`;
    4. copiar las carpetas a `shots/dj-matriz/` y exigir antes contra antes = 0.

    [no verificado: en 0a la corrida se hizo en este mismo worktree, no en un scratch.]
  - **Estática:** comparar las reglas CSS de los dos builds (`dist`), con los tokens resueltos. Es un script de scratch
    de la serie 0a; no está en el repo.
- **Controles:** `node mutar.mjs mutaciones/h5.mjs --suites dj-matriz` (sección 7).

**Ventanas** (con ratón): 900×800, 1024×768, 1280×800, 1366×768, 1440×900 y 1920×1080 sin cola
(`dj-matriz.mjs:114`); con la cola abierta cuentan 1280×800, 1366×768, 1440×900 y 1920×1080 (`dj-matriz.mjs:115`);
900×800 y 1024×768 con cola sólo se registran (`dj-matriz.mjs:116`). La tablet (820×1180 y 1180×820, dedo emulado)
sólo va al registro, con E1, E3 y E10 (`dj-matriz.mjs:485`, `dj-matriz.mjs:486`).

**Estados** (cada uno armado por la interfaz y AFIRMADO antes y después de recorrer las ventanas: si no se alcanza,
falla `<estado>_alcanzado` y no se mide nada, `dj-matriz.mjs:536`):
E1 sin salida (`dj-matriz.mjs:372`) · E2 salida lista con decks vacíos (`dj-matriz.mjs:373`) · E3 dos pistas cargadas
y los audífonos en A (`dj-matriz.mjs:375`) · E4 la salida guardada que falta (`dj-matriz.mjs:378`) · E5 lo mismo con un nombre de
120 caracteres (`dj-matriz.mjs:381`) · E7a la biblioteca bajada hasta el fondo (`dj-matriz.mjs:384`) · E7b búsqueda
con resultados (`dj-matriz.mjs:388`) · E7c «Nada coincide» (`dj-matriz.mjs:390`) · E8 error del motor
(`dj-matriz.mjs:392`) · E9 la confirmación «Usarla igual» sin confirmar (`dj-matriz.mjs:394`) · E10 la DDJ con 3-4,
los dos decks cargados y los audífonos A y B encendidos (`dj-matriz.mjs:396`).

**Las 8 métricas**, un caso por celda. Cada una exige además la medida estable (dos frames y dos medidas iguales,
`dj-matriz.mjs:292`, `dj-matriz.mjs:297`):

| Caso | Falla si | Línea |
|---|---|---|
| `sin_scroll_horizontal` | `.main-content` o el documento tienen `scrollWidth > clientWidth`. | `dj-matriz.mjs:468` |
| `nada_fuera_del_area` | un descendiente de `.dj-page` se sale del contenido de `.main-content` más de 0,5 px. | `dj-matriz.mjs:208`, `dj-matriz.mjs:469` |
| `sin_solapes` | dos HERMANOS visibles se cruzan más de 0,5 px de ancho Y de alto. No se mira dentro de un control (`dj-matriz.mjs:219`) ni a los hijos absolute/fixed (`dj-matriz.mjs:229`); desde 3a-3 (exclusión 6), tampoco dentro de un `svg[aria-hidden="true"]` (`dj-matriz.mjs:228`): un dibujo decorativo como el plato, cuyos trazos se superponen a propósito. Un svg sin esa marca se revisa igual. | `dj-matriz.mjs:236`, `dj-matriz.mjs:473` |
| `sin_texto_cortado` | con overflow ≠ visible, el contenido pasa la caja en más de 1 px y no hay `text-overflow: ellipsis`. Con ellipsis sólo se registra; el eje que scrollea no cuenta. | `dj-matriz.mjs:248`, `dj-matriz.mjs:474` |
| `objetivos_24px` | un control visible y habilitado (no range; desde 1a T4b, también `[role=slider]`, `dj-matriz.mjs:256`) mide menos de 24×24 px, o los medidos no cuadran con los contados aparte. | `dj-matriz.mjs:262`, `dj-matriz.mjs:475` |
| `sin_colapsados` | un control visible por CSS tiene caja de menos de 1 px. | `dj-matriz.mjs:272`, `dj-matriz.mjs:477` |
| `texto_con_color` | (DJ-TREN-2) sin cola, a 1280x800 y 1440x900: un texto visible (también el placeholder y lo elegido en un select) queda en gris neutro, mide menos de 12 px o tiene menos de 4.5:1 sobre su fondo compuesto. La cuenta vive en `dj-textos.mjs`. No la ejercita con música sonando, el menú de colores, radio, la DDJ conectada ni `?diag=1`. | sin línea |
| `decks_a_la_vista` | sin cola y con 768 px de alto o más: con el scroll arriba, un deck no entra entero en lo visible. Es la promesa de `dj.css:61`–`63`. | `dj-matriz.mjs:481` |

**Qué NO mide:** el sonido ni el `setSinkId` real (`dj-falsos.mjs:42`); Edge ni nada que no sea Chromium
(`tablet-util.mjs:26`); el dedo real (la tablet arma con el clic de Playwright, `dj-matriz.mjs:542`); el texto
dentro de un `select` o de un botón [no verificado: lo mostró el experimento D2 de h5e, sin línea]; solapes entre
elementos que no son hermanos (sólo se comparan hijos de un mismo contenedor, `dj-matriz.mjs:229`).

**Controles** (`mutaciones/h5.mjs`), todos con `--suites dj-matriz`:
- D1, la biblioteca con 1200 px de ancho (`h5.mjs:22`): DETECTADA (scroll y fuera del área).
- D2, `nowrap` en la fila del cue (`h5.mjs:33`): **SOBREVIVE**.
- D3, el select con 900 px de mínimo (`h5.mjs:44`): DETECTADA, sólo en los estados con select.
- D4, el motivo de los audífonos subido 24 px (`h5.mjs:55`): DETECTADA por solapes (repetida en DJ-TREN-2).
- D5, el título del deck sin ellipsis (`h5.mjs:66`): DETECTADA por texto cortado, con el título largo.
- D6, los ±1 del desfase a 18 px de alto (`h5.mjs:77`): DETECTADA por objetivos.

**Por qué D2 sobrevive:** el select y los canales tienen `min-width: 0` (`dj.css:366`–`369`, `dj.css:379`), así que con
`nowrap` se encogen en vez de desbordar. En las ventanas que cuentan, la fila entra en una línea igual. Sólo degrada
con la cola a 900 (que sólo se registra, `dj-matriz.mjs:116`) y en la tablet vertical, por debajo de 900, donde `/dj`
ya avisa «solo para escritorio» (`DjPage.jsx:148`, `main.css:6869`–`6870`): en las dos queda un select más angosto
que su texto. Eso está fuera de lo que V1 promete [no verificado: medidas de h5e, sin línea].

**Hallazgo H1, aceptado para V1:** los dos radios de «Canales» miden 13×13 px, el tamaño del navegador
(`dj-matriz.mjs:124`, `dj-matriz.mjs:125`). En la matriz van como CONOCIDO, con su evidencia exacta. Se acepta porque
V1 es sólo para escritorio con ratón (`DjPage.jsx:148`) y WCAG 2.5.8 exime los controles cuyo tamaño pone el
navegador [no verificado: criterio externo, y la aceptación es una decisión de Oscar en h5f, sin línea]. **Se reabre
si `/dj` pasa a soportar tablet o táctil.**

**CONOCIDOS y ARREGLADO** (lista en `dj-matriz.mjs:123`):
- Un caso que falla y está en la lista sale CONOCIDO y cuenta como pasado. Si la entrada trae `evidencia`, sólo cuando
  TODA la evidencia del caso está en ella; algo más hace FALLAR la celda (`dj-matriz.mjs:584`).
- Un CONOCIDO que ahora pasa sale ARREGLADO y FALLA, para obligar a quitar la entrada (`dj-matriz.mjs:585`).
- Una entrada sin caso falla (`dj-matriz.mjs:586`).
- `DJ_MATRIZ_CONOCIDOS` suma entradas sólo en una corrida, para probar el mecanismo (`dj-matriz.mjs:130`).
- Un fallo nuevo en limpio NO se tapa con un umbral: va a la lista con su id (H2…), su evidencia y su motivo, y se
  decide si se arregla, se acepta o se cambia la ventana.

**Límites de los datos:** 40 pistas fijas (`dj-biblioteca-fija.mjs:48`). La lista monta sólo las filas visibles más 8
de margen (`BibliotecaDj.jsx:32`): se miden unas 22 de las 40 por estado [no verificado: contado en h5b, sin línea]. Sólo
Chromium (`tablet-util.mjs:26`).

## Cómo mantenerla

- **Se actualiza en el MISMO commit que cambie una regla** (o una línea citada). Un sub-paso que toca
  `music-client/src/dj/` o `music-client/src/djrev/` revisa esta skill antes del commit.
- Para revisar las citas: cada `archivo:línea` debe seguir conteniendo el texto que la regla describe. Lo que no
  tenga línea se marca [no verificado]; nunca se inventa.
- **Antes de commitear cambios en `music-client/src/dj/` o `music-client/src/djrev/`:** correr `node .claude/tools/snap/perf/citas-dj-lab.mjs`
  (exit 0 = cada cita sigue conteniendo su texto esperado; una cita nueva o movida necesita su fila en la tabla del
  script, en el mismo commit) y revisar el diff con el agente de usuario `dj-qa` (`~/.claude/agents/dj-qa.md`; vive
  fuera del repo, así que no viaja con la rama).
- **Cualquier cambio de layout o de CSS de `/dj`** (DjPage.jsx, CueDj.jsx, ControlDj.jsx, `djrev/dj.css` o las reglas
  `.dj-*` del anfitrión en main.css) corre `node regresion.mjs --solo dj-matriz` antes del commit. Si el cambio no debe
  verse, además la identidad en pantalla (sección 9).
- **Si la matriz da ARREGLADO**, la entrada se quita de CONOCIDOS en el MISMO commit que lo arregló. Un fallo nuevo
  en limpio va a CONOCIDOS con su evidencia, nunca a un umbral (sección 9).
- Lo volátil (qué sub-paso sigue, números de una sesión) no vive acá.
