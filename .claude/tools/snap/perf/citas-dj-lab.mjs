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
  'construir.mjs': '.claude/tools/snap/perf/djrev-arnes/construir.mjs',
  // DJ-V2 0a C7: la identidad en pantalla y las mutaciones de los tokens y del arnes.
  'dj-matriz-identidad.mjs': '.claude/tools/snap/perf/dj-matriz-identidad.mjs', 'dj-identico.mjs': '.claude/tools/snap/perf/dj-identico.mjs',
  'c5.mjs': '.claude/tools/snap/perf/mutaciones/c5.mjs', 'c6.mjs': '.claude/tools/snap/perf/mutaciones/c6.mjs',
  // f1: el freno del reproductor normal.
  'Layout.jsx': 'music-client/src/components/Layout.jsx',
  // DJ-V2 1a T4b: la perilla.
  'PerillaDj.jsx': 'music-client/src/djrev/PerillaDj.jsx',
};
const E = [  // [archivo, línea, texto que tiene que estar en esa línea]
  // DJ-V2 1a T4b: las perillas de la tira (tabla de archivos, seccion 5 y seccion 9).
  ['ConsolaDj.jsx', 319, 'mo.fijarFiltroCanal(lado, v)'], ['ConsolaDj.jsx', 329, 'const UNA_FILA_PX = 962 - 20;'], ['ConsolaDj.jsx', 332, 'const DOS_TIRAS_PX'],
  ['ConsolaDj.jsx', 341, 'enSilencio(() => SETTER_TIRA[tipo](motor, lado, v))'], ['ConsolaDj.jsx', 54, 'if (silencioRef.current) return;'],
  ['PerillaDj.jsx', 73, 'role="slider"'], ['PerillaDj.jsx', 79, 'valorTrasTeclado(v0, e.key, e.shiftKey)'], ['PerillaDj.jsx', 80, "if (e.key === ' ') e.preventDefault();"],
  ['PerillaDj.jsx', 101, 'onDoubleClick={() => onCambio(0.5)}'], ['PerillaDj.jsx', 66, 'onSoltar();'],
  ['dj-func.mjs', 1011, "ok('p2_perilla_teclado_completo_y_doble_clic'"], ['dj-func.mjs', 1041, "ok('p3_perilla_arrastre_sin_react_por_cuadro'"],
  ['dj-matriz.mjs', 246, '[role="slider"]'],
  // DJ-V2 1a T3: la tira de canal en master y cue (seccion 1, regla 7).
  ['motor.js', 527, 'const canal = armarCanal(ctx, mezcla.canal[lado]);'], ['motor.js', 490, 'armarCanal(c, mezcla.canal.A)'], ['motor.js', 314, 'f.connect(cue.nodos.canal[lado].entrada)'],
  ['motor.js', 46, '[canal del cue] (DJ-V2 1a T3)'], ['motor.js', 261, 'function rampaCanal(lado, claves)'], ['motor.js', 268, 'llevar(cue.nodos.canal[lado], cue.ctx.sampleRate, rampaCue)'],
  ['dj-unit.mjs', 911, "ok('motor_cue_canal_topologia'"], ['dj-unit.mjs', 965, "ok('motor_cue_tasa_propia'"], ['dj-func.mjs', 1865, "ok('ct1_cue_respuesta_analitica_igual_al_master'"],
  ['motor.js', 40, 'NUNCA se le llama setSinkId'], ['motor.js', 517, 'ctx = new AudioContext('], ['motor.js', 474, 'await c.setSinkId(id)'],
  ['motor.js', 381, 'function crearCtxCue'], ['motor.js', 385, "sinkId: { type: 'none' }"], ['motor.js', 360, 'function esperarRunning'],
  ['motor.js', 107, 'ESPERA_CUE_MS = 2000'], ['motor.js', 57, "Si setSinkId falla, el contexto queda en 'none'"], ['motor.js', 59, 'sinkId que falla setSinkId'],
  ['motor.js', 510, 'asegurarContexto()'], ['motor.js', 628, 'fijarSalidaCue(deviceId'], ['motor.js', 673, 'fijarCue(lado, activo)'], ['motor.js', 666, 'abrirSalidaCue()'],
  ['ConsolaDj.jsx', 111, 'asegurarContexto()'], ['ConsolaDj.jsx', 115, 'm.abrirSalidaCue()'], ['BibliotecaDj.jsx', 47, "onCargar('A', t)"], ['BibliotecaDj.jsx', 48, "onCargar('B', t)"],
  ['ConsolaDj.jsx', 291, 'Cargar igual'], ['ConsolaDj.jsx', 145, 'm.fijarCue(lado'], ['ConsolaDj.jsx', 268, 'onClick={() => onCue(lado)}'],
  ['CueDj.jsx', 248, 'abrir: true'], ['CueDj.jsx', 262, 'const usar = (e)'], ['CueDj.jsx', 270, 'const usarIgual = (e)'],
  ['CueDj.jsx', 356, 'onClick={usar}>Usar'], ['CueDj.jsx', 394, 'onClick={usarIgual}>Usarla igual'],
  ['CueDj.jsx', 222, 'motor.fijarSalidaCue(d.salida.id, visible, { canales: d.canales })'], ['CueDj.jsx', 160, 'm.fijarSalidaCue(v.salida.id, visible, { canales: v.canales })'],
  ['ConsolaDj.jsx', 77, 'fijarSalidaCue: (deviceId'], ['ConsolaDj.jsx', 78, 'fijarCue: (lado, activo)'], ['midi.js', 44, 'export const MAPA_DDJ400 = Object.freeze({'], ['midi.js', 55, 'export function controlesActivos(diag = false'],
  ['midi.js', 191, 'const ok = perilla ? silencio(() => aplicar(motor, c, r.pos))'], ['midi.js', 273, 'sinSincronizar: (lado, funcion) =>'],
  ['motor.js', 62, 'Deck en pausa o terminado → sin fuente de cue'], ['motor.js', 303, 'if (!r.sonando || !r.buffer) return;'], ['cue.js', 288, 'NOTA_CUE_PAUSA'],
  ['CueDj.jsx', 251, 'desfaseAlUsar(leerGuardado()'], ['CueDj.jsx', 256, 'motor.fijarDesfaseCue(d)'], ['motor.js', 502, 'sincronizarCues();'], ['CueDj.jsx', 64, 'DESFASE AL «USAR»'],
  ['motor.js', 63, 'FALLOS'], ['motor.js', 353, 'function fallaCue'], ['motor.js', 399, "addEventListener('sinkchange'"],
  ['cue.js', 153, 'nunca se deduce de maxChannelCount'], ['cue.js', 155, 'export function validarCanales'], ['motor.js', 410, 'function montarSalidaCue'],
  ['motor.js', 420, "return 'sin-canales-3-4'"], ['cue.js', 176, "case 'sin-canales-3-4'"],
  ['cue.js', 31, 'no se guarda'], ['cue.js', 33, 'VOLUMEN_CUE_INICIAL = 0.5'], ['motor.js', 243, 'volumen: VOLUMEN_CUE_INICIAL'], ['motor.js', 242, 'activo: { A: false, B: false }'],
  ['cue.js', 343, '{ v: 1, actual: { id, nombre, canales } | null, salidas: [{ id, nombre, desfaseMs, usada }] }'], ['cue.js', 353, "CLAVE_CUE = 'cue'"], ['cue.js', 355, 'TOPE_SALIDAS = 8'],
  ['cue.js', 349, 'NUNCA se guarda ni se lee'], ['cue.js', 438, 'export function serializarCue'], ['cue.js', 429, 'export function leerCueGuardado'], ['cue.js', 360, 'export function crearAlmacen'],
  ['CueDj.jsx', 259, 'if (r?.ok) guardar('], ['CueDj.jsx', 30, 'Una desconexión NUNCA toca lo guardado'], ['CueDj.jsx', 176, 'm.fijarSalidaCue(null)'],
  ['CueDj.jsx', 402, 'dj-cue-cerrar-error'], ['CueDj.jsx', 408, 'dj-cue-cerrar"'], ['CueDj.jsx', 357, 'Quitar salida'], ['CueDj.jsx', 241, 'const hayQuitar'],
  ['CueDj.jsx', 281, 'guardar(olvidarActual)'], ['cue.js', 449, 'export function olvidarActual'], ['cue.js', 134, 'export function elegirGuardada'], ['cue.js', 344, 'NO el'],
  ['cue.js', 503, 'export function decidirRestauracion'], ['CueDj.jsx', 208, "d.accion === 'ambigua' || d.accion === 'ausente'"], ['cue.js', 488, 'export function desfaseAlUsar'],
  ['cue.js', 214, 'export function decidirEleccion'], ['cue.js', 217, "'confirmar-misma-salida'"], ['cue.js', 99, 'esMaster'], ['CueDj.jsx', 267, "'confirmar-misma-salida'"],
  ['cue.js', 522, 'export function decidirVuelta'], ['CueDj.jsx', 156, "v.accion === 'rearmar'"], ['CueDj.jsx', 161, "'volvio-lista'"], ['CueDj.jsx', 167, "textoAviso('volvio', visible)"],
  ['cue.js', 278, 'export function estadoBotonCue'],
  ['DjPage.jsx', 65, "TECLAS_TAPADAS = new Set(['Space', 'ArrowLeft', 'ArrowRight', 'KeyM', 'KeyF'])"], ['DjPage.jsx', 128, 'e.preventDefault()'], ['DjPage.jsx', 130, "addEventListener('keydown', onKey, true)"],
  ['dj-func.mjs', 1958, 'Espacio NO lo conmuta'], ['dj-func.mjs', 1959, 'Enter SÍ'], ['DjPage.jsx', 56, 'Enter sí lo'], ['DjPage.jsx', 67, "TAPADAS_EN_RANGO = new Set(['KeyM', 'KeyF'])"], ['DjPage.jsx', 123, "t.type === 'range'"],
  ['DjPage.jsx', 124, 'TAPADAS_EN_RANGO.has'], ['DjPage.jsx', 125, 'closest?.(CAMPOS)'], ['DjPage.jsx', 121, 'e.ctrlKey || e.altKey || e.metaKey'], ['DjPage.jsx', 118, 'if (radioActiva) return undefined;'],
  ['DjPage.jsx', 70, 'usePlayer()'], ['carga.js', 12, 'MAX_SEG = 900'], ['motor.js', 93, 'TASA_DJ = 44100'], ['DjPage.jsx', 149, 'Sal de la radio para usar el Modo DJ'], ['ConsolaDj.jsx', 411, 'if (ocupado || !valido.ok) return undefined;'],
  ['dj-unit.mjs', 1, 'unitaria del Modo DJ'], ['dj-unit.mjs', 12, 'salida recordada y avisos'], ['dj-func.mjs', 63, 'NO se prueba: el sonido, el corte al resincronizar, clics'],
  ['dj-func.mjs', 51, 'NO se prueba'], ['dj-func.mjs', 74, 'NO se prueba: el getter de'], ['dj-func.mjs', 75, 'dos pestañas'], ['regresion.mjs', 22, 'vite preview en 4173'],
  ['regresion.mjs', 377, "'vite', 'preview'"], ['tablet-util.mjs', 26, '--autoplay-policy=no-user-gesture-required'], ['dj-func.mjs', 2134, 'no-user-gesture-required'],
  ['main.jsx', 10, '<StrictMode>'], ['mutar.mjs', 4, 'node mutar.mjs mutaciones/<sub-paso>.mjs'], ['mutar.mjs', 5, 'node mutar.mjs --restaurar'], ['mutar.mjs', 32, '--revisar:'],
  ['mutar.mjs', 36, 'ESTADOS:'], ['mutar.mjs', 42, 'CÓDIGO:'], ['mutar.mjs', 27, 'Ctrl+C (o SIGTERM): restaura YA'], ['regresion.mjs', 9, ':3000 (otro proyecto: no se toca)'], ['regresion.mjs', 50, 'PORT_API = 3100'], ['regresion.mjs', 51, 'PORT_WEB = 4173'],
  ['CueDj.jsx', 76, 'Cada cambio corta el cue un instante'], ['cue.js', 28, 'medido por Oscar en Edge 157'], ['motor.js', 715, 'derivaMs'], ['motor.js', 738, 'derivaMs:'],
  // h4 · regla 4.4 (el motivo del botón Cue, exacto):
  ['cue.js', 279, "estado === 'abriendo' || estado === 'lista'"], ['ConsolaDj.jsx', 274, 'className="dj-deck-cue-motivo" id={idMotivo}'],
  ['ConsolaDj.jsx', 266, 'aria-describedby={botonCue.motivo ? idMotivo : undefined}'], ['ConsolaDj.jsx', 228, 'estadoBotonCue(cueEstado, cueFalta)'],
  ['CueDj.jsx', 108, 'alFaltar?.(falta)'], ['ConsolaDj.jsx', 177, 'cueFalta={cueFalta}'],
  ['cue.js', 277, 'motivoCueAusente = (nombre) => `Cue no disponible: conecta «${texto(nombre)}» o elige otra salida.`'],
  ['cue.js', 280, 'if (texto(ausente))'], ['cue.js', 276, "MOTIVO_CUE_ERROR = 'Cue no disponible: la salida de audífonos falló. Quítala o elige otra.'"],
  ['cue.js', 281, "if (estado === 'error') return { habilitado: false, titulo: TITULO_CUE_ERROR, motivo: MOTIVO_CUE_ERROR }"],
  ['cue.js', 275, "MOTIVO_CUE_SIN_SALIDA = 'Para usar Cue, elige una salida de audífonos abajo, en «Audífonos (cue)».'"],
  ['cue.js', 282, 'motivo: MOTIVO_CUE_SIN_SALIDA }'],
  // h4 · nota de la sección 2 (filtrarSalidas no copia maxChannelCount; M2a sólo con los datos falsos de dj-unit):
  ['cue.js', 106, 'export function filtrarSalidas(dispositivos)'], ['cue.js', 120, '}'],   // 120 = cierre de filtrarSalidas: ancla débil
  ['cue.js', 117, 'salidas.push({ id, nombre, grupo, esMaster: grupoMaster !== null && grupo === grupoMaster })'],
  ['salidas.js', 50, 'salidas = filtrarSalidas(lista)'],
  ['CueDj.jsx', 207, 'decidirRestauracion({ guardado: g, estadoLista: lista.estado, salidas: lista.salidas })'],
  ['cue.js', 509, "const canales = validarCanales(a.canales) ?? '1-2';"],
  ['dj-unit.mjs', 1943, 'const gemMax = gem.map((s) => ({ ...s, maxChannelCount: 4 }))'],
  ['dj-unit.mjs', 1946, "ok('cue_e4_restaurar_permiso_master_y_canales'"],
  // h5f · sección 7 (mutar --suites) y sección 9 (la matriz visual):
  ['mutar.mjs', 44, '--suites a,b (h5a): corre ESAS suites'], ['mutar.mjs', 48, 'SOBREVIVE · POR EXCEPCIÓN'],
  ['mutar.mjs', 220, "['regresion.mjs', '--solo', 'dj-matriz']"],
  ['baseline.json', 103, '"nombre": "dj-matriz", "archivo": "dj-matriz.mjs", "modo": "name-line", "esperado": { "ok": 739, "total": 739 }'],
  ['regresion.mjs', 296, "--solo con scripts que no están en el baseline"], ['regresion.mjs', 365, 'if (!SIN_BUILD) {'],
  ['dj-biblioteca-fija.mjs', 48, 'Array.from({ length: 40 }'], ['dj-falsos.mjs', 42, "const SINK_FALSO = { 'sb-0001': null"],
  ['dj-matriz.mjs', 148, "const CAPT = process.env.DJ_MATRIZ_CAPTURAS === '1'"], ['dj-matriz.mjs', 150, "process.env.DJ_MATRIZ_CAPTURAS_TODAS === '1'"],
  ['dj-matriz.mjs', 159, "spawnSync('git', ['check-ignore', '-q'"],
  ['dj-hojas.mjs', 5, 'node dj-hojas.mjs <carpeta>'], ['dj-hojas.mjs', 7, 'node dj-hojas.mjs --comparar <limpio> <otra>'],
  ['dj-matriz.mjs', 107, 'const SIN_COLA = [[900, 800], [1024, 768], [1280, 800], [1366, 768], [1440, 900], [1920, 1080]]'],
  ['dj-matriz.mjs', 108, 'const CON_COLA = [[1280, 800], [1366, 768], [1440, 900], [1920, 1080]]'], ['dj-matriz.mjs', 109, 'const CON_COLA_REG = [[900, 800], [1024, 768]]'],
  ['dj-matriz.mjs', 452, 'const TABLETS = [[820, 1180], [1180, 820]]'], ['dj-matriz.mjs', 453, "const TABLET_ESTADOS = ['e1', 'e3', 'e10']"],
  ['dj-matriz.mjs', 503, 'ok(`${E.e}_alcanzado`'],
  ['dj-matriz.mjs', 361, "{ e: 'e1',"], ['dj-matriz.mjs', 362, "{ e: 'e2',"], ['dj-matriz.mjs', 364, "{ e: 'e3',"], ['dj-matriz.mjs', 367, "{ e: 'e4',"],
  ['dj-matriz.mjs', 370, "{ e: 'e5', visita: { cue: G({ id: 'largo-0001', nombre: LARGO"], ['dj-matriz.mjs', 373, "{ e: 'e7a',"], ['dj-matriz.mjs', 377, "{ e: 'e7b',"],
  ['dj-matriz.mjs', 379, "{ e: 'e7c',"], ['dj-matriz.mjs', 381, "{ e: 'e8', armar: async () => { await verSalidas(); await usar('hp-0002', '1-2')"],
  ['dj-matriz.mjs', 383, "{ e: 'e9', armar: async () => { await verSalidas(); await usar('sb-0001', '1-2')"], ['dj-matriz.mjs', 385, "{ e: 'e10',"],
  ['dj-matriz.mjs', 282, 'async function medirEstable(p)'], ['dj-matriz.mjs', 287, 'JSON.stringify(m) === JSON.stringify(prev)'],
  ['dj-matriz.mjs', 437, '_sin_scroll_horizontal`, medido && m.main.sw <= m.main.cw && m.doc.sw <= m.doc.cw'],
  ['dj-matriz.mjs', 201, 'q.left < izq - 0.5 || q.right > der + 0.5'], ['dj-matriz.mjs', 438, '_nada_fuera_del_area`, medido && m.nFuera === 0'],
  ['dj-matriz.mjs', 212, `const EXCL_CONTENEDOR = 'button, select, option, a, [role="button"], input'`],
  ['dj-matriz.mjs', 219, "!['absolute', 'fixed'].includes(getComputedStyle(h).position)"], ['dj-matriz.mjs', 226, 'if (iw > 0.5 && ih > 0.5)'],
  ['dj-matriz.mjs', 442, '_sin_solapes`, medido && m.contenedores > 0 && m.solapes.length === 0'],
  ['dj-matriz.mjs', 238, 'e.scrollWidth > e.clientWidth + 1 && !scrollea(cs.overflowX)'], ['dj-matriz.mjs', 443, '_sin_texto_cortado`, medido && m.cortados.length === 0'],
  ['dj-matriz.mjs', 252, 'return w < 24 || h < 24;'], ['dj-matriz.mjs', 444, 'm.ctrl.medidos === m.ctrl.contados && m.ctrl.chicos.length === 0'],
  ['dj-matriz.mjs', 262, 'const colapsados ='], ['dj-matriz.mjs', 446, '_sin_colapsados`, medido && m.colapsados.length === 0'],
  ['dj-matriz.mjs', 448, 'if (!cola && h >= 768) ok(`${e}_${v}_decks_a_la_vista`'],
  ['dj.css', 18, 'La lista de la biblioteca scrollea'], ['dj.css', 20, 'vista. Las filas tienen alto fijo'],
  ['dj-matriz.mjs', 509, 'con el clic de Playwright: armar con el dedo'],
  ['h5.mjs', 22, 'id: "D1"'], ['h5.mjs', 33, 'id: "D2"'], ['h5.mjs', 44, 'id: "D3"'], ['h5.mjs', 55, 'id: "D4"'], ['h5.mjs', 66, 'id: "D5"'], ['h5.mjs', 77, 'id: "D6"'],
  ['dj.css', 174, '.dj-cue-salida {'], ['dj.css', 177, 'min-width: 0;'],   // 133 = el min-width del select (ancla débil: la 130 fija el bloque)
  ['dj.css', 187, '.dj-cue-canales { display: flex; align-items: center; gap: 12px; margin: 0; padding: 0; border: 0; min-width: 0;'],
  ['DjPage.jsx', 147, 'El Modo DJ es solo para escritorio'], ['main.css', 6869, '@media (max-width: 899px) {'], ['main.css', 6870, '.dj-solo-escritorio { display: block; }'],
  // m0 (DJ-M1): los canales falsos del cue y su caso en la página.
  ['dj-falsos.mjs', 59, 'const POR_DEFECTO = 4;'], ['dj-falsos.mjs', 75, "'IndexSizeError'"], ['dj-falsos.mjs', 56, 'COPIA de simularCanales'],
  ['dj-falsos.mjs', 57, 'export const instalarCanales'], ['dj-func.mjs', 2686, 'function simularCanales(c)'], ['dj-func.mjs', 300, 'await simularCanales(ctx);'],
  ['dj-func.mjs', 2452, "ok('cs10b_con_2_canales_rechaza_34'"],
  ['dj-matriz.mjs', 116, 'const CONOCIDOS = ['], ['dj-matriz.mjs', 117, "metrica: 'objetivos_24px', id: 'H1', evidencia: ['INPUT[radio] [13×13]']"],
  ['dj-matriz.mjs', 118, 'miden 13×13 px: el tamaño del navegador'],
  ['dj-matriz.mjs', 551, 'const cubre = (c, k) => !c.evidencia'], ['dj-matriz.mjs', 552, '`ARREGLADO ${c.id}`'], ['dj-matriz.mjs', 553, 'conocido_sin_caso_'],
  // f1 (DJ-F1): el freno del reproductor normal y su nota.
  ['Layout.jsx', 347, 'function FrenoDj({ activo, alFrenar })'], ['Layout.jsx', 281, '<FrenoDj activo={djActivo}'],
  ['Layout.jsx', 183, 'if (djActivo) setShowQueue(false);'], ['DjPage.jsx', 143, 'className="dj-nota-normal"'],
  ['main.css', 6867, '.dj-nota-normal { margin: 0 0 0 16px; color: var(--text-muted);'],
  ['dj-matriz.mjs', 123, 'const CONOCIDOS_ENV = (() => {'], ['BibliotecaDj.jsx', 29, "useWindowedRows(filtered.length, { overscan: 8, scroller: '.dj-lista-scroll' })"],
  // 0c2: el proveedor (la clave guardada de siempre, el almacen envuelto) y ocupado.
  ['proveedorSonoraRev.js', 133, "CLAVES_GUARDADAS = Object.freeze({ cue: 'djCue' })"], ['proveedor.js', 52, 'export function almacenSeguro(almacen)'], ['ConsolaDj.jsx', 415, 'if (ocupado) return null;'],
  // DJ-V2 0c3: la seccion Archivos (frontera, contrato, guarda y arnes).
  ['frontera-djrev.mjs', 26, "LISTA_BLANCA = Object.freeze(['react', 'react-dom'])"], ['frontera-djrev.mjs', 45, 'export const PROHIBIDOS'],
  ['frontera-djrev.mjs', 54, 'export const EXCEPCIONES = Object.freeze([]);'], ['frontera-djrev.mjs', 27, 'MINIMO_DJREV = 17'], ['frontera-djrev.mjs', 76, 'export function normalizar(esb, texto)'],
  ['index.js', 8, 'export { default as ConsolaDjRev }'], ['proveedorSonoraRev.js', 26, 'Sin imports de djrev/'], ['proveedorSonoraRev.js', 166, 'export function crearAlmacenLocal(obtener)'],
  ['proveedor.js', 34, 'export function validarProveedor(p)'], ['proveedor.js', 70, 'export function llamarGancho(anfitrion, nombre)'],
  ['dj-unit.mjs', 2599, "ok('frontera_controles_djrev_falla_cerrada'"], ['construir.mjs', 22, 'outDir: SALIDA'],
  ['dj-func.mjs', 2529, "const ORIGEN = 'http://djrev.test'"], ['dj-func.mjs', 2613, "ok('ar3_arnes_bundle_sin_sonorarev'"],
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
  ['dj-func.mjs', 2615, '// ar4 (0a C6)'],
  ['dj-func.mjs', 2662, "ok('ar4_arnes_layout_con_la_hoja_real'"],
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
