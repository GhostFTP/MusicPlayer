// citas-dj-lab.mjs — VERIFICADOR DE CITAS de la skill dj-lab (sub-paso h4; nace de la verificación de h2).
//
//   node .claude/tools/snap/perf/citas-dj-lab.mjs [ruta/a/SKILL.md]
//   node .claude/tools/snap/perf/citas-dj-lab.mjs --archivos   (DJ-V2 0a C2b: imprime en UNA linea, en JSON, las rutas
//     de los archivos que cita la tabla E, para guarda-commit.mjs / guarda-citas.mjs; no comprueba nada; exit 0)
//
// Para qué: dj-lab (.claude/skills/dj-lab/SKILL.md) cita `archivo:línea` en cada regla. Este script extrae cada
// cita del SKILL.md (`archivo:N` y los rangos `archivo:N`–`M`; .mjs, .jsx, .js y, desde h5f, .css y .json), comprueba que esa línea del worktree CONTENGA el
// texto esperado de la tabla E de abajo, e imprime cuántas coinciden, cuántas fallan (con la línea que encontró)
// y cuántas citas del SKILL.md no tienen texto esperado en la tabla. Exit 0 sólo con 0 fallas y 0 sin comprobar;
// exit 1 en cualquier otro caso. No escribe nada, no corre suites, no abre puertos.
// Sin argumento lee la skill del worktree; con uno, ese SKILL.md (para probar copias). Los archivos citados se
// leen SIEMPRE del worktree, con rutas relativas a su raíz (calculada desde la ubicación de este script).
//
// MANTENIMIENTO: la tabla E se actualiza en el MISMO commit que cambie una línea citada o una cita de dj-lab
// (número o texto). Una cita nueva en la skill sin su fila en E da exit 1 («sin comprobar»).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const R = fileURLToPath(new URL('../../../../', import.meta.url));   // .claude/tools/snap/perf/ → raíz del worktree
const SKILL = process.argv[2] ? path.resolve(process.argv[2]) : path.join(R, '.claude/skills/dj-lab/SKILL.md');
const F = {
  'motor.js': 'music-client/src/djrev/motor/motor.js', 'cue.js': 'music-client/src/djrev/motor/cue.js', 'CueDj.jsx': 'music-client/src/djrev/CueDj.jsx',
  'DjPage.jsx': 'music-client/src/dj/DjPage.jsx', 'carga.js': 'music-client/src/djrev/motor/carga.js', 'midi.js': 'music-client/src/djrev/motor/midi.js',
  'salidas.js': 'music-client/src/djrev/motor/salidas.js',
  // DJ-V2 0c2: la consola y la biblioteca salen de DjPage.jsx a djrev/.
  'ConsolaDj.jsx': 'music-client/src/djrev/ConsolaDj.jsx', 'BibliotecaDj.jsx': 'music-client/src/djrev/BibliotecaDj.jsx',
  'proveedor.js': 'music-client/src/djrev/proveedor.js', 'proveedorSonoraRev.js': 'music-client/src/dj/proveedorSonoraRev.js',
  'main.jsx': 'music-client/src/main.jsx', 'dj-func.mjs': '.claude/tools/snap/perf/dj-func.mjs', 'dj-unit.mjs': '.claude/tools/snap/perf/dj-unit.mjs',
  'regresion.mjs': '.claude/tools/snap/perf/regresion.mjs', 'mutar.mjs': '.claude/tools/snap/perf/mutar.mjs', 'tablet-util.mjs': '.claude/tools/snap/perf/tablet-util.mjs',
  // h5f: la matriz visual (sección 9 de dj-lab) y lo que cita del CSS y del baseline.
  'dj-matriz.mjs': '.claude/tools/snap/perf/dj-matriz.mjs', 'dj-hojas.mjs': '.claude/tools/snap/perf/dj-hojas.mjs',
  'dj-biblioteca-fija.mjs': '.claude/tools/snap/perf/dj-biblioteca-fija.mjs', 'dj-falsos.mjs': '.claude/tools/snap/perf/dj-falsos.mjs',
  'h5.mjs': '.claude/tools/snap/perf/mutaciones/h5.mjs', 'baseline.json': '.claude/tools/snap/perf/baseline.json', 'main.css': 'music-client/src/styles/main.css', 'dj.css': 'music-client/src/djrev/dj.css',
  // DJ-V2 0c3: la frontera (la guarda, la API publica y el arnes).
  'frontera-djrev.mjs': '.claude/tools/snap/perf/frontera-djrev.mjs', 'index.js': 'music-client/src/djrev/index.js',
  'construir.mjs': '.claude/tools/snap/perf/djrev-arnes/construir.mjs', 'puertos-runner.mjs': '.claude/tools/snap/perf/puertos-runner.mjs',
  // DJ-V2 0a C7: la identidad en pantalla y las mutaciones de los tokens y del arnes.
  'dj-matriz-identidad.mjs': '.claude/tools/snap/perf/dj-matriz-identidad.mjs', 'dj-identico.mjs': '.claude/tools/snap/perf/dj-identico.mjs',
  'c5.mjs': '.claude/tools/snap/perf/mutaciones/c5.mjs', 'c6.mjs': '.claude/tools/snap/perf/mutaciones/c6.mjs',
  // f1: el freno del reproductor normal.
  'Layout.jsx': 'music-client/src/components/Layout.jsx',
  // DJ-V2 1a T4b: la perilla.
  'PerillaDj.jsx': 'music-client/src/djrev/PerillaDj.jsx',
  // DJ-V2 rebanada 1, 3a-3c-2: el color de cada deck.
  'colores.js': 'music-client/src/djrev/colores.js',
};
const E = [  // [archivo, línea, texto que tiene que estar en esa línea]
  // DJ-V2 rebanada 1, 3a-3: el plato (tabla de archivos, plato.js) y Espacio tapado por el CUE (seccion 5.7).
  ['dj-matriz.mjs', 228, 'if (c.closest(EXCL_DIBUJO)) continue;'],
  ['ConsolaDj.jsx', 276, "window.matchMedia('(prefers-reduced-motion: reduce)')"],
  ['ConsolaDj.jsx', 292, "v.marca.setAttribute('transform', `rotate(${ang} ${PLATO_C} ${PLATO_C})`)"],
  ['ConsolaDj.jsx', 295, 'const off = offsetAnillo(pos, v.dur, PLATO_CIRC);'],
  ['ConsolaDj.jsx', 316, "mq?.removeEventListener?.('change', alMovimiento);"],
  ['ConsolaDj.jsx', 422, 'onKeyUp={(e) => {'],
  ['ConsolaDj.jsx', 451, 'function PlatoDj({ lado, vista, color, cargado, onGirar, children }) {'],
  ['dj.css', 120, '.dj-plato { position: relative; width: min(240px, 100%); aspect-ratio: 1; margin: 0 auto; }'],
  // 3a-3c-2: el color de deck ya no es un literal de dj.css (era dj.css:65): estado en ConsolaDj + estilo inline.
  ['ConsolaDj.jsx', 486, 'ref={refAnillo} style={{ stroke: color }}'], ['ConsolaDj.jsx', 625, 'style={{ color, background: fondoLetra(color) }}'],
  ['ConsolaDj.jsx', 83, 'useState(() => leerColores(almacen.leer(CLAVE_COLORES)))'], ['ConsolaDj.jsx', 91, 'almacen.escribir(CLAVE_COLORES, serializarColores(nuevo));'],
  ['ConsolaDj.jsx', 96, 'const expuestoColores = diag ?'],
  // 3a-3c-3: el menu de colores (D32 y D33).
  ['ConsolaDj.jsx', 102, 'const [menuColor, setMenuColor] = useState(null);'], ['ConsolaDj.jsx', 501, "const tapaEspacio = (e) => { if (e.key === ' '"],
  ['ConsolaDj.jsx', 509, 'function SelectorColor({ lado, colores, refLetra, punteroEnLetra, onElegir, onCerrar }) {'], ['dj.css', 86, '.dj-colores {'],
  ['colores.js', 76, 'export function nombreMuestra(colores, lado, valor) {'], ['dj-func.mjs', 3697, "const PM = ['pm1_cerrado_la_letra_es_boton'"],
  ['dj-func.mjs', 3820, '// pm11: el menu queda DENTRO de lo visible'],
  ['colores.js', 30, "export const POR_DEFECTO = Object.freeze({ A: '#22c55e', B: '#60a5fa' });"], ['colores.js', 47, 'export function elegirColor(actual, lado, valor) {'],
  ['dj-unit.mjs', 3477, "ok('colores_contraste_wcag_paleta'"], ['dj-func.mjs', 3562, "ok('pe1_almacen_vacio_colores_de_fabrica'"],
  ['dj-func.mjs', 3583, "ok('pe9_no_toca_djCue_y_sin_diag_no_hay_puerta'"],
  ['dj-func.mjs', 1194, "ok('pl1_plato_cuadrado_min_240_centrado_y_oculto'"],
  ['dj-func.mjs', 1288, "ok('pl8_otra_pista_anillo_y_marca_en_0'"],
  ['dj-func.mjs', 1316, "ok('sp1_espacio_sobre_cue_tapado_por_el_boton'"],
  // DJ-V2 rebanada 1, 3a-2: el CUE de transporte (tabla de archivos, transporte.js, y seccion 5.7).
  ['ConsolaDj.jsx', 133, 'const transportes = { A: nuevoCue(m.decks.A), B: nuevoCue(m.decks.B) };'],
  ['ConsolaDj.jsx', 141, "window.addEventListener('blur', soltarTodos);"],
  ['ConsolaDj.jsx', 187, 'for (const lado of LADOS) cortarCue(transportes[lado]);'],
  ['ConsolaDj.jsx', 241, 'cueLado?.t.reiniciar();'],
  ['ConsolaDj.jsx', 258, 'const tocarPlay = useCallback((lado) => { transportesRef.current[lado]?.t.play(); }, []);'],
  ['ConsolaDj.jsx', 399, 'function CueTransporte({ lado, c, cargado, refrescar }) {'],
  ['ConsolaDj.jsx', 419, 'if (e.repeat || c.gesto) return;'],
  ['ConsolaDj.jsx', 430, 'if (c.tragarClick) { c.tragarClick = false; if (e.detail !== 0) return; }'],
  ['dj-func.mjs', 961, "ok('tp1_cue_en_pausa_suena_y_al_soltar_vuelve_al_punto'"],
  ['dj-func.mjs', 1145, "ok('tp12_dom_cue_sin_aria_pressed_nombre_y_audifonos_igual'"],
  // DJ-V2 1a T4b: las perillas de la tira (tabla de archivos, seccion 5 y seccion 9).
  ['ConsolaDj.jsx', 713, 'mo.fijarFiltroCanal(lado, v)'], ['ConsolaDj.jsx', 721, 'const TRES_COLS_PX ='], ['ConsolaDj.jsx', 724, 'const DOS_TIRAS_PX ='],
  ['ConsolaDj.jsx', 733, 'enSilencio(() => SETTER_TIRA[tipo](motor, lado, v))'], ['ConsolaDj.jsx', 145, 'if (silencioRef.current) return;'],
  ['PerillaDj.jsx', 73, 'role="slider"'], ['PerillaDj.jsx', 79, 'valorTrasTeclado(v0, e.key, e.shiftKey)'], ['PerillaDj.jsx', 80, "if (e.key === ' ') e.preventDefault();"],
  ['PerillaDj.jsx', 101, 'onDoubleClick={() => onCambio(0.5)}'], ['PerillaDj.jsx', 66, 'onSoltar();'],
  ['dj-func.mjs', 1450, "ok('p2_perilla_teclado_completo_y_doble_clic'"], ['dj-func.mjs', 1480, "ok('p3_perilla_arrastre_sin_react_por_cuadro'"],
  ['dj-matriz.mjs', 256, '[role="slider"]'],
  // DJ-V2 1a T3: la tira de canal en master y cue (seccion 1, regla 7).
  ['motor.js', 617, 'const canal = armarCanal(ctx, mezcla.canal[lado]);'], ['motor.js', 580, 'armarCanal(c, mezcla.canal.A)'], ['motor.js', 389, 'f.connect(cue.nodos.canal[lado].entrada)'],
  ['motor.js', 52, '[canal del cue] (DJ-V2 1a T3)'], ['motor.js', 336, 'function rampaCanal(lado, claves)'], ['motor.js', 343, 'llevar(cue.nodos.canal[lado], cue.ctx.sampleRate, rampaCue)'],
  ['dj-unit.mjs', 911, "ok('motor_cue_canal_topologia'"], ['dj-unit.mjs', 965, "ok('motor_cue_tasa_propia'"], ['dj-func.mjs', 2719, "ok('ct1_cue_respuesta_analitica_igual_al_master'"],
  ['motor.js', 46, 'NUNCA se le llama setSinkId'], ['motor.js', 607, 'ctx = new AudioContext('], ['motor.js', 564, 'await c.setSinkId(id)'],
  ['motor.js', 471, 'function crearCtxCue'], ['motor.js', 475, "sinkId: { type: 'none' }"], ['motor.js', 450, 'function esperarRunning'],
  ['motor.js', 114, 'ESPERA_CUE_MS = 2000'], ['motor.js', 63, "Si setSinkId falla, el contexto queda en 'none'"], ['motor.js', 65, 'sinkId que falla setSinkId'],
  ['motor.js', 600, 'asegurarContexto()'], ['motor.js', 718, 'fijarSalidaCue(deviceId'], ['motor.js', 763, 'fijarCue(lado, activo)'], ['motor.js', 756, 'abrirSalidaCue()'],
  ['ConsolaDj.jsx', 211, 'asegurarContexto()'], ['ConsolaDj.jsx', 215, 'm.abrirSalidaCue()'], ['BibliotecaDj.jsx', 47, "onCargar('A', t)"], ['BibliotecaDj.jsx', 48, "onCargar('B', t)"],
  ['ConsolaDj.jsx', 685, 'Cargar igual'], ['ConsolaDj.jsx', 263, 'm.fijarCue(lado'], ['ConsolaDj.jsx', 779, 'onClick={() => onCue(lado)}'],
  ['CueDj.jsx', 249, 'abrir: true'], ['CueDj.jsx', 263, 'const usar = (e)'], ['CueDj.jsx', 271, 'const usarIgual = (e)'],
  ['CueDj.jsx', 357, 'onClick={usar}>Usar'], ['CueDj.jsx', 395, 'onClick={usarIgual}>Usarla igual'],
  ['CueDj.jsx', 223, 'motor.fijarSalidaCue(d.salida.id, visible, { canales: d.canales })'], ['CueDj.jsx', 161, 'm.fijarSalidaCue(v.salida.id, visible, { canales: v.canales })'],
  ['ConsolaDj.jsx', 172, 'fijarSalidaCue: (deviceId'], ['ConsolaDj.jsx', 173, 'fijarCue: (lado, activo)'], ['midi.js', 59, 'export const MAPA_DDJ400 = Object.freeze({'], ['midi.js', 88, 'export function controlesActivos(diag = false'],
  ['midi.js', 278, 'const ok = perilla ? silencio(() => aplicar(motor, c, r.pos))'], ['midi.js', 364, 'sinSincronizar: (lado, funcion) =>'],
  ['motor.js', 68, 'Deck en pausa o terminado → sin fuente de cue'], ['motor.js', 378, 'if (!r.sonando || !r.buffer) return;'], ['cue.js', 288, 'NOTA_CUE_PAUSA'],
  ['CueDj.jsx', 252, 'desfaseAlUsar(leerGuardado()'], ['CueDj.jsx', 257, 'motor.fijarDesfaseCue(d)'], ['motor.js', 592, 'sincronizarCues();'], ['CueDj.jsx', 65, 'DESFASE AL «USAR»'],
  ['motor.js', 69, 'FALLOS'], ['motor.js', 443, 'function fallaCue'], ['motor.js', 489, "addEventListener('sinkchange'"],
  ['cue.js', 153, 'nunca se deduce de maxChannelCount'], ['cue.js', 155, 'export function validarCanales'], ['motor.js', 500, 'function montarSalidaCue'],
  ['motor.js', 510, "return 'sin-canales-3-4'"], ['cue.js', 176, "case 'sin-canales-3-4'"],
  ['cue.js', 31, 'no se guarda'], ['cue.js', 33, 'VOLUMEN_CUE_INICIAL = 0.5'], ['motor.js', 317, 'volumen: VOLUMEN_CUE_INICIAL'], ['motor.js', 316, 'activo: { A: false, B: false }'],
  ['cue.js', 343, '{ v: 1, actual: { id, nombre, canales } | null, salidas: [{ id, nombre, desfaseMs, usada }] }'], ['cue.js', 353, "CLAVE_CUE = 'cue'"], ['cue.js', 355, 'TOPE_SALIDAS = 8'],
  ['cue.js', 349, 'NUNCA se guarda ni se lee'], ['cue.js', 438, 'export function serializarCue'], ['cue.js', 429, 'export function leerCueGuardado'], ['cue.js', 360, 'export function crearAlmacen'],
  ['CueDj.jsx', 260, 'if (r?.ok) guardar('], ['CueDj.jsx', 31, 'Una desconexión NUNCA toca lo guardado'], ['CueDj.jsx', 177, 'm.fijarSalidaCue(null)'],
  ['CueDj.jsx', 403, 'dj-cue-cerrar-error'], ['CueDj.jsx', 409, 'dj-cue-cerrar"'], ['CueDj.jsx', 358, 'Quitar salida'], ['CueDj.jsx', 242, 'const hayQuitar'],
  ['CueDj.jsx', 282, 'guardar(olvidarActual)'], ['cue.js', 449, 'export function olvidarActual'], ['cue.js', 134, 'export function elegirGuardada'], ['cue.js', 344, 'NO el'],
  ['cue.js', 503, 'export function decidirRestauracion'], ['CueDj.jsx', 209, "d.accion === 'ambigua' || d.accion === 'ausente'"], ['cue.js', 488, 'export function desfaseAlUsar'],
  ['cue.js', 214, 'export function decidirEleccion'], ['cue.js', 217, "'confirmar-misma-salida'"], ['cue.js', 99, 'esMaster'], ['CueDj.jsx', 268, "'confirmar-misma-salida'"],
  ['cue.js', 522, 'export function decidirVuelta'], ['CueDj.jsx', 157, "v.accion === 'rearmar'"], ['CueDj.jsx', 162, "'volvio-lista'"], ['CueDj.jsx', 168, "textoAviso('volvio', visible)"],
  ['cue.js', 278, 'export function estadoBotonCue'],
  ['DjPage.jsx', 66, "TECLAS_TAPADAS = new Set(['Space', 'ArrowLeft', 'ArrowRight', 'KeyM', 'KeyF'])"], ['DjPage.jsx', 129, 'e.preventDefault()'], ['DjPage.jsx', 131, "addEventListener('keydown', onKey, true)"],
  ['dj-func.mjs', 2816, 'Espacio NO lo conmuta'], ['dj-func.mjs', 2817, 'Enter SÍ'], ['DjPage.jsx', 57, 'Enter sí lo'], ['DjPage.jsx', 68, "TAPADAS_EN_RANGO = new Set(['KeyM', 'KeyF'])"], ['DjPage.jsx', 124, "t.type === 'range'"],
  ['DjPage.jsx', 125, 'TAPADAS_EN_RANGO.has'], ['DjPage.jsx', 126, 'closest?.(CAMPOS)'], ['DjPage.jsx', 122, 'e.ctrlKey || e.altKey || e.metaKey'], ['DjPage.jsx', 119, 'if (radioActiva) return undefined;'],
  ['DjPage.jsx', 71, 'usePlayer()'], ['carga.js', 12, 'MAX_SEG = 900'], ['motor.js', 100, 'TASA_DJ = 44100'], ['DjPage.jsx', 150, 'Sal de la radio para usar el Modo DJ'], ['ConsolaDj.jsx', 848, 'if (ocupado || !valido.ok) return undefined;'],
  ['dj-unit.mjs', 1, 'unitaria del Modo DJ'], ['dj-unit.mjs', 12, 'salida recordada y avisos'], ['dj-func.mjs', 68, 'NO se prueba: el sonido, el corte al resincronizar, clics'],
  ['dj-func.mjs', 56, 'NO se prueba'], ['dj-func.mjs', 79, 'NO se prueba: el getter de'], ['dj-func.mjs', 80, 'dos pestañas'], ['regresion.mjs', 22, 'vite preview en el web elegido'],
  ['regresion.mjs', 380, "'vite', 'preview'"], ['tablet-util.mjs', 26, '--autoplay-policy=no-user-gesture-required'], ['dj-func.mjs', 2992, 'no-user-gesture-required'],
  ['main.jsx', 10, '<StrictMode>'], ['mutar.mjs', 4, 'node mutar.mjs mutaciones/<sub-paso>.mjs'], ['mutar.mjs', 5, 'node mutar.mjs --restaurar'], ['mutar.mjs', 32, '--revisar:'],
  ['mutar.mjs', 36, 'ESTADOS:'], ['mutar.mjs', 42, 'CÓDIGO:'], ['mutar.mjs', 27, 'Ctrl+C (o SIGTERM): restaura YA'], ['regresion.mjs', 9, ':3000 (otro proyecto: no se toca)'], ['regresion.mjs', 50, 'PORT_API = DEFECTO.api'], ['regresion.mjs', 51, 'PORT_WEB = DEFECTO.web'],
  ['puertos-runner.mjs', 28, 'export const RANGO = { api: [3101, 3120], web: [4175, 4199] };'], ['puertos-runner.mjs', 31, "export const ARCHIVO_BLOQUEO = join(tmpdir(), 'sonorarev-runner.lock');"],
  ['CueDj.jsx', 77, 'Cada cambio corta la preescucha un instante'], ['cue.js', 28, 'medido por Oscar en Edge 157'], ['motor.js', 805, 'derivaMs'], ['motor.js', 828, 'derivaMs:'],
  // h4 · regla 4.4 (el motivo del botón Cue, exacto):
  ['cue.js', 279, "estado === 'abriendo' || estado === 'lista'"], ['ConsolaDj.jsx', 757, 'id={textos.esNota ? undefined : `dj-deck-cue-motivo-${lado}`}'],
  ['ConsolaDj.jsx', 777, 'aria-describedby={botonCue.motivo ? idMotivo : undefined}'], ['ConsolaDj.jsx', 746, 'const boton = estadoBotonCue(cue?.estado ?? null, cueFalta);'],
  ['CueDj.jsx', 109, 'alFaltar?.(falta)'], ['ConsolaDj.jsx', 341, 'const [cueFalta, setCueFalta]'],
  ['cue.js', 277, 'motivoCueAusente = (nombre) => `Audífonos no disponibles: conecta «${texto(nombre)}» o elige otra salida.`'],
  ['cue.js', 280, 'if (texto(ausente))'], ['cue.js', 276, "MOTIVO_CUE_ERROR = 'Audífonos no disponibles: la salida falló. Quítala o elige otra.'"],
  ['cue.js', 281, "if (estado === 'error') return { habilitado: false, titulo: TITULO_CUE_ERROR, motivo: MOTIVO_CUE_ERROR }"],
  ['cue.js', 275, "MOTIVO_CUE_SIN_SALIDA = 'Para usar los audífonos, elige una salida abajo, en «Audífonos».'"],
  ['cue.js', 282, 'motivo: MOTIVO_CUE_SIN_SALIDA }'],
  // h4 · nota de la sección 2 (filtrarSalidas no copia maxChannelCount; M2a sólo con los datos falsos de dj-unit):
  ['cue.js', 106, 'export function filtrarSalidas(dispositivos)'], ['cue.js', 120, '}'],   // 120 = cierre de filtrarSalidas: ancla débil
  ['cue.js', 117, 'salidas.push({ id, nombre, grupo, esMaster: grupoMaster !== null && grupo === grupoMaster })'],
  ['salidas.js', 50, 'salidas = filtrarSalidas(lista)'],
  ['CueDj.jsx', 208, 'decidirRestauracion({ guardado: g, estadoLista: lista.estado, salidas: lista.salidas })'],
  ['cue.js', 509, "const canales = validarCanales(a.canales) ?? '1-2';"],
  ['dj-unit.mjs', 1943, 'const gemMax = gem.map((s) => ({ ...s, maxChannelCount: 4 }))'],
  ['dj-unit.mjs', 1946, "ok('cue_e4_restaurar_permiso_master_y_canales'"],
  // h5f · sección 7 (mutar --suites) y sección 9 (la matriz visual):
  ['mutar.mjs', 44, '--suites a,b (h5a): corre ESAS suites'], ['mutar.mjs', 48, 'SOBREVIVE · POR EXCEPCIÓN'],
  ['mutar.mjs', 220, "['regresion.mjs', '--solo', 'dj-matriz']"],
  ['baseline.json', 104, '"nombre": "dj-matriz", "archivo": "dj-matriz.mjs", "modo": "name-line", "esperado": { "ok": 739, "total": 739 }'],
  ['regresion.mjs', 291, "--solo con scripts que no están en el baseline"], ['regresion.mjs', 366, 'if (!SIN_BUILD) {'],
  ['dj-biblioteca-fija.mjs', 48, 'Array.from({ length: 40 }'], ['dj-falsos.mjs', 42, "const SINK_FALSO = { 'sb-0001': null"],
  ['dj-matriz.mjs', 155, "const CAPT = process.env.DJ_MATRIZ_CAPTURAS === '1'"], ['dj-matriz.mjs', 157, "process.env.DJ_MATRIZ_CAPTURAS_TODAS === '1'"],
  ['dj-matriz.mjs', 166, "spawnSync('git', ['check-ignore', '-q'"],
  ['dj-hojas.mjs', 5, 'node dj-hojas.mjs <carpeta>'], ['dj-hojas.mjs', 7, 'node dj-hojas.mjs --comparar <limpio> <otra>'],
  ['dj-matriz.mjs', 114, 'const SIN_COLA = [[900, 800], [1024, 768], [1280, 800], [1366, 768], [1440, 900], [1920, 1080]]'],
  ['dj-matriz.mjs', 115, 'const CON_COLA = [[1280, 800], [1366, 768], [1440, 900], [1920, 1080]]'], ['dj-matriz.mjs', 116, 'const CON_COLA_REG = [[900, 800], [1024, 768]]'],
  ['dj-matriz.mjs', 483, 'const TABLETS = [[820, 1180], [1180, 820]]'], ['dj-matriz.mjs', 484, "const TABLET_ESTADOS = ['e1', 'e3', 'e10']"],
  ['dj-matriz.mjs', 534, 'ok(`${E.e}_alcanzado`'],
  ['dj-matriz.mjs', 372, "{ e: 'e1',"], ['dj-matriz.mjs', 373, "{ e: 'e2',"], ['dj-matriz.mjs', 375, "{ e: 'e3',"], ['dj-matriz.mjs', 378, "{ e: 'e4',"],
  ['dj-matriz.mjs', 381, "{ e: 'e5', visita: { cue: G({ id: 'largo-0001', nombre: LARGO"], ['dj-matriz.mjs', 384, "{ e: 'e7a',"], ['dj-matriz.mjs', 388, "{ e: 'e7b',"],
  ['dj-matriz.mjs', 390, "{ e: 'e7c',"], ['dj-matriz.mjs', 392, "{ e: 'e8', armar: async () => { await verSalidas(); await usar('hp-0002', '1-2')"],
  ['dj-matriz.mjs', 394, "{ e: 'e9', armar: async () => { await verSalidas(); await usar('sb-0001', '1-2')"], ['dj-matriz.mjs', 396, "{ e: 'e10',"],
  ['dj-matriz.mjs', 292, 'async function medirEstable(p)'], ['dj-matriz.mjs', 297, 'JSON.stringify(m) === JSON.stringify(prev)'],
  ['dj-matriz.mjs', 468, '_sin_scroll_horizontal`, medido && m.main.sw <= m.main.cw && m.doc.sw <= m.doc.cw'],
  ['dj-matriz.mjs', 208, 'q.left < izq - 0.5 || q.right > der + 0.5'], ['dj-matriz.mjs', 469, '_nada_fuera_del_area`, medido && m.nFuera === 0'],
  ['dj-matriz.mjs', 219, `const EXCL_CONTENEDOR = 'button, select, option, a, [role="button"], input'`],
  ['dj-matriz.mjs', 229, "!['absolute', 'fixed'].includes(getComputedStyle(h).position)"], ['dj-matriz.mjs', 236, 'if (iw > 0.5 && ih > 0.5)'],
  ['dj-matriz.mjs', 473, '_sin_solapes`, medido && m.contenedores > 0 && m.solapes.length === 0'],
  ['dj-matriz.mjs', 248, 'e.scrollWidth > e.clientWidth + 1 && !scrollea(cs.overflowX)'], ['dj-matriz.mjs', 474, '_sin_texto_cortado`, medido && m.cortados.length === 0'],
  ['dj-matriz.mjs', 262, 'return w < 24 || h < 24;'], ['dj-matriz.mjs', 475, 'm.ctrl.medidos === m.ctrl.contados && m.ctrl.chicos.length === 0'],
  ['dj-matriz.mjs', 272, 'const colapsados ='], ['dj-matriz.mjs', 477, '_sin_colapsados`, medido && m.colapsados.length === 0'],
  ['dj-matriz.mjs', 479, 'if (!cola && h >= 768) ok(`${e}_${v}_decks_a_la_vista`'],
  ['dj.css', 31, 'La lista de la biblioteca scrollea'], ['dj.css', 33, 'vista. Las filas tienen alto fijo'],
  ['dj-matriz.mjs', 540, 'con el clic de Playwright: armar con el dedo'],
  ['h5.mjs', 22, 'id: "D1"'], ['h5.mjs', 33, 'id: "D2"'], ['h5.mjs', 44, 'id: "D3"'], ['h5.mjs', 55, 'id: "D4"'], ['h5.mjs', 66, 'id: "D5"'], ['h5.mjs', 77, 'id: "D6"'],
  ['dj.css', 279, '.dj-cue-salida {'], ['dj.css', 282, 'min-width: 0;'],   // 133 = el min-width del select (ancla débil: la 130 fija el bloque)
  ['dj.css', 292, '.dj-cue-canales { display: flex; align-items: center; gap: 12px; margin: 0; padding: 0; border: 0; min-width: 0;'],
  ['DjPage.jsx', 148, 'El Modo DJ es solo para escritorio'], ['main.css', 6869, '@media (max-width: 899px) {'], ['main.css', 6870, '.dj-solo-escritorio { display: block; }'],
  // m0 (DJ-M1): los canales falsos del cue y su caso en la página.
  ['dj-falsos.mjs', 59, 'const POR_DEFECTO = 4;'], ['dj-falsos.mjs', 75, "'IndexSizeError'"], ['dj-falsos.mjs', 56, 'COPIA de simularCanales'],
  ['dj-falsos.mjs', 57, 'export const instalarCanales'], ['dj-func.mjs', 3899, 'function simularCanales(c)'], ['dj-func.mjs', 333, 'await simularCanales(ctx);'],
  ['dj-func.mjs', 3310, "ok('cs10b_con_2_canales_rechaza_34'"],
  ['dj-matriz.mjs', 123, 'const CONOCIDOS = ['], ['dj-matriz.mjs', 124, "metrica: 'objetivos_24px', id: 'H1', evidencia: ['INPUT[radio] [13×13]']"],
  ['dj-matriz.mjs', 125, 'miden 13×13 px: el tamaño del navegador'],
  ['dj-matriz.mjs', 582, 'const cubre = (c, k) => !c.evidencia'], ['dj-matriz.mjs', 583, '`ARREGLADO ${c.id}`'], ['dj-matriz.mjs', 584, 'conocido_sin_caso_'],
  // f1 (DJ-F1): el freno del reproductor normal y su nota.
  ['Layout.jsx', 347, 'function FrenoDj({ activo, alFrenar })'], ['Layout.jsx', 281, '<FrenoDj activo={djActivo}'],
  ['Layout.jsx', 183, 'if (djActivo) setShowQueue(false);'], ['DjPage.jsx', 144, 'className="dj-nota-normal"'],
  ['main.css', 6867, '.dj-nota-normal { margin: 0 0 0 16px; color: var(--text-muted);'],
  ['dj-matriz.mjs', 130, 'const CONOCIDOS_ENV = (() => {'], ['BibliotecaDj.jsx', 29, "useWindowedRows(filtered.length, { overscan: 8, scroller: '.dj-lista-scroll' })"],
  // 0c2: el proveedor (la clave guardada de siempre, el almacen envuelto) y ocupado.
  ['proveedorSonoraRev.js', 133, "CLAVES_GUARDADAS = Object.freeze({ cue: 'djCue' })"], ['proveedor.js', 52, 'export function almacenSeguro(almacen)'], ['ConsolaDj.jsx', 852, 'if (ocupado) return null;'],
  // DJ-V2 0c3: la seccion Archivos (frontera, contrato, guarda y arnes).
  ['frontera-djrev.mjs', 26, "LISTA_BLANCA = Object.freeze(['react', 'react-dom'])"], ['frontera-djrev.mjs', 45, 'export const PROHIBIDOS'],
  ['frontera-djrev.mjs', 54, 'export const EXCEPCIONES = Object.freeze([]);'], ['frontera-djrev.mjs', 27, 'MINIMO_DJREV = 17'], ['frontera-djrev.mjs', 76, 'export function normalizar(esb, texto)'],
  ['index.js', 8, 'export { default as ConsolaDjRev }'], ['proveedorSonoraRev.js', 26, 'Sin imports de djrev/'], ['proveedorSonoraRev.js', 166, 'export function crearAlmacenLocal(obtener)'],
  ['proveedor.js', 34, 'export function validarProveedor(p)'], ['proveedor.js', 70, 'export function llamarGancho(anfitrion, nombre)'],
  ['dj-unit.mjs', 2599, "ok('frontera_controles_djrev_falla_cerrada'"], ['construir.mjs', 22, 'outDir: SALIDA'],
  ['dj-func.mjs', 3387, "const ORIGEN = 'http://djrev.test'"], ['dj-func.mjs', 3471, "ok('ar3_arnes_bundle_sin_sonorarev'"],
  // DJ-V2 0a C7: la hoja, los tokens, la consistencia, ar4, la identidad en pantalla y las mutaciones c5/c6.
  ['frontera-djrev.mjs', 32, 'export const HOJAS_DJREV'],
  ['frontera-djrev.mjs', 35, 'export const HOJA_OBLIGATORIA = true'],
  ['frontera-djrev.mjs', 43, 'export const REGLAS_DJREV_EN_ANFITRION = 0'],
  ['frontera-djrev.mjs', 123, 'function revisarHoja('],
  ['frontera-djrev.mjs', 142, '// 0a C5: los TOKENS.'],
  ['frontera-djrev.mjs', 185, 'export function revisarCssAnfitrion('],
  ['frontera-djrev.mjs', 216, 'export function revisarTokensDj('],
  ['index.js', 15, "import hojaDj from './dj.css?inline'"],
  ['index.js', 21, "estilo.setAttribute('data-djrev', '')"],
  ['main.css', 6852, '.dj-page {'],
  ['main.css', 6855, '--dj-text-muted: var(--text-muted);'],
  ['dj-unit.mjs', 2641, "ok('frontera_tokens_anfitrion_consistentes'"],
  ['dj-unit.mjs', 2669, "ok('frontera_controles_tokens_falla_cerrada'"],
  ['dj-func.mjs', 3473, '// ar4 (0a C6)'],
  ['dj-func.mjs', 3520, "ok('ar4_arnes_layout_con_la_hoja_real'"],
  ['dj-matriz-identidad.mjs', 25, "export const ESTILOS = process.env.DJ_MATRIZ_ESTILOS === '1'"],
  ['dj-matriz-identidad.mjs', 26, "export const FLAGS_CAPTURA = Object.freeze(['--disable-partial-raster', '--disable-gpu', '--disable-gpu-rasterization', '--disable-lcd-text', '--force-color-profile=srgb'])"],
  ['dj-matriz-identidad.mjs', 27, 'export const MS_FIJO = 100'],
  ['dj-identico.mjs', 3, 'node dj-identico.mjs <antes> <despues>'],
  ['mutar.mjs', 146, "!r.startsWith('music-client/src/')"],
  ['c5.mjs', 39, "id: 'T3'"],
  ['c6.mjs', 15, "id: 'G1'"],
];
if (process.argv[2] === '--archivos') { console.log(JSON.stringify([...new Set(E.map(([k]) => F[k] ?? null))].sort())); process.exit(0); }
const lineas = {};
const leer = (k) => (lineas[k] ??= fs.readFileSync(path.join(R, F[k]), 'utf8').split('\n'));
let bien = 0, mal = 0;
const enTabla = new Set();
for (const [k, n, t] of E) {
  const l = leer(k)[n - 1] ?? '';
  if (l.includes(t)) bien++;
  else { mal++; console.log(`FALLA ${k}:${n} esperaba «${t}» y dice: ${l.trim().slice(0, 140)}`); }
  enTabla.add(`${k}:${n}`);
}
// Todas las citas del SKILL.md (`archivo:N` y rangos `archivo:N`–`M`) tienen que tener su fila en E.
const sk = fs.readFileSync(SKILL, 'utf8');
const citas = new Set();
const re = /`([\w.-]+\.(?:mjs|jsx|js|css|json)):(\d+)`(?:–`(\d+)`)?/g;   // h5f: también .css y .json
for (const m of sk.matchAll(re)) { citas.add(`${m[1]}:${m[2]}`); if (m[3]) citas.add(`${m[1]}:${m[3]}`); }
const sinComprobar = [...citas].filter((c) => !enTabla.has(c));
for (const c of sinComprobar) console.log(`SIN COMPROBAR ${c}: está en el SKILL.md y no tiene texto esperado en la tabla E`);
// Red: un SKILL.md del que no sale NINGUNA cita es la regex rota o el archivo equivocado, no una skill al día.
if (!citas.size) console.log('FALLA: no se extrajo ninguna cita del SKILL.md');
console.log(`${path.relative(R, SKILL) || SKILL}: ${bien}/${E.length} coinciden · ${mal} fallan · ${citas.size} citas distintas en la skill · ${sinComprobar.length} sin texto esperado`);
process.exit(mal || sinComprobar.length || !citas.size ? 1 : 0);
