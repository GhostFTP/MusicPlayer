// dj-func.mjs — funcional del Modo DJ, sub-paso a (music-client/src/dj/DjPage.jsx + Layout + routes.js):
// la ruta /dj y la CONVIVENCIA con el reproductor normal. Todavía no hay AudioContext ni MIDI.
//   · d1  entrar a /dj (desde el menú) con música sonando deja isPlaying=false y el <audio> en pausa;
//         la barra del reproductor se oculta (display:none) y el aviso «solo escritorio» no se ve a 1280 px.
//   · d2  dentro de /dj, Espacio, ←, →, M y F (sin foco en un campo) no llaman al play() nativo, no
//         mueven el tiempo (←/→), no cambian la cola (M) ni abren pantalla completa (F).
//   · d3  salir de /dj NO reanuda: sigue en pausa, vuelve la barra y sale el aviso «Reanuda con play».
//         CONTROL: fuera de /dj, Espacio SÍ llama a play() (si no, d2 no probaría nada).
//   · d4  F5 en /dj restaura /dj; «atrás» desde /dj vuelve a la vista anterior y «adelante» a /dj;
//         ningún history.back()/go() se llama DENTRO de un popstate (regla dura #3 de nav-lab).
//   · d5  a 800 px de ancho sale «El Modo DJ es solo para escritorio».
//   · m   (sub-paso b, el motor) entrar a /dj no crea AudioContext; el primer «Cargar» crea UNO, a
//         44 100 Hz con latencyHint 'interactive' (m1d), y queda 'running'; cargar el WAV en A y en B
//         muestra la duración y el registro (bytes, ms de bajada y de decodificación, sampleRate 44 100
//         del buffer, canales, memoria) y pide /stream con Bearer, sin ?token=;
//         play/pausa/seek mueven la posición y CUE sonando vuelve a 0 (m7, desde 3a-2; era «Al inicio») (tolerancia TOL_S, justificada abajo); en la
//         barra de posición F y M se tapan y las flechas no; > 900 s avisa y no baja; 96 kHz avisa antes
//         de bajar; la pista más larga (≤ 900 s) a la tasa del contexto (44 100) queda bajo 400 MB y se
//         baja sin aviso de memoria (el aviso en sí lo prueba dj-unit con 96 000); 401 y HTML con 200 avisan sin tocar el deck ni dar error de página; salir de /dj
//         cierra el contexto, volver crea otro sólo al cargar, y nunca hay dos vivos.
//   · x   (sub-paso c, la mezcla con ratón) mover la mezcla antes de «Cargar» no crea AudioContext y
//         esos valores son los iniciales de los nodos; grafo canal (trim, aislador, CFX) → vol → xf →
//         bus → master por deck; cada control llega a SU AudioParam tras ≥ 0,12 s de currentTime (volumen
//         v², crossfader de igual potencia en 5 posiciones, frecuencia de cada biquad); 0 escrituras
//         directas de .value y 0 cambios de .type mientras se mueve, con setTargetAtTime; doble clic al
//         valor por defecto; sobreviven a play, seek y cargar otra pista; F y M tapadas en sus range.
//   · k   (sub-paso d, el DDJ-400 por Web MIDI, con un requestMIDIAccess FALSO del init script) el permiso
//         se pide con el clic (k0); cada control llega a su AudioParam y la UI lo sigue (k1); 14 bits y el
//         centro del filtro en la zona muerta (k2); duplicados sin rampas extra (k3); 0 escrituras de .value
//         (k4); desconexión y reconexión (k5); salir y volver no duplica oyentes (k6); UI agrupada por cuadro
//         (k10); al final, con recargas: sin Web MIDI (k7), permiso denegado (k8), ?diag=1 (k9, k9b).
//   · kt  (rebanada 1, sub-paso 4: PLAY y CUE de la DDJ por notas, con el mismo MIDI falso, tras k9b y con sus propias
//         recargas) sin pista no abre ningun contexto (kt6); CUE en pausa suena y vuelve, con 0x80 y con velocidad 0 (kt1);
//         cada canal mueve solo su deck (kt2); PLAY con CUE apretado sigue al soltar (kt3); raton, DDJ y foco del boton no se
//         cortan entre si (kt4); data-apretado sigue al MIDI (kt5); sin ?diag=1 funciona igual (kt7) y las notas con SHIFT
//         no hacen nada salvo soltar el CUE (kt9); la ventana sin foco suelta el CUE de la DDJ (kt8).
//   · cd  (sub-paso e2b, la puerta de diagnóstico del cue, sin hardware) sin ?diag=1 no hay window.__djCue,
//         ni con la consola montada ni tras recargar (cd0); con ?diag=1 está con sus 6 funciones y el cue
//         'sin-salida' (cd1); cargar en A crea UN contexto sin ningún setSinkId (cd2); con A sonando, una
//         salida que no existe: 2.º contexto, estado 'error' con el aviso exacto, sin contexto de cue
//         (diag() null) y el master intacto: 'running', A avanza, mezcla igual en la UI y en los AudioParam
//         (cd3); salir de /dj quita window.__djCue y deja los dos contextos 'closed' (cd4).
//   · cc  (sub-paso e2c, canales del cue) el envoltorio de __djCue pasa las opciones (cc0); con '3-4' y una
//         salida que no existe falla igual que cd3 y no toca el destination del master ni el del cue (cc1).
//         En el Chromium del runner NINGUNA salida acepta setSinkId (medido el 2026-11-14: una sola salida,
//         sin id; setSinkId('default') → NotFoundError), así que la etapa '3-4' (grafo, orden, adaptador y
//         el fallo por maxChannelCount < 4) se prueba en dj-unit; ese fallo, desde m0, también en cs10b.
//   · cs  (sub-paso e3a, «Audífonos», con un mediaDevices FALSO y un setSinkId FALSO sólo para sus ids)
//         al montar no se pide el micrófono (cs0); el clic pide UNA vez y para la pista; la lista sin alias,
//         con los repetidos desambiguados y la marca del master (cs1); «Usar» abre el contexto de cue y otra
//         salida reusa el contexto (cs3); misma salida que el master: confirma con 1-2, no con 3-4 (cs4);
//         la etapa '3-4' armada con los canales FALSOS (m0) y el cambio de canales en caliente sin setSinkId
//         (cs10); las teclas y el selector no aplican nada (cs6); quitar (cs5); el error del motor con el
//         master intacto (cs9; cs9b, e4b: su aviso sólo se cierra y «Quitar salida» de la fila quita); devicechange sin la salida con contexto abierto → null + aviso (cs7) y
//         en 'error' sin duplicar (cs7b); salir quita el oyente de devicechange (cs11); permiso ya dado al
//         montar (cs8); denegado y sin micrófono (cs2). Con el setSinkId falso NO se prueba: que el audio
//         salga por otro dispositivo, los sinkchange/error/'closed' reales al desenchufar, el maxChannelCount
//         real de la DDJ-400 (acá es FALSO: 4, o el de '__fdCfg'; simularCanales), el aviso de permisos de Edge, los
//         nombres y groupId reales. cs10b (al final, m0): con 2 canales, 3-4 falla controlado.
//   · ce  (sub-paso e3b, botones «Cue», volumen y desfase) el Cue deshabilitado sin salida y en 'error' con su title
//         (ce1); activo en pausa: nota y sin fuente de cue (ce2); play crea UNA con el buffer del master (ce3); los dos
//         a la vez (ce4); cargar otra pista conserva el cue (ce5); volumen v al motor y doble clic (ce6); desfase: 5
//         flechas → una aplicación diferida en < 700 ms (ce7), ratón al soltar (ce8), ±1 juntos y doble clic al
//         instante (ce9), ±250 (ce13); teclas sobre Cue y los controles (ce10); otra salida conserva, quitar apaga
//         (ce11); sin desborde a 1024/1280/1366 (ce12) y a 900 (ce12b); la salida que vuelve quita el aviso de la página (ce14) y el
//         'error' del motor (ce15) sin armar nada, y un error con la salida siempre presente no se toca (ce16); la
//         pista DDJ sólo con 1-2 (ce17); con el deck vacío, la otra nota (ce18). El cue se cuenta por sus
//         AudioBufferSourceNode en el contexto de cue. NO se prueba: el sonido, el corte al resincronizar, clics.
//         e4a cambió ce14 y ce15 (decisión 2): la que vuelve con el MISMO id se rearma sola, sin abrir y con los cues apagados.
//   · ct  (1a T3, la tira de canal replicada en el cue) tras ce3: |H(f)| del canal del cue = la del master, al centro, con
//         el kill de cada banda y con el Filtro a cada lado (ct1). NO se prueba el sonido: eso es dj-render y Edge.
//   · cr  (sub-paso e4a, recordar el cue en localStorage 'djCue') restaura sin abrir nada (cr1) y el primer «Cargar»
//         la abre (cr2); id cambiado → por nombre crudo único y el id se actualiza (cr3); nombre repetido (cr4) y
//         desenchufada (cr5) → aviso y lo guardado idéntico, y la desenchufada que vuelve con el mismo id se rearma
//         (cr5) y con otro id pide «Usar» (cr5b); sin permiso no restaura hasta el botón (cr6) ni denegado (cr7); la
//         del master con 1-2 confirma y la DDJ con 3-4 no (cr8); ilegible → ignorada sin borrar (cr10); ida y vuelta
//         con «Usar», desfase, un «Usar» que falla y «Quitar» (cr11); ni el cue encendido ni el volumen (cr12);
//         localStorage bloqueado para 'djCue' (cr9). Se cuentan setSinkId y contextos de cue (el runner no deja
//         contextos 'suspended': --autoplay-policy=no-user-gesture-required). NO se prueba: el getter de
//         window.localStorage que lanza (sólo dj-unit), dos pestañas, el permiso «sólo esta vez» de Edge.
//         e4b: el motivo visible bajo cada deck con el Cue deshabilitado (sin salida, error, la que falta: recién
//         desconectada o guardada ausente) y su aria-describedby (cr13); un solo botón que olvida: los avisos sólo se
//         cierran, sin olvidar ni cancelar el rearme, y «Quitar salida» de la fila (también en 'error') sí olvida (cr14);
//         «Usar» aplica el desfase guardado de esa salida y sin guardado deja el actual (cr15). Registro (fuera del
//         conteo): las fuentes de cue nuevas al cambiar de salida con un cue sonando y otro desfase.
//   · d6  con radio activa (anfitrión de una radio REAL, creada con «Iniciar radio» como radio-func) /dj
//         no pausa nada (ni isPlaying ni el pause() nativo), muestra «Sal de la radio para usar el Modo
//         DJ» y deja la barra visible; tampoco tapa teclas: Espacio llega al reproductor normal y lo
//         pausa (d6_4); no monta la consola ni construye ningún AudioContext (d6_5). Después termina la
//         radio desde la interfaz.
//   · f1  (DJ-F1, el freno del reproductor normal: FrenoDj en Layout.jsx) entrar a /dj con la cola abierta la cierra
//         (f1_1); con la cola reabierta en /dj (clic SINTÉTICO en el botón oculto de la barra: tras f1 no queda otra vía
//         por la interfaz), un clic de ratón en una fila intenta sonar y queda en pausa con el aviso neutro (f1_2); la
//         acción 'play' de MediaSession (tecla multimedia, el handler REAL de PlayerContext capturado en window.__ms) igual
//         (f1_3); fuera de /dj la misma tecla suena y sigue sonando (f1_4); con radio activa, en /dj, ni pausa ni avisa
//         (f1_5, en el bloque d6). Que el play() nativo SÍ se llamó (plays) prueba que el camino se ejercitó.
//   · p0  (DJ-P0, el Modo DJ en su propio chunk: components/DjDiferido.jsx) sin abrir /dj ningún .js cargado trae el código
//         del DJ (marca: requestMIDIAccess, sólo en djrev/motor/midi.js) (p0_1); tras entrar dos veces (d1 y f1) se pidió UNA
//         vez, en un .js que no era del arranque (p0_2); con ese .js abortado, /dj avisa «No se pudo abrir el Modo DJ» y la
//         barra lateral sigue, sin error de página (p0_3), y lo que sonaba queda en pausa (p0_4: con la barra oculta no habría
//         cómo pararlo). Registro: ms hasta la página y hasta la pausa (p0_ms_primera_entrada).
//   · tp  (DJ-V2 rebanada 1, 3a-2: el CUE de transporte, transporte.js cableado en ConsolaDj) con ratón, teclado y un click
//         SINTÉTICO (element.click(), como la tecnología asistiva): en pausa suena y al soltar vuelve (tp1); sonando, se para en
//         el punto (tp2); fija el punto (tp3); al final sólo salta (tp4); PLAY con CUE apretado sigue al soltar (tp5, D6); Enter
//         sin repetición (tp6); Espacio nada (tp7, D15); el click de respaldo (tp8, D17); pointercancel, foco y pestaña oculta
//         sueltan (tp9); otra pista → punto 0 (tp10); sin «Al inicio» (tp11); el DOM (tp12). Los arranques de fuente se cuentan
//         en el master (AudioBufferSourceNode.start): así se ve una doble acción que deja el deck en el mismo lugar.
//   · pl  (DJ-V2 rebanada 1, 3a-3: el PLATO de cada deck, plato.js cableado en el rAF de la consola) con la posición fijada
//         por la barra (nunca esperando reloj para afirmar un ángulo): tamaño y aria-hidden (pl1), el anillo contra
//         offsetAnillo y su umbral (pl2), la marca contra anguloPlato en pausa (pl3) y sonando (pl4), movimiento reducido
//         (pl5), los colores de deck (pl6), los tiempos reubicados (pl7) y otra pista → anillo y marca en 0 (pl8). Los
//         valores esperados se calculan ACÁ (200 grados por segundo de posición; 2πr del círculo), no importando plato.js.
//   · sp1 (3a-3, D15) Espacio sobre el CUE: el botón tapa su keyup (un oyente en document.body, que corre después de
//         React, lo ve con defaultPrevented) y el Espacio real no lo activa (0 clicks, 0 arranques).
//   · pe  (3a-3c-2: el COLOR de cada deck, colores.js en el estado de la consola) conducido por window.__djColores
//         (?diag=1), cada caso en un contexto propio: de fabrica con el almacen vacio (pe1), elegir y guardar (pe2), el
//         intercambio (pe3), tras recargar (pe4), lo guardado corrupto (pe5), un almacen que lanza (pe6), 'predeterminado'
//         (pe7), sonando el anillo avanza con su color (pe8) y la clave del cue intacta + sin ?diag=1 no hay puerta (pe9).
//   · pm  (3a-3c-3: el MENU de colores, D32 y D33) con raton y teclado reales: la letra cerrada es un boton (pm1), abrir con
//         clic (pm2), elegir libre (pm3) y con intercambio (pm4), Enter elige y un Espacio real no (pm5), Escape (pm6),
//         pointerdown fuera (pm7), Tab fuera (pm8), «Predeterminado» (pm9), un solo menu (pm10), dentro de lo visible y
//         sin nada encima a 1280 y con la cola a 900 (pm11), pl* y pe* intactos (pm12) y un almacen que lanza (pm13).
//   · js  (DJ-TREN-1, bloque 3: el plato y el jog) en pausa el raton (js1) y el jog de la DDJ (js2) buscan, 1,8 s por vuelta,
//         con la marca y el anillo en su lugar; sonando empujan (js3, js5) o frenan (js4) y la velocidad vuelve a 1 con la
//         posicion corrida y fija; y el final REAL de la pista cae donde lo predice la posicion (js6). El sentido del giro y
//         los pasos por vuelta del aparato NO estan medidos: aca solo se prueba lo que dicen SENTIDO_JOG y PASOS_POR_VUELTA.
//   · on  (DJ-TREN-1, bloque 4: las ondas) apiladas arriba de los decks, a todo el ancho, con la linea al centro (on1); en 0 solo
//         hay onda a la derecha, en el medio a los dos lados y al final solo a la izquierda, con el color de su deck (on2);
//         cambiar el color la repinta (on3); en pausa no se dibuja y sonando si (on4); cargar baja la pista UNA vez (on5).
// El audio es el WAV sintético de tablet-util (120 s). El play()/pause() nativo y history.back/go se
// cuentan instrumentando los prototipos en la página.
//
// CONTROL NEGATIVO del sub-paso a (cuando la suite tenía 26 casos; medido el 2026-11-13 con el runner): DjPage sin el keydown de captura Y sin la
// guarda de radio → 18/26 (fallan 8; el runner no imprime cuáles). Lo esperado, SIN medir por nombre:
// d2_1..d2_4 y d2_6 (las teclas llegan al motor), d3_1 y d3_4 (queda sonando por el Espacio) y d6_2
// (pausa con radio). Además d3_4 es el control propio: fuera de /dj, Espacio SÍ llama a play().
// Uso: SNAP_BASE=http://localhost:4173 node dj-func.mjs
import { writeFileSync, readFileSync } from 'node:fs';
import { BASE } from '../session.mjs';
import { preparar, sleep } from './tablet-util.mjs';

const R = {};
const REG = {};   // lo que sólo se registra (no cuenta en el n/m)
const ok = (k, v, extra) => { R[k] = extra === undefined ? !!v : { ok: !!v, ...extra }; soloRegistro(k, !!v); };   // A1: ver el final
const esperar = async (fn, ms = 6000, paso = 150) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await fn(); if (v) return v; await sleep(paso); } return null; };

const { browser, abrir } = await preparar();
const { ctx, p, errores } = await abrir(BASE, '/', { esperar: '.player-bar' });
// p0: los .js de /assets/ que la PÁGINA pide como script (no los fetch de conCodigoDj, que sólo leen su contenido).
const jsPedidos = [];
p.on('request', (r) => { const u = new URL(r.url()); if (u.pathname.startsWith('/assets/') && u.pathname.endsWith('.js') && r.resourceType() === 'script') jsPedidos.push(u.pathname); });

// AudioContext: cuenta las construcciones y cuántos quedan vivos (state distinto de 'closed'). Init
// script → vale desde la recarga de abajo y se rearma solo en cada F5 (los contadores vuelven a 0).
await ctx.addInitScript(() => {
  const AC = window.AudioContext;
  if (!AC || window.__ac) return;
  const reg = { creados: 0, lista: [], opciones: [], maxVivos: 0 };
  reg.vivos = () => reg.lista.filter((c) => c.state !== 'closed').length;
  window.__ac = reg;
  // 1a T4b (t48): con sessionStorage '__acTasaMaster' = n, el MASTER (el contexto construido SIN sinkId) recibe sampleRate n
  // en vez de la tasa que pidió el motor (como un navegador que no la respeta); el cue no se toca. reg.opciones guarda lo PEDIDO.
  let tasaMaster = null;
  try { tasaMaster = Number(sessionStorage.getItem('__acTasaMaster')) || null; } catch { tasaMaster = null; }
  window.AudioContext = class extends AC {
    constructor(...a) {
      const pedido = a[0];
      if (tasaMaster && !(pedido && typeof pedido === 'object' && 'sinkId' in pedido)) a[0] = { ...(pedido ?? {}), sampleRate: tasaMaster };
      super(...a); reg.creados++; reg.lista.push(this); reg.opciones.push(pedido === undefined ? null : JSON.parse(JSON.stringify(pedido))); reg.maxVivos = Math.max(reg.maxVivos, reg.vivos());
    }
  };
  // Mezcla (sub-paso c): conexiones entre nodos, escrituras DIRECTAS de AudioParam.value, llamadas a
  // setTargetAtTime y cambios de BiquadFilterNode.type. Los getters quedan nativos (leer .value da el
  // valor que el AudioParam tiene en ese momento, con la rampa aplicada).
  reg.aristas = []; reg.escrituras = 0; reg.rampas = 0; reg.tipos = 0; reg.entradaA = null;
  // Cue (sub-paso e2b): cada setSinkId con el índice de SU contexto en reg.lista (el master no debe recibir
  // ninguno). El master = el último contexto creado SIN sinkId en el constructor (el de cue lo trae: { type:
  // 'none' }); el grafo y las lecturas de la mezcla son siempre del master.
  reg.sinks = [];
  const ss = AC.prototype.setSinkId;
  // e3a: setSinkId FALSO sólo para los ids del mediaDevices falso (abajo): resuelve sin llamar al nativo (el contexto de
  // cue, creado con sinkId { type: 'none' }, sigue 'running'; los canales de su destination los finge simularCanales).
  // 'hp-0002' rechaza con NotFoundError (una salida que falla al abrirla). Cualquier otro id va al nativo, como antes
  // (cd3 y cc1 usan uno que no existe y esperan el NotFoundError real).
  const SINK_FALSO = { 'sb-0001': null, 'wave-0001': null, 'hp-0001': null, 'hp-0002': 'NotFoundError', 'ddj-0001': null };
  if (typeof ss === 'function') AC.prototype.setSinkId = function (id, ...r) {
    reg.sinks.push({ i: reg.lista.indexOf(this), id: typeof id === 'string' ? id : JSON.stringify(id) });
    if (typeof id === 'string' && Object.hasOwn(SINK_FALSO, id)) return SINK_FALSO[id] ? Promise.reject(new DOMException('setSinkId falso', SINK_FALSO[id])) : Promise.resolve();
    return ss.call(this, id, ...r);
  };
  reg.master = () => reg.lista.filter((c, i) => !(reg.opciones[i] && typeof reg.opciones[i] === 'object' && 'sinkId' in reg.opciones[i])).at(-1) ?? null;
  const con = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (d, ...r) { reg.aristas.push([this, d]); return con.call(this, d, ...r); };
  const dv = Object.getOwnPropertyDescriptor(AudioParam.prototype, 'value');
  Object.defineProperty(AudioParam.prototype, 'value', { configurable: true, enumerable: dv.enumerable, get: dv.get, set(v) { reg.escrituras++; dv.set.call(this, v); } });
  const sta = AudioParam.prototype.setTargetAtTime;
  AudioParam.prototype.setTargetAtTime = function (...a) { reg.rampas++; return sta.apply(this, a); };
  const dt = Object.getOwnPropertyDescriptor(BiquadFilterNode.prototype, 'type');
  Object.defineProperty(BiquadFilterNode.prototype, 'type', { configurable: true, enumerable: dt.enumerable, get: dt.get, set(v) { reg.tipos++; dt.set.call(this, v); } });
  // El grafo del contexto vivo por TOPOLOGÍA, no por orden de creación. 1a T2: por deck, trim ─ aislador ─ cfxLP ─ cfxHP ─
  // vol ─ xf ─ bus. marcarA guarda la ENTRADA del canal de A (el trim: el nodo al que se conectó la fuente de A, llamado
  // justo después del play de A); el canal de A es el que sube hasta ese trim, el de B el otro.
  reg.marcarA = () => {
    const c = reg.master();
    const f = reg.aristas.filter(([s]) => s instanceof AudioBufferSourceNode && s.context === c).at(-1);
    reg.entradaA = f ? f[1] : null;
    return !!reg.entradaA;
  };
  reg.grafo = () => {
    const c = reg.master();
    if (!c) return null;
    const ar = reg.aristas.filter(([s, d]) => s.context === c && !(s instanceof AudioBufferSourceNode || s instanceof AudioWorkletNode) && !(d instanceof GainNode && d.channelCountMode === 'explicit'));   // sin las ramas de los medidores (DJ-TREN-3)
    const entra = (n) => [...new Set(ar.filter(([, d]) => d === n).map(([s]) => s))];
    const sale = (n) => [...new Set(ar.filter(([s]) => s === n).map(([, d]) => d))];
    const uno = (n) => (n ? entra(n)[0] ?? null : null);
    const master = uno(c.destination), bus = uno(master);
    const xfs = bus ? entra(bus) : [];
    const canal = (xf) => {
      // Cada eslabón se valida por TIPO: con otra topología queda null y los casos fallan por nombre (no lanzan).
      const es = (n, C, tipo) => (n instanceof C && (!tipo || n.type === tipo) ? n : null);
      const vol = es(uno(xf), GainNode), hp = vol && es(uno(vol), BiquadFilterNode, 'highpass'), lp = hp && es(uno(hp), BiquadFilterNode, 'lowpass'), suma = lp && es(uno(lp), GainNode);
      const bandas = suma ? entra(suma) : [];
      let trim = bandas[0] ?? null;
      for (let i = 0; trim && entra(trim).length && i < 12; i++) trim = uno(trim);
      const porEntrada = (tipo) => bandas.find((b) => uno(b)?.type === tipo && uno(b)?.frequency.value === 2500) ?? null;
      return { xf, vol, hp, lp, suma, trim, graves: porEntrada('allpass'), medios: porEntrada('lowpass'), agudos: porEntrada('highpass') };
    };
    const canales = xfs.map(canal);
    const A = canales.find((k) => k.trim && k.trim === reg.entradaA) ?? null, B = A ? canales.find((k) => k !== A) ?? null : null;
    const nombre = (n) => (n instanceof BiquadFilterNode ? `BiquadFilterNode:${n.type}` : n.constructor.name);
    const cadena = (n) => { const out = []; for (let x = n, i = 0; x && i < 12; i++) { out.push(nombre(x)); x = ar.find(([s]) => s === x)?.[1] ?? null; } return out.join(' → '); };
    // Firma del aislador: cada rama del trim hasta la suma (tipo@frecuencia/Q de cada biquad).
    const desc = (n) => (n instanceof BiquadFilterNode ? `${n.type}@${n.frequency.value}/${Number(n.Q.value.toFixed(4))}` : n.constructor.name);
    const tramo = (n, hasta) => { const out = []; for (let x = n, i = 0; x && x !== hasta && i < 8; x = sale(x)[0], i++) out.push(desc(x)); return out.join(' → '); };
    const firma = (k) => {
      if (!k?.trim || !k.suma) return null;
      const [bajo, alto] = sale(k.trim), alto2 = alto && sale(alto)[0];
      return [`trim(${sale(k.trim).length})`, tramo(bajo, k.suma), `${tramo(alto, alto2 && sale(alto2)[0])} (${alto2 ? sale(alto2).length : 0})`,
        tramo(alto2 && sale(alto2)[0], k.suma), tramo(alto2 && sale(alto2)[1], k.suma), cadena(k.suma).split(' → ').slice(0, 8).join(' → ')].join(' | ');
    };
    return { c, master, bus, nXf: xfs.length, canales, A, B, volA: A?.vol ?? null, volB: B?.vol ?? null, xfA: A?.xf ?? null, xfB: B?.xf ?? null, cadena, firma, sale };
  };
  reg.leer = () => {
    const g = reg.grafo();
    if (!g || !g.A?.lp || !g.B?.lp || !g.A.trim || !g.B.trim || !g.volA || !g.volB) return null;
    const { A, B } = g;
    return {
      t: g.c.currentTime, volA: g.volA.gain.value, volB: g.volB.gain.value, xfA: g.xfA.gain.value, xfB: g.xfB.gain.value,
      lp: A.lp.frequency.value, hp: A.hp.frequency.value, lpTipo: A.lp.type, hpTipo: A.hp.type, lpQ: A.lp.Q.value, hpQ: A.hp.Q.value,
      lpB: B.lp.frequency.value, hpB: B.hp.frequency.value, lpTipoB: B.lp.type, hpTipoB: B.hp.type,
      trimA: A.trim.gain.value, trimB: B.trim.gain.value, bandasA: [A.graves, A.medios, A.agudos].map((b) => b?.gain.value), bandasB: [B.graves, B.medios, B.agudos].map((b) => b?.gain.value),
    };
  };
  // 1a T2, (i) RESPUESTA ANALÍTICA del canal vivo: H(f) del trim al vol, compuesta sobre las aristas REALES (un DAG, sin
  // nombres fijos): H(n) = factor(n) · Σ H(hijo), con factor = gain.value de un GainNode o getFrequencyResponse (complejo)
  // de un BiquadFilterNode. `sustituir` = [[nodo, ganancia]] usa otra ganancia SOLO en la cuenta (el kill de una banda
  // sin tocar el grafo). Devuelve |H| en dB en cada frecuencia.
  // 1a T3: la composición sale a componer(sale, inicio, fin, …) para servir al master (trim → vol) y al cue (trim → cueX).
  reg.respuesta = (lado, frecs, sustituir = []) => {
    const g = reg.grafo();
    const k = g?.[lado];
    if (!k?.trim || !k.vol) return null;
    return componer(g.sale, k.trim, k.vol, frecs, sustituir);
  };
  // 1a T3: los canales del ÚLTIMO contexto de cue, por topología: cueVol (el GainNode que entra al destination, salida 1-2)
  // ← cueA/cueB ← hp ← lp ← suma ← 3 bandas ← … ← trim, validando cada eslabón por tipo. El canal de A es el que recibe la
  // última fuente de cue (donde se usa, sólo A tiene cue con su deck sonando).
  reg.canalesCue = () => {
    const cs = reg.lista.filter((c, i) => reg.opciones[i] && typeof reg.opciones[i] === 'object' && 'sinkId' in reg.opciones[i]);
    const c = cs.at(-1);
    if (!c) return null;
    const ar = reg.aristas.filter(([s]) => s.context === c && !(s instanceof AudioBufferSourceNode || s instanceof AudioWorkletNode));   // la aguja del scratch (7f) es otra fuente
    const entra = (n) => [...new Set(ar.filter(([, d]) => d === n).map(([s]) => s))];
    const sale = (n) => [...new Set(ar.filter(([s]) => s === n).map(([, d]) => d))];
    const uno = (n) => (n ? entra(n)[0] ?? null : null);
    const es = (n, C, tipo) => (n instanceof C && (!tipo || n.type === tipo) ? n : null);
    const vol = entra(c.destination).find((n) => n instanceof GainNode) ?? null;
    const canal = (fin) => {
      const hp = es(uno(fin), BiquadFilterNode, 'highpass'), lp = hp && es(uno(hp), BiquadFilterNode, 'lowpass'), suma = lp && es(uno(lp), GainNode);
      const bandas = suma ? entra(suma) : [];
      let trim = bandas[0] ?? null;
      for (let i = 0; trim && entra(trim).length && i < 12; i++) trim = uno(trim);
      const porEntrada = (tipo) => bandas.find((b) => uno(b)?.type === tipo && uno(b)?.frequency.value === 2500) ?? null;
      return { fin, hp, lp, suma, trim: trim instanceof GainNode ? trim : null, graves: porEntrada('allpass'), medios: porEntrada('lowpass'), agudos: porEntrada('highpass') };
    };
    const canales = vol ? entra(vol).map(canal) : [];
    const fA = reg.aristas.filter(([s]) => s instanceof AudioBufferSourceNode && s.context === c).at(-1)?.[1] ?? null;
    const A = canales.find((k) => k.trim && k.trim === fA) ?? null, B = A ? canales.find((k) => k !== A) ?? null : null;
    return { c, sale, n: canales.length, canales, A, B };
  };
  // 1a T4b: los 10 parámetros de los canales del CUE, con la forma de leer() (trimA/B, bandasA/B, lp/hp de A, lpB/hpB).
  reg.leerCue = () => {
    const g = reg.canalesCue();
    if (!g?.A?.lp || !g.B?.lp || !g.A.trim || !g.B.trim) return null;
    const { A, B } = g;
    return { t: g.c.currentTime, lp: A.lp.frequency.value, hp: A.hp.frequency.value, lpB: B.lp.frequency.value, hpB: B.hp.frequency.value,
      trimA: A.trim.gain.value, trimB: B.trim.gain.value, bandasA: [A.graves, A.medios, A.agudos].map((b) => b?.gain.value), bandasB: [B.graves, B.medios, B.agudos].map((b) => b?.gain.value) };
  };
  // |H| del canal de cue de un lado, del trim a cueX; `banda` = la que se sustituye por 0 en la cuenta (kill).
  reg.respuestaCue = (lado, frecs, banda = null) => {
    const g = reg.canalesCue();
    const k = g?.[lado];
    if (!k?.trim || !k.fin || !k.hp) return null;
    return componer(g.sale, k.trim, k.fin, frecs, banda && k[banda] ? [[k[banda], 0]] : []);
  };
  const componer = (sale, inicio, fin, frecs, sustituir) => {
    const F = Float32Array.from(frecs), n = F.length;
    const otra = new Map(sustituir.map(([nodo, v]) => [nodo, v]));
    const memo = new Map();
    const H = (x, prof = 0) => {
      if (x === fin) return { re: new Float64Array(n).fill(1), im: new Float64Array(n) };
      if (memo.has(x)) return memo.get(x);
      if (prof > 40) throw new Error('ciclo');
      const suma = { re: new Float64Array(n), im: new Float64Array(n) };
      for (const h of sale(x)) { const r = H(h, prof + 1); for (let i = 0; i < n; i++) { suma.re[i] += r.re[i]; suma.im[i] += r.im[i]; } }
      let out;
      if (x instanceof BiquadFilterNode) {
        const mag = new Float32Array(n), fase = new Float32Array(n);
        x.getFrequencyResponse(F, mag, fase);
        out = { re: new Float64Array(n), im: new Float64Array(n) };
        for (let i = 0; i < n; i++) { const a = mag[i] * Math.cos(fase[i]), b = mag[i] * Math.sin(fase[i]); out.re[i] = a * suma.re[i] - b * suma.im[i]; out.im[i] = a * suma.im[i] + b * suma.re[i]; }
      } else {
        const v = otra.has(x) ? otra.get(x) : x.gain.value;
        out = { re: suma.re.map((y) => y * v), im: suma.im.map((y) => y * v) };
      }
      memo.set(x, out);
      return out;
    };
    const r = H(inicio);
    return Array.from({ length: n }, (_, i) => 10 * Math.log10(r.re[i] * r.re[i] + r.im[i] * r.im[i]));
  };
});
await simularCanales(ctx);   // m0: la función está al final del archivo
// 1a T4b (p3): los COMMITS de React, con el hook de las devtools (el mismo contador que lib-goto): sólo se cuentan, en
// window.__commits. Vale desde la recarga de abajo (React lo busca al cargar).
await ctx.addInitScript(() => {
  if (window.__REACT_DEVTOOLS_GLOBAL_HOOK__) return;
  window.__commits = 0;
  // Que componentes cambiaron de estado en un commit (para decir QUIEN fue cuando uno sobra): window.__quien = [] lo enciende.
  window.__cambio = (f) => { const n = []; const ve = (x) => { for (; x; x = x.sibling) { let a = x.memoizedState, b = x.alternate?.memoizedState; if (typeof x.type === 'function' && x.alternate) for (; a && b; a = a.next, b = b.next) if (a.queue && a.memoizedState !== b.memoizedState) { n.push(x.type.name); break; } ve(x.child); } }; try { ve(f.child); } catch (e) { n.push(String(e)); } return [Math.round(performance.now()), ...n].join(' '); };
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = { supportsFiber: true, renderers: new Map(), inject() { return 1; },
    onCommitFiberRoot(_, raiz) { window.__commits++; if (window.__quien) window.__quien.push(window.__cambio(raiz.current)); }, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, checkDCE() {} };
});
// Web MIDI FALSO (sub-paso d): navigator.requestMIDIAccess y navigator.permissions.query({ name: 'midi' })
// con dos entradas, «Teclado MIDI» y «DDJ-400»; el test dispara los mensajes del DDJ-400 con
// window.__fm.enviar. Cuenta los oyentes REALES de cada entrada y del acceso (Set de funciones). Siempre
// devuelve EL MISMO acceso y las mismas entradas: un oyente que no se quitó al desmontar se acumula y se ve.
// Configuración por página en sessionStorage '__fmCfg': { soporte: false } quita Web MIDI;
// { permiso: 'denied' | 'granted' } fija el permiso inicial (por defecto 'prompt').
await ctx.addInitScript(() => {
  if (window.__fm) return;
  let cfg = {};
  try { cfg = JSON.parse(sessionStorage.getItem('__fmCfg') || '{}') || {}; } catch { cfg = {}; }
  const fm = { pedidos: [], permiso: cfg.permiso ?? 'prompt', enviados: 0 };
  window.__fm = fm;
  if (cfg.soporte === false) {
    Object.defineProperty(navigator, 'requestMIDIAccess', { configurable: true, value: undefined });
    return;
  }
  const crearPuerto = (id, name) => {
    const t = new EventTarget();
    const oy = new Set();
    const p = {
      id, name, manufacturer: 'Pioneer DJ', type: 'input', state: 'connected', connection: 'closed', onmidimessage: null,
      addEventListener(tipo, fn, o) { if (tipo === 'midimessage') oy.add(fn); t.addEventListener(tipo, fn, o); },
      removeEventListener(tipo, fn, o) { if (tipo === 'midimessage') oy.delete(fn); t.removeEventListener(tipo, fn, o); },
      open() { p.connection = 'open'; return Promise.resolve(p); },
      close() { p.connection = 'closed'; return Promise.resolve(p); },
      get oyentes() { return oy.size; },
      enviar(bytes) {
        if (p.state !== 'connected') return;
        const ev = new Event('midimessage');   // su timeStamp es el instante de creación, como el de un MIDIMessageEvent
        Object.defineProperty(ev, 'data', { value: Uint8Array.from(bytes) });
        fm.enviados++;
        t.dispatchEvent(ev);
      },
    };
    return p;
  };
  const otro = crearPuerto('in-otro', 'Teclado MIDI');
  const ddj = crearPuerto('in-ddj', 'DDJ-400');
  const oyEstado = new Set();
  const acceso = {
    inputs: new Map([[otro.id, otro], [ddj.id, ddj]]), outputs: new Map(), sysexEnabled: false, onstatechange: null,
    addEventListener(tipo, fn) { if (tipo === 'statechange') oyEstado.add(fn); },
    removeEventListener(tipo, fn) { if (tipo === 'statechange') oyEstado.delete(fn); },
  };
  const cambio = (port) => { for (const fn of [...oyEstado]) fn({ port }); };
  fm.oyentes = () => ({ ddj: ddj.oyentes, otro: otro.oyentes, estado: oyEstado.size });
  fm.desconectar = () => { ddj.state = 'disconnected'; cambio(ddj); };
  fm.reconectar = () => { ddj.state = 'connected'; cambio(ddj); };
  fm.modelo = (name) => { fm.desconectar(); ddj.name = name; fm.reconectar(); };
  fm.enviar = (lista) => { for (const b of lista) ddj.enviar(b); };
  // Cada mensaje en SU tarea (como llegan del driver), todos programados de una vez.
  fm.enviarEnTareas = (lista) => new Promise((res) => { let k = 0; for (const b of lista) setTimeout(() => { ddj.enviar(b); if (++k === lista.length) res(); }, 0); });
  Object.defineProperty(navigator, 'requestMIDIAccess', {
    configurable: true,
    value: (op) => {
      fm.pedidos.push(op ?? null);
      if (fm.permiso === 'denied') return Promise.reject(new DOMException('Permiso denegado', 'NotAllowedError'));
      fm.permiso = 'granted';
      return Promise.resolve(acceso);
    },
  });
  if (navigator.permissions) {
    const q0 = navigator.permissions.query.bind(navigator.permissions);
    Object.defineProperty(navigator.permissions, 'query', { configurable: true, value: (d) => (d?.name === 'midi' ? Promise.resolve({ state: fm.permiso, onchange: null }) : q0(d)) });
  }
});
// mediaDevices FALSO (sub-paso e3a, el selector de audífonos): el runner no tiene salidas con nombre. Sólo el
// permiso de micrófono destapa los nombres (como en Edge): sin él, enumerateDevices da una entrada por tipo,
// sin id ni nombre. Salidas: los alias 'default' y 'communications', la Sound Blaster (mismo groupId que
// 'default' = la del master), unos audífonos Elgato, DOS «Headphones» con el mismo nombre y la DDJ-400 con el
// groupId de 'default' también (master y audífonos en la misma salida: con '3-4' no se confirma nada).
// getUserMedia cuenta sus llamadas y da una pista que cuenta sus stop(); devicechange con __fd.quitar(id) /
// __fd.poner(id); oyentes de devicechange contados. permissions.query({ name: 'microphone' }) da __fd.permiso.
// Configuración por página en sessionStorage '__fdCfg': { permiso: 'prompt' | 'granted' | 'denied' } (por
// defecto 'prompt'), { gum: '<name>' } hace rechazar getUserMedia, { nombres: false } = sin nombres aun con permiso.
await ctx.addInitScript(() => {
  if (window.__fd) return;
  let cfg = {};
  try { cfg = JSON.parse(sessionStorage.getItem('__fdCfg') || '{}') || {}; } catch { cfg = {}; }
  const fd = { gum: [], pistas: [], enumeraciones: 0, permiso: cfg.permiso ?? 'prompt' };
  window.__fd = fd;
  const LISTA = [
    { kind: 'audioinput', deviceId: 'default', label: 'Predeterminado - Micrófono (Elgato Wave:XLR)', groupId: 'g-wave' },
    { kind: 'audioinput', deviceId: 'mic-0001', label: 'Micrófono (Elgato Wave:XLR)', groupId: 'g-wave' },
    { kind: 'audiooutput', deviceId: 'default', label: 'Predeterminado - Altavoces (Sound Blaster AE-7)', groupId: 'g-sb' },
    { kind: 'audiooutput', deviceId: 'communications', label: 'Comunicaciones - Headphones (Elgato Wave:XLR)', groupId: 'g-wave' },
    { kind: 'audiooutput', deviceId: 'sb-0001', label: 'Altavoces (Sound Blaster AE-7)', groupId: 'g-sb' },
    { kind: 'audiooutput', deviceId: 'wave-0001', label: 'Headphones (Elgato Wave:XLR)', groupId: 'g-wave' },
    { kind: 'audiooutput', deviceId: 'hp-0001', label: 'Headphones', groupId: 'g-hp1' },
    { kind: 'audiooutput', deviceId: 'hp-0002', label: 'Headphones', groupId: 'g-hp2' },
    { kind: 'audiooutput', deviceId: 'ddj-0001', label: 'Línea (2- DDJ-400)', groupId: 'g-sb' },
  ];
  const quitados = new Set(Array.isArray(cfg.quitados) ? cfg.quitados : []);   // e4a: { quitados: [id] } = desenchufadas al cargar
  const nuevosIds = new Map();   // e4a: __fd.cambiarId(id, nuevo) → la salida se enumera con OTRO id (mismo nombre)
  const t = new EventTarget();
  const oy = new Set();
  const medios = {
    getUserMedia(c) {
      fd.gum.push(JSON.parse(JSON.stringify(c ?? null)));
      const g = cfg.gum ?? 'ok';
      if (g !== 'ok') { if (g === 'NotAllowedError') fd.permiso = 'denied'; return Promise.reject(new DOMException('getUserMedia falso', g)); }
      fd.permiso = 'granted';
      const pista = { stops: 0, stop() { this.stops++; } };
      fd.pistas.push(pista);
      return Promise.resolve({ getTracks: () => [pista] });
    },
    enumerateDevices() {
      fd.enumeraciones++;
      const conNombres = fd.permiso === 'granted' && cfg.nombres !== false;
      return Promise.resolve(conNombres ? LISTA.filter((d) => !quitados.has(d.deviceId)).map((d) => ({ ...d, deviceId: nuevosIds.get(d.deviceId) ?? d.deviceId }))
        : [{ kind: 'audioinput', deviceId: '', label: '', groupId: '' }, { kind: 'audiooutput', deviceId: '', label: '', groupId: '' }]);
    },
    addEventListener(tipo, fn, o) { if (tipo === 'devicechange') oy.add(fn); t.addEventListener(tipo, fn, o); },
    removeEventListener(tipo, fn, o) { if (tipo === 'devicechange') oy.delete(fn); t.removeEventListener(tipo, fn, o); },
  };
  fd.oyentes = () => oy.size;
  fd.quitar = (id) => { quitados.add(id); t.dispatchEvent(new Event('devicechange')); };
  fd.poner = (id) => { quitados.delete(id); t.dispatchEvent(new Event('devicechange')); };
  fd.cambiarId = (id, nuevo) => { nuevosIds.set(id, nuevo); };   // sin devicechange: lo dispara el próximo poner/quitar
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: medios });
  if (navigator.permissions) {
    const q0 = navigator.permissions.query.bind(navigator.permissions);   // ya envuelto por el MIDI falso
    Object.defineProperty(navigator.permissions, 'query', { configurable: true, value: (d) => (d?.name === 'microphone' ? Promise.resolve({ state: fd.permiso, onchange: null }) : q0(d)) });
  }
});
// localStorage BLOQUEADO sólo para la clave del cue (sub-paso e4a, cr9): con sessionStorage '__lsCfg' = { bloquear: true },
// getItem('djCue') lanza SecurityError y setItem('djCue') lanza QuotaExceededError; el resto de las claves (el token de
// la sesión) sigue igual, si no la página ni entra. window.__ls cuenta los intentos. Que el GETTER de window.localStorage
// lance se prueba sólo en dj-unit (con el token ahí, la app no arrancaría).
await ctx.addInitScript(() => {
  if (window.__ls) return;
  let cfg = {};
  try { cfg = JSON.parse(sessionStorage.getItem('__lsCfg') || '{}') || {}; } catch { cfg = {}; }
  const ls = { lecturas: 0, escrituras: 0 };
  window.__ls = ls;
  if (!cfg.bloquear) return;
  const S = Storage.prototype, get0 = S.getItem, set0 = S.setItem;
  S.getItem = function (k, ...r) { if (this === window.localStorage && k === 'djCue') { ls.lecturas++; throw new DOMException('bloqueado', 'SecurityError'); } return get0.call(this, k, ...r); };
  S.setItem = function (k, ...r) { if (this === window.localStorage && k === 'djCue') { ls.escrituras++; throw new DOMException('lleno', 'QuotaExceededError'); } return set0.call(this, k, ...r); };
});
// f1: los handlers de MediaSession que registra PlayerContext, para dispararlos como lo haría una tecla multimedia.
await ctx.addInitScript(() => {
  const ms = navigator.mediaSession;
  if (window.__ms || !ms?.setActionHandler) return;
  window.__ms = {};
  const set0 = ms.setActionHandler.bind(ms);
  ms.setActionHandler = (a, h) => { window.__ms[a] = h; return set0(a, h); };
});
await p.reload(); await p.waitForSelector('.player-bar', { timeout: 15000 }).catch(() => {}); await sleep(500);
// Pedidos a /stream/ de audio (no video): URL y cabecera Authorization.
const streams = [];
p.on('request', (r) => { const u = new URL(r.url()); if (u.pathname.startsWith('/stream/') && !u.pathname.startsWith('/stream/video/')) streams.push({ path: u.pathname, query: u.search, auth: r.headers().authorization ?? null }); });
const ac = () => p.evaluate(() => ({ creados: window.__ac?.creados ?? null, vivos: window.__ac?.vivos() ?? null, maxVivos: window.__ac?.maxVivos ?? null, estados: window.__ac?.lista.map((c) => c.state) ?? [] }));

// Contadores en la página. Se vuelve a llamar después de cada recarga (F5 borra la página).
const instrumentar = () => p.evaluate(() => {
  if (window.__djInstr) return;
  window.__djInstr = true;
  const M = HTMLMediaElement.prototype; const play0 = M.play; const pause0 = M.pause;
  window.__plays = 0; window.__pausas = 0;
  M.play = function (...a) { if (!(this instanceof HTMLVideoElement)) { window.__plays++; window.__el = this; } return play0.apply(this, a); };
  M.pause = function (...a) { if (!(this instanceof HTMLVideoElement)) window.__pausas++; return pause0.apply(this, a); };
  // history.back()/go() llamados DURANTE un popstate (window.event es el evento que se está despachando).
  window.__navEnPop = []; window.__navLlamadas = 0;
  for (const k of ['back', 'go']) {
    const f = history[k].bind(history);
    history[k] = (...a) => { window.__navLlamadas++; if (window.event?.type === 'popstate') window.__navEnPop.push(k); return f(...a); };
  }
});
const estado = () => p.evaluate(() => {
  const v = window.__player?.(); const el = window.__el;
  const barra = document.querySelector('.player-bar');
  const visible = (sel) => { const e = document.querySelector(sel); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0; };
  return {
    ruta: location.pathname,
    isPlaying: v?.isPlaying ?? null,
    paused: el ? el.paused : null,
    t: el ? Math.round(el.currentTime * 100) / 100 : null,
    cola: v ? v.queue.map((x) => x.id).join(',') : null,
    shuffle: v?.shuffle ?? null,
    plays: window.__plays, pausas: window.__pausas,
    barra: barra ? getComputedStyle(barra).display : 'sin-barra',
    titulo: document.querySelector('.dj-page h1')?.textContent ?? null,
    soloEscritorio: visible('.dj-solo-escritorio'),
    avisoRadio: document.querySelector('.dj-aviso-radio')?.textContent ?? null,
    avisoNormal: document.querySelector('.dj-nota-normal')?.textContent ?? null,
    colaAbierta: !!document.querySelector('.layout > .queue-panel'),
    activo: document.querySelector('.sidebar-nav button.active')?.textContent.trim() ?? null,
    toasts: [...document.querySelectorAll('.toast-text')].map((e) => e.textContent),
    fullscreen: !!document.fullscreenElement,
  };
});
const irA = async (nombre) => { await p.locator('.sidebar-nav button', { hasText: new RegExp(`^${nombre}$`) }).click(); await sleep(600); };
const tecla = async (k) => { await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press(k); await sleep(250); };
// p0: ¿cuáles de estos .js traen el código del DJ? La marca es requestMIDIAccess, que en music-client/src sólo usa
// djrev/motor/midi.js. jsCargados: los .js de /assets/ que la página ya cargó (los <script> y la línea de tiempo de recursos).
const MARCA_DJ = 'requestMIDIAccess';
const conCodigoDj = (rutas) => p.evaluate(async ([rutas, marca]) => {
  const out = {};
  for (const r of rutas) out[r] = (await (await fetch(r)).text()).includes(marca);
  return out;
}, [rutas, MARCA_DJ]);
const jsCargados = () => p.evaluate(() => [...new Set([...document.scripts].map((s) => s.src).concat(performance.getEntriesByType('resource').map((e) => e.name))
  .map((u) => { try { return new URL(u).pathname; } catch { return ''; } })
  .filter((x) => x.startsWith('/assets/') && x.endsWith('.js')))]);

if (soloBloque('principal')) try {   // A1: DJ_SOLO, ver el final
  await instrumentar();
  const pistas = await p.evaluate(async () => {
    const r = await fetch('/api/tracks', { headers: { Authorization: 'Bearer ' + localStorage.getItem('token') } });
    const l = await r.json(); return (Array.isArray(l) ? l : (l.tracks ?? [])).slice(0, 3);
  });
  if (pistas.length < 2) throw new Error(`la base tiene ${pistas.length} pistas`);

  // ── p0: el Modo DJ va en su propio chunk ──
  // p0_1: sin abrir /dj, ninguno de los .js que cargó la página trae el código del DJ (y hay al menos uno: la entrada).
  const cargados0 = await jsCargados();
  const antes0 = [...new Set([...cargados0, ...jsPedidos])];
  const marca0 = await conCodigoDj(antes0);
  ok('p0_1_sin_abrir_dj_no_se_descarga_el_dj', cargados0.length >= 1 && Object.values(marca0).every((v) => v === false), { js: marca0 });

  // ── d1: entrar a /dj con música sonando ──
  await p.evaluate((pistas) => window.__player().play(pistas, 0), pistas);
  const sonando = await esperar(async () => { const s = await estado(); return s.isPlaying && s.paused === false && s.t > 0.3 ? s : null; });
  ok('d1_0_antes_suena', !!sonando, { antes: sonando ?? await estado() });
  const pausasAntes = (await estado()).pausas;
  // p0 (registro): ms desde el clic en «Modo DJ» hasta que está la página real (.dj-page) y hasta la pausa del reproductor
  // normal. Es la ventana en la que, la primera vez, la música sigue sonando con la barra ya oculta (llega el chunk).
  await p.evaluate(() => {
    const r = { pagina: null, pausa: null }; window.__p0 = r; const t0 = performance.now();
    const mo = new MutationObserver(() => { if (r.pagina == null && document.querySelector('.dj-page')) r.pagina = Math.round(performance.now() - t0); });
    mo.observe(document.body, { childList: true, subtree: true });
    const el = window.__el;
    if (el) el.addEventListener('pause', () => { if (r.pausa == null) r.pausa = Math.round(performance.now() - t0); }, { once: true });
  });
  await irA('Modo DJ');
  await esperar(() => p.evaluate(() => window.__p0?.pagina != null && window.__p0?.pausa != null), 3000);
  REG.p0_ms_primera_entrada = await p.evaluate(() => window.__p0);
  const enDj = await esperar(async () => { const s = await estado(); return s.ruta === '/dj' && s.isPlaying === false ? s : null; }, 3000) ?? await estado();
  ok('d1_1_ruta_dj_con_titulo', enDj.ruta === '/dj' && enDj.titulo === 'Modo DJ' && enDj.activo === 'Modo DJ', enDj);
  ok('d1_2_pausa_isPlaying_false', enDj.isPlaying === false && enDj.paused === true && enDj.pausas > pausasAntes, { isPlaying: enDj.isPlaying, paused: enDj.paused, pausas: enDj.pausas - pausasAntes });
  ok('d1_3_barra_oculta', enDj.barra === 'none', { barra: enDj.barra });
  ok('d1_4_sin_aviso_escritorio_a_1280', enDj.soloEscritorio === false && enDj.avisoRadio === null, { soloEscritorio: enDj.soloEscritorio, avisoRadio: enDj.avisoRadio });

  // ── d2: teclas tapadas dentro de /dj ──
  const base = await estado();
  const porTecla = {};
  for (const k of ['Space', 'ArrowRight', 'ArrowLeft', 'KeyM', 'KeyF']) {
    const a = await estado(); await tecla(k); await sleep(k === 'KeyM' ? 900 : 0); const d = await estado();
    porTecla[k] = { plays: d.plays - a.plays, t: [a.t, d.t], cola: a.cola === d.cola, shuffle: [a.shuffle, d.shuffle], isPlaying: d.isPlaying, fullscreen: d.fullscreen };
  }
  ok('d2_1_espacio_no_llama_play', porTecla.Space.plays === 0 && porTecla.Space.isPlaying === false, porTecla.Space);
  ok('d2_2_flecha_derecha_no_llama_play_ni_mueve', porTecla.ArrowRight.plays === 0 && porTecla.ArrowRight.t[0] === porTecla.ArrowRight.t[1], porTecla.ArrowRight);
  ok('d2_3_flecha_izquierda_no_llama_play_ni_mueve', porTecla.ArrowLeft.plays === 0 && porTecla.ArrowLeft.t[0] === porTecla.ArrowLeft.t[1], porTecla.ArrowLeft);
  ok('d2_4_m_no_llama_play_ni_cambia_la_cola', porTecla.KeyM.plays === 0 && porTecla.KeyM.cola && porTecla.KeyM.shuffle[0] === porTecla.KeyM.shuffle[1], porTecla.KeyM);
  ok('d2_5_f_no_llama_play_ni_pantalla_completa', porTecla.KeyF.plays === 0 && porTecla.KeyF.fullscreen === false, porTecla.KeyF);
  const tras = await estado();
  ok('d2_6_sigue_en_pausa_en_dj', tras.isPlaying === false && tras.paused === true && tras.ruta === '/dj' && tras.cola === base.cola, { isPlaying: tras.isPlaying, ruta: tras.ruta });

  // ── d3: salir de /dj no reanuda; control negativo de Espacio fuera de /dj ──
  await irA('Biblioteca');
  const fuera = await estado();
  const toast = await esperar(async () => (await estado()).toasts.includes('Reanuda con play'), 1500);
  ok('d3_1_salir_no_reanuda', fuera.ruta === '/' && fuera.isPlaying === false && fuera.paused === true, { ruta: fuera.ruta, isPlaying: fuera.isPlaying });
  ok('d3_2_vuelve_la_barra', fuera.barra !== 'none', { barra: fuera.barra });
  ok('d3_3_aviso_reanuda_con_play', !!toast, { toasts: (await estado()).toasts });
  const c0 = await estado(); await tecla('Space');
  const c1 = await esperar(async () => { const s = await estado(); return s.isPlaying ? s : null; }, 2000) ?? await estado();
  ok('d3_4_control_espacio_fuera_de_dj_si_suena', c1.plays - c0.plays >= 1 && c1.isPlaying === true, { plays: c1.plays - c0.plays, isPlaying: c1.isPlaying });
  await p.evaluate(() => window.__player().pause());
  await sleep(300);

  // ── f1: el reproductor normal no suena encima del Modo DJ (sin radio) ──
  const AVISO_F1 = 'El Modo DJ está abierto: el reproductor normal no suena aquí.';
  const togglarCola = () => p.evaluate(() => document.querySelector('.player-bar .queue-btn')?.click());   // también oculto
  await p.locator('.player-bar .queue-btn').click();
  const g0 = await esperar(async () => { const s = await estado(); return s.colaAbierta ? s : null; }, 2000) ?? await estado();
  await irA('Modo DJ');
  const g1 = await estado();
  ok('f1_1_entrar_con_la_cola_abierta_la_cierra', g0.colaAbierta === true && g1.ruta === '/dj' && g1.colaAbierta === false && g1.avisoNormal === null, { antes: g0.colaAbierta, despues: g1.colaAbierta, aviso: g1.avisoNormal });
  if (!g1.colaAbierta) { await togglarCola(); await sleep(500); }
  const g2 = await estado();
  const fila = p.locator('.layout > .queue-panel .queue-row').nth(1);
  const cajaFila = await fila.boundingBox().catch(() => null);
  if (cajaFila) await p.mouse.click(Math.round(cajaFila.x + 40), Math.round(cajaFila.y + cajaFila.height / 2));
  await sleep(700);
  const g3 = await estado();
  ok('f1_2_cola_en_dj_tocar_fila_no_suena_y_avisa', g2.colaAbierta === true && !!cajaFila && g3.plays - g2.plays >= 1 && g3.pausas - g2.pausas >= 1
    && g3.isPlaying === false && g3.paused === true && g3.t <= 0.05 && g3.ruta === '/dj' && g3.avisoNormal === AVISO_F1,
    { t: g3.t, cola: g2.colaAbierta, plays: g3.plays - g2.plays, pausas: g3.pausas - g2.pausas, isPlaying: g3.isPlaying, paused: g3.paused, aviso: g3.avisoNormal });
  if (g3.colaAbierta) { await togglarCola(); await sleep(400); }
  const g4 = await estado();
  await p.evaluate(() => window.__ms?.play?.());
  await sleep(700);
  const g5 = await estado();
  ok('f1_3_tecla_multimedia_play_no_suena_y_avisa', g4.isPlaying === false && g5.plays - g4.plays >= 1 && g5.pausas - g4.pausas >= 1
    && g5.isPlaying === false && g5.paused === true && g5.t - g4.t <= 0.05 && g5.ruta === '/dj' && g5.avisoNormal === AVISO_F1,
    { t: [g4.t, g5.t], plays: g5.plays - g4.plays, pausas: g5.pausas - g4.pausas, isPlaying: g5.isPlaying, paused: g5.paused, aviso: g5.avisoNormal });
  await irA('Biblioteca');
  const g6 = await estado();
  await p.evaluate(() => window.__ms?.play?.());
  await esperar(async () => (await estado()).isPlaying, 2000);
  await sleep(700);   // y que SIGA sonando: un freno colgado lo pausaría en cuanto isPlaying pasa a true
  const g7 = await estado();
  ok('f1_4_fuera_de_dj_play_funciona', g6.ruta === '/' && g7.plays - g6.plays >= 1 && g7.pausas === g6.pausas && g7.isPlaying === true && g7.paused === false && g7.t > g6.t,
    { plays: g7.plays - g6.plays, pausas: g7.pausas - g6.pausas, isPlaying: g7.isPlaying, t: [g6.t, g7.t] });
  await p.evaluate(() => window.__player().pause());
  await sleep(300);

  // p0_2: tras entrar dos veces a /dj (d1 y f1) el código del DJ se pidió UNA vez, en un .js que no estaba entre los del arranque.
  const marcaDj = await conCodigoDj([...new Set(jsPedidos)]);
  const conDj = jsPedidos.filter((r) => marcaDj[r]);
  ok('p0_2_al_abrir_dj_se_descarga_una_vez', conDj.length === 1 && !antes0.includes(conDj[0]), { pedidos: [...jsPedidos], conDj });

  // ── d4: F5 en /dj, atrás y adelante; nada de history.back()/go() dentro de popstate ──
  await irA('Modo DJ');
  await p.reload(); await p.waitForSelector('.dj-page', { timeout: 15000 }).catch(() => {}); await sleep(500);
  await instrumentar();
  const f5 = await estado();
  ok('d4_1_f5_restaura_dj', f5.ruta === '/dj' && f5.titulo === 'Modo DJ' && f5.activo === 'Modo DJ', { ruta: f5.ruta, titulo: f5.titulo, activo: f5.activo });
  await p.goBack(); await sleep(700);
  const atras = await estado();
  ok('d4_2_atras_vuelve_a_la_biblioteca', atras.ruta === '/' && atras.activo === 'Biblioteca' && atras.titulo === null, { ruta: atras.ruta, activo: atras.activo });
  await p.goForward(); await sleep(700);
  const adelante = await estado();
  ok('d4_3_adelante_vuelve_a_dj', adelante.ruta === '/dj' && adelante.titulo === 'Modo DJ', { ruta: adelante.ruta, titulo: adelante.titulo });
  await irA('Ajustes'); await p.goBack(); await sleep(700);
  const atras2 = await estado();
  ok('d4_4_atras_desde_otra_vista_a_dj', atras2.ruta === '/dj' && atras2.titulo === 'Modo DJ', { ruta: atras2.ruta });
  const nav = await p.evaluate(() => ({ enPop: window.__navEnPop, llamadas: window.__navLlamadas }));
  ok('d4_5_sin_back_ni_go_dentro_de_popstate', nav.enPop.length === 0, nav);

  // ── d5: aviso «solo escritorio» por debajo de 900 px ──
  await p.setViewportSize({ width: 800, height: 800 }); await sleep(300);
  const angosto = await estado();
  ok('d5_1_aviso_solo_escritorio_a_800', angosto.soloEscritorio === true
    && await p.locator('.dj-solo-escritorio').textContent() === 'El Modo DJ es solo para escritorio', { soloEscritorio: angosto.soloEscritorio });
  await p.setViewportSize({ width: 1280, height: 800 }); await sleep(300);

  // ── m: el motor (sub-paso b). La página está en /dj, sin radio ──
  // Tolerancia de posición: TOL_S = 0,15 s por cada ~1 s medido. La sonda de Chromium sin ventana (ver
  // el reporte del sub-paso b) midió 0,97 s de reloj de audio por 1,01 s de pared: ~0,04 s de diferencia
  // en el arranque. A eso se suma que la barra se escribe en requestAnimationFrame (≤ 1 frame, 17 ms) en
  // las DOS lecturas. 0,15 s es ~3,5 veces lo medido y sigue siendo 7 veces menor que lo que avanza.
  const TOL_S = 0.15;
  const todas = await p.evaluate(async () => {
    const r = await fetch('/api/tracks?limit=100000', { headers: { Authorization: 'Bearer ' + localStorage.getItem('token') } });
    const l = await r.json(); return Array.isArray(l) ? l : (l.tracks ?? []);
  });
  // «normales»: ≤ 500 s y < 88,2 kHz → sin aviso de 96 kHz ni de memoria.
  // «pesada»: la más larga ≤ 900 s y < 88,2 kHz → con el contexto a 44 100 Hz queda bajo 400 MB: sin aviso.
  //   (Con el contexto a 96 kHz nativo, como antes de fijar la tasa, pasaba de 400 MB y avisaba.)
  const normales = todas.filter((t) => t.duration > 0 && t.duration <= 500 && !(t.sample_rate >= 88200));
  const larga = todas.find((t) => t.duration > 900);
  const hires = todas.find((t) => t.sample_rate >= 88200 && t.duration > 0 && t.duration <= 500);
  const pesada = todas.filter((t) => t.duration > 500 && t.duration <= 900 && !(t.sample_rate >= 88200)).sort((a, b) => b.duration - a.duration)[0];
  if (normales.length < 3 || !larga || !hires || !pesada) throw new Error(`faltan pistas de prueba: normales=${normales.length} larga=${!!larga} hires=${!!hires} pesada=${!!pesada}`);
  const [n1, n2, n3] = normales;
  const sel = (lado, s) => `.dj-deck[data-lado="${lado}"] ${s}`;
  const aud = (lado) => `.dj-mezcla .dj-audifonos[data-lado="${lado}"]`;   // 3a-1: el botón de audífonos, bajo su tira
  const deck = (lado) => p.evaluate(({ lado }) => {
    const d = document.querySelector(`.dj-deck[data-lado="${lado}"]`);
    if (!d) return null;
    return {
      estado: d.dataset.estado,
      titulo: d.querySelector('.dj-deck-titulo')?.textContent ?? null,
      duracionTxt: d.querySelector('.dj-deck-duracion')?.textContent ?? null,
      pos: Number(d.querySelector('.dj-deck-seek')?.value),
      aviso: d.querySelector('.dj-deck-aviso p')?.textContent ?? null,
      confirmar: !!d.querySelector('.dj-confirmar'),
      registro: d.dataset.bytes === undefined ? null : Object.fromEntries(['bytes', 'msBajada', 'msDecodificacion', 'duracion', 'sampleRate', 'canales', 'memoria'].map((k) => [k, d.dataset[k]])),
    };
  }, { lado });
  const cargarEn = async (lado, pista) => {
    await p.locator('.dj-buscar').fill(pista.title); await sleep(350);
    await p.locator(`.dj-fila[data-id="${pista.id}"] .dj-cargar-${lado.toLowerCase()}`).click();
  };
  const esperarDeck = (lado, cond, ms = 8000) => esperar(async () => { const d = await deck(lado); return d && cond(d) ? d : null; }, ms);
  // Avance de la posición en ~1 s, medido DENTRO de la página (pared con performance.now).
  const avance = (lado) => p.evaluate(async ({ lado }) => {
    const r = document.querySelector(`.dj-deck[data-lado="${lado}"] .dj-deck-seek`);
    // Dos frames antes de la 1.ª lectura: la barra la escribe el requestAnimationFrame de la página; leída
    // en el mismo frame del clic, todavía muestra el valor del frame anterior (medido: en m4 la 1.ª
    // corrida leyó 1,04 y luego 1,0507 tras pausar, 10,7 ms, menos de un frame).
    await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    const p0 = Number(r.value), w0 = performance.now();
    await new Promise((res) => setTimeout(res, 1000));
    return { p0, p1: Number(r.value), pared: (performance.now() - w0) / 1000 };
  }, { lado });
  const fijar = (lado, v) => p.evaluate(({ lado, v }) => {
    const el = document.querySelector(`.dj-deck[data-lado="${lado}"] .dj-deck-seek`);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(v));
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, { lado, v });
  // 3a-2: el CUE de transporte de cada deck. Apretarlo con el RATÓN real (down, dos cuadros; up, dos cuadros).
  const cueT = (lado) => sel(lado, '.dj-cue-transporte');
  const cueApretar = async (lado) => {
    await p.locator(cueT(lado)).scrollIntoViewIfNeeded();   // el raton va por coordenadas: sin esto cae fuera si la pagina quedo desplazada
    const b = await p.locator(cueT(lado)).boundingBox();
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await sleep(60);
  };
  const cueSoltar = async () => { await p.mouse.up(); await sleep(60); };
  const apretadoCue = (lado) => p.evaluate((s) => document.querySelector(s)?.dataset.apretado ?? null, cueT(lado));
  const cerca = (a, b) => typeof a === 'number' && Math.abs(a - b) < 0.01;
  // El deck DESPUÉS de dos cuadros: la barra de posición la escribe el rAF de la consola, no el render de React.
  const leerTras = async (lado) => { await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); return deck(lado); };

  // ── Mezcla (sub-paso c): helpers ──
  // Los valores esperados se calculan ACÁ, con la fórmula escrita aparte (no importando mezcla.js): si la
  // curva del código se rompe, el test no se rompe con ella.
  const LADOS_X = ['A', 'B'];
  // 1a T4b: el slider «Filtro» único ya no está: cada canal tiene su perilla de Filtro (ver las perillas, abajo).
  const MZ = { 'vol-a': '.dj-vol-a input', 'vol-b': '.dj-vol-b input', xf: '.dj-crossfader input' };
  // 1a T2: el CFX de cada canal con la tasa del contexto (44 100): lowpass de Nyquist (22 050) a 60 Hz, highpass de 2 a
  // 12 000 Hz (arranca en su reposo: continuo); al centro el lowpass en bypass (22 050) y el highpass en reposo a 2 Hz (HP0; en 0 volver al centro daba
  // clic). El centro se exige EXACTO (1e-6 Hz): tras asentar, Chromium deja el AudioParam justo en su objetivo (medido en
  // tiempo real, 3/3: a los ~0,11 s de reloj de audio).
  const NQ = 22050, HP0 = 2;
  const lpEsperada = (f) => (f < -0.04 ? NQ * Math.pow(60 / NQ, Math.min(1, (-f / 2 - 0.02) / 0.48)) : NQ);
  // 1a T5: el paso alto recorre d^0,5 (EXPONENTE_PASO_ALTO de canal.js, fijado a oído); el paso bajo sigue con d lineal.
  const hpEsperada = (f) => (f > 0.04 ? HP0 * Math.pow(12000 / HP0, Math.pow(Math.min(1, (f / 2 - 0.02) / 0.48), 0.5)) : HP0);
  const cercaAbs = (a, b, tol = 1e-3) => typeof a === 'number' && Math.abs(a - b) <= tol;
  const cercaRel = (a, b, tol = 1e-3) => typeof a === 'number' && Math.abs(a - b) <= tol * Math.abs(b);
  const cercaHz = (a, b) => (b === HP0 || b === NQ ? cercaAbs(a, b, 1e-6) : cercaRel(a, b));
  const moverMezcla = (cual, v) => p.evaluate(({ s, v }) => {
    const el = document.querySelector(s);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(v));
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, { s: MZ[cual], v });
  const valoresUi = () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.dj-control')].map((c) => [c.classList[1], Number(c.querySelector('.dj-control-valor')?.dataset.valor)])));
  // Espera ≥ 0,3 s de reloj de AUDIO (currentTime) después del último cambio (era 0,12 s = 12·TAU; 1a T2: el bypass se
  // exige exacto, y Chromium lo deja exacto a los ~0,11 s, así que hace falta margen). Después lee los AudioParam reales.
  const asentarYLeer = () => p.evaluate(async () => {
    const c = window.__ac.master();
    const t0 = c.currentTime, w0 = performance.now();
    while (c.currentTime < t0 + 0.3 && performance.now() - w0 < 3000) await new Promise((r) => setTimeout(r, 20));
    return { ...window.__ac.leer(), espera: c.currentTime - t0 };
  });
  const contadores = () => p.evaluate(() => ({ escrituras: window.__ac.escrituras, rampas: window.__ac.rampas, tipos: window.__ac.tipos }));
  // ── 1a T4b: las 10 perillas de las tiras de canal (role="slider", 0..1, centro 0,5) ──
  // fijarPerilla las mueve por TECLADO con el foco en la perilla (Inicio, RePág ×n, ↑ ×n): el camino del usuario y el valor
  // exacto. perillasUi: por aria-label («Graves B»), aria-valuenow, aria-valuetext y el giro de la marca.
  const TIPOS_P = ['trim', 'agudos', 'medios', 'graves', 'filtro'];
  const pintado = () => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));   // dos cuadros
  const perilla = (lado, tipo) => `.dj-tira-${lado.toLowerCase()} .dj-perilla-${tipo} [role="slider"]`;
  const fijarPerilla = async (lado, tipo, v) => {
    await p.locator(perilla(lado, tipo)).focus();
    await p.keyboard.press('Home');
    const g = Math.floor(v * 10 + 1e-9), f = Math.round((v - g / 10) * 100);
    for (let i = 0; i < g; i++) await p.keyboard.press('PageUp');
    for (let i = 0; i < f; i++) await p.keyboard.press('ArrowUp');
    await p.evaluate(() => document.activeElement?.blur());
  };
  const perillasUi = () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.dj-perilla [role="slider"]')].map((d) => [d.getAttribute('aria-label'),
    { v: Number(d.getAttribute('aria-valuenow')), t: d.getAttribute('aria-valuetext'), marca: d.hasAttribute('data-sin-sync'), giro: Number(/rotate\((-?[\d.e+-]+)deg\)/.exec(d.querySelector('.dj-perilla-marca')?.style.transform ?? '')?.[1] ?? NaN) }])));
  // Las curvas esperadas, escritas ACÁ (como lpEsperada): zona muerta ±0,02; trim −12 / +6 dB lineal en dB; banda (1 − d)²
  // con kill = 0 a la izquierda y +6 dB a la derecha; el CFX de un canal con f = 2v − 1.
  const ubic = (v) => { const x = Math.min(1, Math.max(0, v)), dist = x - 0.5; if (Math.abs(dist) <= 0.02 + 1e-12) return [0, 0]; return [Math.sign(dist), x === 0 || x === 1 ? 1 : Math.min(1, (Math.abs(dist) - 0.02) / 0.48)]; };
  const trimEsp = (v) => { const [l, d] = ubic(v); return l === 0 ? 1 : Math.pow(10, (l < 0 ? -12 : 6) * d / 20); };
  const bandaEsp = (v) => { const [l, d] = ubic(v); if (l === 0) return 1; if (l > 0) return Math.pow(10, 6 * d / 20); return d === 1 ? 0 : (1 - d) ** 2; };
  // Lo esperado en los 10 parámetros con las perillas de `vals` ({ 'A.trim': v, … }; las que faltan, al centro).
  const esperadoCanal = (vals) => {
    const v = (l, t) => vals[`${l}.${t}`] ?? 0.5;
    return { trimA: trimEsp(v('A', 'trim')), trimB: trimEsp(v('B', 'trim')),
      bandasA: ['graves', 'medios', 'agudos'].map((b) => bandaEsp(v('A', b))), bandasB: ['graves', 'medios', 'agudos'].map((b) => bandaEsp(v('B', b))),
      lp: lpEsperada(2 * v('A', 'filtro') - 1), hp: hpEsperada(2 * v('A', 'filtro') - 1), lpB: lpEsperada(2 * v('B', 'filtro') - 1), hpB: hpEsperada(2 * v('B', 'filtro') - 1) };
  };
  // Los parámetros de una lectura (leer o leerCue) que NO dan lo esperado (vacío = todo bien).
  const difCanal = (l, e) => (!l ? ['sin lectura'] : ['trimA', 'trimB', 'bandasA', 'bandasB', 'lp', 'hp', 'lpB', 'hpB'].filter((k) => {
    if (k.startsWith('bandas')) return !(l[k].length === 3 && l[k].every((x, i) => cercaAbs(x, e[k][i])));
    if (k.startsWith('trim')) return !cercaAbs(l[k], e[k]);
    return !cercaHz(l[k], e[k]);
  }));

  await p.waitForSelector('.dj-fila', { timeout: 15000 }).catch(() => {});
  const a0 = await ac();
  ok('m0_sin_audiocontext_al_entrar', a0.creados === 0 && !!(await deck('A')) && (await deck('A')).estado === 'vacio', a0);
  // tp11 (1.ª mitad, 3a-2): con los dos decks vacíos, los dos CUE de transporte están deshabilitados (como PLAY).
  const cueVacio = await p.evaluate(() => ['A', 'B'].map((l) => { const d = document.querySelector(`.dj-deck[data-lado="${l}"]`); const c = d?.querySelectorAll('.dj-cue-transporte') ?? []; return { n: c.length, cue: c[0]?.disabled ?? null, play: d?.querySelector('.dj-play')?.disabled ?? null }; }));
  // cd0 (1.ª mitad): la consola montada SIN ?diag=1 no expone el cue. La 2.ª mitad, tras recargar /dj (abajo).
  const cd0a = await p.evaluate(() => ({ existe: '__djCue' in window, consola: !!document.querySelector('.dj-mezcla'), url: location.pathname + location.search }));

  // x0: mover la mezcla ANTES del primer «Cargar» sólo guarda el valor: no crea AudioContext ni da error.
  // (x1 comprueba que esos valores son los iniciales de los nodos al crearse el contexto.) 1a T4b: el Filtro es una perilla por
  // canal, y se mueven a lados OPUESTOS (A 0,25 = paso bajo, B 0,75 = paso alto).
  const errX0 = errores.length;
  await moverMezcla('vol-a', 0.8); await fijarPerilla('A', 'filtro', 0.25); await fijarPerilla('B', 'filtro', 0.75); await sleep(200);
  const ax0 = await ac(), ux0 = await valoresUi(), px0 = await perillasUi();
  ok('x0_mezcla_antes_de_cargar_no_crea_contexto', ax0.creados === 0 && ux0['dj-vol-a'] === 0.8 && px0['Filtro A']?.v === 0.25 && px0['Filtro B']?.v === 0.75 && errores.length === errX0,
    { creados: ax0.creados, ui: ux0, perillas: px0 && { A: px0['Filtro A'], B: px0['Filtro B'] }, errores: errores.slice(errX0) });


  // Cargar n1 en A: crea EL contexto, muestra duración (la del WAV sintético: 120 s) y el registro.
  const s0 = streams.length;
  await cargarEn('A', n1);
  const dA = await esperarDeck('A', (d) => d.estado === 'pausa');
  const a1 = await ac();
  const ctxEstado = await p.evaluate(() => window.__ac?.lista[0]?.state ?? null);
  const rg = dA?.registro;
  ok('m1_carga_a_duracion_y_registro', !!dA && dA.titulo === n1.title && dA.duracionTxt === '2:00' && rg
    && Number(rg.duracion) === 120 && Number(rg.bytes) === 1920044 && Number(rg.msBajada) >= 0 && Number(rg.msDecodificacion) >= 0
    && Number(rg.sampleRate) === 44100 && Number(rg.canales) === 1 && Number(rg.memoria) === 120 * 44100 * 4,
  { deck: dA, registro: rg });
  // El contexto se construye con sampleRate 44 100 (TASA_DJ) y latencyHint 'interactive', y da 44 100
  // (el WAV sintético es de otra tasa: el registro de m1 muestra el buffer ya remuestreado a 44 100).
  const opc = await p.evaluate(() => ({ opciones: window.__ac?.opciones[0] ?? null, tasa: window.__ac?.lista[0]?.sampleRate ?? null }));
  ok('m1d_contexto_a_44100', JSON.stringify(opc.opciones) === JSON.stringify({ sampleRate: 44100, latencyHint: 'interactive' }) && opc.tasa === 44100, opc);
  ok('m1b_un_contexto_running', a1.creados === 1 && a1.vivos === 1 && ctxEstado === 'running', { ...a1, ctxEstado });
  // m1e (DJ-TREN-2): la linea tecnica no esta sin ?diag=1 (los datos van en los data-* del deck, que es lo que lee m1).
  ok('m1e_linea_tecnica_solo_con_diag', await p.evaluate(() => !document.querySelector('.dj-deck-registro') && !/decodificaci|en memoria/i.test(document.querySelector('.dj-page').textContent)));
  const pedidoA = streams.slice(s0).find((s) => s.path === `/stream/${n1.id}`);
  ok('m1c_bearer_sin_token_en_url', !!pedidoA && pedidoA.query === '' && /^Bearer \S+/.test(pedidoA.auth ?? ''), { pedido: pedidoA ? { path: pedidoA.path, query: pedidoA.query, bearer: /^Bearer /.test(pedidoA.auth ?? '') } : null });

  await cargarEn('B', n2);
  const dB = await esperarDeck('B', (d) => d.estado === 'pausa');
  const a2 = await ac();
  ok('m2_carga_b_mismo_contexto', !!dB && dB.titulo === n2.title && dB.duracionTxt === '2:00' && a2.creados === 1 && a2.vivos === 1, { titulo: dB?.titulo, ...a2 });

  // cf1 (mini-paso c-fix): las perillas de los sliders de /dj se ven SIN hover (main.css, regla del ANFITRION, sigue alli desde 0a C4:
  // .dj-page input[type="range"]::-webkit-slider-thumb { opacity: 1 }; la regla global las deja en 0 hasta el
  // :hover). getComputedStyle(el, '::-webkit-slider-thumb') NO sirve en este Chromium: ignora el pseudo y da el
  // estilo del <input> (opacity 1 y el ancho del input, con la regla o sin ella; medido el 2026-11-15). Se lee por
  // CDP: la perilla es el div#thumb del shadow root 'user-agent' del input (DOM.getDocument con pierce y
  // CSS.getComputedStyleForNode). Se exige UNA perilla por input y de 12 px, para no medir otra cosa si Chromium
  // cambia ese árbol interno.
  const pulgar = async (selector) => {
    await p.evaluate((s) => document.querySelector(s)?.setAttribute('data-pulgar', '1'), selector);
    const cdp = await p.context().newCDPSession(p);
    try {
      await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
      const { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
      const hijos = (n) => [...(n.children ?? []), ...(n.shadowRoots ?? [])];
      const buscar = (n, f) => (f(n) ? n : hijos(n).reduce((x, c) => x ?? buscar(c, f), null));
      const attr = (n, k) => { const a = n.attributes ?? []; const i = a.indexOf(k); return i >= 0 && i % 2 === 0 ? a[i + 1] : null; };
      const input = buscar(root, (n) => attr(n, 'data-pulgar') === '1');
      if (!input) return { error: 'sin input' };
      const ua = (input.shadowRoots ?? []).find((r) => r.shadowRootType === 'user-agent');
      const pulgares = [];
      const juntar = (n) => { if (n.localName === 'div' && attr(n, 'id') === 'thumb') pulgares.push(n); hijos(n).forEach(juntar); };
      if (ua) juntar(ua);
      if (pulgares.length !== 1) return { error: `perillas: ${pulgares.length}` };
      const { computedStyle } = await cdp.send('CSS.getComputedStyleForNode', { nodeId: pulgares[0].nodeId });
      const v = (k) => computedStyle.find((x) => x.name === k)?.value ?? null;
      return { opacity: v('opacity'), width: v('width') };
    } finally {
      await cdp.detach().catch(() => {});
      await p.evaluate((s) => document.querySelector(s)?.removeAttribute('data-pulgar'), selector);
    }
  };
  await p.mouse.move(2, 2); await sleep(250);   // el puntero fuera de los sliders (y la transición de .15 s, terminada)
  const hover = await p.evaluate(() => document.querySelectorAll('input[type="range"]:hover').length);
  const pulgares = { mezcla: await pulgar('.dj-crossfader input'), seekA: await pulgar(sel('A', '.dj-deck-seek')) };
  ok('cf1_perillas_visibles_sin_hover', hover === 0 && Object.values(pulgares).every((x) => x.opacity === '1' && x.width === '12px'), { hover, pulgares });

  // play / pausa / seek / al inicio en A
  await p.locator(sel('A', '.dj-play')).click();
  await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  const v1 = await avance('A');
  ok('m3_play_avanza', v1.p1 - v1.p0 > 0.5 && Math.abs((v1.p1 - v1.p0) - v1.pared) <= TOL_S, { ...v1, delta: v1.p1 - v1.p0 });
  // x1: con A sonando se identifica su vol (la fuente de A se conecta a él). Los valores de x0 son los
  // INICIALES de los nodos (nadie movió la mezcla desde que se creó el contexto).
  const marcado = await p.evaluate(() => window.__ac.marcarA());
  const iniX1 = await p.evaluate(() => window.__ac.leer());
  ok('x1_valores_previos_son_iniciales_al_crear', marcado && !!iniX1 && cercaAbs(iniX1.volA, 0.64, 1e-6) && cercaAbs(iniX1.volB, 1, 1e-6)
    && cercaAbs(iniX1.xfA, Math.SQRT1_2, 1e-6) && cercaAbs(iniX1.xfB, Math.SQRT1_2, 1e-6) && cercaRel(iniX1.lp, lpEsperada(-0.5), 1e-4) && iniX1.hp === HP0
    && iniX1.lpB === NQ && cercaRel(iniX1.hpB, hpEsperada(0.5), 1e-4) && iniX1.trimA === 1 && iniX1.trimB === 1 && [...iniX1.bandasA, ...iniX1.bandasB].every((b) => b === 1)
    && iniX1.lpTipo === 'lowpass' && iniX1.hpTipo === 'highpass' && iniX1.lpTipoB === 'lowpass' && iniX1.hpTipoB === 'highpass', { marcado, iniX1, lpEsperada: lpEsperada(-0.5), hpEsperadaB: hpEsperada(0.5) });
  await p.locator(sel('A', '.dj-play')).click();
  const pausado = await esperarDeck('A', (d) => d.estado === 'pausa', 2000);
  const v2 = await avance('A');
  ok('m4_pausa_congela', !!pausado && v2.p1 === v2.p0 && v2.p0 > 0, v2);
  await fijar('A', 60); await sleep(150);
  const sk = await deck('A');
  ok('m5_seek_en_pausa_va_a_60', Math.abs(sk.pos - 60) < 0.01 && sk.estado === 'pausa', { pos: sk.pos });
  await p.locator(sel('A', '.dj-play')).click();
  await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  const v3 = await avance('A');
  ok('m6_play_desde_60_avanza', v3.p0 >= 60 && v3.p0 < 60 + 2 * TOL_S + 0.5 && Math.abs((v3.p1 - v3.p0) - v3.pared) <= TOL_S, v3);
  // m7 (3a-2, D4: «Al inicio» ya no está): con el punto cue en 0 (nadie lo fijó todavía), CUE con el deck sonando lo para
  // y lo lleva a 0, exacto (seek en pausa); al soltar no cambia nada. Antes «Al inicio» volvía a 0 y seguía sonando.
  await cueApretar('A');
  const ini = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
  await cueSoltar();
  const ini2 = await leerTras('A');
  ok('m7_cue_sonando_con_punto_0_vuelve_a_cero_en_pausa', !!ini && ini.pos === 0 && ini2.pos === 0 && ini2.estado === 'pausa', { apretado: ini && { pos: ini.pos, estado: ini.estado }, suelto: { pos: ini2.pos, estado: ini2.estado } });
  await p.mouse.move(2, 2);

  // F con el foco en la barra de posición: se tapa (useVideoFullscreenShortcut no excluye los range);
  // las flechas NO se tapan (son del control).
  await p.evaluate(() => { window.__teclasRango = []; window.addEventListener('keydown', (e) => { if (['KeyF', 'KeyM', 'ArrowRight'].includes(e.code)) window.__teclasRango.push([e.code, e.defaultPrevented]); }); });
  await p.locator(sel('A', '.dj-deck-seek')).focus();
  for (const k of ['KeyF', 'KeyM', 'ArrowRight']) { await p.keyboard.press(k); await sleep(120); }
  const tr = await p.evaluate(() => window.__teclasRango);
  ok('m8_en_la_barra_f_y_m_tapadas_flechas_no', JSON.stringify(tr) === JSON.stringify([['KeyF', true], ['KeyM', true], ['ArrowRight', false]]), { tr });
  await p.evaluate(() => document.activeElement?.blur());

  // ── tp (3a-2): el CUE de transporte. A en pausa en 0 con el punto cue en 0 (m7); B con n2 en pausa ──
  // Arranques de fuente en el MASTER: cada deck.play() y cada seek sonando crean UNA (motor.js, arrancar). Así se ve una
  // doble acción que deja el deck donde estaba (apretar y soltar dos veces). Se restaura al terminar el bloque.
  await p.evaluate(() => {
    if (window.__tpStart) return;
    const S = AudioBufferSourceNode.prototype;
    window.__tpStart = S.start; window.__tpArr = 0;
    S.start = function (...a) { if (this.context === window.__ac?.master()) window.__tpArr++; return window.__tpStart.apply(this, a); };
  });
  const arr = () => p.evaluate(() => window.__tpArr);
  const tocarPlay = async (lado, estado) => { await p.locator(sel(lado, '.dj-play')).click(); return esperarDeck(lado, (d) => d.estado === estado, 2000); };
  const clickSintetico = (s) => p.evaluate((x) => document.querySelector(x)?.click(), s);
  const TITULO_CUE = 'Mantén apretado para escuchar desde el punto cue; al soltar, vuelve a él';
  let n0 = 0;

  // tp1: en pausa en 30, CUE apretado SUENA desde ahí (UN arranque, data-apretado="1") y al soltar queda en pausa en 30.
  await fijar('A', 30); await sleep(100);
  n0 = await arr();
  await cueApretar('A');
  const t1a = await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await sleep(500);
  const t1b = await leerTras('A'), t1ap = await apretadoCue('A');
  await cueSoltar();
  const t1c = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
  const t1n = (await arr()) - n0, t1ap2 = await apretadoCue('A');
  ok('tp1_cue_en_pausa_suena_y_al_soltar_vuelve_al_punto', !!t1a && t1b?.pos > 30.2 && t1ap === '1' && !!t1c && cerca(t1c.pos, 30) && t1ap2 === null && t1n === 1,
    { sonando: !!t1a, mientras: t1b && { pos: t1b.pos, estado: t1b.estado }, apretado: [t1ap, t1ap2], suelto: t1c && { pos: t1c.pos, estado: t1c.estado }, arranques: t1n });

  // tp2: sonando (desde 30), CUE lo para EN el punto (30) mientras está apretado; al soltar sigue en pausa en 30.
  await tocarPlay('A', 'sonando'); await sleep(500);
  await cueApretar('A');
  const t2a = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
  const t2ap = await apretadoCue('A');
  await cueSoltar();
  const t2b = await leerTras('A');
  ok('tp2_cue_sonando_para_en_el_punto', !!t2a && cerca(t2a.pos, 30) && t2ap === '1' && t2b?.estado === 'pausa' && cerca(t2b?.pos, 30) && (await apretadoCue('A')) === null,
    { apretado: t2a && { pos: t2a.pos, estado: t2a.estado }, dataApretado: t2ap, suelto: t2b && { pos: t2b.pos, estado: t2b.estado } });

  // tp3: en pausa en 50, CUE fija el punto en 50; después, sonando y movido a 80, CUE vuelve a 50 (no a 30 ni a 80).
  await fijar('A', 50); await sleep(100);
  await cueApretar('A'); await esperarDeck('A', (d) => d.estado === 'sonando', 2000); await cueSoltar();
  const t3a = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
  await tocarPlay('A', 'sonando'); await sleep(300);
  await fijar('A', 80); await sleep(300);
  const t3s = await leerTras('A');
  await cueApretar('A');
  const t3b = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
  await cueSoltar();
  ok('tp3_cue_en_pausa_fija_el_punto_y_vuelve_a_el', !!t3a && cerca(t3a.pos, 50) && t3s?.estado === 'sonando' && t3s.pos >= 80 && !!t3b && cerca(t3b.pos, 50),
    { fijado: t3a && t3a.pos, movido: t3s && { pos: t3s.pos, estado: t3s.estado }, vuelve: t3b && t3b.pos });

  // tp4: en pausa AL FINAL (120 s), CUE sólo salta al punto (50): no suena (0 arranques) ni fija 120; sonando otra vez, CUE
  // vuelve a 50.
  await fijar('A', 120); await sleep(100);
  const t4f = await leerTras('A');
  n0 = await arr();
  await cueApretar('A');
  const t4a = await leerTras('A');
  await cueSoltar();
  const t4b = await leerTras('A'), t4n = (await arr()) - n0;
  await tocarPlay('A', 'sonando'); await sleep(300);
  await cueApretar('A');
  const t4c = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
  await cueSoltar();
  ok('tp4_cue_al_final_solo_salta_sin_fijar', cerca(t4f?.pos, 120) && t4a?.estado === 'pausa' && cerca(t4a.pos, 50) && t4b?.estado === 'pausa' && cerca(t4b.pos, 50)
    && t4n === 0 && !!t4c && cerca(t4c.pos, 50),
  { final: t4f?.pos, apretado: t4a && { pos: t4a.pos, estado: t4a.estado }, suelto: t4b && { pos: t4b.pos, estado: t4b.estado }, arranques: t4n, otraVez: t4c && t4c.pos });

  // tp5 (D6): con CUE apretado (el ratón sigue abajo) y sonando, PLAY (click sintético: el ratón no se mueve); al soltar CUE
  // el deck SIGUE sonando desde donde iba, sin volver al punto.
  await cueApretar('A');
  const t5a = await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await clickSintetico(sel('A', '.dj-play')); await sleep(150);
  await cueSoltar(); await sleep(150);
  const t5 = await avance('A'), t5e = await deck('A');
  ok('tp5_play_con_cue_apretado_sigue_al_soltar', !!t5a && t5e?.estado === 'sonando' && t5.p0 > 50.2 && t5.p1 - t5.p0 > 0.5 && (await apretadoCue('A')) === null,
    { sonando: !!t5a, avance: t5, estado: t5e?.estado });
  if (t5e?.estado === 'sonando') await tocarPlay('A', 'pausa');

  // tp6: Enter mantenido en CUE = UNA apretada (las repeticiones, repeat: true, no aprietan de nuevo: 1 arranque) y al
  // levantar suelta. Y una repetición que llega a CUE SIN su keydown inicial (Enter apretado con el foco en otro lado; el
  // foco llega después) no aprieta.
  await fijar('A', 40); await sleep(100);
  n0 = await arr();
  await p.locator(cueT('A')).focus();
  await p.keyboard.down('Enter');
  const t6a = await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  for (let i = 0; i < 3; i++) { await p.keyboard.down('Enter'); await sleep(40); }
  const t6n = (await arr()) - n0, t6ap = await apretadoCue('A');
  await p.keyboard.up('Enter');
  const t6b = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
  await p.evaluate(() => document.activeElement?.blur());
  await p.keyboard.down('Enter');
  await p.evaluate((s) => document.querySelector(s)?.focus(), cueT('A'));
  n0 = await arr();
  await p.keyboard.down('Enter'); await sleep(200);
  const t6c = await leerTras('A'), t6n2 = (await arr()) - n0, t6ap2 = await apretadoCue('A');
  await p.keyboard.up('Enter');
  await p.evaluate(() => document.activeElement?.blur());
  ok('tp6_enter_aprieta_una_vez_y_suelta_al_levantar', !!t6a && t6n === 1 && t6ap === '1' && !!t6b && cerca(t6b.pos, 40)
    && t6c?.estado === 'pausa' && cerca(t6c.pos, 40) && t6n2 === 0 && t6ap2 === null,
  { sonando: !!t6a, arranques: t6n, apretado: t6ap, suelto: t6b && t6b.pos, repeticionAjena: t6c && { pos: t6c.pos, estado: t6c.estado, arranques: t6n2, apretado: t6ap2 } });

  // tp7 (D15): Espacio con el foco en CUE no hace nada (ni suena, ni arranca nada, ni queda apretado).
  n0 = await arr();
  await p.locator(cueT('A')).focus();
  await p.keyboard.press('Space'); await sleep(250);
  const t7 = await leerTras('A'), t7n = (await arr()) - n0, t7ap = await apretadoCue('A');
  await p.evaluate(() => document.activeElement?.blur());
  ok('tp7_espacio_sobre_cue_no_hace_nada', t7?.estado === 'pausa' && cerca(t7.pos, 40) && t7n === 0 && t7ap === null, { estado: t7?.estado, pos: t7?.pos, arranques: t7n, apretado: t7ap });

  // tp8 (D17): (a) un click SINTÉTICO (element.click(): sin puntero ni teclado, como un lector de pantalla) en pausa en 45
  // es un toque rápido: suena y vuelve (1 arranque), queda en pausa en 45 y el punto pasa a 45 (sonando, CUE vuelve a 45).
  // (b) un clic de ratón REAL en 55: pointerdown aprieta, pointerup suelta y el click de detrás se traga (1 arranque, no 2).
  // (c) el click sintético siguiente vuelve a actuar (no quedó nada que tragar).
  await fijar('A', 45); await sleep(100);
  n0 = await arr();
  await clickSintetico(cueT('A')); await sleep(150);
  const t8a = await leerTras('A'), t8an = (await arr()) - n0;
  await tocarPlay('A', 'sonando'); await sleep(300);
  await cueApretar('A');
  const t8b = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
  await cueSoltar();
  await fijar('A', 55); await sleep(100);
  n0 = await arr();
  const bb8 = await p.locator(cueT('A')).boundingBox();
  await p.mouse.click(bb8.x + bb8.width / 2, bb8.y + bb8.height / 2); await sleep(150);
  const t8c = await leerTras('A'), t8cn = (await arr()) - n0;
  n0 = await arr();
  await clickSintetico(cueT('A')); await sleep(150);
  const t8dn = (await arr()) - n0;
  ok('tp8_click_sintetico_es_un_toque_y_el_raton_no_actua_dos_veces', t8a?.estado === 'pausa' && cerca(t8a.pos, 45) && t8an === 1 && !!t8b && cerca(t8b.pos, 45)
    && t8c?.estado === 'pausa' && cerca(t8c.pos, 55) && t8cn === 1 && t8dn === 1,
  { sintetico: t8a && { pos: t8a.pos, estado: t8a.estado, arranques: t8an }, punto: t8b && t8b.pos, raton: t8c && { pos: t8c.pos, estado: t8c.estado, arranques: t8cn }, otroSintetico: t8dn });

  // tp9: lo que corta un gesto sin soltar, suelta (pausa en el punto): (a) pointercancel (eventos de puntero SINTÉTICOS,
  // táctiles, id 91: sin captura real, setPointerCapture no puede); (b) el foco que se va con Enter apretado; (c) la
  // pestaña oculta (visibilityState 'hidden' + visibilitychange) con Enter apretado; (d) la ventana sin foco (blur de
  // window) con el ratón apretado, y el pointerup y el click que llegan después no hacen nada.
  const ptr = (tipo) => p.evaluate(({ s, tipo }) => document.querySelector(s)?.dispatchEvent(new PointerEvent(tipo, { bubbles: true, cancelable: true, pointerId: 91, pointerType: 'touch', isPrimary: true, button: 0, buttons: tipo === 'pointerdown' ? 1 : 0 })), { s: cueT('A'), tipo });
  await fijar('A', 60); await sleep(100);
  await ptr('pointerdown');
  const t9a1 = await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await ptr('pointercancel');
  const t9a = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
  await fijar('A', 65); await sleep(100);
  await p.locator(cueT('A')).focus(); await p.keyboard.down('Enter');
  const t9b1 = await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await p.evaluate((s) => document.querySelector(s)?.focus(), sel('A', '.dj-deck-seek'));
  const t9b = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
  await p.keyboard.up('Enter'); await p.evaluate(() => document.activeElement?.blur());
  await fijar('A', 70); await sleep(100);
  await p.locator(cueT('A')).focus(); await p.keyboard.down('Enter');
  const t9c1 = await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  const t9c = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
  await p.evaluate(() => { delete document.visibilityState; });
  await p.keyboard.up('Enter'); await p.evaluate(() => document.activeElement?.blur());
  await fijar('A', 75); await sleep(100);
  await cueApretar('A');
  const t9d1 = await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await p.evaluate(() => window.dispatchEvent(new Event('blur')));
  const t9d = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
  await cueSoltar(); await sleep(100);
  const t9d2 = await leerTras('A'), t9ap = await apretadoCue('A');
  ok('tp9_pointercancel_foco_y_pestana_oculta_sueltan', !!t9a1 && !!t9a && cerca(t9a.pos, 60) && !!t9b1 && !!t9b && cerca(t9b.pos, 65)
    && !!t9c1 && !!t9c && cerca(t9c.pos, 70) && !!t9d1 && !!t9d && cerca(t9d.pos, 75) && t9d2?.estado === 'pausa' && cerca(t9d2.pos, 75) && t9ap === null,
  { cancel: [!!t9a1, t9a && t9a.pos], foco: [!!t9b1, t9b && t9b.pos], oculta: [!!t9c1, t9c && t9c.pos], ventana: [!!t9d1, t9d && t9d.pos, t9d2 && { pos: t9d2.pos, estado: t9d2.estado }], apretado: t9ap });

  // tp10: con el punto cue de B en 40, cargar otra pista en B lo devuelve a 0 (sonando, CUE va a 0). Después B vuelve a n2.
  await fijar('B', 40); await sleep(100);
  await cueApretar('B'); await esperarDeck('B', (d) => d.estado === 'sonando', 2000); await cueSoltar();
  const t10a = await esperarDeck('B', (d) => d.estado === 'pausa', 2000) && await leerTras('B');
  await cargarEn('B', n3);
  const t10c = await esperarDeck('B', (d) => d.estado === 'pausa' && d.titulo === n3.title);
  await tocarPlay('B', 'sonando'); await sleep(400);
  await cueApretar('B');
  const t10b = await esperarDeck('B', (d) => d.estado === 'pausa', 2000) && await leerTras('B');
  await cueSoltar();
  ok('tp10_otra_pista_deja_el_punto_cue_en_0', !!t10a && cerca(t10a.pos, 40) && !!t10c && !!t10b && t10b.pos === 0,
    { punto: t10a && t10a.pos, cargada: !!t10c, vuelve: t10b && { pos: t10b.pos, estado: t10b.estado } });
  await cargarEn('B', n2); await esperarDeck('B', (d) => d.estado === 'pausa' && d.titulo === n2.title);

  // DJ-TREN-3: en la fila van ademas IN, OUT y RELOOP; el estado paso al centro del plato y, con lugar de sobra, CUE y PLAY miden 76.
  // tp11 (D4): «Al inicio» ya no está (ni la clase ni un botón de .dj-page que diga «inicio»); con los decks vacíos (m0) los
  // dos CUE estaban deshabilitados como PLAY; la fila es CUE, PLAY y el estado; CUE con el mínimo de PLAY (76 px) y su alto;
  // PLAY conserva su texto y su nombre (su conducta la miden m3 a m6).
  const t11 = await p.evaluate(() => ['A', 'B'].map((l) => {
    const d = document.querySelector(`.dj-deck[data-lado="${l}"]`), cue = d?.querySelector('.dj-cue-transporte'), play = d?.querySelector('.dj-play');
    if (!cue || !play) return { falta: true };
    return {
      hijos: [...d.querySelector('.dj-deck-controles').children].map((x) => x.className),
      inicio: !!document.querySelector('.dj-inicio') || [...document.querySelectorAll('.dj-page button')].some((b) => /inicio/i.test(`${b.textContent} ${b.getAttribute('aria-label') ?? ''}`)),
      playTexto: play.textContent, playNombre: play.getAttribute('aria-label'),
      anchoCue: cue.getBoundingClientRect().width, anchoPlay: play.getBoundingClientRect().width, altoCue: cue.getBoundingClientRect().height, altoPlay: play.getBoundingClientRect().height,
    };
  }));
  ok('tp11_sin_al_inicio_cue_deshabilitado_vacio_y_play_igual', cueVacio.every((x) => x.n === 1 && x.cue === true && x.play === true)
    && t11.every((x, i) => !x.falta && JSON.stringify(x.hijos) === JSON.stringify(['dj-btn dj-cue-transporte', 'dj-btn dj-play', 'dj-btn dj-bucle dj-bucle-in', 'dj-btn dj-bucle dj-bucle-out', 'dj-btn dj-bucle dj-bucle-reloop']) && !x.inicio
      && x.playTexto === 'Play' && x.playNombre === `Reproducir el deck ${'AB'[i]}` && x.anchoCue === 76 && x.anchoPlay === 76 && x.altoCue === x.altoPlay),
  { cueVacio, t11 });

  // tp12 (D18, D20): CUE sin aria-pressed, nombre accesible «CUE del deck A/B» (único), su title y el texto «CUE»; el botón
  // «Audífonos A/B» de la Mezcla sigue igual (interruptor con aria-pressed, su nombre y su texto).
  const t12 = {};
  for (const l of ['A', 'B']) {
    const c = p.locator(cueT(l)), a = p.locator(aud(l));
    t12[l] = { n: await p.getByRole('button', { name: `CUE del deck ${l}`, exact: true }).count(), pressed: await c.getAttribute('aria-pressed'), title: await c.getAttribute('title'), texto: await c.textContent(),
      aud: { n: await p.getByRole('button', { name: `Audífonos ${l}`, exact: true }).count(), pressed: await a.getAttribute('aria-pressed'), texto: await a.textContent() } };
  }
  ok('tp12_dom_cue_sin_aria_pressed_nombre_y_audifonos_igual', ['A', 'B'].every((l) => t12[l].n === 1 && t12[l].pressed === null && t12[l].title === TITULO_CUE && t12[l].texto === 'CUE'
    && t12[l].aud.n === 1 && t12[l].aud.pressed === 'false' && t12[l].aud.texto === `Audífonos ${l}`), t12);

  // ── pl (3a-3): el plato. A con n1 en pausa (dur 120 s), B con n2 en pausa ──
  // El ángulo esperado, escrito aparte: 100/3 rpm = 200 grados por segundo de POSICIÓN. difAng: la distancia en el círculo.
  const angEsp = (pos) => (pos * 200) % 360;
  const difAng = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
  const TOL_ANILLO = 0.52;   // el umbral de escritura (0,5 unidades) + el redondeo a 2 decimales
  // Todo en UNA evaluación: la posición (la barra) y el plato los escribe el MISMO cuadro del rAF.
  const plato = (lado) => p.evaluate(({ lado }) => {
    const d = document.querySelector(`.dj-deck[data-lado="${lado}"]`);
    const pl = d?.querySelector('.dj-plato'), svg = pl?.querySelector('svg'), an = pl?.querySelector('.dj-plato-anillo');
    const g = pl?.querySelector('.dj-plato-marca')?.parentNode, r = d?.querySelector('.dj-deck-seek');
    if (!pl || !svg || !an || !g || !r) return null;
    const m = /rotate\(\s*([-\d.e]+)/.exec(g.getAttribute('transform') ?? '');
    const q = pl.getBoundingClientRect(), cs = getComputedStyle(d);
    return { pos: Number(r.value), dur: Number(r.max), ang: m ? Number(m[1]) : NaN, offTxt: an.getAttribute('stroke-dashoffset'),
      off: Number(an.getAttribute('stroke-dashoffset')), circ: 2 * Math.PI * Number(an.getAttribute('r')), estado: d.dataset.estado,
      ancho: Math.round(q.width * 100) / 100, alto: Math.round(q.height * 100) / 100, centro: Math.round((q.left + q.width / 2 - (d.getBoundingClientRect().left + d.getBoundingClientRect().width / 2)) * 100) / 100,
      contenido: Math.round((d.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) * 100) / 100, oculto: svg.getAttribute('aria-hidden'), max: document.querySelector('.dj-decks').dataset.cols === 'tres' ? 300 : 240 };
  }, { lado });
  const platoTras = async (lado) => { await pintado(); return plato(lado); };
  const tiemposEnPlato = () => p.evaluate(() => ['A', 'B'].map((l) => {
    const d = document.querySelector(`.dj-deck[data-lado="${l}"]`), pl = d?.querySelector('.dj-plato');
    const t = pl?.querySelector('.dj-deck-transcurrido'), u = pl?.querySelector('.dj-deck-duracion');
    if (!pl || !t || !u) return null;
    const P = pl.getBoundingClientRect(), T = t.getBoundingClientRect(), U = u.getBoundingClientRect();
    const dentro = (x) => x.width > 0 && x.left >= P.left && x.right <= P.right && x.top >= P.top && x.bottom <= P.bottom;
    return { dentro: dentro(T) && dentro(U), separados: T.bottom <= U.top + 0.5, anchoT: Math.round(T.width), anchoPlato: Math.round(P.width) };
  }));

  // pl1 (D9, D22): cada deck con UN plato cuadrado de min(240px, ancho de su contenido), 300 en tres columnas (DJ-TREN-2), centrado, con el SVG aria-hidden; los
  // tiempos caben dentro y no se pisan. A 1280×800 y 900×800 y con la cola abierta a 1280×800 y a 900×800 (ahí no caben lado a
  // lado y van uno sobre otro). Desde DJ-TREN-3 el plato nunca mide menos de 200 px.
  const pp1 = {};
  const medirPp1 = async (k) => { await sleep(300); pp1[k] = { A: await platoTras('A'), B: await platoTras('B'), n: await p.locator('.dj-plato').count(), t: await tiemposEnPlato() }; };
  await medirPp1('1280');
  await p.setViewportSize({ width: 1440, height: 900 }); await medirPp1('1440');   // aca se alcanza el tope de 300
  await p.setViewportSize({ width: 900, height: 800 }); await medirPp1('900');
  // A 1024 el caso justo, con los 6 px de la barra de scroll que el navegador sin ventana no dibuja: sigue en tres columnas.
  await p.setViewportSize({ width: 1018, height: 768 }); await medirPp1('1018'); pp1['1018'].cols = await p.evaluate(() => document.querySelector('.dj-decks').dataset.cols);
  await p.evaluate(() => document.querySelector('.player-bar .queue-btn')?.click());
  await esperar(() => p.evaluate(() => !!document.querySelector('.layout > .queue-panel')), 2000);
  await medirPp1('cola_900');
  for (const [w, h] of [[1024, 768], [1366, 768], [1440, 900]]) { await p.setViewportSize({ width: w, height: h }); await medirPp1(`cola_${w}`); }
  await p.setViewportSize({ width: 1280, height: 800 }); await medirPp1('cola_1280');
  const colaPp1 = await p.evaluate(() => !!document.querySelector('.layout > .queue-panel'));
  await p.evaluate(() => document.querySelector('.player-bar .queue-btn')?.click());
  await esperar(() => p.evaluate(() => !document.querySelector('.layout > .queue-panel')), 2000);
  await sleep(300);
  // DJ-TREN-2, bloque 3: el fader de tempo (30 + 4 de separacion) va en la misma fila, del lado de afuera: el plato mide lo que queda
  // y su centro se corre la mitad de eso.
  const TEMPO_PP = 34;
  const pp1ok = (x) => !!x && Math.abs(x.ancho - Math.min(x.max, x.contenido - TEMPO_PP)) <= 0.5
    && Math.abs(x.ancho - x.alto) <= 0.5 && Math.abs(Math.abs(x.centro) - TEMPO_PP / 2) <= 0.5 && x.oculto === 'true';
  ok('pl1_plato_cuadrado_min_240_centrado_y_oculto', colaPp1 && pp1['1018'].cols === 'tres' && pp1['1440'].A?.ancho === 300 && pp1['1440'].n === 2 && pp1ok(pp1['1440'].A) && pp1ok(pp1['1440'].B) && Object.values(pp1).every((v) => v.n === 2 && pp1ok(v.A) && pp1ok(v.B) && v.t.every((t) => t && t.dentro && t.separados) && v.A.ancho >= 200 && v.B.ancho >= 200),
  Object.fromEntries(Object.entries(pp1).map(([k, v]) => [k, { n: v.n, A: v.A && { ancho: v.A.ancho, alto: v.A.alto, contenido: v.A.contenido, centro: v.A.centro, oculto: v.A.oculto },
    B: v.B && { ancho: v.B.ancho, contenido: v.B.contenido }, t: v.t }])));

  // pl2: el anillo. A la mitad, offset = 2πr·0,5; en 0, 2πr; al final, 0 (± el umbral). Un cambio de 0,3 unidades NO lo
  // reescribe (el texto del atributo queda idéntico); uno de 1 unidad, sí.
  await fijar('A', 60); const a2m = await platoTras('A');
  await fijar('A', 0); const a2c = await platoTras('A');
  const dur2 = a2c?.dur ?? 0;
  await fijar('A', dur2); const a2f = await platoTras('A');
  await fijar('A', dur2 / 2); const a2h = await platoTras('A');
  const paso = (u) => (u * dur2) / (a2h?.circ || 1);   // segundos que mueven el anillo `u` unidades
  await fijar('A', dur2 / 2 + paso(0.3)); const a2s = await platoTras('A');
  await fijar('A', dur2 / 2 + paso(1)); const a2g = await platoTras('A');
  const offEsp = (x) => x.circ * (1 - x.pos / x.dur);
  ok('pl2_anillo_sigue_offsetAnillo_y_su_umbral', !!a2m && !!a2c && !!a2f && !!a2h && !!a2s && !!a2g && dur2 > 0
    && Math.abs(a2h.off - a2h.circ * 0.5) <= TOL_ANILLO && Math.abs(a2c.off - a2c.circ) <= TOL_ANILLO && Math.abs(a2f.off) <= TOL_ANILLO
    && Math.abs(a2m.off - offEsp(a2m)) <= TOL_ANILLO && a2s.offTxt === a2h.offTxt && a2s.pos !== a2h.pos && a2g.offTxt !== a2h.offTxt && Math.abs(a2g.off - offEsp(a2g)) <= TOL_ANILLO,
  { circ: a2h?.circ, mitad: a2h && [a2h.pos, a2h.off], cero: a2c && [a2c.pos, a2c.off], fin: a2f && [a2f.pos, a2f.off], m60: a2m && [a2m.pos, a2m.off],
    umbral03: a2s && [a2s.pos, a2s.offTxt], umbral1: a2g && [a2g.pos, a2g.offTxt] });

  // pl3: la marca. Tras un seek a 37,3 s (7460 grados → 260), el ángulo es el de la posición (± 0,5); en pausa no cambia en
  // 500 ms (el atributo queda idéntico); otro seek, a 12,3 s (2460 → 300), la mueve con él.
  await fijar('A', 37.3); const a3a = await platoTras('A');
  await sleep(500); const a3b = await platoTras('A');
  await fijar('A', 12.3); const a3c = await platoTras('A');
  ok('pl3_marca_sigue_la_posicion_y_quieta_en_pausa', !!a3a && !!a3b && !!a3c && a3a.estado === 'pausa' && a3b.estado === 'pausa'
    && difAng(a3a.ang, angEsp(a3a.pos)) <= 0.5 && a3b.ang === a3a.ang && a3b.pos === a3a.pos && difAng(a3c.ang, angEsp(a3c.pos)) <= 0.5 && a3c.ang !== a3a.ang,
  { a: a3a && [a3a.pos, a3a.ang], b: a3b && [a3b.pos, a3b.ang], c: a3c && [a3c.pos, a3c.ang] });

  // pl4: sonando, cada lectura cuadra con su POSICIÓN y lo que giró entre dos lecturas es lo que avanzó la posición × 200
  // (mod 360), no lo que pasó en el reloj de pared.
  await fijar('A', 10); await tocarPlay('A', 'sonando'); await sleep(300);
  const a4a = await platoTras('A'); await sleep(700); const a4b = await platoTras('A');
  await tocarPlay('A', 'pausa');
  const giro4 = a4a && a4b ? ((a4b.ang - a4a.ang) % 360 + 360) % 360 : NaN, esp4 = a4a && a4b ? (((a4b.pos - a4a.pos) * 200) % 360 + 360) % 360 : NaN;
  ok('pl4_sonando_el_giro_sigue_a_la_posicion', !!a4a && !!a4b && a4a.estado === 'sonando' && a4b.pos - a4a.pos > 0.4
    && difAng(a4a.ang, angEsp(a4a.pos)) <= 0.5 && difAng(a4b.ang, angEsp(a4b.pos)) <= 0.5 && difAng(giro4, esp4) <= 1,
  { a: a4a && [a4a.pos, a4a.ang, a4a.estado], b: a4b && [a4b.pos, a4b.ang], giro: giro4, esperado: esp4 });

  // pl5 (D23): con prefers-reduced-motion: reduce la marca queda en 0 aunque suene y el anillo SÍ avanza; al volver a
  // no-preference (el mismo montaje: el oyente de matchMedia) la marca vuelve a seguir la posición.
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await fijar('A', 20); await tocarPlay('A', 'sonando'); await sleep(400);
  const a5a = await platoTras('A'); await sleep(600); const a5b = await platoTras('A');
  await p.emulateMedia({ reducedMotion: 'no-preference' }); await sleep(200);
  const a5c = await platoTras('A'); await sleep(300); const a5d = await platoTras('A');
  await tocarPlay('A', 'pausa');
  ok('pl5_movimiento_reducido_marca_fija_anillo_sigue', !!a5a && !!a5b && !!a5c && !!a5d && a5a.estado === 'sonando' && a5b.estado === 'sonando'
    && a5a.ang === 0 && a5b.ang === 0 && a5b.off < a5a.off - 0.5 && Math.abs(a5b.off - offEsp(a5b)) <= TOL_ANILLO
    && difAng(a5c.ang, angEsp(a5c.pos)) <= 0.5 && difAng(a5d.ang, angEsp(a5d.pos)) <= 0.5 && a5d.ang !== a5c.ang,
  { reducido: [a5a && [a5a.pos, a5a.ang, a5a.off], a5b && [a5b.pos, a5b.ang, a5b.off]], vuelve: [a5c && [a5c.pos, a5c.ang], a5d && [a5d.pos, a5d.ang]] });

  // pl6 (D8, D10, D24): el anillo de A es #22c55e y el de B #60a5fa (estilo calculado), la letra del deck lleva su color, y
  // DJ-TREN-2: también el artista y el estado; lo que nunca pasa es que algo de un deck use el color del OTRO (color, fondo, bordes, contorno, stroke ni fill).
  const p6 = await p.evaluate(() => {
    const COL = { A: 'rgb(34, 197, 94)', B: 'rgb(96, 165, 250)' }, AJENO = { A: '96, 165, 250', B: '34, 197, 94' };
    const PROPS = ['color', 'backgroundColor', 'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor', 'outlineColor', 'stroke', 'fill'];
    return Object.fromEntries(['A', 'B'].map((l) => {
      const d = document.querySelector(`.dj-deck[data-lado="${l}"]`), an = d?.querySelector('.dj-plato-anillo'), et = d?.querySelector('.dj-deck-lado');
      if (!d || !an || !et) return [l, null];
      const otros = [d, ...d.querySelectorAll('*')].flatMap((e) => {
        const cs = getComputedStyle(e);
        return PROPS.filter((k) => String(cs[k]).includes(AJENO[l])).map((k) => `${e.getAttribute('class') ?? e.tagName}:${k}`);
      });
      return [l, { anillo: getComputedStyle(an).stroke, etiqueta: getComputedStyle(et).color, secundarios: ['.dj-deck-artista', '.dj-deck-estado'].map((s) => getComputedStyle(d.querySelector(s)).color === COL[l]), esperado: COL[l], otros: otros.slice(0, 8), nOtros: otros.length }];
    }));
  });
  ok('pl6_colores_de_deck_en_lo_suyo_y_nunca_en_el_otro', ['A', 'B'].every((l) => p6[l] && p6[l].anillo === p6[l].esperado && p6[l].etiqueta === p6[l].esperado && p6[l].secundarios.every(Boolean) && p6[l].nOtros === 0), p6);

  // pl7 (D21): los tiempos son los MISMOS nodos (uno de cada uno por deck, dentro del plato; el nodo marcado antes sigue ahí
  // tras otro render) y se siguen escribiendo: el transcurrido con la posición y la duración con la pista.
  await p.evaluate(() => { for (const l of ['A', 'B']) { const t = document.querySelector(`.dj-deck[data-lado="${l}"] .dj-deck-transcurrido`); if (t) t.__pl7 = l; } });
  await fijar('A', 65); await fijar('B', 3);
  const p7 = await p.evaluate(() => Object.fromEntries(['A', 'B'].map((l) => {
    const d = document.querySelector(`.dj-deck[data-lado="${l}"]`);
    const ts = d.querySelectorAll('.dj-deck-transcurrido'), us = d.querySelectorAll('.dj-deck-duracion'), cs = d.querySelectorAll('.dj-deck-tiempos');
    const reloj = [...d.querySelectorAll('*')].filter((e) => e.children.length === 0 && /^\d+:\d\d$/.test(e.textContent.trim())).length;
    return [l, { nT: ts.length, nU: us.length, nCaja: cs.length, enPlato: !!cs[0]?.closest('.dj-plato'), mismo: ts[0]?.__pl7 === l, reloj }];
  })));
  const d7a = await leerTras('A'), d7b = await leerTras('B');
  const txt7 = await p.evaluate(() => ['A', 'B'].map((l) => document.querySelector(`.dj-deck[data-lado="${l}"] .dj-deck-transcurrido`)?.textContent));
  const mmss7 = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  ok('pl7_tiempos_reubicados_mismos_nodos_y_vivos', ['A', 'B'].every((l) => p7[l].nT === 1 && p7[l].nU === 1 && p7[l].nCaja === 1 && p7[l].enPlato && p7[l].mismo && p7[l].reloj === 2)
    && txt7[0] === '1:05' && txt7[1] === '0:03' && d7a?.duracionTxt === mmss7(Number(await p.locator(sel('A', '.dj-deck-seek')).getAttribute('max'))) && !!d7b,
  { p7, txt7, duracion: d7a?.duracionTxt });

  // pl8: con A en 47,3 s (anillo avanzado, marca en 100 grados), cargar otra pista deja anillo en 0 (offset = 2πr) y marca en
  // 0. Después A vuelve a n1, en pausa en 0. (Vaciar un deck no tiene camino en la página: no se mide.)
  await fijar('A', 47.3); const a8a = await platoTras('A');
  await cargarEn('A', n3);
  await esperarDeck('A', (d) => d.estado === 'pausa' && d.titulo === n3.title);
  const a8b = await platoTras('A');
  ok('pl8_otra_pista_anillo_y_marca_en_0', !!a8a && !!a8b && a8a.off < a8a.circ - 10 && difAng(a8a.ang, 100) <= 0.5
    && a8b.pos === 0 && Math.abs(a8b.off - a8b.circ) <= TOL_ANILLO && a8b.ang === 0,
  { antes: a8a && [a8a.pos, a8a.ang, a8a.off], despues: a8b && [a8b.pos, a8b.ang, a8b.off, a8b.circ] });
  await cargarEn('A', n1); await esperarDeck('A', (d) => d.estado === 'pausa' && d.titulo === n1.title);
  await fijar('B', 0); await sleep(100);

  // sp1 (3a-3, D15): Espacio sobre el CUE. El host tapa el keydown en captura (no sirve para medir al botón), pero NO el keyup:
  // un keyup de Espacio cancelable despachado sobre el CUE llega a document.body (que corre después de React) con
  // defaultPrevented. Con el Espacio REAL y el foco en el CUE: 0 clicks en el botón, 0 arranques, sin apretar ni moverse.
  await fijar('A', 25); await sleep(100);
  await p.evaluate((s) => {
    window.__sp = { teclas: [], clicks: 0 };
    window.__spTecla = (e) => { if (e.key === ' ') window.__sp.teclas.push([e.type, e.isTrusted, e.defaultPrevented]); };
    document.body.addEventListener('keydown', window.__spTecla); document.body.addEventListener('keyup', window.__spTecla);
    window.__spClick = () => { window.__sp.clicks++; };
    document.querySelector(s)?.addEventListener('click', window.__spClick);
  }, cueT('A'));
  const sinte = await p.evaluate((s) => document.querySelector(s)?.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true, cancelable: true })), cueT('A'));
  n0 = await arr();
  const s1a = await leerTras('A');
  await p.locator(cueT('A')).focus(); await p.keyboard.press('Space'); await sleep(250);
  const s1b = await leerTras('A'), s1n = (await arr()) - n0, s1ap = await apretadoCue('A');
  const sp = await p.evaluate((s) => {
    document.body.removeEventListener('keydown', window.__spTecla); document.body.removeEventListener('keyup', window.__spTecla);
    document.querySelector(s)?.removeEventListener('click', window.__spClick);
    return window.__sp;
  }, cueT('A'));
  await p.evaluate(() => document.activeElement?.blur());
  ok('sp1_espacio_sobre_cue_tapado_por_el_boton', sinte === false && JSON.stringify(sp.teclas[0]) === JSON.stringify(['keyup', false, true])
    && sp.teclas.some((t) => t[0] === 'keyup' && t[1] === true && t[2] === true) && sp.clicks === 0 && s1n === 0 && s1ap === null
    && !!s1a && !!s1b && s1b.estado === 'pausa' && s1b.pos === s1a.pos,
  { despachado: sinte, teclas: sp.teclas, clicks: sp.clicks, arranques: s1n, apretado: s1ap, pos: [s1a?.pos, s1b?.pos] });
  await fijar('A', 0); await sleep(100);

  await p.evaluate(() => { if (window.__tpStart) { AudioBufferSourceNode.prototype.start = window.__tpStart; delete window.__tpStart; } });
  await p.mouse.move(2, 2); await sleep(150);

  // ── x: la mezcla con el contexto vivo (A en pausa, B con n2) ──
  // x2 (1a T2): el grafo por deck: trim → aislador (LR4 250/2500, allpass en la rama de graves) → suma → lowpass → highpass
  // (el CFX) → vol → xf → bus → master → destination; un canal y un xf por deck. El filtro ya no está sobre el bus.
  const gr = await p.evaluate(() => { const g = window.__ac.grafo(); return g && { A: g.firma(g.A), B: g.firma(g.B), nXf: g.nXf, distintos: g.xfA !== g.xfB && g.volA !== g.volB && !!g.A && g.A.trim !== g.B?.trim }; });
  const firmaEsperada = 'trim(2) | lowpass@250/-3.0103 → lowpass@250/-3.0103 → allpass@2500/0.7071 → GainNode | highpass@250/-3.0103 → highpass@250/-3.0103 (2)'
    + ' | lowpass@2500/-3.0103 → lowpass@2500/-3.0103 → GainNode | highpass@2500/-3.0103 → highpass@2500/-3.0103 → GainNode'
    + ' | GainNode → BiquadFilterNode:lowpass → BiquadFilterNode:highpass → GainNode → GainNode → GainNode → GainNode → AudioDestinationNode';
  ok('x2_grafo_canal_vol_xf_bus_master', !!gr && gr.A === firmaEsperada && gr.B === firmaEsperada && gr.nXf === 2 && gr.distintos, gr);

  // Las lecturas van con los DOS decks sonando: Chromium sólo actualiza el .value de un AudioParam cuando
  // procesa su nodo, y un GainNode sin audio que le llegue (deck en pausa) no se procesa: su .value se queda
  // en el último valor calculado aunque la rampa ya esté programada (medido: en la 1.ª corrida, con A en
  // pausa, volA y xfA seguían en su valor inicial y volB, xfB y los filtros sí cambiaban).
  const tocarAmbos = async (sonar) => { for (const lado of LADOS_X) { const d = await deck(lado); if ((d.estado === 'sonando') !== sonar) { await p.locator(sel(lado, '.dj-play')).click(); await esperarDeck(lado, (x) => x.estado === (sonar ? 'sonando' : 'pausa'), 2000); } } };
  await tocarAmbos(true);
  // x3..x6 en una ventana: se cuentan las escrituras directas de .value, las rampas y los cambios de .type.
  const kx0 = await contadores();
  await moverMezcla('vol-a', 0.5);
  const lx3 = await asentarYLeer(), ux3 = await valoresUi();
  ok('x3_volumen_a_llega_a_su_gain', cercaAbs(lx3.volA, 0.25) && cercaAbs(lx3.volB, 1) && ux3['dj-vol-a'] === 0.5, { leido: lx3, ui: ux3['dj-vol-a'] });
  await moverMezcla('vol-b', 0.3);
  const lx4 = await asentarYLeer(), ux4 = await valoresUi();
  ok('x4_volumen_b_llega_a_su_gain', cercaAbs(lx4.volB, 0.09) && cercaAbs(lx4.volA, 0.25) && ux4['dj-vol-b'] === 0.3, { leido: lx4, ui: ux4['dj-vol-b'] });
  const xs = [];
  for (const x of [0, 0.25, 0.5, 0.75, 1]) {
    await moverMezcla('xf', x);
    const l = await asentarYLeer();
    xs.push({ x, a: l.xfA, b: l.xfB, potencia: l.xfA * l.xfA + l.xfB * l.xfB, ui: (await valoresUi())['dj-crossfader'] });
  }
  ok('x5_crossfader_igual_potencia_5_posiciones', xs.every((r) => cercaAbs(r.potencia, 1, 2e-3) && cercaAbs(r.a, Math.cos(r.x * Math.PI / 2)) && cercaAbs(r.b, Math.sin(r.x * Math.PI / 2)) && r.ui === r.x), { xs });
  // x6 (1a T4b): la perilla de Filtro de CADA canal mueve sólo el CFX de SU canal: A y B a lados opuestos (B = 1 − A) en 6
  // posiciones (0,49 y 0,51 caen en la zona muerta: plano).
  const filtrosX6 = [];
  for (const v of [0, 0.25, 0.49, 0.75, 1, 0.5]) {
    await fijarPerilla('A', 'filtro', v); await fijarPerilla('B', 'filtro', 1 - v);
    const l = await asentarYLeer();
    filtrosX6.push({ v, lp: l.lp, hp: l.hp, lpB: l.lpB, hpB: l.hpB, lpEsp: lpEsperada(2 * v - 1), hpEsp: hpEsperada(2 * v - 1), lpEspB: lpEsperada(1 - 2 * v), hpEspB: hpEsperada(1 - 2 * v),
      tipos: [l.lpTipo, l.hpTipo, l.lpTipoB, l.hpTipoB] });
  }
  ok('x6_filtro_de_cada_canal_mueve_solo_su_cfx', filtrosX6.every((r) => cercaHz(r.lp, r.lpEsp) && cercaHz(r.hp, r.hpEsp) && cercaHz(r.lpB, r.lpEspB) && cercaHz(r.hpB, r.hpEspB)
      && JSON.stringify(r.tipos) === JSON.stringify(['lowpass', 'highpass', 'lowpass', 'highpass'])), { filtros: filtrosX6 });
  const kx1 = await contadores();
  // 2 (vol) + 5×2 (crossfader) + 6×2×2 (filtro: cada posición cambia la perilla de cada canal, y cada cambio mueve el lowpass
  // y el highpass de SU canal) = 36 rampas como mínimo (el teclado da más: un paso por tecla).
  ok('x7_sin_escrituras_directas_y_con_setTargetAtTime', kx1.escrituras - kx0.escrituras === 0 && kx1.rampas - kx0.rampas >= 36 && kx1.tipos - kx0.tipos === 0,
    { escrituras: kx1.escrituras - kx0.escrituras, rampas: kx1.rampas - kx0.rampas, tipos: kx1.tipos - kx0.tipos });

  // x8: doble clic vuelve al valor por defecto (vol 1, crossfader 0,5 y, 1a T4b, las perillas de Filtro al centro, 0,5).
  // En las perillas es un doble clic de VERDAD (ratón): pasa por el pointerdown del arrastre.
  await moverMezcla('vol-a', 0.3); await moverMezcla('vol-b', 0.2); await moverMezcla('xf', 0.9); await fijarPerilla('A', 'filtro', 0.85); await fijarPerilla('B', 'filtro', 0.15);
  for (const s of Object.values(MZ)) await p.locator(s).dispatchEvent('dblclick');
  for (const lado of LADOS_X) await p.locator(perilla(lado, 'filtro')).dblclick();
  const lx8 = await asentarYLeer(), ux8 = await valoresUi(), px8 = await perillasUi();
  ok('x8_doble_clic_vuelve_al_valor_por_defecto', cercaAbs(lx8.volA, 1) && cercaAbs(lx8.volB, 1) && cercaAbs(lx8.xfA, Math.SQRT1_2) && cercaAbs(lx8.xfB, Math.SQRT1_2)
    && cercaHz(lx8.lp, NQ) && cercaHz(lx8.hp, HP0) && cercaHz(lx8.lpB, NQ) && cercaHz(lx8.hpB, HP0) && ux8['dj-vol-a'] === 1 && ux8['dj-vol-b'] === 1 && ux8['dj-crossfader'] === 0.5
    && px8['Filtro A']?.v === 0.5 && px8['Filtro B']?.v === 0.5, { leido: lx8, ui: ux8, filtros: px8 && [px8['Filtro A'], px8['Filtro B']] });
  // p1 (1a T4b): cada una de las 10 perillas mueve SÓLO su parámetro y SÓLO su lado en el master: se lleva UNA a un valor fuera
  // de la zona muerta (teclado), se leen los 10 parámetros de los dos canales y se exige ése en su curva y los otros 9 al centro;
  // el doble clic la devuelve. Al final, todo al centro (r1 lo necesita plano).
  const PRUEBA_P = { trim: 0.8, agudos: 0.2, medios: 0.7, graves: 0.1, filtro: 0.3 };
  const p1 = [];
  for (const lado of LADOS_X) for (const tipo of TIPOS_P) {
    await fijarPerilla(lado, tipo, PRUEBA_P[tipo]);
    const l = await asentarYLeer();
    p1.push({ perilla: `${tipo} ${lado}`, mal: difCanal(l, esperadoCanal({ [`${lado}.${tipo}`]: PRUEBA_P[tipo] })), v: (await perillasUi())[`${tipo[0].toUpperCase()}${tipo.slice(1)} ${lado}`]?.v });
    await p.locator(perilla(lado, tipo)).dblclick();
  }
  const l1f = await asentarYLeer(), mal1f = difCanal(l1f, esperadoCanal({}));
  ok('p1_cada_perilla_mueve_solo_su_parametro_y_su_lado_master', p1.length === 10 && p1.every((x) => x.mal.length === 0 && x.v === PRUEBA_P[x.perilla.split(' ')[0]]) && mal1f.length === 0,
    { p1, final: mal1f, leido: l1f });
  // r (1a T2, respuesta analítica (i)): |H(f)| del trim al vol de cada canal VIVO, compuesta con getFrequencyResponse sobre
  // las aristas reales (window.__ac.respuesta). x8 dejó todo al centro: plano. El kill de cada banda se calcula sustituyendo
  // su ganancia por 0 SÓLO en la cuenta (no hay UI de EQ todavía; los setters los prueba dj-unit). Profundidades de
  // 1a-DIAG (offline): graves −49,6 dB a 60 Hz y −32,1 a 100; medios −33,3 a 700 y −31,1 a 1 kHz; agudos −32,5 a 6 kHz y
  // −54,5 a 10 kHz. Fuera de la banda muerta el resto pasa (≥ −1 dB).
  const FR = Array.from({ length: 61 }, (_, i) => 20 * Math.pow(1000, i / 60));   // 20 Hz … 20 kHz
  const PUNTOS = [60, 100, 700, 1000, 6000, 10000];
  const resp = await p.evaluate(({ FR, PUNTOS }) => {
    const g = window.__ac.grafo();
    const r = {};
    for (const lado of ['A', 'B']) {
      const k = g?.[lado];
      if (!k?.graves || !k.medios || !k.agudos) return null;
      r[lado] = { plano: window.__ac.respuesta(lado, FR), ...Object.fromEntries(['graves', 'medios', 'agudos'].map((b) => [b, window.__ac.respuesta(lado, PUNTOS, [[k[b], 0]])])) };
    }
    return r;
  }, { FR, PUNTOS });
  const db = (x) => Math.round(x * 1000) / 1000;
  // El highpass en reposo a 2 Hz (Q_CFX = 0,707 dB de resonancia) colorea los graves extremos: +0,07 dB a 20 Hz (render
  // offline). Plano ±0,05 dB desde 40 Hz; de 20 a 40 Hz, ≤ 0,1 dB.
  const planoMax = (desde, hasta) => resp ? Math.max(...['A', 'B'].flatMap((l) => resp[l].plano.filter((_, i) => FR[i] >= desde && FR[i] < hasta).map((x) => Math.abs(x)))) : null;
  const pAlto = planoMax(40, Infinity), pBajo = planoMax(0, 40);
  ok('r1_respuesta_analitica_plana_al_centro', pAlto !== null && Number.isFinite(pAlto) && pAlto <= 0.05 && pBajo <= 0.1, { pAlto, pBajo, A: resp?.A.plano.map(db) });
  const kill = (l) => { const k = resp?.[l]; if (!k) return null; const [f60, f100, f700, f1k, f6k, f10k] = [0, 1, 2, 3, 4, 5];
    return { graves: k.graves[f60] <= -45 && k.graves[f100] <= -30 && k.graves[f6k] >= -1 && k.graves[f10k] >= -1,
      medios: k.medios[f700] <= -30 && k.medios[f1k] <= -30 && k.medios[f60] >= -1 && k.medios[f10k] >= -1,
      agudos: k.agudos[f6k] <= -30 && k.agudos[f10k] <= -50 && k.agudos[f60] >= -1 && k.agudos[f700] >= -1 }; };
  const kA = kill('A'), kB = kill('B');
  ok('r2_respuesta_analitica_kill_por_banda', !!kA && !!kB && Object.values(kA).every(Boolean) && Object.values(kB).every(Boolean),
    { kA, kB, puntos: PUNTOS, A: resp && Object.fromEntries(['graves', 'medios', 'agudos'].map((b) => [b, resp.A[b].map(db)])) });
  const difAB = resp ? Math.max(...['plano', 'graves', 'medios', 'agudos'].flatMap((c) => resp.A[c].map((x, i) => Math.abs(x - resp.B[c][i])))) : null;
  ok('r3_respuesta_analitica_a_igual_que_b', difAB !== null && difAB <= 1e-6, { difAB });

  // x10: en un control de la mezcla (range), F y M se tapan y las flechas no (como en la barra de posición).
  await p.evaluate(() => { window.__teclasRango = []; });
  await p.locator(MZ.xf).focus();
  for (const k of ['KeyF', 'KeyM', 'ArrowRight']) { await p.keyboard.press(k); await sleep(120); }
  const trx = await p.evaluate(() => window.__teclasRango);
  ok('x10_en_la_mezcla_f_y_m_tapadas_flechas_no', JSON.stringify(trx) === JSON.stringify([['KeyF', true], ['KeyM', true], ['ArrowRight', false]]), { trx });
  await p.evaluate(() => document.activeElement?.blur());
  await moverMezcla('xf', 0.5);
  await tocarAmbos(false);

  // p2 (1a T4b): el teclado completo sobre una perilla (Graves B): ↑/→ +0,01, ↓/← −0,01, Mayús+flecha ±0,1, RePág/AvPág
  // ±0,1, Fin 1, Inicio 0; Espacio y Enter NO hacen nada (ni mueven la perilla ni dan play); el foco queda en la perilla; el
  // doble clic la lleva al centro. Las otras 9 no se mueven. Cada valor se lee del DOM tras el render (el valor del motor).
  const TECLAS_P2 = [['ArrowUp', 0.51], ['ArrowRight', 0.52], ['ArrowDown', 0.51], ['ArrowLeft', 0.5], ['ArrowLeft', 0.49], ['Shift+ArrowUp', 0.59], ['Shift+ArrowRight', 0.69],
    ['PageUp', 0.79], ['PageDown', 0.69], ['Shift+ArrowDown', 0.59], ['Shift+ArrowLeft', 0.49], ['End', 1], ['Space', 1], ['Enter', 1], ['Home', 0], ['Space', 0], ['Enter', 0]];
  await p.locator(perilla('B', 'graves')).focus();
  const kb2 = [];
  for (const [k] of TECLAS_P2) { await p.keyboard.press(k); await pintado(); kb2.push((await perillasUi())['Graves B']?.v); }
  const foco2 = await p.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? null);
  const decks2 = [(await deck('A')).estado, (await deck('B')).estado];
  await p.locator(perilla('B', 'graves')).dblclick();
  const pu2 = await perillasUi();
  ok('p2_perilla_teclado_completo_y_doble_clic', kb2.every((v, i) => v === TECLAS_P2[i][1]) && foco2 === 'Graves B' && decks2.every((e) => e === 'pausa')
    && Object.keys(pu2).length === 10 && Object.values(pu2).every((x) => x.v === 0.5), { kb2, esperado: TECLAS_P2.map((x) => x[1]), foco2, decks2, final: pu2 });
  await p.evaluate(() => document.activeElement?.blur());

  // p3 (1a T4b): el ARRASTRE vertical (Trim A, decks en pausa): 12 movimientos de 5 px hacia arriba (+0,3) y 10 de 8 px con Mayús
  // (fino ×0,1: +0,04) → 0,84. Durante el arrastre la perilla se pinta (aria-valuenow y el giro, en el DOM) y React NO hace
  // ningún commit (window.__commits, el hook de las devtools); al soltar, un render (refrescar) que deja 0,84: el valor ya
  // estaba en el motor (si no, el render lo devolvería a 0,5). Después, con los decks sonando, el trim de A es el de 0,84 y lo
  // demás sigue al centro. Registro: los commits en una ventana quieta del mismo largo (sin arrastre).
  const caja3 = await p.locator(perilla('A', 'trim')).boundingBox();
  const cx3 = caja3.x + caja3.width / 2, cy3 = caja3.y + caja3.height / 2;
  const cQuieto0 = await p.evaluate(() => window.__commits), tQuieto = Date.now();
  await p.mouse.move(cx3 + 200, cy3 + 200);
  for (let i = 1; i <= 22; i++) await p.mouse.move(cx3 + 200, cy3 + 200 + i);
  REG.p3_commits_quieto = { commits: (await p.evaluate(() => window.__commits)) - cQuieto0, ms: Date.now() - tQuieto };
  await p.mouse.move(cx3, cy3); await p.mouse.down();
  const c3a = await p.evaluate(() => window.__commits), t3 = Date.now();
  for (let i = 1; i <= 12; i++) await p.mouse.move(cx3, cy3 - 5 * i);
  await pintado();
  const mitad3 = await p.evaluate(() => ({ commits: window.__commits })), pm3 = (await perillasUi())['Trim A'];
  await p.keyboard.down('Shift');
  for (let i = 1; i <= 10; i++) await p.mouse.move(cx3, cy3 - 60 - 8 * i);
  await p.keyboard.up('Shift');
  await pintado();
  const c3b = await p.evaluate(() => window.__commits), ms3 = Date.now() - t3;
  await p.mouse.up(); await pintado();
  const c3c = await p.evaluate(() => window.__commits), pf3 = (await perillasUi())['Trim A'];
  await tocarAmbos(true);
  const l3 = await asentarYLeer(), mal3 = difCanal(l3, esperadoCanal({ 'A.trim': 0.84 }));
  REG.p3_arrastre = { pointermove: 22, commitsDurante: c3b - c3a, commitsAlSoltar: c3c - c3b, ms: ms3 };
  ok('p3_perilla_arrastre_sin_react_por_cuadro', mitad3.commits - c3a === 0 && c3b - c3a === 0 && c3c - c3b >= 1 && pm3?.v === 0.8 && Math.abs(pm3.giro - 81) < 1e-3
    && pf3?.v === 0.84 && Math.abs(pf3.giro - 91.8) < 1e-3 && pf3.t === 'Trim A +4,0 dB' && mal3.length === 0,
  { commitsDurante: c3b - c3a, commitsAlSoltar: c3c - c3b, mitad: pm3, final: pf3, mal: mal3, trimA: l3?.trimA, esperado: trimEsp(0.84) });
  await p.locator(perilla('A', 'trim')).dblclick();
  await tocarAmbos(false);
  await p.evaluate(() => document.activeElement?.blur());

  // Más de 900 s: aviso y NO se baja nada; el deck queda como estaba.
  const s1 = streams.length;
  await cargarEn('A', larga); await sleep(400);
  const dl = await deck('A');
  ok('m9_larga_avisa_y_no_baja', /15 minutos/.test(dl.aviso ?? '') && dl.titulo === n1.title && dl.estado === 'pausa' && streams.length === s1, { aviso: dl.aviso, pedidos: streams.length - s1 });
  await p.locator(sel('A', '.dj-cancelar')).click();

  // 96 kHz: aviso ANTES de bajar; «Cancelar» no baja; «Cargar igual» carga.
  const s2 = streams.length;
  await cargarEn('B', hires); await sleep(400);
  const dh = await deck('B');
  await p.locator(sel('B', '.dj-cancelar')).click(); await sleep(200);
  const dhc = await deck('B');
  ok('m10_96k_avisa_antes_de_bajar', /kHz/.test(dh.aviso ?? '') && dh.confirmar && streams.length === s2 && dhc.aviso === null && dhc.titulo === n2.title, { aviso: dh.aviso, pedidos: streams.length - s2, despues: dhc.titulo });
  await cargarEn('B', hires); await sleep(300);
  await p.locator(sel('B', '.dj-confirmar')).click();
  const dhi = await esperarDeck('B', (d) => d.estado === 'pausa' && d.titulo === hires.title);
  ok('m11_96k_cargar_igual_carga', !!dhi && streams.slice(s2).some((s) => s.path === `/stream/${hires.id}`), { titulo: dhi?.titulo });

  // Memoria con la tasa REAL del contexto (44 100): la pista más larga ≤ 900 s queda bajo 400 MB, así que
  // NO avisa y se baja directo, sin «Cargar igual». La estimación sale de la tasa que tiene el contexto
  // de verdad, no de una constante del test.
  const tasaCtx = await p.evaluate(() => window.__ac?.lista.at(-1)?.sampleRate ?? null);
  const memEst = Math.round(pesada.duration * tasaCtx * 2 * 4);
  const s3 = streams.length;
  await cargarEn('B', pesada); await sleep(400);
  const dm = await deck('B');
  ok('m11b_memoria_a_44100_no_avisa', tasaCtx === 44100 && memEst < 400_000_000 && dm.aviso === null && !dm.confirmar,
    { tasaCtx, memEst, duracion: pesada.duration, aviso: dm.aviso, confirmar: dm.confirmar });
  const dmi = await esperarDeck('B', (d) => d.estado === 'pausa' && d.titulo === pesada.title);
  ok('m11c_pesada_se_baja_directo', !!dmi && streams.slice(s3).filter((s) => s.path === `/stream/${pesada.id}`).length === 1, { titulo: dmi?.titulo, registro: dmi?.registro });

  // x9: los valores de la mezcla sobreviven a play, seek y cargar otra pista (los nodos no se recrean).
  // Con los dos decks sonando (ver tocarAmbos); cargar otra pista en B la deja en pausa, con su gain ya aplicado.
  await tocarAmbos(true);
  await moverMezcla('vol-a', 0.5); await moverMezcla('vol-b', 0.3); await moverMezcla('xf', 0.25); await fijarPerilla('A', 'filtro', 0.7); await fijarPerilla('B', 'filtro', 0.7);
  const antesX9 = await asentarYLeer();
  await fijar('A', 30); await sleep(150);
  await cargarEn('B', n3);
  const dx9 = await esperarDeck('B', (d) => d.estado === 'pausa' && d.titulo === n3.title);
  const despuesX9 = await asentarYLeer(), ux9 = await valoresUi(), px9 = await perillasUi();
  const esperadoX9 = { volA: 0.25, volB: 0.09, xfA: Math.cos(0.25 * Math.PI / 2), xfB: Math.sin(0.25 * Math.PI / 2), lp: NQ, hp: hpEsperada(0.4) };
  const igualX9 = (l) => cercaAbs(l.volA, esperadoX9.volA) && cercaAbs(l.volB, esperadoX9.volB) && cercaAbs(l.xfA, esperadoX9.xfA) && cercaAbs(l.xfB, esperadoX9.xfB) && cercaHz(l.lp, esperadoX9.lp) && cercaHz(l.hp, esperadoX9.hp) && cercaHz(l.lpB, esperadoX9.lp) && cercaHz(l.hpB, esperadoX9.hp);
  ok('x9_mezcla_sobrevive_play_seek_cargar', igualX9(antesX9) && igualX9(despuesX9) && !!dx9
    && ux9['dj-vol-a'] === 0.5 && ux9['dj-vol-b'] === 0.3 && ux9['dj-crossfader'] === 0.25 && px9['Filtro A']?.v === 0.7 && px9['Filtro B']?.v === 0.7,
  { antes: antesX9, despues: despuesX9, esperado: esperadoX9, ui: ux9, filtros: px9 && [px9['Filtro A'], px9['Filtro B']], b: dx9?.titulo });
  await p.locator(sel('A', '.dj-play')).click(); await esperarDeck('A', (d) => d.estado === 'pausa', 2000);

  // ── k: el DDJ-400 por Web MIDI (sub-paso d), con el requestMIDIAccess FALSO del init script ──
  // Mensajes: MSB en cc N, LSB en cc N + 32. par(status, N, v14) → [MSB, LSB].
  const par = (st, n, v14) => [[st, n, v14 >> 7], [st, n + 32, v14 & 127]];
  // 1a T5: por canal. fil = CFX del canal 1 (7:23, Filtro A) y filB = CFX del canal 2 (7:24, Filtro B), los dos verificados.
  const MIDI = { volA: [0xb0, 19], volB: [0xb1, 19], xf: [0xb6, 31], fil: [0xb6, 23], filB: [0xb6, 24] };
  // La marca «sin sincronizar» de las 10 perillas, en el orden de PERILLAS_K: '1' = marcada (aro punteado + coletilla).
  const PERILLAS_K = ['Trim A', 'Agudos A', 'Medios A', 'Graves A', 'Filtro A', 'Trim B', 'Agudos B', 'Medios B', 'Graves B', 'Filtro B'];
  const COLETILLA = ', sin sincronizar con la controladora';
  const marcasK = (pu) => PERILLAS_K.map((k) => (pu[k]?.marca && pu[k].t.endsWith(COLETILLA) ? '1' : !pu[k]?.marca && !pu[k]?.t.endsWith(COLETILLA) ? '0' : '?')).join('');
  const midi = (cual, v14) => par(MIDI[cual][0], MIDI[cual][1], v14);
  const enviarMidi = (lista) => p.evaluate((l) => window.__fm.enviar(l), lista);
  const oyentesMidi = () => p.evaluate(() => window.__fm.oyentes());
  const textoMidi = () => p.evaluate(() => ({ estado: document.querySelector('.dj-midi')?.dataset.estado ?? null, texto: document.querySelector('.dj-midi-estado')?.textContent ?? null, boton: !!document.querySelector('.dj-midi-conectar') }));
  const esperarMidi = (estadoQuerido, ms = 4000) => esperar(async () => { const t = await textoMidi(); return t.estado === estadoQuerido ? t : null; }, ms);
  const dosCuadros = () => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const pos14 = (v) => v / 16383;

  // k0: el permiso se pide con el clic, no al cargar: hasta acá, 0 pedidos. Clic → requestMIDIAccess({ sysex: false })
  // una vez, entrada «DDJ-400» (no la otra), un oyente en ella y uno de statechange en el acceso.
  const k0antes = await p.evaluate(() => window.__fm.pedidos.length);
  const t0 = await textoMidi();
  await p.locator('.dj-midi-conectar').click();
  const tk0 = await esperarMidi('conectado');
  const pedidos = await p.evaluate(() => window.__fm.pedidos);
  const oy0 = await oyentesMidi();
  const pk0 = await perillasUi();
  const bordes = () => p.evaluate(() => Object.fromEntries(['Filtro A', 'Trim A'].map((k) => { const d = document.querySelector(`.dj-perilla [aria-label="${k}"]`); const cs = d && getComputedStyle(d); return [k, cs ? `${cs.borderTopStyle} ${cs.borderTopWidth}` : null]; })));
  const borde0 = await bordes();
  ok('k0_conectar_pide_permiso_al_clic', k0antes === 0 && t0.boton && t0.estado === 'inactivo' && pedidos.length === 1 && JSON.stringify(pedidos[0]) === JSON.stringify({ sysex: false })
    && tk0?.texto === 'Conectado: DDJ-400' && !tk0.boton && oy0.ddj === 1 && oy0.otro === 0 && oy0.estado === 1, { antes: k0antes, t0, tk0, pedidos, oy0 });

  // k1..k3 con los dos decks sonando (el .value de un AudioParam no se actualiza sin audio, ver x).
  await tocarAmbos(true);
  const kk0 = await contadores();
  // k1: cada control llega a SU AudioParam, y la UI lo sigue (data-valor = la posición exacta).
  // 1a T5: 7:23 sólo mueve el Filtro A y 7:24 sólo el Filtro B (antes 7:23 movía los dos). 1.ª tanda: A paso alto, B paso
  // bajo; 2.ª: al revés. (Trim y EQ sin diag: k15.)
  await enviarMidi([...midi('volA', 12000), ...midi('volB', 4000), ...midi('xf', 3000), ...midi('fil', 13000), ...midi('filB', 3000)]);
  const lk1 = await asentarYLeer(); await dosCuadros(); const uk1 = await valoresUi(), pk1 = await perillasUi(), borde1 = await bordes();
  await enviarMidi([...midi('fil', 2000), ...midi('filB', 14000)]);
  const lk1b = await asentarYLeer(); await dosCuadros(); const uk1b = await valoresUi(), pk1b = await perillasUi();
  const fA = 2 * pos14(13000) - 1, fB = 2 * pos14(3000) - 1, fA2 = 2 * pos14(2000) - 1, fB2 = 2 * pos14(14000) - 1;
  ok('k1_cada_control_llega_a_su_audioparam', cercaAbs(lk1.volA, pos14(12000) ** 2) && cercaAbs(lk1.volB, pos14(4000) ** 2)
    && cercaAbs(lk1.xfA, Math.cos(pos14(3000) * Math.PI / 2)) && cercaAbs(lk1.xfB, Math.sin(pos14(3000) * Math.PI / 2))
    && cercaHz(lk1.hp, hpEsperada(fA)) && cercaHz(lk1.lp, NQ) && cercaHz(lk1.lpB, lpEsperada(fB)) && cercaHz(lk1.hpB, HP0)
    && cercaHz(lk1b.lp, lpEsperada(fA2)) && cercaHz(lk1b.hp, HP0) && cercaHz(lk1b.hpB, hpEsperada(fB2)) && cercaHz(lk1b.lpB, NQ)
    && uk1['dj-vol-a'] === pos14(12000) && uk1['dj-vol-b'] === pos14(4000) && uk1['dj-crossfader'] === pos14(3000)
    && pk1['Filtro A']?.v === pos14(13000) && pk1['Filtro B']?.v === pos14(3000) && pk1b['Filtro A']?.v === pos14(2000) && pk1b['Filtro B']?.v === pos14(14000),
  { lk1, lk1b, uk1, uk1b, filtros: [pk1['Filtro A'], pk1['Filtro B'], pk1b['Filtro A'], pk1b['Filtro B']] });
  // k1b (1a T4b, T5): cada Filtro del DDJ mueve SU perilla: su aria-valuetext y su giro siguen al cambio por MIDI (pintado
  // sobre el nodo, sin render), con la frecuencia REAL del CFX; las otras 8 (todavía sin mensaje: marcadas) siguen al centro.
  const hzP = (hz) => `${Math.round(hz)} Hz`;   // las dos frecuencias de k1 quedan bajo 1 kHz
  const CENTRO_P = (l) => ({ [`Trim ${l}`]: `Trim ${l} 0,0 dB`, [`Agudos ${l}`]: `Agudos ${l}: plano`, [`Medios ${l}`]: `Medios ${l}: plano`, [`Graves ${l}`]: `Graves ${l}: plano` });
  const otrasOk = (pu) => Object.entries({ ...CENTRO_P('A'), ...CENTRO_P('B') }).every(([k, t]) => (pu[k]?.t ?? '').replace(COLETILLA, '') === t && pu[k].v === 0.5 && pu[k].giro === 0);
  const giroEsp = (v) => (v - 0.5) * 270;   // el navegador serializa el transform con ~6 cifras: se compara a 1e-3 grados
  const hzK = (hz) => (hz >= 1000 ? `${String(Math.round(hz / 100) / 10).replace('.', ',')} kHz` : hzP(hz));   // = khz() de formato.js
  const txtK = { A1: `Filtro A: paso alto ${hzK(hpEsperada(fA))}`, B1: `Filtro B: paso bajo ${hzK(lpEsperada(fB))}`,
    A2: `Filtro A: paso bajo ${hzK(lpEsperada(fA2))}`, B2: `Filtro B: paso alto ${hzK(hpEsperada(fB2))}` };
  ok('k1b_aria_valuetext_de_cada_perilla_tras_midi', pk1['Filtro A']?.t === txtK.A1 && pk1['Filtro B']?.t === txtK.B1 && pk1b['Filtro A']?.t === txtK.A2 && pk1b['Filtro B']?.t === txtK.B2
      && Math.abs(pk1['Filtro A'].giro - giroEsp(pos14(13000))) < 1e-3 && Math.abs(pk1['Filtro B'].giro - giroEsp(pos14(3000))) < 1e-3
      && Math.abs(pk1b['Filtro A'].giro - giroEsp(pos14(2000))) < 1e-3 && Math.abs(pk1b['Filtro B'].giro - giroEsp(pos14(14000))) < 1e-3 && otrasOk(pk1) && otrasOk(pk1b),
  { k1: pk1, k1b: pk1b, esperado: txtK });
  // k11 (1a T5): la marca «sin sincronizar» SIN diag: al conectar, las 10 (los 13 controles están verificados), con aro
  // (data-sin-sync, punteado de 2 px) y coletilla; se limpia con el primer mensaje de CADA una: tras k1 sólo los dos Filtro.
  // (Al reconectar vuelve: k5.)
  REG.k11 = { alConectar: marcasK(pk0), trasK1: marcasK(pk1), borde: borde0, bordeTrasK1: borde1 };
  ok('k11_marca_sin_diag_al_conectar_y_se_limpia_por_perilla', marcasK(pk0) === '1111111111' && marcasK(pk1) === '1111011110' && marcasK(pk1b) === '1111011110'
    && borde0['Filtro A'] === 'dotted 2px' && borde0['Trim A'] === 'dotted 2px' && borde1['Filtro A'] === 'solid 1px' && borde1['Trim A'] === 'dotted 2px', REG.k11);
  // k15 (1a T5, cierre): SIN ?diag=1, Trim y EQ de los dos decks responden (verificados con la DDJ-400 real): cada par de 14 bits
  // mueve su perilla y su lado, y se le va la marca; después las 8 vuelven al centro por MIDI (8192: zona muerta) para no
  // tocar el audio de lo que sigue.
  const PAR_K15 = [['Trim A', 0xb0, 4, 1000], ['Agudos A', 0xb0, 7, 3000], ['Medios A', 0xb0, 11, 5000], ['Graves A', 0xb0, 15, 15000],
    ['Trim B', 0xb1, 4, 2000], ['Agudos B', 0xb1, 7, 4000], ['Medios B', 0xb1, 11, 12000], ['Graves B', 0xb1, 15, 14000]];
  await enviarMidi(PAR_K15.flatMap(([, st, cc, v14]) => par(st, cc, v14))); await dosCuadros();
  const pk15 = await perillasUi();
  const mal15 = PAR_K15.filter(([nom, , , v14]) => pk15[nom]?.v !== pos14(v14) || pk15[nom].marca || Math.abs(pk15[nom].giro - giroEsp(pos14(v14))) >= 1e-3).map(([n]) => n);
  await enviarMidi(PAR_K15.flatMap(([, st, cc]) => par(st, cc, 8192))); await dosCuadros();
  const pk15c = await perillasUi();
  REG.k15 = { marcas: marcasK(pk15), mal: mal15 };
  ok('k15_sin_diag_trim_y_eq_responden', mal15.length === 0 && marcasK(pk15) === '0000000000' && PAR_K15.every(([nom]) => pk15c[nom]?.v === pos14(8192)),
    { ...REG.k15, perillas: pk15 });
  // k2: los 14 bits: 0 → 0, 16383 → 1, (100 << 7 | 50) = 12850; el centro 8192 del crossfader = 0,50003 y
  // el del filtro cae en la zona muerta (1a T2: lp 22 050 y hp 2 en los dos canales).
  const v = [];
  for (const [cual, v14] of [['volA', 0], ['volA', 16383], ['volA', 12850]]) { await enviarMidi(midi(cual, v14)); await dosCuadros(); v.push((await valoresUi())['dj-vol-a']); }
  await enviarMidi([...midi('xf', 8192), ...midi('fil', 8192), ...midi('filB', 8192)]);
  const lk2 = await asentarYLeer(); await dosCuadros(); const uk2 = await valoresUi(), pk2 = await perillasUi();
  ok('k2_14_bits_y_centro_del_filtro_en_zona_muerta', v[0] === 0 && v[1] === 1 && v[2] === pos14(12850) && uk2['dj-crossfader'] === pos14(8192)
    && Math.abs(uk2['dj-crossfader'] - 0.50003) < 1e-5 && ['A', 'B'].every((l) => cercaAbs(pk2[`Filtro ${l}`]?.v, pos14(8192), 1e-12) && pk2[`Filtro ${l}`].t === `Filtro ${l}: plano`) && cercaHz(lk2.lp, NQ) && cercaHz(lk2.hp, HP0) && cercaHz(lk2.lpB, NQ) && cercaHz(lk2.hpB, HP0)
    && cercaAbs(lk2.volA, pos14(12850) ** 2) && cercaAbs(lk2.xfA, Math.cos(pos14(8192) * Math.PI / 2)), { v, uk2, lk2, filtros: pk2 && [pk2['Filtro A'], pk2['Filtro B']] });
  // k3: duplicados: MSB, MSB, LSB, LSB idénticos de a pares → 2 setTargetAtTime (uno por valor nuevo), no 4.
  const r3a = (await contadores()).rampas;
  await enviarMidi([[0xb0, 19, 90], [0xb0, 19, 90], [0xb0, 51, 33], [0xb0, 51, 33]]);
  const r3b = (await contadores()).rampas;
  const lk3 = await asentarYLeer();
  ok('k3_duplicados_no_generan_rampas_extra', r3b - r3a === 2 && cercaAbs(lk3.volA, pos14(90 * 128 + 33) ** 2), { rampas: r3b - r3a, volA: lk3.volA });
  // k4: durante todo k1..k3, 0 escrituras directas de .value y 0 cambios de .type; sí setTargetAtTime.
  const kk1 = await contadores();
  ok('k4_midi_sin_escrituras_directas_con_setTargetAtTime', kk1.escrituras - kk0.escrituras === 0 && kk1.tipos - kk0.tipos === 0 && kk1.rampas - kk0.rampas >= 20,
    { escrituras: kk1.escrituras - kk0.escrituras, tipos: kk1.tipos - kk0.tipos, rampas: kk1.rampas - kk0.rampas });

  // k10: avisos agrupados por cuadro: 60 mensajes, cada uno en su tarea → la UI cambia a lo sumo un par de
  // veces (no 60) y termina en el último valor.
  await enviarMidi([[0xb0, 19, 50]]);
  await dosCuadros();
  const k10 = await p.evaluate(async () => {
    const el = document.querySelector('.dj-vol-a .dj-control-valor');
    let cambios = 0;
    const mo = new MutationObserver((rs) => { cambios += rs.length ? 1 : 0; });
    mo.observe(el, { attributes: true, attributeFilter: ['data-valor'] });
    await window.__fm.enviarEnTareas(Array.from({ length: 60 }, (_, i) => [0xb0, 51, i + 1]));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))));
    mo.disconnect();
    return { cambios, final: Number(el.dataset.valor) };
  });
  ok('k10_ui_agrupada_por_cuadro', k10.cambios >= 1 && k10.cambios <= 4 && k10.final === pos14(50 * 128 + 60), k10);

  // k5: desconexión (statechange) → «desconectado», sin oyente, y un mensaje no mueve nada; vuelve → reconecta.
  await p.evaluate(() => window.__fm.desconectar());
  const tk5 = await esperarMidi('desconectado');
  const oy5 = await oyentesMidi();
  const r5a = (await contadores()).rampas;
  await enviarMidi(midi('volA', 1000));
  const r5b = (await contadores()).rampas;
  await p.evaluate(() => window.__fm.reconectar());
  const tk5b = await esperarMidi('conectado');
  const oy5b = await oyentesMidi();
  await dosCuadros();
  const mk5 = marcasK(await perillasUi());
  await enviarMidi(midi('volA', 6000));
  const lk5 = await asentarYLeer();
  ok('k5_desconecta_y_reconecta', tk5?.texto === 'Controladora desconectada' && oy5.ddj === 0 && r5b === r5a && tk5b?.texto === 'Conectado: DDJ-400' && oy5b.ddj === 1 && oy5b.estado === 1
    && cercaAbs(lk5.volA, pos14(6000) ** 2) && mk5 === '1111111111', { tk5, oy5, rampasDesconectado: r5b - r5a, tk5b, oy5b, volA: lk5.volA, marcas: mk5 });
  await tocarAmbos(false);

  // 401 y HTML con 200: aviso en pantalla, deck A intacto, sin errores de página.
  const errAntes = errores.length;
  const regA = (await deck('A')).registro;
  for (const [nombre, resp, patron] of [
    ['m12_401_avisa_y_deck_intacto', { status: 401, contentType: 'application/json', body: '{"error":"Unauthorized"}' }, /sesión/],
    ['m13_html_200_avisa_y_deck_intacto', { status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html><title>Sign in</title><p>Cloudflare Access</p>' }, /página/],
  ]) {
    await p.route('**/stream/**', (r) => r.fulfill(resp));
    await cargarEn('A', n3);
    const da = await esperarDeck('A', (d) => d.estado !== 'cargando' && !!d.aviso, 5000) ?? await deck('A');
    ok(nombre, patron.test(da.aviso ?? '') && da.titulo === n1.title && da.estado === 'pausa' && JSON.stringify(da.registro) === JSON.stringify(regA) && errores.length === errAntes,
      { aviso: da.aviso, titulo: da.titulo, estado: da.estado, errores: errores.slice(errAntes) });
    await p.unroute('**/stream/**');
    await p.locator(sel('A', '.dj-cancelar')).click().catch(() => {});
  }

  // Salir de /dj cierra el contexto; volver no crea uno hasta cargar; nunca hay dos vivos.
  await p.locator('.dj-buscar').fill('');
  await irA('Biblioteca'); await sleep(400);
  const fuera2 = await ac();
  ok('m14_salir_cierra_el_contexto', fuera2.creados === 1 && fuera2.vivos === 0 && fuera2.estados.every((s) => s === 'closed'), fuera2);
  const oyFuera = await oyentesMidi();
  await irA('Modo DJ'); await p.waitForSelector('.dj-fila', { timeout: 15000 }).catch(() => {}); await sleep(300);
  const vuelta0 = await ac();
  await cargarEn('A', n1);
  const dv = await esperarDeck('A', (d) => d.estado === 'pausa');
  const vuelta1 = await ac();
  const tasa2 = await p.evaluate(() => ({ opciones: window.__ac?.opciones[1] ?? null, tasa: window.__ac?.lista[1]?.sampleRate ?? null }));
  ok('m15_volver_crea_uno_nuevo_al_cargar', vuelta0.creados === 1 && vuelta0.vivos === 0 && !!dv && vuelta1.creados === 2 && vuelta1.vivos === 1
    && tasa2.opciones?.sampleRate === 44100 && tasa2.tasa === 44100, { vuelta0, vuelta1, tasa2 });
  ok('m16_nunca_dos_contextos_vivos', vuelta1.maxVivos === 1, { maxVivos: vuelta1.maxVivos });
  // k6: salir de /dj quita los oyentes MIDI; al volver (permiso ya concedido) conecta solo y hay UNO de cada uno.
  const tk6 = await esperarMidi('conectado');
  const oyVuelta = await oyentesMidi();
  ok('k6_salir_y_volver_no_duplica_oyentes', oyFuera.ddj === 0 && oyFuera.estado === 0 && tk6?.texto === 'Conectado: DDJ-400' && oyVuelta.ddj === 1 && oyVuelta.estado === 1 && oyVuelta.otro === 0, { oyFuera, oyVuelta, tk6 });
  await p.locator('.dj-buscar').fill('');

  // ── d6: con radio activa /dj no pausa nada ──
  // Se sale de /dj ANTES del play: desde f1, el reproductor normal que arranca en /dj sin radio lo pausa FrenoDj.
  await irA('Radio');
  await p.evaluate((pistas) => window.__player().play(pistas, 1), pistas);
  await esperar(async () => (await estado()).isPlaying, 4000);
  await p.locator('.main-content .radio-btn', { hasText: 'Iniciar radio' }).click();
  const anfitrion = await esperar(() => p.evaluate(() => !!document.querySelector('.radio-terminar')), 6000);
  ok('d6_0_radio_iniciada', !!anfitrion);
  if (anfitrion) {
    const r0 = await estado();
    const acR0 = await ac();
    await irA('Modo DJ'); await sleep(700);
    const r1 = await estado();
    const acR1 = await ac();
    const decksConRadio = await p.locator('.dj-deck').count();
    ok('d6_1_aviso_sal_de_la_radio', r1.ruta === '/dj' && r1.avisoRadio === 'Sal de la radio para usar el Modo DJ', { ruta: r1.ruta, avisoRadio: r1.avisoRadio });
    ok('d6_2_no_pausa', r0.isPlaying === true && r1.isPlaying === true && r1.paused === false && r1.pausas === r0.pausas, { antes: r0.isPlaying, despues: r1.isPlaying, pausas: r1.pausas - r0.pausas });
    ok('d6_3_barra_visible', r1.barra !== 'none', { barra: r1.barra });
    // Sub-paso b: con radio NO se monta la consola y no se construye ningún AudioContext.
    ok('d6_5_con_radio_sin_consola_ni_audiocontext', acR1.creados === acR0.creados && acR1.vivos === 0 && decksConRadio === 0, { antes: acR0.creados, despues: acR1.creados, vivos: acR1.vivos, decks: decksConRadio });
    // d6_4: con radio el Modo DJ tampoco tapa teclas. Calca d3_4 al revés (suena → Espacio → pausa):
    // el Espacio llega al atajo de PlayerContext, que llama al pause() nativo y deja isPlaying=false.
    const k0 = await estado(); await tecla('Space');
    const k1 = await esperar(async () => { const s = await estado(); return s.isPlaying === false ? s : null; }, 2000) ?? await estado();
    ok('d6_4_con_radio_espacio_llega_al_reproductor', k0.isPlaying === true && k1.pausas - k0.pausas >= 1 && k1.isPlaying === false && k1.ruta === '/dj', { antes: k0.isPlaying, despues: k1.isPlaying, pausas: k1.pausas - k0.pausas, ruta: k1.ruta });
    // f1_5: con radio el freno no actúa: la tecla multimedia play suena en /dj, sin pausa ni aviso.
    const q0 = await estado();
    await p.evaluate(() => window.__ms?.play?.());
    await esperar(async () => (await estado()).isPlaying, 2000);
    await sleep(700);
    const q1 = await estado();
    ok('f1_5_con_radio_no_pausa_ni_avisa', q0.isPlaying === false && q1.plays - q0.plays >= 1 && q1.pausas === q0.pausas && q1.isPlaying === true && q1.paused === false
      && q1.ruta === '/dj' && q1.avisoNormal === null, { plays: q1.plays - q0.plays, pausas: q1.pausas - q0.pausas, isPlaying: q1.isPlaying, aviso: q1.avisoNormal });
    await p.evaluate(() => window.__player().pause()); await sleep(300);
    await irA('Radio');
    await p.getByRole('button', { name: 'Terminar radio' }).click(); await sleep(250);
    await p.getByRole('button', { name: 'Sí, terminar' }).click();
    const fin = await esperar(() => p.evaluate(() => !document.querySelector('.radio-terminar')), 6000);
    REG.radio_terminada = !!fin;
  }

  // ── k (final): recargas con otra configuración del MIDI falso. Van al final porque recargan la página.
  const recargarDj = async (cfg, ruta = '/dj') => {
    await p.evaluate((c) => { if (c) sessionStorage.setItem('__fmCfg', JSON.stringify(c)); else sessionStorage.removeItem('__fmCfg'); }, cfg);
    await p.goto(BASE + ruta);
    await p.waitForSelector('.dj-mezcla', { timeout: 15000 }).catch(() => {});
    await sleep(400);
  };
  // k7: sin Web MIDI → sin botón, un texto corto y sin errores de página.
  const errK7 = errores.length;
  await recargarDj({ soporte: false });
  const tk7 = await textoMidi();
  ok('k7_sin_web_midi_sin_boton_ni_error', !tk7.boton && tk7.estado === 'sin-soporte' && tk7.texto === 'Este navegador no tiene Web MIDI' && errores.length === errK7, { tk7, errores: errores.slice(errK7) });
  // k8: permiso denegado → el aviso (ya al montar, por permissions.query) y, con el clic, sigue el aviso; sin errores.
  const errK8 = errores.length;
  await recargarDj({ permiso: 'denied' });
  const tk8a = await textoMidi();
  await p.locator('.dj-midi-conectar').click(); await sleep(300);
  const tk8b = await textoMidi();
  const ped8 = await p.evaluate(() => window.__fm.pedidos.length);
  ok('k8_permiso_denegado_avisa_sin_error', tk8a.texto === 'Permiso de MIDI denegado' && tk8b.texto === 'Permiso de MIDI denegado' && tk8b.boton && ped8 === 1 && errores.length === errK8,
    { tk8a, tk8b, pedidos: ped8, errores: errores.slice(errK8) });
  // k9: /dj?diag=1 expone window.__djMidi; mide (con un deck sonando) un retraso por cada mensaje que llega al
  // setter; reiniciar() vacía. Layout canoniza la URL a /dj (la query desaparece de la barra).
  await recargarDj(null, '/dj?diag=1');
  const d9 = await p.evaluate(() => ({ hay: typeof window.__djMidi?.stats === 'function' && typeof window.__djMidi?.reiniciar === 'function', url: location.pathname + location.search, stats: window.__djMidi?.stats() ?? null }));
  // cd1: con ?diag=1, window.__djCue con sus 6 funciones (y sólo ésas); el cue sin salida y sin contexto.
  const FN_CUE = ['fijarSalidaCue', 'fijarCue', 'fijarVolumenCue', 'fijarDesfaseCue', 'cue', 'diag'];
  const cd1 = await p.evaluate((fns) => {
    const c = window.__djCue;
    return { claves: c ? Object.keys(c).sort() : null, funciones: c ? fns.every((k) => typeof c[k] === 'function') : false, estado: c?.cue?.().estado ?? null, diag: c ? c.diag() : 'sin-djCue' };
  }, FN_CUE);
  ok('cd1_diag_expone_djCue', cd1.funciones && JSON.stringify(cd1.claves) === JSON.stringify([...FN_CUE].sort()) && cd1.estado === 'sin-salida' && cd1.diag === null, cd1);
  await cargarEn('A', n1);
  await esperarDeck('A', (d) => d.estado === 'pausa');
  const cd1b = await p.evaluate(() => [...document.querySelectorAll('.dj-deck')].map((d) => d.querySelector('.dj-deck-registro')?.textContent ?? null));
  ok('cd1b_con_diag_la_linea_tecnica_se_ve', /^Bajada \d+ ms .*decodificaci.* ms .*MB en memoria$/.test(cd1b[0] ?? '') && cd1b[1] === null, { cd1b });
  // cd2: cargar en A crea UN contexto (el master) y nadie llama a setSinkId.
  const cd2 = await p.evaluate(() => ({ creados: window.__ac.creados, sinks: window.__ac.sinks.length, opciones: window.__ac.opciones[0] }));
  ok('cd2_cargar_un_contexto_sin_setSinkId', cd2.creados === 1 && cd2.sinks === 0 && !(cd2.opciones && 'sinkId' in cd2.opciones), cd2);
  await p.locator(sel('A', '.dj-play')).click();
  await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await p.locator('.dj-midi-conectar').click();
  await esperarMidi('conectado');
  // 5 pares con LSB ≠ 0: cada MSB aplica (con LSB = 0) y cada LSB completa → 10 llamadas al setter = 10 mediciones.
  await enviarMidi([1000, 2000, 3000, 4000, 5000].flatMap((x) => midi('volA', x)));
  const s9 = await p.evaluate(() => window.__djMidi.stats());
  await p.evaluate(() => window.__djMidi.reiniciar());
  const s9b = await p.evaluate(() => window.__djMidi.stats());
  ok('k9_diag_expone_y_mide', d9.hay && d9.url === '/dj' && d9.stats?.n === 0 && s9.n === 10 && s9.mediana >= 0 && s9.p95 >= s9.mediana && s9.max >= s9.p95
    && s9.sampleRate === 44100 && s9.latencyHint === 'interactive' && typeof s9.baseLatency === 'number' && typeof s9.outputLatency === 'number' && s9b.n === 0,
  { d9, s9, s9b });
  // k12 (1a T5): con ?diag=1 se escuchan también Trim y EQ (no verificados). Al conectar, las 10 perillas marcadas; cada par
  // de 14 bits mueve SÓLO su perilla y su lado (las otras 9, mismo valor y giro), su giro y su texto cambian, y se le va la
  // marca (sólo a ella). El orden es el de PERILLAS_K.
  await dosCuadros();
  const pk12 = await perillasUi();
  const PAR_K12 = [['Trim A', 0xb0, 4, 1000], ['Agudos A', 0xb0, 7, 3000], ['Medios A', 0xb0, 11, 5000], ['Graves A', 0xb0, 15, 15000], ['Filtro A', 0xb6, 23, 13000],
    ['Trim B', 0xb1, 4, 2000], ['Agudos B', 0xb1, 7, 4000], ['Medios B', 0xb1, 11, 12000], ['Graves B', 0xb1, 15, 14000], ['Filtro B', 0xb6, 24, 6000]];
  const sinCol = (t) => (t ?? '').replace(COLETILLA, '');
  const pasos12 = [];
  let previo12 = pk12;
  for (const [i, [nom, st, cc, v14]] of PAR_K12.entries()) {
    await enviarMidi(par(st, cc, v14)); await dosCuadros();
    const pu = await perillasUi();
    pasos12.push({ nom, v: pu[nom]?.v, esperado: pos14(v14), giro: pu[nom]?.giro, giroOk: Math.abs(pu[nom]?.giro - giroEsp(pos14(v14))) < 1e-3,
      texto: pu[nom]?.t, textoCambio: sinCol(pu[nom]?.t) !== sinCol(previo12[nom]?.t),
      otrasIgual: PERILLAS_K.filter((k) => k !== nom).every((k) => pu[k]?.v === previo12[k]?.v && pu[k]?.giro === previo12[k]?.giro), marcas: marcasK(pu), i });
    previo12 = pu;
  }
  ok('k12_diag_cada_mensaje_mueve_solo_su_perilla_y_su_lado', marcasK(pk12) === '1111111111' && pasos12.length === 10
    && pasos12.every((x) => x.v === x.esperado && x.giroOk && x.textoCambio && x.otrasIgual && x.marcas === '0'.repeat(x.i + 1) + '1'.repeat(9 - x.i)),
  { alConectar: marcasK(pk12), pasos: pasos12 });
  // k13 (1a T5): 0 renders de React por mensaje de perilla: 40 mensajes de Trim A (el LSB), cada uno en su tarea → 0 commits
  // (window.__commits) y la perilla en el último valor; de control, 40 del Volumen A (slider, render agrupado por cuadro) sí
  // hacen commits: el contador anda en esta página.
  const c13a = await p.evaluate(() => window.__commits);
  await p.evaluate(() => window.__fm.enviarEnTareas(Array.from({ length: 40 }, (_, i) => [0xb0, 36, 1 + i * 3])));
  await dosCuadros(); await dosCuadros();
  const c13b = await p.evaluate(() => window.__commits), pu13 = (await perillasUi())['Trim A'];
  await p.evaluate(() => window.__fm.enviarEnTareas(Array.from({ length: 40 }, (_, i) => [0xb0, 51, 1 + i * 3])));
  await dosCuadros(); await dosCuadros();
  const c13c = await p.evaluate(() => window.__commits);
  REG.k13 = { mensajes: 40, commitsPerilla: c13b - c13a, commitsFader: c13c - c13b };
  // k14 (1a T5): como el MIDI de una perilla no renderiza, el teclado tiene que partir del valor que dejó el MIDI (la ref), no
  // de la prop del último render: Graves B quedó en pos14(14000) tras un render (k13, los faders); el MIDI la lleva a
  // pos14(3000) SIN render y ↑ da ~pos14(3000) + 0,01 (no ~0,86).
  await enviarMidi(par(0xb1, 15, 3000)); await dosCuadros();
  await p.locator(perilla('B', 'graves')).focus();
  await p.keyboard.press('ArrowUp'); await dosCuadros();
  const g14 = (await perillasUi())['Graves B'];
  await p.evaluate(() => document.activeElement?.blur());
  ok('k14_teclado_parte_del_valor_que_dejo_el_midi', Math.abs(g14?.v - (pos14(3000) + 0.01)) < 0.006, { graves: g14, desde: pos14(3000) });
  ok('k13_midi_de_perilla_cero_renders', c13b - c13a === 0 && c13c - c13b >= 1 && pu13?.v === ((1000 >> 7) * 128 + 1 + 39 * 3) / 16383 && !pu13.marca,
    { ...REG.k13, trimA: pu13, esperado: ((1000 >> 7) * 128 + 1 + 39 * 3) / 16383 });
  // cd3: con A sonando, una salida de audífonos que NO existe. setSinkId rechaza (NotFoundError) → cue en
  // 'error' con el aviso exacto y sin contexto de cue; el master no se entera.
  const mezclaCd3 = async () => { const a = await asentarYLeer(); return { ui: await valoresUi(), audio: a && typeof a.volA === 'number' ? { volA: a.volA, volB: a.volB, xfA: a.xfA, xfB: a.xfB, lp: a.lp, hp: a.hp } : null }; };
  // Tras la recarga hay que volver a identificar el vol de A (su fuente es la última conectada en el master).
  const marcadoCd3 = await p.evaluate(() => window.__ac.marcarA());
  const antesCd3 = await mezclaCd3();
  const errCd3 = errores.length;
  const llamadasCd3 = await p.evaluate(async () => {
    const r1 = await window.__djCue.fijarSalidaCue('no-existe-0123456789abcdef', 'Salida falsa');
    const r2 = window.__djCue.fijarCue('A', true);
    return { r1, r2 };
  });
  const cueCd3 = await esperar(() => p.evaluate(() => { const e = window.__djCue.cue(); return e.estado === 'error' ? e : null; }), 5000);
  await esperar(() => p.evaluate(() => window.__ac.lista[1]?.state === 'closed'), 3000);
  const ctxCd3 = await p.evaluate(() => ({ creados: window.__ac.creados, estados: window.__ac.lista.map((c) => c.state), opciones1: window.__ac.opciones[1] ?? null,
    sinks: window.__ac.sinks, diag: window.__djCue.diag(), deck: document.querySelector('.dj-deck[data-lado="A"]')?.dataset.estado ?? null }));
  const avCd3 = await avance('A');
  const despuesCd3 = await mezclaCd3();
  const igualAudio = (x, y) => !!x && !!y && Object.keys(x).every((k) => cercaAbs(x[k], y[k], 1e-6 * Math.max(1, Math.abs(y[k]))));
  ok('cd3_salida_inexistente_error_y_master_intacto', marcadoCd3 && llamadasCd3.r1?.ok === true && llamadasCd3.r2 === true && !!cueCd3
    && cueCd3.aviso === 'No se encontró la salida «Salida falsa». Audífonos apagados; el master sigue igual.' && cueCd3.activo.A === false
    && ctxCd3.creados === 2 && ctxCd3.diag === null && ctxCd3.estados[0] === 'running' && ctxCd3.estados[1] === 'closed'
    && JSON.stringify(ctxCd3.opciones1?.sinkId) === JSON.stringify({ type: 'none' }) && ctxCd3.sinks.length >= 1 && ctxCd3.sinks.every((x) => x.i === 1)
    && ctxCd3.deck === 'sonando' && avCd3.p1 - avCd3.p0 > 0.5 && Math.abs((avCd3.p1 - avCd3.p0) - avCd3.pared) <= TOL_S
    && JSON.stringify(antesCd3.ui) === JSON.stringify(despuesCd3.ui) && igualAudio(despuesCd3.audio, antesCd3.audio) && errores.length === errCd3,
  { llamadas: llamadasCd3, cue: cueCd3, ctx: ctxCd3, avance: avCd3, antes: antesCd3, despues: despuesCd3, errores: errores.slice(errCd3) });
  await p.locator(sel('A', '.dj-play')).click(); await esperarDeck('A', (d) => d.estado === 'pausa', 2000);
  // cd4: salir de /dj (navegando, sin recargar: los contadores siguen) quita window.__djCue y los contextos
  // creados quedan 'closed'.
  await irA('Biblioteca');
  const leerCd4 = () => p.evaluate(() => ({ existe: '__djCue' in window, ruta: location.pathname, creados: window.__ac.creados, estados: window.__ac.lista.map((c) => c.state) }));
  const cd4 = await esperar(async () => { const r = await leerCd4(); return !r.existe && r.estados.every((s) => s === 'closed') ? r : null; }, 3000) ?? await leerCd4();
  ok('cd4_salir_quita_djCue_y_cierra_los_contextos', !cd4.existe && cd4.ruta === '/' && cd4.creados === 2 && cd4.estados.length === 2 && cd4.estados.every((s) => s === 'closed'), cd4);
  // k9b: sin ?diag=1 no existe.
  await recargarDj(null, '/dj');
  const d9b = await p.evaluate(() => ({ existe: '__djMidi' in window, url: location.pathname + location.search }));
  ok('k9b_sin_diag_no_hay_djMidi', !d9b.existe && d9b.url === '/dj', d9b);
  // cd0 (2.ª mitad): tras recargar /dj sin ?diag=1, con la consola montada, tampoco hay window.__djCue.
  const cd0b = await p.evaluate(() => ({ existe: '__djCue' in window, consola: !!document.querySelector('.dj-mezcla'), url: location.pathname + location.search }));
  ok('cd0_sin_diag_no_hay_djCue', !cd0a.existe && cd0a.consola && cd0a.url === '/dj' && !cd0b.existe && cd0b.consola && cd0b.url === '/dj', { cd0a, cd0b });
  // ── kt (rebanada 1, sub-paso 4): PLAY y CUE de la DDJ por NOTAS. Nota 11 = PLAY, nota 12 = CUE; deck A = status 0x90 y
  // deck B = 0x91. Soltar = 0x80 o 0x90 con velocidad 0. Desde DJ-TREN-1 responden tambien
  // sin ?diag=1 (kt7 lo comprueba). Recarga con el permiso de MIDI ya dado (conecta solo, sin clic); el bloque cc de
  // abajo vuelve a recargar.
  const NOTA_KT = { play: 11, cue: 12 }, ST_KT = { A: 0x90, B: 0x91 };
  const apretarKt = async (lado, n) => { await enviarMidi([[ST_KT[lado], NOTA_KT[n], 127]]); await dosCuadros(); };
  const soltarKt = async (lado, n, conOff = true) => { await enviarMidi([conOff ? [ST_KT[lado] - 0x10, NOTA_KT[n], 0] : [ST_KT[lado], NOTA_KT[n], 0]]); await dosCuadros(); };
  const tocarKt = async (lado, n) => { await apretarKt(lado, n); await soltarKt(lado, n); };
  const errKt = errores.length;
  // kt6: sin pista, PLAY y CUE de la DDJ en los dos decks no abren ningun contexto de audio ni cambian los decks. Se cuentan
  // los contextos CREADOS (__ac.creados): el runner lanza Chromium sin exigir gesto para el audio, asi que "sono o no"
  // no prueba nada. enviados = los 8 mensajes llegaron a la entrada de la DDJ.
  await recargarDj({ permiso: 'granted' }, '/dj?diag=1');
  const tkt6 = await esperarMidi('conectado');
  const env6 = await p.evaluate(() => window.__fm.enviados);
  for (const lado of ['A', 'B']) { await tocarKt(lado, 'play'); await apretarKt(lado, 'cue'); await soltarKt(lado, 'cue', false); }
  await sleep(300);
  const kt6 = await p.evaluate(() => ({ creados: window.__ac.creados, estados: [...document.querySelectorAll('.dj-deck')].map((d) => d.dataset.estado), enviados: window.__fm.enviados }));
  ok('kt6_sin_pista_la_ddj_no_abre_contexto', !!tkt6 && kt6.creados === 0 && kt6.estados.join() === 'vacio,vacio' && kt6.enviados - env6 === 8, { conectado: !!tkt6, ...kt6, enviados: kt6.enviados - env6 });
  await cargarEn('A', n1); await esperarDeck('A', (d) => d.estado === 'pausa' && d.titulo === n1.title);
  await cargarEn('B', n2); await esperarDeck('B', (d) => d.estado === 'pausa' && d.titulo === n2.title);
  // kt1: en pausa en 30, CUE de la DDJ apretado SUENA desde ahi y al soltar (0x80) vuelve a 30 en pausa; lo mismo en 40
  // soltando con 0x90 y velocidad 0.
  const kt1 = [];
  for (const [punto, conOff] of [[30, true], [40, false]]) {
    await fijar('A', punto); await sleep(100);
    await apretarKt('A', 'cue');
    const s = await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
    await sleep(500);
    const m = await leerTras('A');
    await soltarKt('A', 'cue', conOff);
    const v = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
    kt1.push({ punto, conOff, sonando: !!s, mientras: m?.pos, vuelve: v && v.pos, estado: v && v.estado });
  }
  ok('kt1_cue_de_la_ddj_en_pausa_suena_y_vuelve', kt1.every((x) => x.sonando && x.mientras > x.punto + 0.2 && cerca(x.vuelve, x.punto) && x.estado === 'pausa'), kt1);
  // kt2: cada canal mueve SOLO su deck. CUE por el canal de B: suena B y A sigue quieta; PLAY por el canal de A: suena A
  // y B sigue en pausa; PLAY otra vez la pausa. Lo mismo al reves.
  await fijar('A', 50); await fijar('B', 20); await sleep(100);
  await apretarKt('B', 'cue');
  const k2a = { B: await esperarDeck('B', (d) => d.estado === 'sonando', 2000), A: await leerTras('A') };
  await soltarKt('B', 'cue');
  const k2b = await esperarDeck('B', (d) => d.estado === 'pausa', 2000) && await leerTras('B');
  await tocarKt('A', 'play');
  const k2c = { A: await esperarDeck('A', (d) => d.estado === 'sonando', 2000), B: await leerTras('B') };
  await tocarKt('A', 'play');
  const k2d = await esperarDeck('A', (d) => d.estado === 'pausa', 2000);
  await tocarKt('B', 'play');
  const k2e = { B: await esperarDeck('B', (d) => d.estado === 'sonando', 2000), A: await leerTras('A') };
  await tocarKt('B', 'play');
  const k2f = await esperarDeck('B', (d) => d.estado === 'pausa', 2000);
  ok('kt2_cada_canal_mueve_solo_su_deck', !!k2a.B && k2a.A?.estado === 'pausa' && cerca(k2a.A.pos, 50) && !!k2b && cerca(k2b.pos, 20)
    && !!k2c.A && k2c.B?.estado === 'pausa' && cerca(k2c.B.pos, 20) && !!k2d && !!k2e.B && k2e.A?.estado === 'pausa' && !!k2f,
  { cueB: [!!k2a.B, k2a.A && { pos: k2a.A.pos, estado: k2a.A.estado }, k2b && k2b.pos], playA: [!!k2c.A, k2c.B && k2c.B.estado, !!k2d], playB: [!!k2e.B, k2e.A && k2e.A.estado, !!k2f] });
  // kt3: CUE de la DDJ apretado en pausa (en 60), PLAY de la DDJ: al soltar el CUE sigue sonando (D6). PLAY otra vez pausa.
  await fijar('A', 60); await sleep(100);
  await apretarKt('A', 'cue');
  const k3a = await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await tocarKt('A', 'play');
  await soltarKt('A', 'cue');
  await sleep(600);
  const k3b = await leerTras('A');
  await tocarKt('A', 'play');
  const k3c = await esperarDeck('A', (d) => d.estado === 'pausa', 2000);
  ok('kt3_play_con_cue_de_la_ddj_sigue_al_soltar', !!k3a && k3b?.estado === 'sonando' && k3b.pos > 60.5 && !!k3c, { sonando: !!k3a, trasSoltar: k3b && { pos: k3b.pos, estado: k3b.estado }, pausa: !!k3c });
  // kt5: data-apretado sigue al MIDI, tambien cuando el soltar no toca el deck (tras PLAY con CUE apretado el deck ya no
  // cambia al soltar: sin el render del MIDI, data-apretado se quedaria en "1").
  await fijar('B', 10); await sleep(100);
  await apretarKt('B', 'cue');
  await esperarDeck('B', (d) => d.estado === 'sonando', 2000);
  const k5a = await apretadoCue('B');
  await tocarKt('B', 'play');
  const k5b = await apretadoCue('B');
  await soltarKt('B', 'cue'); await dosCuadros();
  const k5c = await apretadoCue('B'), k5d = await leerTras('B');
  await tocarKt('B', 'play'); await esperarDeck('B', (d) => d.estado === 'pausa', 2000);
  ok('kt5_data_apretado_sigue_al_midi', k5a === '1' && k5b === '1' && k5c === null && k5d?.estado === 'sonando', { apretado: [k5a, k5b, k5c], estado: k5d && k5d.estado });
  // kt4: (a) con el CUE de la DDJ apretado, apretar y soltar el CUE con el raton no lo corta; (b) con el raton apretado,
  // apretar y soltar el CUE de la DDJ no lo corta; (c) con el foco en el boton CUE, el CUE de la DDJ no se suelta al
  // mover el foco. En los tres, el que apreto suelta y vuelve al punto.
  await fijar('A', 15); await sleep(100);
  await apretarKt('A', 'cue'); await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await cueApretar('A'); await cueSoltar(); await sleep(200);
  const k4a = await leerTras('A'), k4aAp = await apretadoCue('A');
  await soltarKt('A', 'cue');
  const k4a2 = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
  await p.evaluate(() => document.activeElement?.blur());
  await fijar('A', 25); await sleep(100);
  await cueApretar('A'); await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await tocarKt('A', 'cue'); await sleep(200);
  const k4b = await leerTras('A');
  await cueSoltar();
  const k4b2 = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
  await fijar('A', 35); await sleep(100);
  await p.locator(cueT('A')).focus();
  await apretarKt('A', 'cue'); await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await p.evaluate((s) => document.querySelector(s)?.focus(), sel('A', '.dj-deck-seek')); await sleep(200);
  const k4c = await leerTras('A'), k4cAp = await apretadoCue('A');
  await soltarKt('A', 'cue');
  const k4c2 = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
  await p.evaluate(() => document.activeElement?.blur());
  ok('kt4_raton_ddj_y_foco_no_se_cortan_entre_si', k4a?.estado === 'sonando' && k4aAp === '1' && !!k4a2 && cerca(k4a2.pos, 15)
    && k4b?.estado === 'sonando' && !!k4b2 && cerca(k4b2.pos, 25) && k4c?.estado === 'sonando' && k4cAp === '1' && !!k4c2 && cerca(k4c2.pos, 35),
  { ratonSobreDdj: [k4a && k4a.estado, k4aAp, k4a2 && k4a2.pos], ddjSobreRaton: [k4b && k4b.estado, k4b2 && k4b2.pos], foco: [k4c && k4c.estado, k4cAp, k4c2 && k4c2.pos] });
  // kt8: con el CUE de la DDJ apretado (en 45), la ventana sin foco lo suelta (vuelve a 45, sin data-apretado); el soltar
  // que la DDJ manda despues no hace nada, y el siguiente apretar y soltar vuelve a funcionar.
  await fijar('A', 45); await sleep(100);
  await apretarKt('A', 'cue');
  const k8a = await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await p.evaluate(() => window.dispatchEvent(new Event('blur')));
  const k8b = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
  const k8bAp = await apretadoCue('A');
  await soltarKt('A', 'cue'); await sleep(200);
  const k8c = await leerTras('A');
  await apretarKt('A', 'cue');
  const k8d = await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await soltarKt('A', 'cue');
  const k8e = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
  ok('kt8_ventana_sin_foco_suelta_el_cue_de_la_ddj', !!k8a && !!k8b && cerca(k8b.pos, 45) && k8bAp === null && k8c?.estado === 'pausa' && cerca(k8c.pos, 45)
    && !!k8d && !!k8e && cerca(k8e.pos, 45),
  { sonando: !!k8a, corte: k8b && k8b.pos, apretado: k8bAp, tardio: k8c && { pos: k8c.pos, estado: k8c.estado }, otraVez: [!!k8d, k8e && k8e.pos] });
  // kt10 (DJ-TREN-2): lo mismo, pero el soltar de la DDJ NUNCA llega (se solto con la ventana sin foco): el toque siguiente
  // suena igual. Y con el raton: el CUE apretado, blur, y el toque siguiente tambien vale.
  await fijar('A', 55); await sleep(100);
  await apretarKt('A', 'cue'); await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await p.evaluate(() => window.dispatchEvent(new Event('blur')));
  const k10a = await esperarDeck('A', (d) => d.estado === 'pausa', 2000);
  await apretarKt('A', 'cue');
  const k10b = await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await soltarKt('A', 'cue');
  const k10c = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
  await cueApretar('A'); await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await p.evaluate(() => window.dispatchEvent(new Event('blur')));
  const k10d = await esperarDeck('A', (d) => d.estado === 'pausa', 2000);
  await cueSoltar(); await sleep(100);
  await cueApretar('A');
  const k10e = await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await cueSoltar();
  const k10f = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
  // Un click de lector de pantalla (sin puntero, detail 0) con el click del raton anterior perdido en el blur: tambien vale (el
  // deck suena, el CUE lo pausa y vuelve al punto).
  await cueApretar('A'); await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await p.evaluate(() => window.dispatchEvent(new Event('blur')));
  await esperarDeck('A', (d) => d.estado === 'pausa', 2000);
  await p.evaluate((s) => document.querySelector(s).click(), sel('A', '.dj-play')); await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await p.evaluate((s) => document.querySelector(s).click(), cueT('A'));
  const k10j = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
  await cueSoltar(); await sleep(100);
  // Con el teclado: Enter apretado, blur, soltarlo y otro Enter.
  await p.locator(cueT('A')).focus();
  await p.keyboard.down('Enter'); await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await p.evaluate(() => window.dispatchEvent(new Event('blur')));
  const k10g = await esperarDeck('A', (d) => d.estado === 'pausa', 2000);
  await p.keyboard.up('Enter'); await p.keyboard.down('Enter');
  const k10h = await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await p.keyboard.up('Enter');
  const k10i = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
  await p.evaluate(() => document.activeElement?.blur());
  ok('kt10_tras_perder_el_foco_el_siguiente_toque_vale', !!k10a && !!k10b && !!k10c && cerca(k10c.pos, 55) && !!k10d && !!k10e && !!k10f && cerca(k10f.pos, 55) && !!k10g && !!k10h && !!k10i && cerca(k10i.pos, 55) && !!k10j && cerca(k10j.pos, 55),
    { ddj: [!!k10a, !!k10b, k10c && k10c.pos], raton: [!!k10d, !!k10e, k10f && k10f.pos], teclado: [!!k10g, !!k10h, k10i && k10i.pos], lector: k10j && k10j.pos });
  // kt7 (DJ-TREN-1): SIN ?diag=1 el PLAY y el CUE de la DDJ mueven su deck; soltar llega como 0x90 con velocidad 0.
  await recargarDj({ permiso: 'granted' }, '/dj');
  const tkt7 = await esperarMidi('conectado');
  await cargarEn('A', n1); await esperarDeck('A', (d) => d.estado === 'pausa' && d.titulo === n1.title);
  const env7 = await p.evaluate(() => window.__fm.enviados);
  await apretarKt('A', 'play'); await soltarKt('A', 'play', false);
  const k7a = await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await apretarKt('A', 'play'); await soltarKt('A', 'play', false);
  const k7b = await esperarDeck('A', (d) => d.estado === 'pausa', 2000);
  await fijar('A', 30); await sleep(100);
  await apretarKt('A', 'cue');
  const k7c = await esperarDeck('A', (d) => d.estado === 'sonando', 2000), k7Ap = await apretadoCue('A');
  await sleep(300);
  await soltarKt('A', 'cue', false);
  const k7d = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A');
  const k7env = (await p.evaluate(() => window.__fm.enviados)) - env7;
  ok('kt7_sin_diag_la_ddj_mueve_el_transporte', !!tkt7 && !!k7a && !!k7b && !!k7c && k7Ap === '1' && !!k7d && cerca(k7d.pos, 30) && k7env === 6 && errores.length === errKt,
    { conectado: !!tkt7, play: !!k7a, pausa: !!k7b, cue: !!k7c, apretado: k7Ap, vuelve: k7d && k7d.pos, enviados: k7env, errores: errores.slice(errKt) });
  // kt9 (DJ-TREN-1): las notas con SHIFT (0x48 = CUE, 0x47 = PLAY). Apretarlas en pausa no hace nada; con el CUE apretado
  // (0x0C), soltarlo como 0x48 lo suelta: el deck vuelve al punto en pausa y data-apretado se va.
  await fijar('A', 40); await sleep(100);
  await enviarMidi([[0x90, 0x48, 127]]); await enviarMidi([[0x90, 0x47, 127]]); await sleep(300);
  const k9a = await leerTras('A'), k9aAp = await apretadoCue('A');
  await enviarMidi([[0x90, 0x47, 0]]); await enviarMidi([[0x90, 0x48, 0]]);
  await apretarKt('A', 'cue');
  const k9b2 = await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await sleep(300);
  await enviarMidi([[0x90, 0x48, 0]]); await dosCuadros();
  const k9c = await esperarDeck('A', (d) => d.estado === 'pausa', 2000) && await leerTras('A'), k9cAp = await apretadoCue('A');
  ok('kt9_shift_no_aprieta_y_su_soltar_suelta_el_cue', k9a?.estado === 'pausa' && cerca(k9a.pos, 40) && k9aAp === null && !!k9b2 && !!k9c && cerca(k9c.pos, 40) && k9cAp === null,
    { shift: k9a && [k9a.pos, k9a.estado, k9aAp], cue: !!k9b2, suelta: k9c && [k9c.pos, k9c.estado, k9cAp] });
  // ── js (DJ-TREN-1, bloque 3): el plato se gira con el raton y con el jog de la DDJ (sin ?diag=1). A en pausa en 40.
  const errJs = errores.length;
  await cargarEn('B', n2);
  await esperarDeck('B', (d) => d.estado === 'pausa');
  await p.evaluate(() => {   // la ultima fuente de cada arranque en el master y cuando (reloj de audio) avisa que termino
    if (window.__jsStart) return;
    const S = AudioBufferSourceNode.prototype;
    window.__jsStart = S.start; window.__js = { n: 0, f: null, fin: null };
    S.start = function (...a) {
      if (this.context === window.__ac?.master()) { const j = window.__js; j.n++; j.f = this; j.muestra = (a[1] ?? 0) * this.context.sampleRate; j.fin = null; this.addEventListener('ended', () => { if (j.f === this) j.fin = this.context.currentTime; }); }
      return window.__jsStart.apply(this, a);
    };
  });
  // Un arco con el raton sobre el plato, de `de` a `a` grados (0 = a la derecha, crece hacia la derecha del giro), en pasos de 9.
  const arco = async (lado, de, a, alFinal) => {
    await p.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), sel(lado, '.dj-plato'));   // cargar deja la pagina con scroll
    const c = await p.locator(sel(lado, '.dj-plato')).boundingBox();
    const en = (g) => [c.x + c.width / 2 + c.width * 0.35 * Math.cos((g * Math.PI) / 180), c.y + c.height / 2 + c.width * 0.35 * Math.sin((g * Math.PI) / 180)];
    await p.mouse.move(...en(de)); await p.mouse.down();
    const n = Math.round(Math.abs(a - de) / 9);
    for (let i = 1; i <= n; i++) await p.mouse.move(...en(de + ((a - de) * i) / n));
    const r = alFinal ? await alFinal() : null;
    await p.mouse.up();
    return r;
  };
  const marcas = (lado) => p.evaluate((s) => { const d = document.querySelector(s)?.dataset; return d ? [d.girando ?? null, d.tocado ?? null] : null; }, sel(lado, '.dj-plato'));
  const platoBien = (x) => !!x && difAng(x.ang, angEsp(x.pos)) <= 0.5 && Math.abs(x.off - x.circ * (1 - x.pos / x.dur)) <= TOL_ANILLO;
  // js1: en pausa, un cuarto de vuelta a la derecha adelanta 0,45 s (una vuelta = 1,8 s) y a la izquierda los devuelve. La
  // marca y el anillo quedan en la posicion nueva, no suena nada y el otro deck no se mueve.
  await fijar('A', 40); await fijar('B', 20); await sleep(100);
  const j1n = await p.evaluate(() => window.__js.n);
  const j1m = await arco('A', 0, 90, () => marcas('A'));
  const j1a = await platoTras('A'), j1m2 = await marcas('A');
  await arco('A', 90, 0);
  const j1b = await platoTras('A'), j1c = await platoTras('B');
  ok('js1_raton_en_pausa_busca_y_el_plato_sigue', !!j1a && Math.abs(j1a.pos - 40.45) < 0.01 && platoBien(j1a) && !!j1b && Math.abs(j1b.pos - 40) < 0.01 && platoBien(j1b) && j1c?.pos === 20
    && j1a.estado === 'pausa' && j1m?.[0] === '1' && j1m2?.[0] === null && (await p.evaluate(() => window.__js.n)) === j1n, { derecha: j1a, izquierda: j1b, otro: j1c?.pos, girando: [j1m, j1m2] });
  // js2: en pausa, el jog de la DDJ: 18 mensajes de +10 pasos = 90 grados (720 pasos por vuelta) = +0,45 s; el B, hacia atras.
  // La nota 0x36 marca el plato tocado y soltarla (velocidad 0) la quita.
  await sleep(300);   // el repintado de soltar el plato en js1 llega cuando la aguja se para: que no caiga en esta cuenta
  const j2c = await p.evaluate(() => { window.__quien = []; return window.__commits; });   // girar no pasa por React
  await enviarMidi([[0x90, 0x36, 127]]);
  const j2t = await marcas('A');
  await enviarMidi(Array.from({ length: 18 }, () => [0xb0, 0x22, 74]));
  await enviarMidi(Array.from({ length: 18 }, () => [0xb1, 0x21, 54]));
  await sleep(200);   // el A esta tocado: es scratch (7f) y la aguja llega unos ms despues que la mano
  const j2a = await platoTras('A'), j2b = await platoTras('B'), j2d = await p.evaluate(() => window.__commits);   // al soltar si hay uno, y esta bien
  await enviarMidi([[0x90, 0x36, 0]]);
  const j2t2 = await marcas('A');
  ok('js2_jog_de_la_ddj_en_pausa_busca_en_su_lado', Math.abs(j2a?.pos - 40.45) < 0.01 && Math.abs(j2b?.pos - 19.55) < 0.01 && platoBien(j2a) && platoBien(j2b) && j2t?.[1] === '1' && j2t2?.[1] === null && j2d - j2c <= 1,   // 36 mensajes: uno por mensaje serian 36. Se tolera UNO porque el anfitrion (su Layout) a veces se repinta solo; medido con __quien
    { A: j2a?.pos, B: j2b?.pos, tocado: [j2t, j2t2], plato: [platoBien(j2a), platoBien(j2b)], commits: await p.evaluate(() => { const q = window.__quien; window.__quien = null; return q; }) });
  // js3/js4: sonando, el jog empuja (js3) o frena (js4); la fuente se releva UNA vez al parar, en una muestra entera; al dejar de girar la velocidad vuelve a 1 y la
  // posicion queda corrida esa ganancia, FIJA (dos lecturas separadas), con la marca y el anillo en su lugar.
  const leerJs = () => p.evaluate((s) => new Promise((res) => requestAnimationFrame(() => {   // corre tras el rAF de la consola
    const j = window.__js; res({ n: j.n, tasa: j.f.playbackRate.value, t: j.f.context.currentTime, pos: Number(document.querySelector(s).value) });
  })), sel('A', '.dj-deck-seek'));
  const girarSonando = (valor, ms) => p.evaluate(({ valor, ms }) => new Promise((res) => {
    const t0 = performance.now(), tasas = [];
    const paso = () => {
      window.__fm.enviar([[0xb0, 0x22, valor]]);
      tasas.push(window.__js.f.playbackRate.value);
      if (performance.now() - t0 < ms) setTimeout(paso, 8); else res([Math.min(...tasas), Math.max(...tasas)]);
    };
    paso();
  }), { valor, ms });
  const empujon = async (valor) => {
    const a = await leerJs(), tasas = await girarSonando(valor, 700);
    await sleep(350); const b = await leerJs();
    await sleep(500); const c = await leerJs(), pl = await platoTras('A');
    return { tasas, tasaFinal: [b.tasa, c.tasa], corrido: [(b.pos - a.pos) - (b.t - a.t), (c.pos - a.pos) - (c.t - a.t)], arranques: c.n - a.n, muestra: await p.evaluate(() => window.__js.muestra), pl: platoBien(pl), pos: pl?.pos };
  };
  await fijar('A', 40); await p.locator(sel('A', '.dj-play')).click();
  await esperarDeck('A', (d) => d.estado === 'sonando', 2000); await sleep(200);
  const volvio = (x) => x.tasaFinal.every((t) => Math.abs(t - 1) < 1e-3) && x.arranques === 1 && Math.abs(x.muestra - Math.round(x.muestra)) < 1e-3 && x.pl && Math.abs(x.corrido[0] - x.corrido[1]) < 0.025;
  const j3 = await empujon(90);
  ok('js3_jog_sonando_empuja_y_vuelve_a_la_normal', j3.tasas[1] > 1.03 && j3.tasas[1] < 1.2 && j3.tasas[0] > 0.999 && volvio(j3) && j3.corrido[1] > 0.03 && j3.corrido[1] < 0.12, j3);
  const j4 = await empujon(38);
  ok('js4_jog_sonando_frena_y_vuelve_a_la_normal', j4.tasas[0] < 0.97 && j4.tasas[0] > 0.8 && j4.tasas[1] < 1.001 && volvio(j4) && j4.corrido[1] < -0.03 && j4.corrido[1] > -0.12, j4);
  // js5: el raton sonando tambien empuja (sin buscar: un solo arranque, el relevo) y vuelve.
  const j5a = await leerJs();
  await arco('A', 0, 270);
  const j5t = await p.evaluate(() => window.__js.f.playbackRate.value);
  await sleep(650); const j5b = await leerJs();
  ok('js5_raton_sonando_empuja_y_vuelve', Math.abs(j5b.tasa - 1) < 1e-3 && j5b.n === j5a.n + 1 && (j5b.pos - j5a.pos) - (j5b.t - j5a.t) > 0.005, { alSoltar: j5t, final: j5b.tasa, corrido: (j5b.pos - j5a.pos) - (j5b.t - j5a.t), arranques: j5b.n - j5a.n });
  // js6: la posicion no miente: tras un empujon cerca del final, la pista termina (el 'ended' REAL del navegador, en el reloj
  // de audio) cuando la posicion lo predice. Sin contar el empujon la prediccion quedaria corrida unos 70 ms.
  await fijar('A', 117.6); await sleep(150);
  const j6e = await empujon(90), j6a = await leerJs();
  const j6p = j6a.t + (120 - j6a.pos);
  const j6f = await esperar(() => p.evaluate(() => window.__js.fin), 4000, 50);
  const j6d = await esperarDeck('A', (d) => d.estado === 'pausa', 1000);
  ok('js6_tras_el_empujon_la_pista_termina_donde_dice_la_posicion', j6e.corrido[1] > 0.04 && !!j6f && Math.abs(j6f - j6p) < 0.035 && !!j6d, { corrido: j6e.corrido, predicho: j6p, real: j6f, dif: j6f - j6p });
  // js8/js9: el SCRATCH (rebanada 7, 7f). Centro del plato con el raton, y tocar el de la DDJ: la pista sigue la mano, tambien hacia atras y en
  // pausa; al soltar sigue sonando desde ahi, a su velocidad. Mas afuera, empuja como siempre (js5).
  const centro = async (lado, de, a, alFinal) => {
    const c = await p.locator(sel(lado, '.dj-plato')).boundingBox(), en = (g) => [c.x + c.width / 2 + c.width * 0.2 * Math.cos((g * Math.PI) / 180), c.y + c.height / 2 + c.width * 0.2 * Math.sin((g * Math.PI) / 180)];
    await p.mouse.move(...en(de)); await p.mouse.down(); await sleep(200); const antes = await leerJs();
    const n = Math.round(Math.abs(a - de) / 9); for (let i = 1; i <= n; i++) { await p.mouse.move(...en(de + ((a - de) * i) / n)); await sleep(6); }
    await sleep(200); const r = [antes.pos, (await leerJs()).pos]; await alFinal?.(); await p.mouse.up(); return r;
  };
  await fijar('A', 60); await p.locator(sel('A', '.dj-play')).click(); await sleep(400);
  const j8 = { n: (await leerJs()).n }; j8.raton = await centro('A', 0, -90); await sleep(500); const j8a = await leerJs(); await sleep(400); const j8b = await leerJs();
  j8.arranques = j8b.n - j8.n; j8.sigue = [(j8b.pos - j8a.pos) - (j8b.t - j8a.t), j8b.tasa];
  await fijar('A', 30); await p.locator(sel('A', '.dj-play')).click(); await dosCuadros(); j8.pausa = (await esperarDeck('A', (d) => d.estado === 'pausa', 1000))?.estado; await fijar('A', 30); j8.enPausa = await centro('A', 0, 90); await sleep(400); j8.queda = (await leerJs()).pos;
  ok('js8_scratch_con_el_raton', Math.abs(j8.raton[1] - j8.raton[0] + 0.45) < 0.01 && j8.arranques === 1 && Math.abs(j8.sigue[0]) < 0.03 && j8.sigue[1] === 1 && Math.abs(j8.enPausa[1] - 30.45) < 0.01 && Math.abs(j8.queda - 30.45) < 0.01, j8);
  const j9 = {}; await fijar('A', 70); await p.locator(sel('A', '.dj-play')).click(); await sleep(300); const j9n = (await leerJs()).n;
  await enviarMidi([[0x90, 54, 127]]); await sleep(250); const j9a = await leerJs(); for (let i = 0; i < 20; i++) { await enviarMidi([[0xb0, 0x22, 55]]); await sleep(8); } await sleep(200); const j9b = await leerJs(); j9.movio = j9b.pos - j9a.pos; j9.marca = await marcas('A');
  await enviarMidi([[0x90, 54, 0]]); await sleep(500); const j9c = await leerJs(); await sleep(300); const j9d = await leerJs(); j9.sigue = (j9d.pos - j9c.pos) - (j9d.t - j9c.t); j9.arranques = j9d.n - j9n;
  await p.locator(sel('A', '.dj-play')).click(); await esperarDeck('A', (d) => d.estado === 'pausa', 1000);
  ok('js9_scratch_con_el_plato_de_la_ddj', Math.abs(j9.movio + 0.45) < 0.01 && j9.marca[1] === '1' && j9.arranques === 1 && Math.abs(j9.sigue) < 0.03, j9);
  // ── on (DJ-TREN-1, bloque 4): las ondas. A y B cargadas, en pausa. Lo dibujado se lee de los pixeles del canvas.
  const onda = (lado) => p.evaluate((l) => {
    const c = document.querySelector(`.dj-onda[data-lado="${l}"]`);
    if (!c || !c.width) return null;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let izq = 0, der = 0, max = 0, color = null;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
      const k = (y * c.width + x) * 4, a = d[k + 3];
      if (a > max) { max = a; color = [d[k], d[k + 1], d[k + 2]]; }
      if (a < 128 || Math.abs(x - c.width / 2) < 3) continue;
      if (x < c.width / 2) izq++; else der++;
    }
    return { izq, der, color, picos: Number(c.dataset.picos ?? 0) };
  }, lado);
  const ondaTras = async (lado, pos) => { await fijar(lado, pos); await dosCuadros(); return onda(lado); };
  await esperar(() => p.evaluate(() => [...document.querySelectorAll('.dj-onda')].every((c) => c.dataset.picos)), 3000, 50);
  const o1 = await p.evaluate(() => {   // desde 6b: entre el BPM de cada deck y el boton de la vista; el panel es el que va de lado a lado
    const q = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
    const linea = getComputedStyle(document.querySelector('.dj-ondas'), '::after');
    return { caja: q('.dj-panel-ondas'), A: q('.dj-onda[data-lado="A"]'), B: q('.dj-onda[data-lado="B"]'), decks: q('.dj-decks'), izq: parseFloat(linea.left), ancho: parseFloat(linea.width), oculto: document.querySelector('.dj-ondas').getAttribute('aria-hidden') };
  });
  ok('on1_dos_ondas_apiladas_a_todo_el_ancho_sobre_los_decks', Math.abs(o1.caja.l - o1.decks.l) < 1 && Math.abs(o1.caja.r - o1.decks.r) < 1 && o1.caja.b <= o1.decks.t && o1.A.b <= o1.B.t && o1.A.l - o1.caja.l < 150 && o1.caja.r - o1.A.r < 90
    && Math.abs(o1.izq + o1.ancho / 2 - (o1.A.r - o1.A.l) / 2) <= 1 && o1.oculto === 'true', o1);
  const o2 = { ini: await ondaTras('A', 0), medio: await ondaTras('A', 60), fin: await ondaTras('A', 120), B: await ondaTras('B', 60) };
  const parecido = (c, hex) => !!c && [1, 3, 5].every((i, k) => Math.abs(parseInt(hex.slice(i, i + 2), 16) - c[k]) <= 3);
  ok('on2_onda_centrada_en_la_posicion_con_el_color_del_deck', o2.ini?.izq === 0 && o2.ini.der > 500 && o2.medio?.izq > 500 && o2.medio.der > 500 && o2.fin?.der === 0 && o2.fin.izq > 500
    && o2.ini.picos === 120 * 150 && parecido(o2.medio.color, '#22c55e') && parecido(o2.B?.color, '#60a5fa'), o2);
  await p.locator(sel('A', '.dj-deck-lado')).click();
  const hexNuevo = await p.evaluate(() => { const b = [...document.querySelectorAll('.dj-colores-muestra')].find((x) => x.getAttribute('aria-pressed') === 'false' && !/deck/i.test(x.title)); const m = getComputedStyle(b).backgroundColor.match(/\d+/g).map(Number); b.click(); return m; });
  await sleep(100); await p.evaluate(() => window.scrollTo(0, 0));
  await dosCuadros();   // en pausa y sin mover la posicion: lo unico que cambia es el color
  const o3 = await onda('A');
  ok('on3_el_color_elegido_repinta_la_onda', !!o3?.color && o3.color.every((v, i) => Math.abs(v - hexNuevo[i]) <= 3) && !parecido(o3.color, '#22c55e'), { o3, hexNuevo });
  await p.locator(sel('A', '.dj-deck-lado')).click(); await p.locator('.dj-colores-fabrica').click(); await sleep(100);
  const contarDibujos = (ms) => p.evaluate((ms) => new Promise((res) => {
    const P = CanvasRenderingContext2D.prototype, v = P.clearRect; let n = 0;
    P.clearRect = function (...a) { n++; return v.apply(this, a); };
    setTimeout(() => { P.clearRect = v; res(n); }, ms);
  }), ms);
  const quieta = await contarDibujos(400);
  await p.locator(sel('A', '.dj-play')).click(); await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  const viva = await contarDibujos(400);
  await p.locator(sel('A', '.dj-play')).click(); await esperarDeck('A', (d) => d.estado === 'pausa', 2000);
  ok('on4_en_pausa_no_dibuja_y_sonando_si', quieta === 0 && viva >= 8, { quieta, viva });
  let bajadas5 = 0;
  const contarPedido = (r) => { if (/\/stream\//.test(r.url())) bajadas5++; };
  p.on('request', contarPedido);
  await cargarEn('B', n1); await esperarDeck('B', (d) => d.estado === 'pausa');
  const o5 = await esperar(async () => { const o = await onda('B'); return o?.picos ? o : null; }, 3000, 50);
  await sleep(200); p.off('request', contarPedido);
  ok('on5_la_onda_no_vuelve_a_bajar_la_pista', bajadas5 === 1 && !!o5, { bajadas5, picos: o5?.picos });
  // on6: otra pista en el deck corta el calculo de la anterior: los picos se escriben UNA vez. El reloj de la pagina adelantado
  // (cada mirada, 7 ms) y los setTimeout de 0 demorados alargan el primer calculo a varios segundos.
  await p.evaluate(() => {
    const now = performance.now.bind(performance), st = window.setTimeout; let off = 0, freno = true;
    performance.now = () => now() + (freno ? (off += 7) : off);
    window.setTimeout = (f, ms, ...a) => st(f, freno && !ms ? 40 : ms, ...a);
    const c = document.querySelector('.dj-onda[data-lado="B"]'); let n = 0;
    const mo = new MutationObserver((l) => { for (const m of l) if (m.target.dataset.picos) n++; });
    mo.observe(c, { attributes: true, attributeFilter: ['data-picos'] });
    window.__on6 = { soltar() { freno = false; }, fin() { mo.disconnect(); window.setTimeout = st; return n; } };
  });
  await cargarEn('B', n2); await esperarDeck('B', (d) => d.titulo === n2.title && d.estado === 'pausa');
  const o6a = await onda('B');
  await cargarEn('B', n1); await esperarDeck('B', (d) => d.titulo === n1.title && d.estado === 'pausa');
  await p.evaluate(() => window.__on6.soltar());
  await esperar(async () => (await onda('B'))?.picos || null, 5000, 50); await sleep(400);
  const o6n = await p.evaluate(() => window.__on6.fin());
  ok('on6_otra_pista_corta_el_calculo_de_la_anterior', o6a?.picos === 0 && o6n === 1, { mientras: o6a?.picos, escrituras: o6n });
  // on7: al cambiar de ancho el canvas no se pinta vacio ni un cuadro (se mira despues del ResizeObserver de la consola, que es
  // anterior a este) y termina con el tamano nuevo.
  const o7 = await p.evaluate(() => new Promise((res) => {
    const caja = document.querySelector('.dj-ondas'), c = caja.querySelector('.dj-onda[data-lado="A"]'); const vistos = [];
    const hay = () => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) return true; return false; };
    const ro = new ResizeObserver(() => { vistos.push(hay()); if (vistos.length < 6) { caja.style.width = (900 - vistos.length * 20) + 'px'; return; }
      ro.disconnect(); setTimeout(() => { const r = { vistos, w: c.width, css: c.clientWidth, dpr: devicePixelRatio, fin: hay() }; caja.style.width = ''; res(r); }, 100); });
    ro.observe(caja);
  }));
  ok('on7_al_redimensionar_la_onda_no_queda_vacia', o7.vistos.length === 6 && o7.vistos.every(Boolean) && o7.fin && o7.w === Math.round(o7.css * Math.min(2, o7.dpr)) && o7.css < 850, o7);
  ok('js7_sin_errores', errores.length === errJs, { errores: errores.slice(errJs) });
  await p.evaluate(() => { AudioBufferSourceNode.prototype.start = window.__jsStart; delete window.__jsStart; });
  // ── h (DJ-TREN-2, bloque 2): los pads. Sin pista no hacen nada ni abren audio (h1); vacio guarda, lleno salta y suena, Shift+clic y
  // SHIFT de la DDJ borran (h2, h3); con CUE apretado el salto manda (h4); se guardan por pista (h5).
  const errH = errores.length;
  await recargarDj({ permiso: 'granted' }, '/dj');
  const th = await esperarMidi('conectado');
  const pad = (lado, l) => sel(lado, `.dj-pad[data-pad="${l}"]`);
  const pads = (lado) => p.evaluate((s) => [...document.querySelectorAll(s)].map((b) => b.querySelector('.dj-pad-tiempo')?.textContent ?? '').join('|'), sel(lado, '.dj-pad'));
  const guardados = () => p.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('pads:')).map((k) => [k, localStorage.getItem(k)]));
  for (const st of [0x97, 0x98, 0x99, 0x9a]) await enviarMidi(Array.from({ length: 8 }, (_, i) => [st, i, 127]));
  await sleep(200);
  const h1 = await p.evaluate(() => ({ creados: window.__ac.creados, n: document.querySelectorAll('.dj-pad:disabled').length, estados: [...document.querySelectorAll('.dj-deck')].map((d) => d.dataset.estado).join() }));
  ok('h1_sin_pista_los_pads_no_abren_audio_ni_guardan', !!th && h1.creados === 0 && h1.n === 16 && h1.estados === 'vacio,vacio' && (await guardados()).length === 0, h1);
  await cargarEn('A', n1); await esperarDeck('A', (d) => d.estado === 'pausa' && d.titulo === n1.title);
  await cargarEn('B', n2); await esperarDeck('B', (d) => d.estado === 'pausa' && d.titulo === n2.title);
  await fijar('A', 12); await sleep(80);
  await p.click(pad('A', 'A')); const h2a = [await leerTras('A'), await pads('A')];
  await fijar('A', 50); await sleep(80);
  await p.click(pad('A', 'F')); await fijar('A', 5); await sleep(80);
  await p.click(pad('A', 'A')); const h2b = await esperarDeck('A', (d) => d.estado === 'sonando' && d.pos > 11, 2000);
  await p.click(pad('A', 'F')); const h2c = await leerTras('A');
  await p.click(pad('A', 'A'), { modifiers: ['Shift'] }); const h2d = [await leerTras('A'), await pads('A')];
  ok('h2_vacio_guarda_lleno_salta_y_suena_shift_borra', h2a[0]?.estado === 'pausa' && cerca(h2a[0].pos, 12) && h2a[1] === '0:12|||||||' && h2b?.pos >= 12 && h2b.pos < 13 && h2c?.estado === 'sonando' && h2c.pos >= 50 && h2c.pos < 51
    && h2d[0]?.estado === 'sonando' && h2d[0].pos >= 50 && h2d[1] === '|||||0:50||', { h2a, h2b, h2c, h2d });
  await tocarKt('A', 'play'); await esperarDeck('A', (d) => d.estado === 'pausa', 2000);
  await fijar('B', 30); await sleep(80);
  await enviarMidi([[0x99, 7, 127], [0x99, 7, 0]]); await dosCuadros();
  const h3a = [await pads('B'), (await leerTras('B'))?.estado, await pads('A')];
  await fijar('B', 3); await sleep(80);
  await enviarMidi([[0x99, 7, 127], [0x99, 7, 0], [0x97, 5, 127]]);
  const h3b = await esperarDeck('B', (d) => d.estado === 'sonando' && d.pos > 29, 2000), h3c = await esperarDeck('A', (d) => d.estado === 'sonando' && d.pos > 49, 2000);
  await enviarMidi([[0x9a, 7, 127]]); await dosCuadros();
  const h3d = [await pads('B'), await pads('A'), (await leerTras('B'))?.estado];
  ok('h3_los_pads_de_la_ddj_en_su_lado_y_shift_borra', h3a.join() === '|||||||0:30,pausa,|||||0:50||' && h3b?.pos >= 30 && h3b.pos < 31 && h3c?.pos >= 50 && h3c.pos < 51 && h3d.join() === '|||||||,|||||0:50||,sonando', { h3a, h3b, h3c, h3d });
  await tocarKt('A', 'play'); await tocarKt('B', 'play'); await esperarDeck('A', (d) => d.estado === 'pausa', 2000);
  await fijar('A', 20); await sleep(80);
  await apretarKt('A', 'cue'); await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await enviarMidi([[0x97, 5, 127]]); await dosCuadros(); await soltarKt('A', 'cue'); await sleep(150);
  const h4a = await leerTras('A');
  await tocarKt('A', 'play'); await esperarDeck('A', (d) => d.estado === 'pausa', 2000);
  // Teclado: Espacio no hace nada, Enter guarda y Supr borra.
  await fijar('A', 33); await sleep(80); await p.locator(pad('A', 'C')).focus();
  await p.keyboard.press('Space'); const h4b = await pads('A');
  await p.keyboard.press('Enter'); await dosCuadros(); const h4c = await pads('A');
  await p.keyboard.press('Delete'); await dosCuadros(); const h4d = await pads('A');
  ok('h4_el_salto_corta_el_cue_y_el_teclado_guarda_y_borra', h4a?.estado === 'sonando' && h4a.pos >= 50 && h4b === '|||||0:50||' && h4c === '||0:33|||0:50||' && h4d === h4b, { h4a, h4b, h4c, h4d });
  const hG = await guardados();
  await recargarDj({ permiso: 'granted' }, '/dj');
  await cargarEn('B', n1); await esperarDeck('B', (d) => d.estado === 'pausa' && d.titulo === n1.title);
  const h5 = [await pads('B'), await pads('A')];
  await fijar('B', 5); await sleep(80); await p.click(pad('B', 'F')); const h5b = await esperarDeck('B', (d) => d.estado === 'sonando' && d.pos > 49, 2000);
  await p.click(pad('B', 'F'), { modifiers: ['Shift'] });
  ok('h5_los_puntos_son_de_la_pista_y_vuelven_al_recargar', hG.length === 1 && h5.join() === '|||||0:50||,|||||||' && h5b?.pos >= 50 && h5b.pos < 51 && (await guardados()).length === 0, { guardado: hG, h5, h5b });
  ok('h6_sin_errores', errores.length === errH, { errores: errores.slice(errH) });
  // ── v (DJ-TREN-2, bloque 3): el tempo. Sin pista, el fader de la DDJ no abre audio pero vale (v1); mueve su deck sin renders y la
  // pista avanza y TERMINA donde dice la posicion (v2, v3); raton, teclado, doble clic y rango (v4); los pads y el jog con tempo (v5).
  {
  const errV = errores.length;
  await recargarDj({ permiso: 'granted' }, '/dj'); await esperarMidi('conectado');
  const tempo = (lado) => p.evaluate((s) => { const d = document.querySelector(s), f = d.querySelector('.dj-tempo-rango'); return { txt: d.querySelector('.dj-deck-tempo').textContent, v: Number(f.value), tasa: Number(f.dataset.tasa), acc: f.getAttribute('aria-valuetext'), boton: d.querySelector('.dj-tempo-boton').textContent, x: f.getBoundingClientRect().x - d.querySelector('.dj-plato').getBoundingClientRect().x }; }, `.dj-deck[data-lado="${lado}"]`);
  const v1c = await p.evaluate(() => window.__commits);
  await enviarMidi([[0xb0, 0, 127], [0xb0, 0x20, 127]]);
  const v1 = { A: await tempo('A'), B: await tempo('B'), creados: await p.evaluate(() => window.__ac.creados), commits: (await p.evaluate(() => window.__commits)) - v1c };
  ok('v1_sin_pista_el_tempo_de_la_ddj_vale_y_no_abre_audio', v1.creados === 0 && v1.commits === 0 && v1.A.tasa === 1.1 && v1.A.txt === '+10,0 %' && v1.A.acc === '+10,0 %' && v1.B.tasa === 1 && v1.B.txt === '0,0 %' && v1.A.x < 0 && v1.B.x > 100, v1);
  await p.evaluate(() => {
    const S = AudioBufferSourceNode.prototype; window.__vStart = S.start; window.__v = { f: null, fin: null };
    S.start = function (...a) { if (this.context === window.__ac?.master()) { const j = window.__v; j.f = this; j.fin = null; this.addEventListener('ended', () => { if (j.f === this) j.fin = this.context.currentTime; }); } return window.__vStart.apply(this, a); };
  });
  await cargarEn('A', n1); await esperarDeck('A', (d) => d.estado === 'pausa' && d.titulo === n1.title);
  const leerV = () => p.evaluate((s) => new Promise((res) => requestAnimationFrame(() => { const f = window.__v.f; res({ t: f.context.currentTime, tasa: f.playbackRate.value, pos: Number(document.querySelector(s).value), fin: window.__v.fin }); })), sel('A', '.dj-deck-seek'));
  await fijar('A', 60); await sleep(80); await tocarKt('A', 'play'); await sleep(150);
  const v2a = await leerV(); await sleep(1500); const v2b = await leerV();
  const vel = (v2b.pos - v2a.pos) / (v2b.t - v2a.t);
  ok('v2_la_fuente_nace_con_el_tempo_y_la_posicion_lo_sigue', Math.abs(v2a.tasa - 1.1) < 1e-6 && Math.abs(vel - 1.1) < 0.015, { v2a, v2b, vel });
  // Moverlo sonando, cerca del final: la hora REAL en que termina la fuente contra la que predice la posicion.
  await fijar('A', 116.5); await sleep(120);
  const v3c = await p.evaluate(() => window.__commits);
  for (const x of [100, 80, 60, 40, 20, 5, 0]) { await enviarMidi([[0xb0, 0, x], [0xb0, 0x20, 0]]); await sleep(12); }
  await sleep(700);
  const v3n = (await p.evaluate(() => window.__commits)) - v3c, v3a = await leerV(), v3t = await tempo('A');
  const v3f = await esperar(async () => (await leerV()).fin, 6000), v3p = v3a.t + (120 - v3a.pos) / 0.9;
  ok('v3_mover_el_tempo_sonando_la_pista_termina_donde_dice', v3n === 0 && Math.abs(v3a.tasa - 0.9) < 1e-3 && v3t.txt === '\u221210,0 %' && !!v3f && Math.abs(v3f - v3p) < 0.035, { commits: v3n, v3a, texto: v3t.txt, real: v3f, predicho: v3p });
  await esperarDeck('A', (d) => d.estado === 'pausa', 2000);
  // Raton: arrastrar hacia ABAJO acelera; doble clic vuelve a 0; el rango rota 10, 16, 6; las flechas mueven de a 0,1 %.
  await p.locator(sel('B', '.dj-tempo-rango')).scrollIntoViewIfNeeded();
  const vf = await p.locator(sel('B', '.dj-tempo-rango')).boundingBox(), vx = vf.x + vf.width / 2, vy = vf.y + vf.height / 2;
  await p.mouse.move(vx, vy); await p.mouse.down(); await p.mouse.move(vx, vy + 30, { steps: 4 }); await p.mouse.up();
  const v4a = await tempo('B');
  await p.dblclick(sel('B', '.dj-tempo-rango')); const v4b = await tempo('B');
  await p.locator(sel('B', '.dj-tempo-rango')).focus(); for (let i = 0; i < 20; i++) await p.keyboard.press('ArrowDown');
  const v4c = await tempo('B'); for (let i = 0; i < 40; i++) await p.keyboard.press('ArrowUp'); const v4d = await tempo('B');
  await p.click(sel('B', '.dj-tempo-boton')); await dosCuadros(); const v4e = await tempo('B'); await p.click(sel('B', '.dj-tempo-boton')); await dosCuadros(); const v4f = await tempo('B');
  await p.dblclick(sel('B', '.dj-tempo-rango'));
  ok('v4_abajo_acelera_doble_clic_a_cero_y_rango', v4a.tasa > 1.01 && v4a.tasa < 1.07 && v4b.tasa === 1 && v4b.txt === '0,0 %' && Math.abs(v4c.tasa - 1.0192) < 0.001 && Math.abs(v4d.tasa - 0.9808) < 0.001 && v4d.txt === '\u22121,9 %'
    && v4e.boton === '±16' && Math.abs(v4e.tasa - 0.9693) < 0.001 && v4f.boton === '±6' && Math.abs(v4f.tasa - 0.9885) < 0.001 && (await tempo('B')).tasa === 1, { v4a, v4b, v4c, v4d, v4e, v4f });
  // Con tempo, un pad guarda y vuelve al MISMO punto, y el jog empuja desde la velocidad del deck y vuelve a ella.
  await enviarMidi([[0xb0, 0, 127], [0xb0, 0x20, 127]]);
  await fijar('A', 25); await sleep(80); await enviarMidi([[0x97, 0, 127]]); await fijar('A', 70); await sleep(80); await enviarMidi([[0x97, 0, 127]]);
  await esperarDeck('A', (d) => d.estado === 'sonando' && d.pos > 24 && d.pos < 27, 2000);
  const v5o = await p.evaluate(() => window.__v.f.playbackRate.value);
  for (let i = 0; i < 12; i++) { await enviarMidi([[0xb0, 0x22, 76]]); await sleep(8); }
  const v5p = await leerV(); await sleep(700); const v5q = await leerV();
  ok('v5_pads_y_jog_con_tempo', Math.abs(v5o - 1.1) < 1e-6 && v5p.tasa > 1.12 && v5p.tasa < 1.21 && Math.abs(v5q.tasa - 1.1) < 1e-3, { nace: v5o, empujado: v5p.tasa, vuelve: v5q.tasa });
  ok('v6_sin_errores', errores.length === errV, { errores: errores.slice(errV) });
  await p.evaluate(() => { AudioBufferSourceNode.prototype.start = window.__vStart; delete window.__vStart; });
  }
  // ── md (DJ-TREN-3, bloque 1): los medidores, con un tono de 1 kHz de verdad (el WAV de la suite es silencio: se escribe al
  // decodificar). La barra se lee de la tapa: escala = -dB / 48. Sin pista vacias y sin audio (md1); cada una mide lo suyo y no
  // la mueve el fader (md2); SATURA sale al llegar a 0 dBFS y se va solo, sin renders (md3); cada una junto a su fader y sin
  // pisar nada (md4).
  {
  const errMd = errores.length;
  await recargarDj({ permiso: 'granted' }, '/dj');
  await p.evaluate(() => {
    const P = BaseAudioContext.prototype, v = P.decodeAudioData; window.__mdDec = v; window.__mdTono = 0.6;
    P.decodeAudioData = async function (...a) { const b = await v.apply(this, a); for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c), w = (2 * Math.PI * 1000) / b.sampleRate; for (let i = 0; i < d.length; i++) d[i] = window.__mdTono * Math.sin(w * i); } return b; };
  });
  const leerMd = () => p.evaluate(() => { const o = {}; for (const b of document.querySelectorAll('.dj-medidor')) { const t = b.firstElementChild.style.transform; o[b.dataset.cual] = -48 * Number(/scale[XY]\(([\d.]+)\)/.exec(t)?.[1] ?? NaN); } const sa = document.querySelector('.dj-satura'); o.satura = sa.textContent; o.cabe = sa.scrollWidth <= sa.clientWidth; o.nombre = getComputedStyle(document.querySelector('.dj-master-nombre')).visibility; return o; });
  const md1 = { ...await leerMd(), creados: await p.evaluate(() => window.__ac.creados), oculto: await p.evaluate(() => [...document.querySelectorAll('.dj-medidor')].every((x) => x.closest('[aria-hidden="true"]')) && document.querySelector('.dj-satura').getAttribute('role') === 'status') };
  ok('md1_sin_pista_vacios_y_sin_audio', md1.creados === 0 && md1.oculto && ['A', 'B', 'L', 'R'].every((b) => md1[b] === -48) && md1.satura === '' && md1.nombre === 'visible', md1);
  await cargarEn('A', n1); await esperarDeck('A', (d) => d.estado === 'pausa' && d.titulo === n1.title);
  await tocarKt('A', 'play'); await esperarDeck('A', (d) => d.estado === 'sonando', 2000); await sleep(400);
  const md2a = await leerMd();
  await moverMezcla('vol-a', 0.5); await sleep(900); const md2b = await leerMd();
  await moverMezcla('vol-a', 1); await fijarPerilla('A', 'medios', 0); await sleep(1600); const md2c = await leerMd();
  await fijarPerilla('A', 'medios', 0.5); await sleep(300);
  const db = (x, v) => Math.abs(x - v) <= 0.4;
  ok('md2_cada_medidor_mide_lo_suyo', db(md2a.A, -4.44) && md2a.B === -48 && db(md2a.L, -7.45) && db(md2a.R, -7.45) && db(md2b.A, -4.44) && db(md2b.L, -19.49) && db(md2b.R, -19.49) && md2c.A < -34 && md2c.L < md2c.A + 1 && md2a.satura === '', { md2a, md2b, md2c });
  // Trim al maximo (+6 dB) y crossfader en A: el master pasa de 0 dBFS. Un segundo de barras y el aviso: 0 renders.
  await moverMezcla('xf', 0); await fijarPerilla('A', 'trim', 1); await sleep(300); const md3a = await leerMd();
  const md3c = await p.evaluate(() => window.__commits); await sleep(1000); const md3n = (await p.evaluate(() => window.__commits)) - md3c;
  await fijarPerilla('A', 'trim', 0.5); await sleep(500); const md3b = await leerMd(); await sleep(1600); const md3d = await leerMd();
  await tocarKt('A', 'play'); await sleep(2700); const md3e = await leerMd();
  ok('md3_satura_sale_en_0_dbfs_y_se_va_solo', md3a.L === 0 - 48 * 0.002 && md3a.satura === 'SATURA' && md3a.nombre === 'hidden' && md3n === 0 && md3b.satura === 'SATURA' && md3d.satura === '' && md3d.nombre === 'visible' && db(md3d.L, -4.44) && md3a.cabe
    && ['A', 'B', 'L', 'R'].every((b) => md3e[b] === -48), { md3a, commits: md3n, md3b, md3d, md3e });
  await moverMezcla('xf', 0.5);
  const md4 = {};
  for (const [w, h] of [[1280, 800], [1440, 900], [1024, 768], [900, 800]]) {
    await p.setViewportSize({ width: w, height: h }); await sleep(300);
    md4[w] = await p.evaluate(() => {
      const r = (e) => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; };
      const pisa = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 0.5 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 0.5;
      const q = (s) => r(document.querySelector(s)), master = q('.dj-master');
      const otros = [...document.querySelectorAll('.dj-vol-a input, .dj-vol-b input, .dj-control .dj-medidor, .dj-control-cabeza, .dj-crossfader input, .dj-audifonos')].map(r);
      return { cols: document.querySelector('.dj-decks').dataset.cols, master, L: q('[data-cual="L"]'), A: q('[data-cual="A"]'), fA: q('.dj-vol-a input'), B: q('[data-cual="B"]'), fB: q('.dj-vol-b input'), pisa: otros.filter((o) => pisa(o, master)).length, fondo: q('.dj-mezcla').b };
    });
  }
  await p.setViewportSize({ width: 1280, height: 800 }); await sleep(200);
  const juntoV = (m, f) => m.h > 10 * m.w && Math.abs(m.t - f.t) < 1 && Math.abs(m.b - f.b) < 1 && Math.max(m.l - f.r, f.l - m.r) >= 0 && Math.max(m.l - f.r, f.l - m.r) <= 6;
  const juntoH = (m, f) => m.w > 10 * m.h && m.t >= f.b && m.t - f.b <= 6 && Math.abs(m.w - f.w) < 1;
  ok('md4_cada_uno_junto_a_su_fader_y_el_master_al_centro', Object.values(md4).every((c) => c.pisa === 0 && c.master.b <= c.fondo && Math.abs((c.master.l + c.master.r) - (c.fA.l + c.fB.r)) < 14 && (c.cols === 'tres' ? juntoV(c.A, c.fA) && juntoV(c.B, c.fB) && c.L.h > c.L.w && c.master.l > c.A.r && c.master.r < c.B.l : juntoH(c.A, c.fA) && juntoH(c.B, c.fB) && c.L.w > c.L.h))
    && md4[1280].cols === 'tres' && md4[900].cols === 'dos', md4);
  await p.evaluate(() => { BaseAudioContext.prototype.decodeAudioData = window.__mdDec; });
  ok('md5_sin_errores', errores.length === errMd, { errores: errores.slice(errMd) });
  }
  // ── bu (DJ-TREN-3, bloque 2): el bucle. Sin pista no hace nada ni abre audio (bu1); IN y OUT con el raton, da vueltas, RELOOP sale y
  // vuelve (bu2); un pad o la barra afuera lo apagan y otra pista lo borra (bu3); la DDJ en su lado (bu4); la zona en la onda y la
  // fila sin crecer ni cortarse (bu5).
  {
  const errBu = errores.length;
  await p.setViewportSize({ width: 1280, height: 800 });
  await recargarDj({ permiso: 'granted' }, '/dj'); await esperarMidi('conectado');
  const bucle = (l) => p.evaluate((s) => [...document.querySelectorAll(s)].map((b) => (b.disabled ? '-' : b.getAttribute('aria-pressed') === 'true' ? 'si' : 'no')).join(), sel(l, '.dj-bucle'));
  const tocarBu = (l, x) => p.click(sel(l, `.dj-bucle-${x}`));
  const NBU = { in: 16, out: 17, reloop: 77 }, ddjBu = async (l, x) => { await enviarMidi([[ST_KT[l], NBU[x], 127], [ST_KT[l], NBU[x], 0]]); await dosCuadros(); };
  for (const l of ['A', 'B']) for (const x of ['in', 'out', 'reloop']) await ddjBu(l, x);
  const bu1 = { A: await bucle('A'), B: await bucle('B'), creados: await p.evaluate(() => window.__ac.creados), nombres: await p.evaluate(() => [...document.querySelectorAll('.dj-deck[data-lado="A"] .dj-bucle')].map((b) => b.getAttribute('aria-label'))) };
  ok('bu1_sin_pista_deshabilitados_y_sin_audio', bu1.creados === 0 && bu1.A === '-,-,-' && bu1.B === '-,-,-' && bu1.nombres.every((n, i) => n.startsWith(['IN', 'OUT', 'RELOOP'][i]) && n.endsWith('del deck A')), bu1);
  await cargarEn('A', n1); await esperarDeck('A', (d) => d.estado === 'pausa' && d.titulo === n1.title);
  await cargarEn('B', n2); await esperarDeck('B', (d) => d.estado === 'pausa' && d.titulo === n2.title);
  const bu2 = { ini: await bucle('A') };
  await fijar('A', 20); await sleep(80); await tocarBu('A', 'in'); await dosCuadros(); bu2.in = await bucle('A');
  await fijar('A', 21); await sleep(80); await tocarBu('A', 'out'); await dosCuadros(); bu2.out = [await bucle('A'), (await deck('A')).pos, (await deck('A')).estado];
  await p.click(sel('A', '.dj-play')); await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  const ver = (l, ms) => p.evaluate(({ s, ms }) => new Promise((res) => { const r = document.querySelector(s), v = [], t0 = performance.now(); const f = () => { v.push(Number(r.value)); if (performance.now() - t0 < ms) requestAnimationFrame(f); else res({ min: Math.min(...v), max: Math.max(...v), vueltas: v.filter((x, i) => i && x < v[i - 1] - 0.3).length, fin: v.at(-1) }); }; requestAnimationFrame(f); }), { s: sel(l, '.dj-deck-seek'), ms });
  bu2.gira = await ver('A', 2600);
  await tocarBu('A', 'reloop'); await dosCuadros(); bu2.sale = await bucle('A'); bu2.sigue = await ver('A', 1300);
  await tocarBu('A', 'reloop'); await dosCuadros(); bu2.vuelve = [await bucle('A'), await ver('A', 1300)];
  await p.locator(sel('A', '.dj-bucle-reloop')).focus(); await p.keyboard.press('Space'); await dosCuadros(); bu2.espacio = await bucle('A');
  await p.keyboard.press('Enter'); await dosCuadros(); bu2.enter = await bucle('A'); await p.keyboard.press('Enter'); await dosCuadros(); await p.evaluate(() => document.activeElement?.blur());
  const dentroBu = (v) => v.min >= 20 && v.max < 21.001;
  ok('bu2_in_out_repite_y_reloop_sale_y_vuelve', bu2.ini === 'no,-,-' && bu2.in === 'no,no,-' && bu2.out[0] === 'no,no,si' && bu2.out[1] === 20 && bu2.out[2] === 'pausa' && dentroBu(bu2.gira) && bu2.gira.vueltas >= 2 && bu2.sale === 'no,no,no' && bu2.sigue.vueltas === 0 && bu2.sigue.fin > 21.2
    && bu2.vuelve[0] === 'no,no,si' && dentroBu(bu2.vuelve[1]) && bu2.espacio === 'no,no,si' && bu2.enter === 'no,no,no', bu2);
  const bu3 = {};
  await tocarBu('A', 'reloop'); await dosCuadros(); if ((await bucle('A')) !== 'no,no,si') { await tocarBu('A', 'reloop'); await dosCuadros(); }
  await fijar('A', 20.5); await sleep(100); bu3.adentro = await bucle('A'); await fijar('A', 60); await sleep(100); bu3.barra = [await bucle('A'), (await deck('A')).pos > 59];
  await p.click(pad('A', 'H')); await tocarBu('A', 'reloop'); await dosCuadros(); const antesPad = await bucle('A'); await p.click(pad('A', 'H')); await dosCuadros(); bu3.pad = [antesPad, await bucle('A'), (await deck('A')).pos > 59];
  await p.click(pad('A', 'H'), { modifiers: ['Shift'] }); await cargarEn('A', n2); await esperarDeck('A', (d) => d.titulo === n2.title && d.estado === 'pausa'); bu3.otra = await bucle('A');
  ok('bu3_saltar_afuera_lo_apaga_y_otra_pista_lo_borra', bu3.adentro === 'no,no,si' && bu3.barra[0] === 'no,no,no' && bu3.barra[1] && bu3.pad[0] === 'no,no,si' && bu3.pad[1] === 'no,no,no' && bu3.pad[2] && bu3.otra === 'no,-,-', bu3);
  const bu4 = {};
  await fijar('B', 40); await sleep(80); await tocarKt('B', 'play'); await esperarDeck('B', (d) => d.estado === 'sonando', 2000);
  await ddjBu('B', 'in'); await sleep(700); await ddjBu('B', 'out'); bu4.gira = await ver('B', 1700); bu4.B = await bucle('B'); if (process.env.DJ_FUNC_CAPTURAS) for (const [w, h] of [[1440, 900], [1280, 800]]) { await p.setViewportSize({ width: w, height: h }); await sleep(400); await p.screenshot({ path: `${process.env.DJ_FUNC_CAPTURAS}/bucle_${w}x${h}.png` }); } await ddjBu('B', 'reloop'); bu4.sale = await bucle('B'); bu4.A = await bucle('A'); await ddjBu('B', 'reloop');
  await tocarKt('B', 'play'); await esperarDeck('B', (d) => d.estado === 'pausa', 2000);
  ok('bu4_la_ddj_en_su_lado', bu4.B === 'no,no,si' && bu4.gira.vueltas >= 1 && bu4.gira.max - bu4.gira.min < 1.1 && bu4.gira.min >= 39.9 && bu4.sale === 'no,no,no' && bu4.A === 'no,-,-', bu4);
  // La zona: al medio de la onda de B, entre IN y OUT, y de A nada. Lila (#a78bfa) y a todo el alto.
  const lila = (l) => p.evaluate((l) => { const c = document.querySelector(`.dj-onda[data-lado="${l}"]`), d = c.getContext('2d').getImageData(0, 1, c.width, 1).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 30 && d[i + 2] > d[i + 1] + 40 && d[i] > d[i + 1]) n++; return Math.round((n * 8000) / c.width) / 1000; }, l);
  await dosCuadros(); const bu5 = { B: await lila('B'), A: await lila('A'), filas: {} };
  for (const [w, h, cola] of [[1440, 900], [1280, 800], [1024, 768], [1018, 768], [900, 800], [900, 800, true]]) {
    await p.setViewportSize({ width: w, height: h });
    if (cola) { await p.evaluate(() => document.querySelector('.player-bar .queue-btn')?.click()); await esperar(() => p.evaluate(() => !!document.querySelector('.layout > .queue-panel')), 2000); }
    await sleep(300);
    bu5.filas[`${cola ? 'cola_' : ''}${w}`] = await p.evaluate(() => [...document.querySelectorAll('.dj-deck')].map((d) => { const f = d.querySelector('.dj-deck-controles'), F = f.getBoundingClientRect(), bs = [...f.children]; return { alto: F.height, tops: new Set(bs.map((b) => b.getBoundingClientRect().top)).size, fuera: bs.filter((b) => b.getBoundingClientRect().right > F.right + 0.5).length, cortados: bs.filter((b) => b.scrollWidth > b.clientWidth).map((b) => b.textContent) }; }));
  }
  await p.evaluate(() => document.querySelector('.player-bar .queue-btn')?.click()); await p.setViewportSize({ width: 1280, height: 800 }); await sleep(300);
  ok('bu5_la_zona_en_la_onda_y_la_fila_sin_crecer', bu5.B > 0.5 && bu5.B < 1.2 && bu5.A === 0 && Object.values(bu5.filas).flat().every((f) => f.alto === 36 && f.tops === 1 && f.fuera === 0 && f.cortados.length === 0), bu5);
  ok('bu6_sin_errores', errores.length === errBu, { errores: errores.slice(errBu) });
  }
  // ── cc (sub-paso e2c): con ?diag=1 otra vez, A sonando.
  await recargarDj(null, '/dj?diag=1');
  await cargarEn('A', n1);
  await esperarDeck('A', (d) => d.estado === 'pausa');
  await p.locator(sel('A', '.dj-play')).click();
  await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  // cc0: el envoltorio pasa `opciones`: '3-4' queda elegido; '5-6' u opciones que no son un objeto →
  // 'valor-invalido' sin cambiar nada. Sin contexto de cue todavía (sólo se guarda).
  const cc0 = await p.evaluate(async () => {
    const c = window.__djCue;
    const r1 = await c.fijarSalidaCue('no-existe-0123456789abcdef', 'Salida falsa', { canales: '3-4' });
    const e1 = c.cue();
    const r2 = await c.fijarSalidaCue('no-existe-0123456789abcdef', 'Salida falsa', { canales: '5-6' });
    const r3 = await c.fijarSalidaCue('no-existe-0123456789abcdef', 'Salida falsa', '3-4');
    return { r1, canales1: e1.canales, estado1: e1.estado, r2, r3, canales3: c.cue().canales, creados: window.__ac.creados };
  });
  ok('cc0_djCue_pasa_opciones', cc0.r1?.ok === true && cc0.canales1 === '3-4' && cc0.estado1 === 'lista' && cc0.r2?.error === 'valor-invalido'
    && cc0.r3?.error === 'valor-invalido' && cc0.canales3 === '3-4' && cc0.creados === 1, cc0);
  // cc1: con '3-4' y la salida que no existe, el fallo es el de setSinkId (NotFoundError, antes de mirar los
  // canales): mismo aviso que cd3, contexto de cue cerrado, y NINGÚN destination tocado (2 canales 'speakers').
  const errCc1 = errores.length;
  const actCc1 = await p.evaluate(() => window.__djCue.fijarCue('A', true));
  const eCc1 = await esperar(() => p.evaluate(() => { const e = window.__djCue.cue(); return e.estado === 'error' ? e : null; }), 5000);
  await esperar(() => p.evaluate(() => window.__ac.lista[1]?.state === 'closed'), 3000);
  const cc1 = await p.evaluate(() => {
    const dest = (c) => { try { return { cuenta: c.destination.channelCount, interp: c.destination.channelInterpretation }; } catch (e) { return { error: e.name }; } };
    return { creados: window.__ac.creados, estados: window.__ac.lista.map((c) => c.state), sinks: window.__ac.sinks, master: dest(window.__ac.master()),
      cue: window.__ac.lista[1] ? dest(window.__ac.lista[1]) : null, diag: window.__djCue.diag(), deck: document.querySelector('.dj-deck[data-lado="A"]')?.dataset.estado ?? null };
  });
  const avCc1 = await avance('A');
  ok('cc1_34_salida_inexistente_falla_igual_y_master_intacto', actCc1 === true && !!eCc1 && eCc1.canales === '3-4'
    && eCc1.aviso === 'No se encontró la salida «Salida falsa». Audífonos apagados; el master sigue igual.' && eCc1.activo.A === false
    && cc1.creados === 2 && cc1.estados[0] === 'running' && cc1.estados[1] === 'closed' && cc1.sinks.length >= 1 && cc1.sinks.every((x) => x.i === 1)
    && cc1.master?.cuenta === 2 && cc1.master?.interp === 'speakers' && cc1.cue?.cuenta === 2 && cc1.cue?.interp === 'speakers' && cc1.diag === null
    && cc1.deck === 'sonando' && avCc1.p1 - avCc1.p0 > 0.5 && Math.abs((avCc1.p1 - avCc1.p0) - avCc1.pared) <= TOL_S && errores.length === errCc1,
  { cue: eCc1, cc1, avance: avCc1, errores: errores.slice(errCc1) });
  await p.locator(sel('A', '.dj-play')).click(); await esperarDeck('A', (d) => d.estado === 'pausa', 2000);

  // ── cs (sub-paso e3a): «Audífonos», con el mediaDevices y el setSinkId FALSOS de los init scripts ──
  // Los textos esperados se escriben acá, no se importan de cue.js: si el código cambia uno, el test lo ve.
  const TXT = {
    inactivo: 'Para mostrar los nombres de las salidas de audio, el navegador pide permiso de micrófono. No se graba nada: el micrófono se cierra al instante.',
    denegado: 'Permiso de micrófono denegado. Sin él, el navegador no muestra los nombres de las salidas. Puedes permitirlo desde el candado de la barra de direcciones.',
    sinMicro: 'No hay ningún micrófono conectado, y sin micrófono el navegador no muestra los nombres de las salidas.',
    misma: 'Esa salida es la misma del master: la preescucha sonaría por los mismos altavoces.',
  };
  const OPCIONES = [['', 'Elige una salida…'], ['sb-0001', 'Altavoces (Sound Blaster AE-7) · la misma del master'], ['wave-0001', 'Headphones (Elgato Wave:XLR)'],
    ['hp-0001', 'Headphones'], ['hp-0002', 'Headphones (2)'], ['ddj-0001', 'Línea (2- DDJ-400) · la misma del master']];
  const recargarCue = async (cfg, ruta = '/dj') => {
    await p.evaluate((c) => { sessionStorage.removeItem('__fmCfg'); if (c) sessionStorage.setItem('__fdCfg', JSON.stringify(c)); else sessionStorage.removeItem('__fdCfg'); }, cfg);
    await p.goto(BASE + ruta);
    await p.waitForSelector('.dj-cue', { timeout: 15000 }).catch(() => {});
    await sleep(400);
    await instrumentar();
  };
  const cueUi = () => p.evaluate(() => {
    const s = document.querySelector('.dj-cue');
    if (!s) return null;
    const q = (x) => s.querySelector(x)?.textContent ?? null;
    return {
      estado: s.dataset.estado, lista: s.dataset.lista, salida: s.dataset.salida, canales: s.dataset.canales, contexto: s.dataset.contexto,
      textoEstado: q('.dj-cue-estado'), textoLista: q('.dj-cue-lista-texto'), boton: !!s.querySelector('.dj-cue-ver'),
      opciones: [...s.querySelectorAll('.dj-cue-salida option')].map((o) => [o.value, o.textContent]),
      sel: s.querySelector('.dj-cue-salida')?.value ?? null, radio: s.querySelector('.dj-cue-canales input:checked')?.value ?? null,
      ojo: !!s.querySelector('.dj-cue-ojo'), quitar: !!s.querySelector('.dj-cue-quitar'), quitarTxt: q('.dj-cue-quitar'),
      avisoBotones: [...s.querySelectorAll('.dj-cue-aviso-ui button, .dj-cue-aviso-motor button')].map((b) => b.textContent),
      confirmacion: q('.dj-cue-confirmacion p'), avisoMotor: q('.dj-cue-aviso-motor p'), avisoUi: q('.dj-cue-aviso-ui p'),
      alertas: s.querySelectorAll('[role="alert"]').length, foco: document.activeElement?.tagName ?? null,
      titulo: q('.dj-cue-titulo'), nombre: s.getAttribute('aria-label'),   // 3a-1b: el título y el nombre del panel
    };
  });
  // Un clic sólo si el control está: donde su AUSENCIA es lo que se prueba (una mutación no debe convertir el caso
  // en una excepción que corta el bloque). El resto de las acciones del bloque esperan a lo sumo 8 s.
  const clicSiHay = async (s) => { if (await p.locator(s).count()) await p.locator(s).click(); };
  p.setDefaultTimeout(8000);
  const esperarCue = (cond, ms = 4000) => esperar(async () => { const u = await cueUi(); return u && cond(u) ? u : null; }, ms);
  const fdEstado = () => p.evaluate(() => ({ gum: window.__fd.gum, stops: window.__fd.pistas.map((t) => t.stops), oyentes: window.__fd.oyentes(), enumeraciones: window.__fd.enumeraciones }));
  // Los contextos de cue (los que se crean con sinkId en las opciones) y los setSinkId pedidos.
  const cueCtx = () => p.evaluate(() => {
    const r = window.__ac;
    const cues = r.lista.filter((c, i) => r.opciones[i] && typeof r.opciones[i] === 'object' && 'sinkId' in r.opciones[i]);
    const c = cues.at(-1);
    const m = r.master();
    return { sinks: r.sinks.map((s) => s.id), sinksMaster: r.sinks.filter((s) => s.i === r.lista.indexOf(m)).length, cues: cues.length, master: m?.state ?? null,
      cue: c ? { state: c.state, cuenta: c.destination.channelCount, interp: c.destination.channelInterpretation, max: c.destination.maxChannelCount } : null };
  });
  const elegir = async (id, canales) => {
    await p.locator('.dj-cue-salida').selectOption(id);
    await p.locator(`.dj-cue-canales input[value="${canales}"]`).check();
  };
  const usar = async (id, canales) => { await elegir(id, canales); await p.locator('.dj-cue-usar').click(); };
  // Lo que ocupa la página fuera de la lista de la biblioteca: X tal que con height = calc(100vh − X) la lista
  // llena el alto sin scroll exterior (X = alto de la ventana − alto visible de .main-content + todo lo demás).
  const medirAlto = () => p.evaluate(() => {
    const l = document.querySelector('.dj-lista-scroll');
    const sc = document.querySelector('.main-content');
    if (!l || !sc) return null;
    const lista = l.getBoundingClientRect().height;
    // hueco: del borde inferior de la lista al de .main-content, con el scroll arriba (los paddings de abajo
    // si la página entra justo; más, si sobra alto).
    sc.scrollTop = 0;
    const hueco = Math.round(sc.getBoundingClientRect().bottom - l.getBoundingClientRect().bottom);
    return { vh: innerHeight, lista: Math.round(lista), scrollH: sc.scrollHeight, clientH: sc.clientHeight, X: Math.round(innerHeight - sc.clientHeight + (sc.scrollHeight - lista)), hueco,
      cue: Math.round(document.querySelector('.dj-cue')?.getBoundingClientRect().height ?? 0) };
  });

  // cs0: el bloque, la frase y el botón; al montar NO se pide el micrófono (0 getUserMedia) ni se enumera. Desde 3a-1b,
  // también el título y el nombre accesible del panel: «Audífonos» («Cue» queda para el CUE de transporte).
  await recargarCue(null);
  const u0 = await cueUi(), f0 = await fdEstado();
  REG.alto_inicial = await medirAlto();
  ok('cs0_bloque_frase_y_boton_sin_pedir', !!u0 && u0.lista === 'inactivo' && u0.textoLista === TXT.inactivo && u0.boton && u0.estado === 'sin-salida'
    && u0.textoEstado === 'Sin salida de audífonos.' && u0.titulo === 'Audífonos' && u0.nombre === 'Audífonos' && u0.opciones.length === 0 && f0.gum.length === 0 && f0.enumeraciones === 0 && f0.oyentes === 1, { u0, f0 });
  // Para «master intacto» (cs9): A cargada y sonando; B cargada.
  await cargarEn('A', n1); await esperarDeck('A', (d) => d.estado === 'pausa');
  await cargarEn('B', n2); await esperarDeck('B', (d) => d.estado === 'pausa');
  await p.locator('.dj-buscar').fill('');
  await p.locator(sel('A', '.dj-play')).click(); await esperarDeck('A', (d) => d.estado === 'sonando', 2000);

  // cs1: el clic → UNA getUserMedia({ audio: true }) y su pista parada; la lista sin los alias, con los dos
  // «Headphones» desambiguados y la marca del master (la Sound Blaster y la DDJ comparten el groupId de 'default').
  await clicSiHay('.dj-cue-ver');
  const u1 = await esperarCue((u) => u.lista === 'lista') ?? await cueUi();
  const f1 = await fdEstado();
  ok('cs1_lista_con_permiso_y_pista_parada', u1.lista === 'lista' && !u1.boton && JSON.stringify(u1.opciones) === JSON.stringify(OPCIONES) && u1.sel === ''
    && f1.gum.length === 1 && JSON.stringify(f1.gum[0]) === JSON.stringify({ audio: true }) && f1.stops.length === 1 && f1.stops[0] === 1 && u1.estado === 'sin-salida',
  { u1, f1 });

  // cs3: «Usar» con 1-2 → el motor tiene la salida, el nombre visible y los canales, y el contexto de cue QUEDA
  // ABIERTO (abrir: true) con un setSinkId; el foco sale del botón. Otra salida → UN setSinkId más en el MISMO
  // contexto (sin llamar a null antes: si no, sería un contexto nuevo).
  const q3 = await cueCtx();
  await usar('wave-0001', '1-2');
  const u3 = await esperarCue((u) => u.estado === 'lista' && u.contexto === '1') ?? await cueUi();
  const q3a = await cueCtx();
  await usar('hp-0001', '1-2');
  const u3b = await esperarCue((u) => u.salida === 'hp-0001' && u.estado === 'lista' && u.contexto === '1') ?? await cueUi();
  const q3b = await cueCtx();
  ok('cs3_usar_abre_y_otra_salida_mismo_contexto', u3.salida === 'wave-0001' && u3.canales === '1-2' && u3.textoEstado === 'Listo: «Headphones (Elgato Wave:XLR)» · canales 1-2.' && u3.quitar
    && u3.foco === 'BODY' && q3a.cues - q3.cues === 1 && JSON.stringify(q3a.sinks.slice(q3.sinks.length)) === JSON.stringify(['wave-0001']) && q3a.cue?.state === 'running'
    && u3b.textoEstado === 'Listo: «Headphones» · canales 1-2.' && q3b.cues === q3a.cues && JSON.stringify(q3b.sinks.slice(q3a.sinks.length)) === JSON.stringify(['hp-0001'])
    && q3b.cue?.state === 'running' && q3b.sinksMaster === 0,
  { u3, u3b, q3, q3a, q3b });

  // cs4: la salida del master con 1-2 pide confirmación y NO llama al motor hasta «Usarla igual»; con 3-4 (la DDJ,
  // también del master) no pide nada. El aviso de «Ojo» sale con 3-4 marcado.
  const q4 = await cueCtx();
  await usar('sb-0001', '1-2');
  const u4a = await esperarCue((u) => !!u.confirmacion, 2000) ?? await cueUi();
  const q4a = await cueCtx();
  await clicSiHay('.dj-cue-confirmar');
  const u4b = await esperarCue((u) => u.salida === 'sb-0001' && u.estado === 'lista') ?? await cueUi();
  const q4b = await cueCtx();
  await elegir('ddj-0001', '3-4');
  const ojo = (await cueUi()).ojo;
  await p.locator('.dj-cue-usar').click();
  const u4c = await esperarCue((u) => u.salida === 'ddj-0001' && u.estado === 'lista') ?? await cueUi();
  ok('cs4_misma_salida_confirma_con_12_y_no_con_34', u4a.confirmacion === TXT.misma && u4a.salida === 'hp-0001' && q4a.sinks.length === q4.sinks.length
    && u4b.confirmacion === null && JSON.stringify(q4b.sinks.slice(q4.sinks.length)) === JSON.stringify(['sb-0001']) && ojo
    && u4c.confirmacion === null && u4c.canales === '3-4' && u4c.alertas === 0,
  { u4a: { confirmacion: u4a.confirmacion, salida: u4a.salida }, u4b: u4b.salida, ojo, u4c: { salida: u4c.salida, canales: u4c.canales, confirmacion: u4c.confirmacion } });

  // cs10: la etapa '3-4' armada (destination 4 canales 'discrete', falsos desde m0); cambiar los canales en caliente
  // en la misma salida: 0 setSinkId nuevos y el mismo contexto, ida y vuelta.
  const q10 = await cueCtx();
  // La DDJ comparte el groupId de 'default' (es «la del master»): con 1-2 se confirma, como en cs4.
  await elegir('ddj-0001', '1-2'); await p.locator('.dj-cue-usar').click();
  await esperarCue((u) => !!u.confirmacion, 2000);
  await clicSiHay('.dj-cue-confirmar');
  const u10a = await esperarCue((u) => u.canales === '1-2' && u.estado === 'lista') ?? await cueUi();
  const q10a = await cueCtx();
  await elegir('ddj-0001', '3-4'); await p.locator('.dj-cue-usar').click();
  const u10b = await esperarCue((u) => u.canales === '3-4' && u.estado === 'lista') ?? await cueUi();
  const q10b = await cueCtx();
  ok('cs10_34_real_y_cambio_en_caliente_sin_setSinkId', q10.cue?.cuenta === 4 && q10.cue?.interp === 'discrete' && q10.cue?.max >= 4 && q10.cue?.state === 'running'
    && u10a.textoEstado === 'Listo: «Línea (2- DDJ-400)» · canales 1-2.' && q10a.cue?.cuenta === 2 && q10a.cue?.interp === 'speakers'
    && u10b.textoEstado === 'Listo: «Línea (2- DDJ-400)» · canales 3-4.' && q10b.cue?.cuenta === 4 && q10b.cue?.interp === 'discrete'
    && q10a.sinks.length === q10.sinks.length && q10b.sinks.length === q10.sinks.length && q10a.cues === q10.cues && q10b.cues === q10.cues,
  { q10, q10a, q10b, u10a: u10a.textoEstado, u10b: u10b.textoEstado });
  REG.alto_en_sesion = await medirAlto();
  // cs12: el alto de la biblioteca (djrev/dj.css desde 0a C4, .dj-lista-scroll = calc(100vh − 1343px), medido en este mismo
  // estado: decks cargados con su registro, «Mezcla» y «Audífonos» con una salida lista, el aviso de 3-4 y, desde e3b,
  // la fila de volumen y desfase; 1a T4b: la Mezcla con las dos tiras de perillas, en una fila a 1280, y X medido = 815, era
  // 807; 3a-1: el botón de audífonos bajo cada tira, X medido = 859; 3a-3: el plato de 240 px en cada deck, X medido = 1082; DJ-TREN-1: el mezclador entre los decks, X medido = 1031, con las ondas arriba, 1143, y con la fila de efectos y grabar, 1343).
  // Se mide a 1280×1600 (antes 1400 y 1200): a 1400 la lista pediría 1400 − 1343 = 57 px y manda su mínimo de 240 (D13:
  // la página scrollea hasta 3b), así que ahí el caso no podría afirmar las dos cosas; el alto mínimo que sirve es
  // 1343 + 240 = 1583, y 1600 deja margen. A 1280×1600 la lista mide 1600 − 1343 = 257 px, la página no scrollea por fuera
  // y debajo de la lista sólo quedan los paddings de abajo (el hueco a 800 px de alto, donde la lista está en su mínimo y
  // la página desborda, es el mismo: lo que hay debajo de la lista no depende del alto).
  await p.setViewportSize({ width: 1280, height: 1600 }); await sleep(300);
  const alto12 = await medirAlto();
  await p.setViewportSize({ width: 1280, height: 800 }); await sleep(300);
  const pie = REG.alto_en_sesion ? REG.alto_en_sesion.scrollH - (REG.alto_en_sesion.clientH - REG.alto_en_sesion.hueco) : null;   // lo que hay debajo de la lista, a 800
  ok('cs12_biblioteca_llena_el_alto_sin_scroll_exterior', !!alto12 && alto12.lista === 1600 - 1343 && alto12.scrollH <= alto12.clientH && pie !== null && Math.abs(alto12.hueco - pie) <= 1,
    { alto12, pie });

  // cs12b (DJ-TREN-1, bloque 2): deck A | mezclador | deck B. Las columnas a 1280, 1366 y 1440 sin la cola y a 1280 con ella
  // (data-cols="tres" sin la cola), y con el mezclador debajo a 1280 con la cola (DJ-TREN-3: el plato no baja de 200) y a 900 con ella, los decks uno sobre otro. En las tres: A a la izquierda, el mezclador en el medio y
  // B a la derecha, arriba a la misma altura, sin pisarse y sin scroll horizontal; los decks miden lo mismo; el fader de
  // volumen es VERTICAL (mas alto que ancho), las perillas van apiladas y el crossfader, horizontal, al pie de los dos.
  const columnas = () => p.evaluate(() => {
    const q = (s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? { l: r.left, r: r.right, t: r.top, b: r.bottom, w: Math.round(r.width), h: Math.round(r.height) } : null; };
    const sc = document.querySelector('.main-content');
    return { cols: document.querySelector('.dj-decks')?.dataset.cols ?? null, ancho: q('.dj-decks')?.w, A: q('.dj-deck--a'), M: q('.dj-decks > .dj-mezcla'), B: q('.dj-deck--b'), sw: sc.scrollWidth, cw: sc.clientWidth,
      seekA: q('.dj-deck--a .dj-deck-seek'), seekB: q('.dj-deck--b .dj-deck-seek'), volA: q('.dj-vol-a input'), volB: q('.dj-vol-b input'), xf: q('.dj-crossfader input'), trimA: q('.dj-tira-a .dj-perilla-trim'), filtroA: q('.dj-tira-a .dj-perilla-filtro') };
  });
  const enTres = (c) => !!c.A && !!c.M && !!c.B && c.cols === 'tres' && c.A.r <= c.M.l && c.M.r <= c.B.l && Math.abs(c.A.t - c.M.t) < 1 && Math.abs(c.B.t - c.M.t) < 1 && Math.abs(c.A.w - c.B.w) <= 1
    && c.seekA.h <= 14 && c.seekB.h <= 14 && c.xf.h <= 14   // las barras no se estiran con el alto del deck
    && c.sw <= c.cw && c.volA.h > 3 * c.volA.w && c.volB.h > 3 * c.volB.w && c.xf.w > 3 * c.xf.h && c.xf.t >= c.volA.b && c.filtroA.t > c.trimA.b && c.volA.t > c.filtroA.b;
  const cols12 = {};
  for (const w of [1366, 1440, 1280]) { await p.setViewportSize({ width: w, height: 800 }); await sleep(250); cols12[w] = await columnas(); }
  await p.evaluate(() => document.querySelector('.player-bar .queue-btn')?.click());
  await esperar(() => p.evaluate(() => !!document.querySelector('.layout > .queue-panel')), 2000);
  await sleep(300); cols12.cola_1280 = await columnas();
  await p.setViewportSize({ width: 900, height: 800 }); await sleep(300); cols12.cola_900 = await columnas();
  await p.setViewportSize({ width: 1280, height: 800 });
  await p.evaluate(() => document.querySelector('.player-bar .queue-btn')?.click());
  await esperar(() => p.evaluate(() => !document.querySelector('.layout > .queue-panel')), 2000);
  await sleep(300);
  // El fader vertical con el raton y el teclado de verdad: arriba = 1, abajo = 0; ↑ y → suben, ← baja. Queda donde estaba.
  const volA12 = () => p.evaluate(() => Number(document.querySelector('.dj-vol-a input').value));
  const v0 = await volA12(), cajaV = await p.locator('.dj-vol-a input').boundingBox(), fader = {};
  await p.mouse.click(cajaV.x + cajaV.width / 2, cajaV.y + cajaV.height - 2); fader.abajo = await volA12();
  await p.keyboard.press('ArrowUp'); fader.sube = await volA12();
  await p.keyboard.press('ArrowRight'); fader.derecha = await volA12();
  await p.keyboard.press('ArrowLeft'); fader.izquierda = await volA12();
  await p.mouse.click(cajaV.x + cajaV.width / 2, cajaV.y + 2); fader.arriba = await volA12();
  fader.orientacion = await p.getAttribute('.dj-vol-a input', 'aria-orientation');
  await moverMezcla('vol-a', v0); fader.vuelve = await volA12() === v0;
  await p.evaluate(() => document.activeElement?.blur());
  ok('cs12c_fader_vertical_arriba_es_1', fader.abajo < 0.05 && Math.abs(fader.sube - fader.abajo - 0.01) < 1e-6 && Math.abs(fader.derecha - fader.sube - 0.01) < 1e-6 && Math.abs(fader.izquierda - fader.sube) < 1e-6
    && fader.arriba > 0.95 && fader.orientacion === 'vertical' && fader.vuelve, fader);
  const c9 = cols12.cola_900, c12 = cols12.cola_1280, debajo = (c) => c.M.t >= Math.max(c.A.b, c.B.b) && c.sw <= c.cw && c.volA.w > c.volA.h;
  ok('cs12b_deck_a_mezclador_deck_b', [1280, 1366, 1440].every((k) => enTres(cols12[k])) && c12.cols === 'dos' && debajo(c12) && Math.abs(c12.A.t - c12.B.t) < 1 && c12.A.r <= c12.B.l && c12.A.b <= 800 && c12.B.b <= 800
    && c9.cols === 'pila' && debajo(c9) && c9.B.t >= c9.A.b, cols12);

  // cs6: con el foco en el selector, M, F, flechas y Espacio (y elegir otra opción) NO cambian la salida del
  // motor ni disparan atajos (ni play del reproductor normal ni pantalla completa); en los botones de opción,
  // una flecha cambia la marca pero no los canales del motor.
  const u6a = await cueUi(), q6a = await cueCtx(), e6a = await estado();
  await p.locator('.dj-cue-salida').focus();
  for (const k of ['KeyM', 'KeyF', 'ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Space']) { await p.keyboard.press(k); await sleep(120); }
  await p.evaluate(() => document.activeElement?.blur());
  await p.locator('.dj-cue-salida').selectOption('wave-0001'); await sleep(200);
  await p.locator('.dj-cue-canales input[value="3-4"]').focus();
  await p.keyboard.press('ArrowLeft'); await sleep(150);
  const radio6 = (await cueUi()).radio;
  await p.evaluate(() => document.activeElement?.blur());
  const u6b = await cueUi(), q6b = await cueCtx(), e6b = await estado();
  ok('cs6_teclas_y_selector_no_aplican', u6b.salida === u6a.salida && u6b.canales === u6a.canales && u6b.estado === u6a.estado && u6b.sel === 'wave-0001' && radio6 === '1-2'
    && q6b.sinks.length === q6a.sinks.length && q6b.cues === q6a.cues && q6b.cue?.cuenta === q6a.cue?.cuenta && e6b.plays === e6a.plays && e6b.fullscreen === false && e6b.ruta === '/dj',
  { antes: { salida: u6a.salida, canales: u6a.canales }, despues: { salida: u6b.salida, canales: u6b.canales, sel: u6b.sel }, radio6, plays: e6b.plays - e6a.plays, fullscreen: e6b.fullscreen });

  // cs5: «Quitar» → 'sin-salida' y el contexto de cue cerrado.
  await clicSiHay('.dj-cue-quitar');
  const u5 = await esperarCue((u) => u.estado === 'sin-salida') ?? await cueUi();
  const q5 = await cueCtx();
  ok('cs5_quitar_sin_salida_y_cierra', u5.estado === 'sin-salida' && u5.salida === '' && u5.canales === '1-2' && !u5.quitar && u5.textoEstado === 'Sin salida de audífonos.'
    && q5.cue?.state === 'closed' && u5.alertas === 0, { u5, q5 });

  // cs9: una salida que falla al abrir (setSinkId → NotFoundError): el aviso del motor tal cual, 'error', sin
  // contexto de cue, y el master intacto ('running', A avanza, sin setSinkId, la mezcla igual). «Quitar salida».
  const mezcla9 = await valoresUi();
  await usar('hp-0002', '1-2');
  const u9 = await esperarCue((u) => u.estado === 'error') ?? await cueUi();
  const q9 = await cueCtx();
  const av9 = await avance('A');
  const d9a = await deck('A');
  ok('cs9_error_del_motor_y_master_intacto', u9.estado === 'error' && u9.avisoMotor === 'No se encontró la salida «Headphones (2)». Audífonos apagados; el master sigue igual.'
    && u9.contexto === '0' && u9.textoEstado === null && u9.alertas === 1 && q9.cue?.state === 'closed' && q9.master === 'running' && q9.sinksMaster === 0
    && d9a.estado === 'sonando' && av9.p1 - av9.p0 > 0.5 && Math.abs((av9.p1 - av9.p0) - av9.pared) <= TOL_S && JSON.stringify(await valoresUi()) === JSON.stringify(mezcla9),
  { u9, q9, av9 });
  // cs9b (e4b): el aviso del motor sólo tiene «Cerrar»; cerrarlo lo quita pero el motor sigue en 'error' (no olvida nada);
  // «Quitar salida» está en la FILA también en 'error', y ése sí la quita.
  await clicSiHay('.dj-cue-cerrar-error');
  await sleep(150);
  const u9c = await cueUi();
  await clicSiHay('.dj-cue-quitar');
  const u9b = await esperarCue((u) => u.estado === 'sin-salida') ?? await cueUi();
  ok('cs9b_error_se_cierra_y_la_fila_quita', JSON.stringify(u9.avisoBotones) === JSON.stringify(['Cerrar']) && u9.quitarTxt === 'Quitar salida'
    && u9c.estado === 'error' && u9c.salida === 'hp-0002' && u9c.avisoMotor === null && u9c.alertas === 0 && u9c.quitar
    && u9b.estado === 'sin-salida' && u9b.alertas === 0 && u9b.avisoMotor === null && !u9b.quitar,
  { botones: u9.avisoBotones, quitar: u9.quitarTxt, u9c: [u9c.estado, u9c.avisoMotor, u9c.alertas, u9c.quitar], u9b: [u9b.estado, u9b.alertas, u9b.quitar] });

  // cs7: devicechange SIN la salida elegida, con el contexto de cue ABIERTO: la página llama a null igual y
  // avisa 'no-conectada'; la lista se vuelve a leer sin pedir el micrófono.
  await usar('hp-0001', '1-2');
  await esperarCue((u) => u.salida === 'hp-0001' && u.estado === 'lista' && u.contexto === '1');
  const f7 = await fdEstado();
  await p.evaluate(() => window.__fd.quitar('hp-0001'));
  const u7 = await esperarCue((u) => u.estado === 'sin-salida') ?? await cueUi();
  const q7 = await cueCtx(), f7b = await fdEstado();
  ok('cs7_devicechange_con_contexto_quita_y_avisa', u7.estado === 'sin-salida' && u7.avisoUi === 'La salida de audífonos «Headphones» no está conectada. Audífonos apagados.'
    && u7.alertas === 1 && q7.cue?.state === 'closed' && !u7.opciones.some(([id]) => id === 'hp-0001') && f7b.enumeraciones - f7.enumeraciones >= 1 && f7b.gum.length === f7.gum.length,
  { u7: { estado: u7.estado, avisoUi: u7.avisoUi, alertas: u7.alertas, opciones: u7.opciones.map(([id]) => id) }, q7: q7.cue, enumeraciones: f7b.enumeraciones - f7.enumeraciones });
  // cs7b: con el cue en 'error', desaparecer la salida NO duplica el aviso: queda sólo el del motor.
  await p.evaluate(() => window.__fd.poner('hp-0001'));
  await esperarCue((u) => u.opciones.some(([id]) => id === 'hp-0001'));
  await clicSiHay('.dj-cue-cerrar');
  await usar('hp-0002', '1-2');
  await esperarCue((u) => u.estado === 'error');
  await p.evaluate(() => window.__fd.quitar('hp-0002'));
  await esperarCue((u) => !u.opciones.some(([id]) => id === 'hp-0002'));
  await sleep(300);
  const u7b = await cueUi();
  ok('cs7b_devicechange_en_error_sin_duplicar', u7b.estado === 'error' && u7b.salida === 'hp-0002' && u7b.avisoMotor === 'No se encontró la salida «Headphones (2)». Audífonos apagados; el master sigue igual.'
    && u7b.avisoUi === null && u7b.alertas === 1, { u7b });
  await clicSiHay('.dj-cue-quitar');
  await p.evaluate(() => window.__fd.poner('hp-0002'));
  await p.locator(sel('A', '.dj-play')).click(); await esperarDeck('A', (d) => d.estado === 'pausa', 2000);

  // ── ce (sub-paso e3b): botones «Cue», volumen y desfase; la salida que vuelve (i.1) y la pista DDJ (i.2) ──
  // Estado de entrada: A y B cargadas y en pausa, sin salida de cue, la lista completa. Los textos van escritos acá.
  const TXT_E = {
    sin: 'Elige la salida de audífonos en «Audífonos»', err: 'La salida falló: quítala o elige otra',
    vacio: 'Audífonos activos: carga una canción y dale play para oírla en los audífonos.',
    pausa: 'Audífonos activos: dale play para preescuchar. En esta versión la preescucha no suena en pausa: baja el volumen del deck o el crossfader para que no salga por el master.',
    pista: 'Parece una mezcladora DJ: sus audífonos suelen ir por los canales 3-4.',
    noEncontro2: 'No se encontró la salida «Headphones (2)». Audífonos apagados; el master sigue igual.',
  };
  // 3a-1: el botón de audífonos de cada lado vive bajo su tira (.dj-canal-a / -b de la Mezcla); desde DJ-TREN-1 su nota o su
  // motivo van bajo las columnas (.dj-canal-nota-a / -b; el de B, oculto si dice lo mismo que el de A); data-cue sigue en el deck. Red: si hay más de un .dj-audifonos de ese lado en la página, o alguno dentro de
  // un deck, el lado sale null (y todo caso que lo lea cae).
  const botones = () => p.evaluate(() => Object.fromEntries(['A', 'B'].map((l) => {
    const d = document.querySelector(`.dj-deck[data-lado="${l}"]`);
    const c = document.querySelector(`.dj-mezcla .dj-canal-${l.toLowerCase()}`), nota = document.querySelector(`.dj-decks .dj-canal-nota-${l.toLowerCase()}`);
    // Una nota [hidden] solo vale si la del otro lado se VE, dice lo mismo y lleva el rotulo de los dos.
    const otra = document.querySelector(`.dj-decks .dj-canal-nota-${l === 'A' ? 'b' : 'a'}`);
    const seVe = (e) => !!e && e.getBoundingClientRect().height > 0;
    const n = seVe(nota) || (nota && seVe(otra) && otra.textContent === nota.textContent && otra.dataset.lados === 'A y B') ? nota : null;
    const todos = document.querySelectorAll(`.dj-audifonos[data-lado="${l}"]`);
    const b = todos.length === 1 && !document.querySelector('.dj-deck .dj-audifonos, .dj-deck .dj-cue-btn') ? c?.querySelector(`.dj-audifonos[data-lado="${l}"]`) : null;
    return [l, b && d ? { pressed: b.getAttribute('aria-pressed'), disabled: b.disabled, title: b.title, cue: d.dataset.cue,
      nota: n?.matches('.dj-deck-cue-nota') ? n.textContent : null, foco: document.activeElement === b,
      motivo: n?.matches('.dj-deck-cue-motivo') ? n.textContent : null, describedby: b.getAttribute('aria-describedby'),
      desc: b.getAttribute('aria-describedby') ? (document.querySelector('.dj-decks #' + CSS.escape(b.getAttribute('aria-describedby')))?.textContent ?? '(sin elemento)') : null } : null];
  })));
  const ajustes = () => p.evaluate(() => {
    const s = document.querySelector('.dj-cue');
    const a = s?.querySelector('.dj-cue-ajustes');
    const q = (x) => a?.querySelector(x) ?? null;
    return { hay: !!a, activo: s?.dataset.activo ?? null, volumen: s ? Number(s.dataset.volumen) : null, desfase: s ? Number(s.dataset.desfase) : null,
      volTxt: q('.dj-cue-vol .dj-control-valor')?.textContent ?? null, desTxt: q('.dj-cue-desfase .dj-control-valor')?.textContent ?? null,
      desValor: q('.dj-cue-desfase input') ? Number(q('.dj-cue-desfase input').value) : null,
      pista: s?.querySelector('.dj-cue-pista')?.textContent ?? null, volvio: s?.querySelector('.dj-cue-volvio')?.textContent ?? null };
  });
  // Fuentes de cue creadas (AudioBufferSourceNode conectadas en el ÚLTIMO contexto de cue: una por resincronización)
  // y si la última usa el MISMO AudioBuffer que la última fuente del master.
  const fuentesCue = () => p.evaluate(() => {
    const r = window.__ac;
    const cues = r.lista.filter((c, i) => r.opciones[i] && typeof r.opciones[i] === 'object' && 'sinkId' in r.opciones[i]);
    const c = cues.at(-1), m = r.master();
    const fc = r.aristas.filter(([s]) => s instanceof AudioBufferSourceNode && s.context === c).map(([s]) => s);
    const fm = r.aristas.filter(([s]) => s instanceof AudioBufferSourceNode && s.context === m).map(([s]) => s);
    return { n: fc.length, mismoBuffer: !!fc.at(-1) && fc.at(-1).buffer === fm.at(-1)?.buffer };
  });
  const moverCue = (s, v) => p.evaluate(({ s, v }) => {
    const el = document.querySelector(s);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(v));
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, { s, v });
  const conDesfase = (n) => esperar(async () => { const a = await ajustes(); return a.desfase === n ? a : null; }, 1500);
  const txtDes = (n) => (n > 0 ? `+${n} ms` : n < 0 ? `−${-n} ms` : '0 ms');

  {   // los casos ce en su propio bloque: sus nombres no chocan con los del resto
    // pc0 (1a T4b, 1.ª mitad): perillas movidas ANTES de abrir el cue (el contexto de cue que se use nace después: más
    // contextos de cue que antes): las lee pc0, abajo.
    const PRE_CUE = { 'A.trim': 0.8, 'A.filtro': 0.3, 'B.graves': 0.1, 'B.agudos': 0.7 };
    const cuesAntes = (await cueCtx()).cues;
    for (const [k, v] of Object.entries(PRE_CUE)) await fijarPerilla(k[0], k.slice(2), v);
    // ce1: el botón Cue de cada deck, deshabilitado sin salida y en 'error' (cada uno con su title) y habilitado con
    // la salida lista; volumen (0,50) y desfase (0 ms) sólo con la salida elegida y sin error.
    const b1a = await botones();
    await usar('hp-0002', '1-2');
    await esperarCue((u) => u.estado === 'error');
    const b1b = await botones(), a1b = await ajustes();
    await clicSiHay('.dj-cue-quitar');
    await usar('wave-0001', '1-2');
    await esperarCue((u) => u.salida === 'wave-0001' && u.estado === 'lista' && u.contexto === '1');
    const b1c = await botones(), a1c = await ajustes();
    ok('ce1_cue_deshabilitado_sin_salida_y_en_error', ['A', 'B'].every((l) => b1a[l]?.disabled === true && b1a[l].title === TXT_E.sin && b1a[l].pressed === 'false'
        && b1b[l]?.disabled === true && b1b[l].title === TXT_E.err && b1c[l]?.disabled === false && b1c[l].pressed === 'false' && b1c[l].title === `Preescuchar el deck ${l} en los audífonos`)
      && a1b.hay === false && a1c.hay === true && a1c.volumen === 0.5 && a1c.volTxt === '0,50' && a1c.desfase === 0 && a1c.desTxt === '0 ms',
    { b1a, b1b, b1c, a1b: a1b.hay, a1c });

    // ce2: Cue A con A en pausa → activo (aria-pressed, data-cue, la línea de estado), la nota de V1 y NINGUNA fuente de
    // cue (en pausa no hay); el foco queda en el botón (sin blur).
    const s2 = await fuentesCue();
    await p.locator(aud('A')).click();
    const b2 = await botones(), a2 = await ajustes(), u2 = await cueUi(), s2b = await fuentesCue();
    ok('ce2_cue_a_en_pausa_con_nota_y_sin_fuente', b2.A?.pressed === 'true' && b2.A?.cue === '1' && b2.A?.nota === TXT_E.pausa && b2.A?.foco && b2.B?.pressed === 'false' && b2.B?.nota === null
      && a2.activo === 'A' && u2.textoEstado === 'Listo: «Headphones (Elgato Wave:XLR)» · canales 1-2 · audífonos A.' && s2b.n === s2.n, { b2, activo: a2.activo, estado: u2.textoEstado, s2: s2.n, s2b: s2b.n });

    // ce3: play en A → UNA fuente de cue con el MISMO buffer del master, y la nota se va.
    await p.locator(sel('A', '.dj-play')).click(); await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
    const s3 = await esperar(async () => { const s = await fuentesCue(); return s.n >= s2.n + 1 ? s : null; }, 2000) ?? await fuentesCue();
    await sleep(150);
    const s3b = await fuentesCue(), b3 = await botones();
    ok('ce3_play_crea_la_fuente_de_cue_y_quita_la_nota', s3b.n === s2.n + 1 && s3.mismoBuffer && b3.A?.nota === null && b3.A?.pressed === 'true', { s2: s2.n, s3b, nota: b3.A?.nota });

    // ct1 (1a T3, la tira de canal replicada en el cue): con A sonando y su cue activo, |H(f)| del trim a cueX en el contexto
    // de CUE (window.__ac.respuestaCue) = la del mismo canal del master (trim → vol), a la misma tasa (44 100 los dos):
    // plano, el kill de cada banda (sustituido sólo en la cuenta) y con el Filtro movido a cada lado (la perilla única mueve
    // el CFX de master y cue). Se asienta ≥ 0,3 s en el reloj de CADA contexto antes de leer.
    // pc0..pc2 (1a T4b): con los DOS decks sonando y su cue activo (Cue B y play en B; después pausa y play en A, para que la
    // última fuente de cue sea la de A: canalesCue reconoce el canal de A por eso), se leen los 10 parámetros del master
    // (leer) y del cue (leerCue), asentados ≥ 0,3 s en el reloj de CADA contexto.
    const leerAmbos = () => p.evaluate(async () => {
      const r = window.__ac, m = r.master();
      r.marcarA();
      const g = r.canalesCue();
      if (!g) return { error: 'sin cue' };
      const t0 = m.currentTime, c0 = g.c.currentTime, w0 = performance.now();
      while ((m.currentTime < t0 + 0.3 || g.c.currentTime < c0 + 0.3) && performance.now() - w0 < 3000) await new Promise((res) => setTimeout(res, 20));
      return { master: r.leer(), cue: r.leerCue() };
    });
    await p.locator(aud('B')).click();
    await p.locator(sel('B', '.dj-play')).click(); await esperarDeck('B', (d) => d.estado === 'sonando', 2000);
    await p.locator(sel('A', '.dj-play')).click(); await esperarDeck('A', (d) => d.estado === 'pausa', 2000);
    await p.locator(sel('A', '.dj-play')).click(); await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
    await esperar(async () => ((await fuentesCue()).n >= 2 ? true : null), 2000); await sleep(150);
    // pc0 (2.ª mitad): el cue se abrió DESPUÉS de mover las perillas (en ce1): nace con esos valores, los del master.
    const l0 = await leerAmbos(), q0 = await cueCtx();
    const e0 = esperadoCanal(PRE_CUE);
    ok('pc0_perillas_antes_del_cue_el_cue_nace_igual_al_master', q0.cues > cuesAntes && !l0.error && difCanal(l0.cue, e0).length === 0 && difCanal(l0.master, e0).length === 0,
      { cuesAntes, cues: q0.cues, malCue: difCanal(l0.cue, e0), malMaster: difCanal(l0.master, e0), cue: l0.cue, master: l0.master });
    for (const k of Object.keys(PRE_CUE)) await p.locator(perilla(k[0], k.slice(2))).dblclick();
    // pc1: cada una de las 10 perillas mueve SÓLO su parámetro y SÓLO su lado, en el master Y en el cue.
    const pc1 = [];
    for (const lado of LADOS_X) for (const tipo of TIPOS_P) {
      await fijarPerilla(lado, tipo, PRUEBA_P[tipo]);
      const l = await leerAmbos(), e = esperadoCanal({ [`${lado}.${tipo}`]: PRUEBA_P[tipo] });
      pc1.push({ perilla: `${tipo} ${lado}`, malMaster: difCanal(l.master, e), malCue: difCanal(l.cue, e) });
      await p.locator(perilla(lado, tipo)).dblclick();
    }
    ok('pc1_cada_perilla_mueve_solo_su_parametro_y_su_lado_en_master_y_cue', pc1.length === 10 && pc1.every((x) => x.malMaster.length === 0 && x.malCue.length === 0), { pc1 });
    // pc2: valores DISTINTOS por lado (las 10 a la vez): el cue de A es el master de A y NO el de B (y al revés).
    const DISTINTOS = { 'A.trim': 0.7, 'A.agudos': 0.3, 'A.medios': 0.6, 'A.graves': 0.2, 'A.filtro': 0.35, 'B.trim': 0.4, 'B.agudos': 0.8, 'B.medios': 0.1, 'B.graves': 0.9, 'B.filtro': 0.7 };
    for (const [k, v] of Object.entries(DISTINTOS)) await fijarPerilla(k[0], k.slice(2), v);
    const l2 = await leerAmbos(), e2 = esperadoCanal(DISTINTOS);
    const ladoDe = (x, l) => (!x ? null : l === 'A' ? [x.trimA, ...x.bandasA, x.lp, x.hp] : [x.trimB, ...x.bandasB, x.lpB, x.hpB]);
    const igual = (a, b) => !!a && !!b && a.every((x, i) => Math.abs(x - b[i]) <= 1e-3 * Math.max(1, Math.abs(b[i])));
    ok('pc2_valores_distintos_por_lado_cue_a_es_master_a_y_no_b', !l2.error && difCanal(l2.master, e2).length === 0 && difCanal(l2.cue, e2).length === 0
      && igual(ladoDe(l2.cue, 'A'), ladoDe(l2.master, 'A')) && igual(ladoDe(l2.cue, 'B'), ladoDe(l2.master, 'B'))
      && !igual(ladoDe(l2.cue, 'A'), ladoDe(l2.master, 'B')) && !igual(ladoDe(l2.cue, 'B'), ladoDe(l2.master, 'A')),
    { malMaster: difCanal(l2.master, e2), malCue: difCanal(l2.cue, e2), cueA: ladoDe(l2.cue, 'A'), masterA: ladoDe(l2.master, 'A'), masterB: ladoDe(l2.master, 'B') });
    for (const k of Object.keys(DISTINTOS)) await p.locator(perilla(k[0], k.slice(2))).dblclick();
    // Asentar con B todavía sonando: en pausa, los AudioParam del canal B del master dejan de procesarse y la rampa al centro
    // quedaría a medio camino (ct1 compara master y cue).
    const lCentro = await leerAmbos();
    REG.pc_al_centro = { master: difCanal(lCentro.master, esperadoCanal({})), cue: difCanal(lCentro.cue, esperadoCanal({})) };
    // Vuelta al estado de ce3: B en pausa y sin cue (ce4 lo prende), A sonando con su cue.
    await p.locator(sel('B', '.dj-play')).click(); await esperarDeck('B', (d) => d.estado === 'pausa', 2000);
    await p.locator(aud('B')).click();
    await p.evaluate(() => document.activeElement?.blur());

    const FRc = Array.from({ length: 31 }, (_, i) => 20 * Math.pow(1000, i / 30));
    const comparaCue = () => p.evaluate(async (FRc) => {
      const r = window.__ac, m = r.master();
      r.marcarA();
      const g = r.canalesCue(), gm = r.grafo();
      if (!g?.A || !g.B || !gm?.A || !gm.B) return { error: 'sin canales', n: g?.n ?? null };
      const t0 = m.currentTime, c0 = g.c.currentTime, w0 = performance.now();
      while ((m.currentTime < t0 + 0.3 || g.c.currentTime < c0 + 0.3) && performance.now() - w0 < 3000) await new Promise((res) => setTimeout(res, 20));
      let dif = 0;
      for (const lado of ['A', 'B']) for (const b of [null, 'graves', 'medios', 'agudos']) {
        const cue = r.respuestaCue(lado, FRc, b), mas = r.respuesta(lado, FRc, b ? [[gm[lado][b], 0]] : []);
        if (!cue || !mas) return { error: `sin respuesta ${lado} ${b}` };
        for (let i = 0; i < FRc.length; i++) dif = Math.max(dif, Math.abs(cue[i] - mas[i]));
      }
      return { dif, n: g.n, tasas: [m.sampleRate, g.c.sampleRate], lpCue: g.A.lp.frequency.value, lpMaster: gm.A.lp.frequency.value, hpCue: g.B.hp.frequency.value, hpMaster: gm.B.hp.frequency.value };
    }, FRc);
    // 1a T4b: el Filtro es una perilla por canal: al centro, A a la izquierda con B a la derecha, y al revés.
    const ct0 = await comparaCue();
    await fijarPerilla('A', 'filtro', 0.25); await fijarPerilla('B', 'filtro', 0.8); const ctIzq = await comparaCue();
    await fijarPerilla('A', 'filtro', 0.8); await fijarPerilla('B', 'filtro', 0.25); const ctDer = await comparaCue();
    for (const lado of LADOS_X) await p.locator(perilla(lado, 'filtro')).dblclick();
    await p.evaluate(() => document.activeElement?.blur()); await sleep(300);
    ok('ct1_cue_respuesta_analitica_igual_al_master', [ct0, ctIzq, ctDer].every((x) => !x.error && x.n === 2 && x.dif <= 1e-6 && x.tasas[0] === 44100 && x.tasas[1] === 44100)
      && ctIzq.lpCue < 2000 && ctIzq.hpCue > 100 && ctDer.lpCue === 22050 && ctDer.hpCue === 2 && ct0.lpCue === 22050 && ct0.hpCue === 2, { ct0, ctIzq, ctDer });

    // ce4: los dos cues a la vez: «audífonos A y B»; Cue B en pausa no crea fuente; play en B, una.
    const s4 = await fuentesCue();
    await p.locator(aud('B')).click();
    const b4 = await botones(), a4 = await ajustes(), u4 = await cueUi(), s4b = await fuentesCue();
    await p.locator(sel('B', '.dj-play')).click(); await esperarDeck('B', (d) => d.estado === 'sonando', 2000); await sleep(150);
    const s4c = await fuentesCue();
    await p.locator(sel('B', '.dj-play')).click(); await esperarDeck('B', (d) => d.estado === 'pausa', 2000);
    ok('ce4_cue_a_y_b_a_la_vez', b4.A?.pressed === 'true' && b4.B?.pressed === 'true' && a4.activo === 'AB' && b4.B?.nota === TXT_E.pausa
      && u4.textoEstado === 'Listo: «Headphones (Elgato Wave:XLR)» · canales 1-2 · audífonos A y B.' && s4b.n === s4.n && s4c.n === s4.n + 1 && s4c.mismoBuffer,
    { b4, activo: a4.activo, estado: u4.textoEstado, s4: s4.n, s4b: s4b.n, s4c });

    // ce5 (ajuste del prompt): CARGAR OTRA PISTA en A con su cue activo y A sonando → el cue SIGUE activo (botón y
    // motor), sin fuente de cue hasta el play; al dar play, una fuente de cue con el buffer NUEVO (el del master).
    const s5 = await fuentesCue();
    await cargarEn('A', n3); await esperarDeck('A', (d) => d.titulo === n3.title && d.estado === 'pausa');
    await p.locator('.dj-buscar').fill('');
    // ce4b (DJ-TREN-2): A y B en pausa con la MISMA nota: se ve una sola, pero hay una region viva por lado, con su deck en el
    // texto, y las visibles van aria-hidden (si no, se leerian dos veces).
    const v4 = await p.evaluate(() => ({ vivas: [...document.querySelectorAll('.dj-decks [role="status"][data-lado]')].map((e) => [e.dataset.lado, e.textContent, e.checkVisibility()]), notas: [...document.querySelectorAll('.dj-canal-nota')].map((e) => [e.getAttribute('aria-hidden'), e.getBoundingClientRect().height > 0]) }));
    ok('ce4b_el_lector_anuncia_las_notas_de_a_y_b', JSON.stringify(v4) === JSON.stringify({ vivas: [['A', `Deck A. ${TXT_E.pausa}`, true], ['B', `Deck B. ${TXT_E.pausa}`, true]], notas: [['true', true], ['true', false]] }), v4);
    const b5 = await botones(), a5 = await ajustes(), s5b = await fuentesCue();
    await p.locator(sel('A', '.dj-play')).click(); await esperarDeck('A', (d) => d.estado === 'sonando', 2000); await sleep(150);
    const s5c = await fuentesCue();
    ok('ce5_cargar_otra_pista_conserva_el_cue', b5.A?.pressed === 'true' && b5.A?.nota === TXT_E.pausa && a5.activo === 'AB' && s5b.n === s5.n && s5c.n === s5.n + 1 && s5c.mismoBuffer,
      { b5: b5.A, activo: a5.activo, s5: s5.n, s5b: s5b.n, s5c });

    // ce6: el volumen llega al motor como v (el motor aplica v²): 0,25 → 0,25; doble clic → 0,50.
    await moverCue('.dj-cue-vol input', 0.25); await sleep(150);
    const a6 = await ajustes();
    await p.locator('.dj-cue-vol input').dispatchEvent('dblclick'); await sleep(150);
    const a6b = await ajustes();
    ok('ce6_volumen_v_al_motor_y_doble_clic', a6.volumen === 0.25 && a6.volTxt === '0,25' && a6b.volumen === 0.5 && a6b.volTxt === '0,50', { a6, a6b });

    // ce7: cinco flechas seguidas sobre el desfase → «+5 ms» al instante, el motor sigue en 0 (diferido) y después
    // UNA sola aplicación (una fuente de cue nueva: sólo A suena con su cue).
    const s7 = await fuentesCue(), a7 = await ajustes();
    await p.locator('.dj-cue-desfase input').focus();
    const huecos7 = []; let t7 = Date.now();
    for (let i = 0; i < 5; i++) { await p.keyboard.press('ArrowRight'); huecos7.push(Date.now() - t7); t7 = Date.now(); }
    const tUlt7 = Date.now();
    const a7a = await ajustes();
    const a7c = await conDesfase(5) ?? await ajustes();
    const tAp7 = Date.now() - tUlt7;
    await sleep(400);
    const s7b = await fuentesCue();
    await p.evaluate(() => document.activeElement?.blur());
    ok('ce7_desfase_flechas_una_sola_aplicacion', a7.desfase === 0 && a7a.desTxt === '+5 ms' && a7a.desfase === 0 && a7c.desfase === 5 && a7c.desTxt === '+5 ms' && s7b.n === s7.n + 1 && tAp7 < 700,
      { a7a: [a7a.desTxt, a7a.desfase], a7c: [a7c.desTxt, a7c.desfase], fuentes: s7b.n - s7.n, huecos7, tAp7 });

    // ce8: arrastre con el ratón → mientras se arrastra (con pausas de 300 ms, más que el diferido) se mueve el número y
    // NO se aplica; al soltar, UNA aplicación con el valor final.
    const caja = await p.locator('.dj-cue-desfase input').boundingBox();
    const yM = caja.y + caja.height / 2;
    const xDe = (v) => caja.x + 6 + (caja.width - 12) * ((v + 250) / 500);
    const s8 = await fuentesCue(), a8 = await ajustes();
    await p.mouse.move(xDe(a8.desfase), yM); await p.mouse.down();
    await p.mouse.move(xDe(60), yM, { steps: 5 }); await sleep(300);
    const a8a = await ajustes(), s8a = await fuentesCue();
    await p.mouse.move(xDe(110), yM, { steps: 5 }); await sleep(300);
    const a8b = await ajustes();
    await p.mouse.up();
    const a8c = await conDesfase(a8b.desValor) ?? await ajustes();
    await sleep(300);
    const s8c = await fuentesCue();
    ok('ce8_desfase_raton_se_aplica_al_soltar', a8a.desfase === a8.desfase && a8a.desValor > a8.desfase && s8a.n === s8.n && a8b.desfase === a8.desfase && a8b.desValor > a8a.desValor
      && a8c.desfase === a8b.desValor && a8c.desTxt === txtDes(a8b.desValor) && s8c.n === s8.n + 1,
    { antes: a8.desfase, durante: [a8a.desValor, a8a.desfase, a8b.desValor, a8b.desfase], tras: [a8c.desfase, a8c.desTxt], fuentes: [s8a.n - s8.n, s8c.n - s8.n] });

    // ce9: +1 tres veces y −1 una, seguidos → el número cambia al instante, UNA aplicación (+2); doble clic → 0 al
    // instante (sin diferido) y una aplicación más.
    const s9 = await fuentesCue(), a9 = await ajustes();
    for (const b of ['.dj-cue-mas', '.dj-cue-mas', '.dj-cue-mas', '.dj-cue-menos']) await p.locator(b).click();
    const a9a = await ajustes();
    const a9b = await conDesfase(a9.desfase + 2) ?? await ajustes();
    await sleep(400);
    const s9b = await fuentesCue();
    await p.locator('.dj-cue-desfase input').dispatchEvent('dblclick');
    const a9c = await ajustes();
    await sleep(300);
    const s9c = await fuentesCue();
    ok('ce9_desfase_mas_menos_juntan_y_doble_clic_inmediato', a9a.desTxt === txtDes(a9.desfase + 2) && a9a.desfase === a9.desfase && a9b.desfase === a9.desfase + 2 && s9b.n === s9.n + 1
      && a9c.desfase === 0 && a9c.desTxt === '0 ms' && s9c.n === s9b.n + 1,
    { a9: a9.desfase, a9a: [a9a.desTxt, a9a.desfase], a9b: a9b.desfase, a9c: [a9c.desTxt, a9c.desfase], fuentes: [s9b.n - s9.n, s9c.n - s9b.n] });

    // ce13: Fin e Inicio sobre el desfase → ±250 (el recorte del control y del motor); vuelve a 0 con doble clic.
    await p.locator('.dj-cue-desfase input').focus(); await p.keyboard.press('End');
    const a13a = await conDesfase(250) ?? await ajustes();
    await p.keyboard.press('Home');
    const a13b = await conDesfase(-250) ?? await ajustes();
    await p.evaluate(() => document.activeElement?.blur());
    await p.locator('.dj-cue-desfase input').dispatchEvent('dblclick'); await sleep(150);
    ok('ce13_desfase_extremos_250', a13a.desfase === 250 && a13a.desTxt === '+250 ms' && a13b.desfase === -250 && a13b.desTxt === '−250 ms' && a13b.desValor === -250 && (await ajustes()).desfase === 0,
      { a13a: [a13a.desfase, a13a.desTxt], a13b: [a13b.desfase, a13b.desTxt, a13b.desValor] });

    // ce10: teclas. Con el foco en Cue A: Espacio NO lo conmuta (el keydown de captura lo tapa) y las flechas, M y F
    // tampoco hacen nada; Enter SÍ (dos veces: vuelve). M y F sobre volumen y desfase: tapadas (ni mix ni pantalla
    // completa), sin cambiar valores. Registro: Espacio sobre Play de A (el mismo filtro).
    const e10a = await estado(), a10a = await ajustes(), b10a = await botones();
    await p.locator(aud('A')).focus();
    await p.keyboard.press('Space'); await sleep(150);
    const b10b = await botones();
    for (const k of ['ArrowRight', 'ArrowLeft', 'KeyM', 'KeyF']) { await p.keyboard.press(k); await sleep(120); }
    const b10c = await botones(), a10c = await ajustes();
    await p.keyboard.press('Enter'); await sleep(150);
    const b10d = await botones();
    await p.keyboard.press('Enter'); await sleep(150);
    const b10e = await botones();
    for (const s of ['.dj-cue-vol input', '.dj-cue-desfase input']) { await p.locator(s).focus(); for (const k of ['KeyM', 'KeyF']) { await p.keyboard.press(k); await sleep(120); } }
    await p.evaluate(() => document.activeElement?.blur());
    await sleep(300);
    const e10b = await estado(), a10b = await ajustes();
    const dA0 = await deck('A');
    await p.locator(sel('A', '.dj-play')).focus(); await p.keyboard.press('Space'); await sleep(200);
    const dA1 = await deck('A');
    await p.evaluate(() => document.activeElement?.blur());
    REG.espacio_sobre_play = { antes: dA0.estado, despues: dA1.estado };
    ok('ce10_teclas_en_cue_y_controles', b10a.A?.pressed === 'true' && b10b.A?.pressed === 'true' && b10c.A?.pressed === 'true' && a10c.desfase === a10a.desfase
      && b10d.A?.pressed === 'false' && b10e.A?.pressed === 'true' && e10b.plays === e10a.plays && e10b.fullscreen === false && e10b.ruta === '/dj' && e10b.cola === e10a.cola
      && a10b.volumen === a10a.volumen && a10b.desfase === a10a.desfase,
    { pressed: [b10a.A?.pressed, b10b.A?.pressed, b10c.A?.pressed, b10d.A?.pressed, b10e.A?.pressed], plays: e10b.plays - e10a.plays, fullscreen: e10b.fullscreen, espacioPlay: REG.espacio_sobre_play });

    // ce11: «Usar» con OTRA salida y los dos cues activos → siguen activos (el motor los conserva) y la línea lo dice;
    // «Quitar» → los dos apagados y deshabilitados, sin volumen ni desfase en pantalla.
    await usar('hp-0001', '1-2');
    const u11a = await esperarCue((u) => u.salida === 'hp-0001' && u.estado === 'lista' && u.contexto === '1') ?? await cueUi();
    const b11a = await botones(), a11a = await ajustes();
    await clicSiHay('.dj-cue-quitar');
    await esperarCue((u) => u.estado === 'sin-salida');
    const b11b = await botones(), a11b = await ajustes();
    ok('ce11_cambiar_salida_conserva_y_quitar_apaga', b11a.A?.pressed === 'true' && b11a.B?.pressed === 'true' && a11a.activo === 'AB' && u11a.textoEstado === 'Listo: «Headphones» · canales 1-2 · audífonos A y B.'
      && ['A', 'B'].every((l) => b11b[l]?.pressed === 'false' && b11b[l].disabled === true && b11b[l].title === TXT_E.sin && b11b[l].nota === null) && a11b.activo === '' && a11b.hay === false,
    { b11a, a11a: a11a.activo, estado: u11a.textoEstado, b11b, a11b: [a11b.activo, a11b.hay] });

    // ce14 (i.1, decisión 2 de e4a): la salida desaparece con el cue A activo → apagado y deshabilitado, aviso de la página;
    // VUELVE con el MISMO id → se rearma SOLA, sin abrir: el aviso se quita, «Volvió «X». Audífonos listos (apagados).», el motor
    // con la salida en 'lista' SIN contexto (ni setSinkId ni contexto de cue nuevos) y los cues apagados (Cue habilitado).
    await usar('wave-0001', '1-2');
    await esperarCue((u) => u.salida === 'wave-0001' && u.estado === 'lista' && u.contexto === '1');
    await p.locator(aud('A')).click();
    await p.evaluate(() => window.__fd.quitar('wave-0001'));
    const u14a = await esperarCue((u) => u.estado === 'sin-salida' && !!u.avisoUi) ?? await cueUi();
    const b14a = await botones(), q14 = await cueCtx();
    await p.evaluate(() => window.__fd.poner('wave-0001'));
    const u14b = await esperarCue((u) => u.salida === 'wave-0001' && u.estado === 'lista') ?? await cueUi();
    await sleep(200);
    const a14b = await ajustes(), q14b = await cueCtx(), b14b = await botones();
    ok('ce14_volvio_mismo_id_se_rearma_sin_abrir', u14a.avisoUi === 'La salida de audífonos «Headphones (Elgato Wave:XLR)» no está conectada. Audífonos apagados.' && b14a.A?.pressed === 'false' && b14a.A?.disabled === true
      && u14b.avisoUi === null && a14b.volvio === 'Volvió «Headphones (Elgato Wave:XLR)». Audífonos listos (apagados).' && u14b.sel === 'wave-0001' && u14b.estado === 'lista' && u14b.salida === 'wave-0001'
      && u14b.contexto === '0' && u14b.alertas === 0 && q14b.sinks.length === q14.sinks.length && q14b.cues === q14.cues && a14b.activo === ''
      && ['A', 'B'].every((l) => b14b[l]?.disabled === false && b14b[l].pressed === 'false'),
    { u14a: u14a.avisoUi, u14b: { avisoUi: u14b.avisoUi, sel: u14b.sel, estado: u14b.estado, contexto: u14b.contexto, alertas: u14b.alertas }, volvio: a14b.volvio, activo: a14b.activo,
      sinks: q14b.sinks.length - q14.sinks.length, cues: q14b.cues - q14.cues, b14b });

    // ce15 (i.1 + decisión 2): 'error' del motor con la salida que DESPUÉS falta y vuelve con el mismo id → el error se
    // limpia (fijarSalidaCue(null)) y se rearma sin abrir, con el mismo texto; ni setSinkId ni contexto nuevos.
    await usar('hp-0002', '1-2');
    await esperarCue((u) => u.estado === 'error');
    const q15 = await cueCtx();
    await p.evaluate(() => window.__fd.quitar('hp-0002'));
    const u15a = await esperarCue((u) => !u.opciones.some(([id]) => id === 'hp-0002')) ?? await cueUi();
    await p.evaluate(() => window.__fd.poner('hp-0002'));
    const u15b = await esperarCue((u) => u.estado === 'lista' && u.salida === 'hp-0002') ?? await cueUi();
    await sleep(200);
    const a15b = await ajustes(), q15b = await cueCtx();
    ok('ce15_volvio_quita_el_error_y_se_rearma', u15a.estado === 'error' && u15a.avisoMotor === TXT_E.noEncontro2 && u15b.estado === 'lista' && u15b.salida === 'hp-0002' && u15b.contexto === '0'
      && u15b.avisoMotor === null && u15b.alertas === 0 && a15b.volvio === 'Volvió «Headphones (2)». Audífonos listos (apagados).' && u15b.sel === 'hp-0002'
      && q15b.sinks.length === q15.sinks.length && q15b.cues === q15.cues,
    { u15a: [u15a.estado, u15a.avisoMotor], u15b: [u15b.estado, u15b.contexto, u15b.avisoMotor, u15b.sel, u15b.alertas], volvio: a15b.volvio, sinks: q15b.sinks.length - q15.sinks.length });

    // ce16 (i.1): un 'error' con la salida que NUNCA faltó (cambia OTRA de la lista) no se toca.
    await usar('hp-0002', '1-2');
    await esperarCue((u) => u.estado === 'error');
    await p.evaluate(() => window.__fd.quitar('hp-0001'));
    await esperarCue((u) => !u.opciones.some(([id]) => id === 'hp-0001'));
    await p.evaluate(() => window.__fd.poner('hp-0001'));
    await esperarCue((u) => u.opciones.some(([id]) => id === 'hp-0001'));
    await sleep(300);
    const u16 = await cueUi(), a16 = await ajustes();
    ok('ce16_error_sin_faltar_no_se_toca', u16.estado === 'error' && u16.salida === 'hp-0002' && u16.avisoMotor === TXT_E.noEncontro2 && a16.volvio === null && u16.alertas === 1,
      { u16: [u16.estado, u16.salida, u16.avisoMotor, u16.alertas], volvio: a16.volvio });
    await clicSiHay('.dj-cue-quitar');
    await esperarCue((u) => u.estado === 'sin-salida');

    // ce17 (i.2): la pista DDJ sólo con «DDJ» en el nombre y 1-2 marcado; nunca junto al «Ojo»; no cambia nada.
    // Con 1-2 ya marcado, cambiar SÓLO el selector a la DDJ: la pista sale y los canales NO se mueven (no elige nada).
    await elegir('wave-0001', '1-2');
    await p.locator('.dj-cue-salida').selectOption('ddj-0001'); await sleep(100);
    const a17a = await ajustes(), u17a = await cueUi();
    await elegir('ddj-0001', '3-4'); await sleep(100);
    const a17b = await ajustes(), u17b = await cueUi();
    await elegir('wave-0001', '1-2'); await sleep(100);
    const a17c = await ajustes(), u17c = await cueUi();
    ok('ce17_pista_ddj_solo_con_12', a17a.pista === TXT_E.pista && !u17a.ojo && u17a.radio === '1-2' && u17a.sel === 'ddj-0001' && a17b.pista === null && u17b.ojo
      && a17c.pista === null && !u17c.ojo && u17c.salida === '' && u17c.estado === 'sin-salida',
    { a: [a17a.pista, u17a.ojo], b: [a17b.pista, u17b.ojo], c: [a17c.pista, u17c.ojo, u17c.salida] });

    // ce12: sin desborde a 1024, 1280 y 1366 px (800 de alto), en el peor caso: salida lista con volumen y desfase,
    // los dos Cue activos y los dos decks en pausa (con su nota). Nada de .dj-page pasa del borde derecho del contenido
    // de .main-content, .main-content no scrollea en horizontal y los controles de cada deck no salen de su tarjeta.
    await usar('wave-0001', '1-2');
    await esperarCue((u) => u.salida === 'wave-0001' && u.estado === 'lista' && u.contexto === '1');
    for (const l of ['A', 'B']) { const bl = (await botones())[l]; if (bl && bl.pressed !== 'true') await p.locator(aud(l)).click(); }   // 3a-1b: sin botón, el caso cae, la suite sigue
    if ((await deck('A')).estado === 'sonando') { await p.locator(sel('A', '.dj-play')).click(); await esperarDeck('A', (d) => d.estado === 'pausa', 2000); }
    const medirAncho = () => p.evaluate(() => {
      const sc = document.querySelector('.main-content'), pg = document.querySelector('.dj-page');
      const der = sc.getBoundingClientRect().left + sc.clientLeft + sc.clientWidth - parseFloat(getComputedStyle(sc).paddingRight);
      const fuera = [...pg.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > der + 0.5; })
        .map((e) => (typeof e.className === 'string' && e.className ? e.className : e.tagName)).slice(0, 8);
      const decks = [...document.querySelectorAll('.dj-deck')].map((d) => {
        const r = d.getBoundingClientRect(), pr = parseFloat(getComputedStyle(d).paddingRight);
        const hijos = [...d.querySelectorAll('.dj-deck-controles > *')];
        const centro = (h) => { const q = h.getBoundingClientRect(); return Math.round((q.top + q.bottom) / 2); };   // align-items: center
      return { fuera: hijos.filter((h) => h.getBoundingClientRect().right > r.right - pr + 0.5).length, filas: new Set(hijos.map(centro)).size, ancho: Math.round(r.width) };
      });
      return { vw: innerWidth, scrollW: sc.scrollWidth, clientW: sc.clientWidth, fuera, decks };
    });
    const anchos12 = {};
    for (const w of [1024, 1280, 1366]) { await p.setViewportSize({ width: w, height: 800 }); await sleep(300); anchos12[w] = await medirAncho(); }
    // ce12b: 900 px, el ancho mínimo con los decks lado a lado (por debajo van uno sobre otro y sale el aviso).
    await p.setViewportSize({ width: 900, height: 800 }); await sleep(300);
    const a900 = await medirAncho();
    REG.controles_deck_filas_900 = a900.decks.map((d) => d.filas);
    ok('ce12b_sin_desborde_a_900', a900.scrollW <= a900.clientW && a900.fuera.length === 0 && a900.decks.length === 2 && a900.decks.every((d) => d.fuera === 0), { a900 });
    await p.setViewportSize({ width: 1280, height: 800 }); await sleep(300);
    REG.alto_con_notas_y_ajustes = await medirAlto();
    REG.controles_deck_filas = Object.fromEntries(Object.entries(anchos12).map(([w, m]) => [w, m.decks.map((d) => d.filas)]));
    ok('ce12_sin_desborde_a_1024_1280_1366', Object.values(anchos12).every((m) => m.scrollW <= m.clientW && m.fuera.length === 0 && m.decks.length === 2 && m.decks.every((d) => d.fuera === 0)),
      { anchos12 });
    await clicSiHay('.dj-cue-quitar');
    await esperarCue((u) => u.estado === 'sin-salida');

  }

  // cs11: salir de /dj quita el oyente de devicechange; volver pone UNO.
  const oy11a = (await fdEstado()).oyentes;
  await irA('Biblioteca');
  const oy11b = await p.evaluate(() => window.__fd.oyentes());
  await irA('Modo DJ'); await p.waitForSelector('.dj-cue', { timeout: 15000 }).catch(() => {});
  const oy11c = await p.evaluate(() => window.__fd.oyentes());
  ok('cs11_salir_quita_el_oyente_de_devicechange', oy11a === 1 && oy11b === 0 && oy11c === 1, { oy11a, oy11b, oy11c });

  {
    // ce18 (e3b): con el motor NUEVO (decks vacíos), Cue A activo → la nota «carga una canción…»; B sin nota.
    await clicSiHay('.dj-cue-ver');
    await esperarCue((u) => u.lista === 'lista');
    await usar('wave-0001', '1-2');
    await esperarCue((u) => u.salida === 'wave-0001' && u.estado === 'lista' && u.contexto === '1');
    await p.locator(aud('A')).click();
    const b18 = await botones();
    ok('ce18_cue_con_el_deck_vacio_nota', b18.A?.pressed === 'true' && b18.A?.nota === TXT_E.vacio && b18.B?.pressed === 'false' && b18.B?.nota === null, { b18 });
    await clicSiHay('.dj-cue-quitar');
  }

  // cs8: permiso ya dado al montar → la lista sin botón y sin getUserMedia.
  await recargarCue({ permiso: 'granted' });
  const u8 = await esperarCue((u) => u.lista === 'lista') ?? await cueUi();
  const f8 = await fdEstado();
  ok('cs8_granted_al_montar_lista_sin_boton', u8.lista === 'lista' && !u8.boton && JSON.stringify(u8.opciones) === JSON.stringify(OPCIONES) && f8.gum.length === 0, { u8, f8 });
  // cs2: denegado (el botón queda para reintentar) y sin micrófono, con recargas.
  await recargarCue({ gum: 'NotAllowedError' });
  await clicSiHay('.dj-cue-ver');
  const u2a = await esperarCue((u) => u.lista === 'denegado') ?? await cueUi();
  await recargarCue({ gum: 'NotFoundError' });
  await clicSiHay('.dj-cue-ver');
  const u2b = await esperarCue((u) => u.lista === 'sin-microfono') ?? await cueUi();
  ok('cs2_denegado_y_sin_microfono', u2a.lista === 'denegado' && u2a.textoLista === TXT.denegado && u2a.boton && u2a.opciones.length === 0
    && u2b.lista === 'sin-microfono' && u2b.textoLista === TXT.sinMicro && u2b.opciones.length === 0, { u2a, u2b });
  await p.evaluate(() => sessionStorage.removeItem('__fdCfg'));

  // ── bd (DJ-TREN-3, bloque 3): BROWSE, LOAD y el CUE de audifonos de la DDJ. Sin un clic antes no se crea ningun contexto y se
  // avisa (bd1); LOAD carga la elegida en su lado y nunca sobre un deck que suena, ni si empezo a sonar mientras bajaba (bd2, bd3);
  // los audifonos (bd4); la elegida sigue a la vista y marcada con pasos grandes, en las dos puntas y con la busqueda (bd5).
  {
  const errBd = errores.length;
  await p.setViewportSize({ width: 1280, height: 800 });
  await recargarCue({ permiso: 'granted' }); await p.evaluate(() => { sessionStorage.setItem('__fmCfg', JSON.stringify({ permiso: 'granted' })); });
  await p.goto(`${BASE}/dj`); await esperarMidi('conectado'); await p.waitForSelector('.dj-fila', { timeout: 15000 });
  const girarBd = async (v) => { await enviarMidi([[0xb6, 64, v]]); await dosCuadros(); await dosCuadros(); };
  const loadBd = async (l) => { const n = l === 'A' ? 70 : 71; await enviarMidi([[0x96, n, 127], [0x96, n, 0]]); await dosCuadros(); };
  const audBd = async (l) => { await enviarMidi([[ST_KT[l], 84, 127], [ST_KT[l], 84, 0]]); await dosCuadros(); };
  const avisoBd = () => p.evaluate(() => document.querySelector('.dj-ddj-aviso')?.textContent ?? null);
  const selBd = () => p.evaluate(() => {
    const fs = [...document.querySelectorAll('.dj-fila[aria-current="true"]')], f = fs[0]; if (!f) return { n: 0 };
    const r = f.getBoundingClientRect(), c = f.closest('.dj-lista-scroll').getBoundingClientRect(), pg = document.querySelector('.main-content').getBoundingClientRect();
    return { n: fs.length, i: Number(f.dataset.index), titulo: f.querySelector('.dj-fila-titulo').textContent, visible: r.top >= c.top - 1 && r.bottom <= c.bottom + 1 && r.top >= pg.top - 1 && r.bottom <= Math.min(pg.bottom, innerHeight) + 1 };
  });
  const creadosBd = () => p.evaluate(() => window.__ac.creados);
  const bd1 = {};
  await loadBd('A'); bd1.sinElegir = await avisoBd();
  await girarBd(1); bd1.uno = await selBd(); await girarBd(1); await girarBd(1); await girarBd(2); bd1.cuatro = await selBd(); await girarBd(127); bd1.tres = await selBd();
  await loadBd('A'); bd1.sinAudio = await avisoBd(); await audBd('A'); bd1.aud = await avisoBd(); bd1.corre = await p.evaluate(() => { const o = document.querySelector('.dj-ondas'), a = document.querySelector('.dj-ddj-aviso'), y = o.getBoundingClientRect().top; a.style.display = 'none'; const z = o.getBoundingClientRect().top; a.style.display = ''; return y - z; });   // con el aviso puesto, la consola no se corre
  bd1.creados = await creadosBd(); bd1.deck = (await deck('A')).estado;
  ok('bd1_sin_un_clic_no_crea_audio_y_avisa', /BROWSE/.test(bd1.sinElegir) && bd1.uno.n === 1 && bd1.uno.i === 0 && bd1.uno.visible && bd1.cuatro.i === 4 && bd1.tres.i === 3 && bd1.tres.visible && /pulsa A o B/.test(bd1.sinAudio)
    && bd1.aud === TXT_E.sin && bd1.corre === 0 && bd1.creados === 0 && bd1.deck === 'vacio', bd1);
  const bd2 = {};
  await p.locator('.dj-cargar-b').first().click(); await esperarDeck('B', (d) => d.estado === 'pausa'); bd2.antes = await creadosBd();
  bd2.sel = await selBd(); await loadBd('A'); await esperarDeck('A', (d) => d.estado === 'pausa' && d.titulo === bd2.sel.titulo); bd2.A = (await deck('A')).titulo; bd2.aviso = await avisoBd();
  await girarBd(2); bd2.sel2 = await selBd(); await loadBd('B'); await esperarDeck('B', (d) => d.titulo === bd2.sel2.titulo && d.estado === 'pausa'); bd2.B = (await deck('B')).titulo; bd2.A2 = (await deck('A')).titulo; bd2.creados = await creadosBd();
  ok('bd2_load_carga_la_elegida_en_su_lado', bd2.A === bd2.sel.titulo && bd2.B === bd2.sel2.titulo && bd2.A !== bd2.B && bd2.A2 === bd2.A && bd2.aviso === '' && bd2.creados === bd2.antes, bd2);
  const bd3 = {};
  await tocarKt('A', 'play'); await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  await loadBd('A'); await sleep(400); bd3.A = [(await deck('A')).titulo, (await deck('A')).estado]; bd3.aviso = await avisoBd();
  await tocarKt('A', 'play'); await esperarDeck('A', (d) => d.estado === 'pausa', 2000);
  // La carga en vuelo, y PLAY antes de que llegue: la bajada se frena 700 ms.
  const frenar = async (r) => { await sleep(700); await r.fallback(); }; await p.route('**/stream/**', frenar);
  await loadBd('A'); await sleep(60); await tocarKt('A', 'play'); await sleep(1600); bd3.vuelo = [(await deck('A')).titulo, (await deck('A')).estado]; bd3.aviso2 = await avisoBd();
  await p.unroute('**/stream/**', frenar); await tocarKt('A', 'play'); await esperarDeck('A', (d) => d.estado === 'pausa', 2000);
  await loadBd('A'); await esperarDeck('A', (d) => d.titulo === bd2.sel2.titulo && d.estado === 'pausa'); bd3.despues = (await deck('A')).titulo;
  ok('bd3_nunca_sobre_un_deck_que_suena', bd3.A[0] === bd2.A && bd3.A[1] === 'sonando' && /deck A está sonando/.test(bd3.aviso) && bd3.vuelo[0] === bd2.A && bd3.vuelo[1] === 'sonando' && /deck A está sonando/.test(bd3.aviso2) && bd3.despues === bd2.sel2.titulo, bd3);
  const bd4 = {};
  await clicSiHay('.dj-cue-ver'); await esperarCue((u) => u.lista === 'lista'); await usar('wave-0001', '1-2'); await esperarCue((u) => u.salida === 'wave-0001' && u.estado === 'lista');
  const audUi = () => p.evaluate(() => ['A', 'B'].map((l) => document.querySelector(`.dj-audifonos[data-lado="${l}"]`).getAttribute('aria-pressed')).join());
  bd4.ini = await audUi(); await audBd('A'); bd4.a = await audUi(); await audBd('B'); bd4.ab = await audUi(); await audBd('A'); bd4.b = await audUi(); await audBd('B'); bd4.fin = await audUi();
  ok('bd4_el_cue_de_audifonos_en_su_lado', bd4.ini === 'false,false' && bd4.a === 'true,false' && bd4.ab === 'true,true' && bd4.b === 'false,true' && bd4.fin === 'false,false', bd4);
  // Con la salida recordada y sin un clic desde que se abrio la pagina: avisa y no abre nada.
  await p.goto(`${BASE}/dj`); await esperarMidi('conectado'); await esperarCue((u) => u.salida === 'wave-0001'); await p.waitForSelector('.dj-fila', { timeout: 15000 });
  await audBd('B'); const bd7 = { aviso: await avisoBd(), creados: await creadosBd(), ui: await audUi() };
  ok('bd7_salida_recordada_sin_un_clic_no_abre_nada', /pulsa «Audífonos B» en pantalla/.test(bd7.aviso) && bd7.creados === 0 && bd7.ui === 'false,false', bd7);
  // Una pista que pide confirmar: el primer LOAD avisa sin bajar nada y el segundo la carga.
  await p.locator('.dj-cargar-b').first().click(); await esperarDeck('B', (d) => d.estado === 'pausa');
  await p.locator('.dj-buscar').fill(hires.title); await sleep(300); await girarBd(1); const bd8 = { sel: (await selBd()).titulo }, sBd = streams.length;
  await loadBd('A'); await sleep(200); bd8.uno = [(await deck('A')).confirmar, streams.length - sBd, await avisoBd()]; await loadBd('A'); await esperarDeck('A', (d) => d.titulo === hires.title && d.estado === 'pausa'); bd8.dos = (await deck('A')).titulo;
  ok('bd8_load_otra_vez_confirma', bd8.sel === hires.title && bd8.uno[0] === true && bd8.uno[1] === 0 && /LOAD A otra vez/.test(bd8.uno[2]) && bd8.dos === hires.title, bd8);
  await p.locator('.dj-buscar').fill(''); await sleep(300);
  await clicSiHay('.dj-cue-quitar');
  const bd5 = {};
  await girarBd(64); for (let i = 0; i < 40; i++) await enviarMidi([[0xb6, 64, 65]]); await dosCuadros(); await dosCuadros(); bd5.arriba = await selBd();
  for (let i = 0; i < 3; i++) await enviarMidi([[0xb6, 64, 30]]); await dosCuadros(); await dosCuadros(); bd5.noventa = await selBd();
  for (let i = 0; i < 60; i++) await enviarMidi([[0xb6, 64, 63]]); await dosCuadros(); await dosCuadros(); bd5.final = await selBd(); bd5.total = await p.evaluate(() => Math.max(...[...document.querySelectorAll('.dj-fila')].map((f) => Number(f.dataset.index))));
  await p.locator('.dj-buscar').fill(n1.title); await sleep(300); bd5.busca = await selBd(); await girarBd(1); bd5.trasBuscar = await selBd(); await p.locator('.dj-buscar').fill(''); await sleep(300);
  await girarBd(1); bd5.limpia = await selBd();
  ok('bd5_la_elegida_siempre_a_la_vista', bd5.arriba.i === 0 && bd5.arriba.visible && bd5.noventa.i === 90 && bd5.noventa.visible && bd5.noventa.n === 1 && bd5.final.i === bd5.total && bd5.final.visible && bd5.busca.n === 0 && bd5.trasBuscar.i === 0 && bd5.trasBuscar.visible && bd5.limpia.n === 1 && bd5.limpia.visible, bd5);
  await loadBd('A'); await girarBd(1); await sleep(100); await enviarMidi([[0xb6, 100, 5], [0x96, 65, 127]]);
  ok('bd6_sin_errores', errores.length === errBd, { errores: errores.slice(errBd) });
  }
  // ── bp (rebanada 6, 6b): el BPM, las rayas y las vistas de la onda, con un bombo a 120 (el primero, en 0,25 s) escrito al decodificar.
  {
  const errBp = errores.length;
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (/ritmo:|onda$/.test(k)) localStorage.removeItem(k); });
  await recargarDj({ permiso: 'granted' }, '/dj');
  await p.evaluate(() => {
    const P = BaseAudioContext.prototype, v = P.decodeAudioData; window.__bpBombo = true;
    P.decodeAudioData = async function (...a) { const b = await v.apply(this, a), fs = b.sampleRate; if (window.__bpBombo) for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let t = 0.25; t < b.duration; t += 0.5) { const n = Math.round(t * fs); for (let i = 0; i < 4000 && n + i < d.length; i++) d[n + i] = 0.5 * Math.sin((2 * Math.PI * 60 * i) / fs) * Math.exp(-i / 900); } } return b; };
  });
  const bpm = (l) => p.evaluate((l) => { const d = document.querySelector(`.dj-ritmo[data-lado="${l}"]`); return [d.querySelector('.dj-ritmo-numero').textContent, d.querySelector('.dj-ritmo-nota').textContent, d.querySelector('.dj-ritmo-bpm').getAttribute('aria-expanded')].join('|'); }, l);
  const esperarBpm = (l, re, ms = 8000) => esperar(async () => { const t = await bpm(l); return re.test(t) ? t : null; }, ms, 50);
  const boton = (n) => p.locator('.dj-ritmo-menu').getByRole('button', { name: n, exact: true });
  const guardadas = () => p.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('ritmo:')).map((k) => localStorage.getItem(k)));
  // Las rayas blancas (el 1) en la primera fila de pixeles, en segundos desde el centro.
  const unos = async (l) => { await dosCuadros(); return p.evaluate((l) => { const c = document.querySelector(`.dj-onda[data-lado="${l}"]`), d = c.getContext('2d').getImageData(0, 0, c.width, 1).data, xs = []; for (let x = 0; x < c.width; x++) if (d[4 * x] > 200 && d[4 * x + 1] > 200 && d[4 * x + 3] > 200 && !(xs.length && x - xs.at(-1) < 6)) xs.push(x); return xs.map((x) => Math.round((((x + 0.5) / c.width) * 8 - 4) * 100) / 100); }, l); };
  const casiUnos = (medidos, todos) => { const xs = medidos.filter((x) => Math.abs(x) < 3.9), es = todos.filter((x) => Math.abs(x) < 3.9); return xs.length === es.length && xs.every((x, i) => Math.abs(x - es[i]) <= 0.03); };   // sin el borde: a 4 s justos la raya puede entrar o no
  const abrirBp = (l) => p.locator(`.dj-ritmo[data-lado="${l}"] .dj-ritmo-bpm`).click();
  const bp1 = { A: await bpm('A') };
  await abrirBp('A'); bp1.abierto = await bpm('A'); bp1.apagados = await p.locator('.dj-ritmo-menu button:disabled').count(); bp1.total = await p.locator('.dj-ritmo-menu button').count(); bp1.creados = await p.evaluate(() => window.__ac.creados);
  await abrirBp('B'); bp1.menus = await p.locator('.dj-ritmo-menu').evaluateAll((x) => x.map((e) => e.dataset.lado).join());
  await p.keyboard.press('Space'); bp1.espacio = await bpm('B'); await p.keyboard.press('Escape'); bp1.cerrado = await p.locator('.dj-ritmo-menu').count(); bp1.foco = await p.evaluate(() => document.activeElement.closest('.dj-ritmo')?.dataset.lado ?? null);
  ok('bp1_sin_pista_no_hay_nada_que_corregir', bp1.A === '–|BPM|false' && bp1.abierto === '–|BPM|true' && bp1.apagados === 7 && bp1.total === 7 && bp1.creados === 0 && bp1.menus === 'B' && bp1.espacio === '–|BPM|true' && bp1.cerrado === 0 && bp1.foco === 'B', bp1);
  await cargarEn('A', n1); await esperarDeck('A', (d) => d.estado === 'pausa' && d.titulo === n1.title);
  const bp2 = { A: await esperarBpm('A', /^120,0/) };
  await fijar('A', 40.25); bp2.unos = await unos('A');
  await sleep(300); const cBp = await p.evaluate(() => window.__commits);
  await p.locator(sel('A', '.dj-tempo-rango')).evaluate((f) => { f.value = '0.6'; f.dispatchEvent(new Event('input', { bubbles: true })); });
  await dosCuadros(); bp2.tempo = await bpm('A'); bp2.tasa = await p.locator(sel('A', '.dj-tempo-rango')).evaluate((f) => Number(f.dataset.tasa)); bp2.renders = (await p.evaluate(() => window.__commits)) - cBp;
  await p.dblclick(sel('A', '.dj-tempo-rango')); await dosCuadros(); bp2.vuelve = await bpm('A');
  ok('bp2_el_bpm_y_las_rayas_y_el_tempo_sin_renders', bp2.A === '120,0|BPM|false' && casiUnos(bp2.unos, [-2, 0, 2]) && bp2.tempo.startsWith(`${(120 * bp2.tasa).toFixed(1).replace('.', ',')}|120,0 · `) && bp2.tasa !== 1 && bp2.renders === 0 && bp2.vuelve === '120,0|BPM|false', bp2);
  const bp3 = {};
  await fijar('A', 40.8); await abrirBp('A'); await boton('El 1 va aquí').click(); bp3.uno = await unos('A'); bp3.nota = await bpm('A');
  await boton('Rejilla ▶').click(); await boton('Rejilla ▶').click(); await boton('Rejilla ▶').click(); await boton('Rejilla ▶').click(); await boton('Rejilla ▶').click(); bp3.corrida = await unos('A');
  await boton('÷2').click(); bp3.mitad = await esperarBpm('A', /^60,0/, 1000); bp3.guardado = await guardadas();
  await cargarEn('B', n1); await esperarDeck('B', (d) => d.estado === 'pausa' && d.titulo === n1.title); bp3.B = await esperarBpm('B', /^60,0/, 2000);
  ok('bp3_corregir_vale_en_los_dos_decks', casiUnos(bp3.uno, [-2.05, -0.05, 1.95, 3.95]) && casiUnos(bp3.corrida, [-2, 0, 2]) && /^60,0\|corregido/.test(bp3.mitad) && bp3.guardado.length === 1 && /"bpm":60,/.test(bp3.guardado[0]) && /^60,0\|corregido/.test(bp3.B), bp3);
  const bp4 = {};
  await boton('Automático').click(); bp4.A = await esperarBpm('A', /^120,0/); bp4.B = await esperarBpm('B', /^120,0/); bp4.guardado = await guardadas(); bp4.apagado = await boton('Automático').isDisabled();
  ok('bp4_automatico_borra_la_correccion', /^120,0\|BPM/.test(bp4.A) && /^120,0\|BPM/.test(bp4.B) && bp4.guardado.length === 0 && bp4.apagado, bp4);
  // Tocar el ritmo a 120, cada toque 60 ms tarde: queda ese tempo, con el 1 en el primer toque.
  const bp5 = {};
  await fijar('A', 30); bp5.enPausa = await boton('Tocar el ritmo').isDisabled(); await p.locator(sel('A', '.dj-play')).click(); await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  bp5.toques = await p.evaluate((s) => new Promise((res) => {
    const b = document.querySelector('.dj-ritmo-toques'), pos = () => Number(document.querySelector(s).value), ps = []; let meta = Math.ceil(pos() + 0.5) + 0.31;
    const paso = () => { const x = pos(); if (x >= meta) { b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 })); ps.push(x); meta += 0.5; } if (ps.length < 6) requestAnimationFrame(paso); else setTimeout(() => res({ ps, texto: b.textContent }), 60); };
    paso();
  }), sel('A', '.dj-deck-seek'));
  bp5.A = await esperarBpm('A', /corregido/, 6000); await p.locator(sel('A', '.dj-play')).click(); await esperarDeck('A', (d) => d.estado === 'pausa', 2000);
  bp5.guardado = JSON.parse((await guardadas())[0] ?? 'null'); const bp5t = Math.floor(bp5.toques.ps[0] * 2) / 2;
  ok('bp5_tocar_el_ritmo', bp5.enPausa && / · sigue$/.test(bp5.toques.texto) && /^120,0\|corregido/.test(bp5.A) && Math.abs(bp5.guardado?.uno - (bp5t + (bp5.toques.ps[0] - bp5t > 0.25 ? 0.25 : -0.25))) < 0.02, bp5);
  // Pausar entrega los toques; «Automático» mientras se afinan manda; un salto en la pista empieza de nuevo; y Escape cierra tras un boton que se apago.
  const bp5b = {};
  const toquesBp = (n) => p.evaluate((n) => new Promise((res) => { const b = document.querySelector('.dj-ritmo-toques'); let k = 0; const t = setInterval(() => { b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 })); if (++k === n) { clearInterval(t); setTimeout(() => res(b.textContent), 60); } }, 500); }), n);
  await fijar('A', 60); await p.locator(sel('A', '.dj-play')).click(); await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
  bp5b.tres = await toquesBp(3); await fijar('A', 90); bp5b.salto = await toquesBp(1); bp5b.cuatro = await toquesBp(3);
  await p.evaluate((s) => new Promise((res) => { document.querySelector(s).click(); const b = [...document.querySelectorAll('.dj-ritmo-menu button')]; const ver = (n) => { const t = b.find((x) => x.classList.contains('dj-ritmo-toques')).textContent; if (t !== 'Afinando…' && n < 60) { setTimeout(() => ver(n + 1), 5); return; } window.__bpAfina = t; const a = b.find((x) => x.textContent === 'Automático'); a.focus(); a.click(); res(); }; ver(0); }), sel('A', '.dj-play'));
  bp5b.afina = await p.evaluate(() => window.__bpAfina); await sleep(2500); bp5b.guardado = await guardadas(); bp5b.A = await bpm('A');
  await p.keyboard.press('Escape'); await sleep(60); bp5b.menu = await p.locator('.dj-ritmo-menu').count();
  ok('bp5b_lo_ultimo_que_se_corrige_manda', bp5b.tres === 'Toque 3 de 4' && bp5b.salto === 'Toque 1 de 4' && / · sigue$/.test(bp5b.cuatro) && bp5b.afina === 'Afinando…' && bp5b.guardado.length === 0 && /^120,0\|BPM/.test(bp5b.A) && bp5b.menu === 0, bp5b);
  await abrirBp('A'); await boton('÷2').click(); await esperarBpm('A', /^60,0/, 1000); await boton('×2').click(); await esperarBpm('A', /^120,0/, 1000);   // corregida otra vez, para bp7
  // Las vistas: las dos ondas cambian juntas, la de frecuencias trae sus colores y la elegida vuelve al recargar.
  const bp6 = { vistas: [] };
  const vistaBp = () => p.locator('.dj-onda-vista').getAttribute('data-vista');
  const rojo = (l) => p.evaluate((l) => { const c = document.querySelector(`.dj-onda[data-lado="${l}"]`), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === 244 && d[i + 1] === 63) n++; return n; }, l);
  bp6.sinRojo = await rojo('A');
  await p.locator('.dj-onda-vista').click(); bp6.soloUno = await p.locator('.dj-ritmo-menu').count(); bp6.muestras = await p.locator('.dj-vistas-muestra').evaluateAll((cs) => cs.filter((c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 100)).length);
  bp6.distintas = await p.locator('.dj-vistas-muestra').evaluateAll((cs) => new Set(cs.map((c) => c.toDataURL())).size);
  for (const v of ['barras', 'frecuencias', 'montana', 'contorno', 'reflejo', 'puntos', 'bloques', 'calor', 'carriles', 'solida', 'barras']) {
    await p.locator(`.dj-vistas-una[data-vista="${v}"]`).click(); await dosCuadros(); bp6.vistas.push([await vistaBp(), await p.locator('.dj-vistas-una[aria-pressed="true"]').getAttribute('data-vista'), ((await onda('A'))?.izq ?? 0) > 50 ? 'dibuja' : 'vacia'].join(':'));
    if (v === 'frecuencias') bp6.rojo = [await esperar(() => rojo('A'), 6000, 50), await esperar(() => rojo('B'), 6000, 50)];
  }
  await p.mouse.click(5, 400); bp6.afuera = await p.locator('.dj-vistas').count();
  await recargarDj({ permiso: 'granted' }, '/dj'); bp6.vuelve = await vistaBp();
  ok('bp6_las_vistas_y_se_recuerda', bp6.soloUno === 0 && bp6.muestras === 10 && bp6.distintas === 10 && bp6.afuera === 0 && bp6.vistas.join() === ['barras', 'frecuencias', 'montana', 'contorno', 'reflejo', 'puntos', 'bloques', 'calor', 'carriles', 'solida', 'barras'].map((v) => `${v}:${v}:dibuja`).join() && bp6.sinRojo === 0 && bp6.rojo.every((n) => n > 50) && bp6.vuelve === 'barras', bp6);
  // Tras recargar, la correccion guardada; y el WAV en silencio no tiene ritmo: «?» y ninguna raya.
  const bp7 = {};
  await cargarEn('A', n1); await esperarDeck('A', (d) => d.estado === 'pausa'); bp7.A = await esperarBpm('A', /^120,0/, 3000);
  await cargarEn('B', n2); await esperarDeck('B', (d) => d.estado === 'pausa'); bp7.B = await esperarBpm('B', /sin ritmo/); await fijar('B', 40); bp7.rayas = await unos('B');
  ok('bp7_la_correccion_vuelve_y_sin_ritmo_no_hay_rayas', /^120,0\|corregido/.test(bp7.A) && bp7.B === '?|sin ritmo|false' && bp7.rayas.length === 0, bp7);
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (/ritmo:|onda$/.test(k)) localStorage.removeItem(k); });
  ok('bp8_sin_errores', errores.length === errBp, { errores: errores.slice(errBp) });
  await recargarDj({ permiso: 'granted' }, '/dj');
  }
  // ── sy (rebanada 6, 6c): SYNC. En A un bombo a 120 y en B a 126 (el primero, en 0,25 s), escritos al decodificar en el orden de carga.
  {
  const errSy = errores.length, sy = (l) => p.locator(sel(l, '.dj-sync')), avisoSy = () => p.evaluate(() => document.querySelector('.dj-ddj-aviso').textContent);
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (/ritmo:|onda$/.test(k)) localStorage.removeItem(k); });
  await recargarDj({ permiso: 'granted' }, '/dj'); await esperarMidi('conectado');
  await p.evaluate(() => {
    const P = BaseAudioContext.prototype, v = P.decodeAudioData; window.__syBpm = [120, 126];
    P.decodeAudioData = async function (...a) { const b = await v.apply(this, a), fs = b.sampleRate, bpm = window.__syBpm.shift(); if (bpm) for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let t = 0.25; t < b.duration; t += 60 / bpm) { const n = Math.round(t * fs); for (let i = 0; i < 4000 && n + i < d.length; i++) d[n + i] = 0.5 * Math.sin((2 * Math.PI * 60 * i) / fs) * Math.exp(-i / 900); } } return b; };
  });
  const bpmSy = (l) => p.evaluate((l) => document.querySelector(`.dj-ritmo[data-lado="${l}"] .dj-ritmo-numero`).textContent, l), esperarSy = (l, t, ms = 8000) => esperar(async () => ((await bpmSy(l)) === t ? t : null), ms, 50);
  // Cuanto le falta al golpe de B para caer con el de A, en golpes, los dos leidos en el mismo cuadro (con las rejillas de verdad).
  const faseSy = () => p.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => { const x = (l, bpm) => ((Number(document.querySelector(`.dj-deck[data-lado="${l}"] .dj-deck-seek`).value) - 0.25) * bpm) / 60; const d = x('B', 126) - x('A', 120); res(d - Math.round(d)); }))));
  const sy1 = { vacio: [await sy('A').isDisabled(), await sy('B').isDisabled()] };
  await enviarMidi([[0x91, 88, 127]]); await dosCuadros(); sy1.aviso = await avisoSy();
  await cargarEn('A', n1); await esperarSy('A', '120,0'); sy1.uno = await sy('A').isDisabled();
  await cargarEn('B', n2); await esperarSy('B', '126,0'); sy1.dos = await sy('B').isDisabled();
  ok('sy1_sync_pide_una_cancion_en_cada_deck', sy1.vacio.every(Boolean) && /Falta el deck B/.test(sy1.aviso) && sy1.uno && !sy1.dos, sy1);
  const sy2 = {};
  await fijar('A', 20.1); await fijar('B', 33.4); sy2.antes = (await deck('B')).pos ?? await p.locator(sel('B', '.dj-deck-seek')).inputValue();
  await sy('B').focus(); await p.keyboard.press('Space'); await dosCuadros(); sy2.espacio = await bpmSy('B');
  await sy('B').click(); await dosCuadros(); sy2.B = await bpmSy('B'); sy2.A = await bpmSy('A'); sy2.fader = Number(await p.locator(sel('B', '.dj-tempo-rango')).inputValue()); sy2.quieto = (await deck('B')).pos ?? await p.locator(sel('B', '.dj-deck-seek')).inputValue(); sy2.aviso = await avisoSy();
  ok('sy2_en_pausa_solo_el_bpm', sy2.espacio === '126,0' && sy2.B === '120,0' && sy2.A === '120,0' && sy2.fader < 0.3 && sy2.quieto === sy2.antes && sy2.aviso === '', sy2);
  const sy3 = {};
  await p.dblclick(sel('B', '.dj-tempo-rango')); await p.locator(sel('A', '.dj-play')).click(); await p.locator(sel('B', '.dj-play')).click(); await esperarDeck('B', (d) => d.estado === 'sonando', 2000); await sleep(300);
  await enviarMidi([[0x91, 88, 127], [0x91, 88, 0]]); await sleep(150); sy3.B = await bpmSy('B'); sy3.fases = [await faseSy()]; await sleep(1500); sy3.fases.push(await faseSy()); sy3.estados = [(await deck('A')).estado, (await deck('B')).estado];
  ok('sy3_sonando_junta_los_golpes_y_no_se_corren', sy3.B === '120,0' && sy3.fases.every((x) => Math.abs(x) < 0.02) && sy3.estados.join() === 'sonando,sonando', sy3);
  // Con un bucle de largo cualquiera girando en B y los audifonos aparte: dos toques seguidos, siguen los golpes y sigue adentro.
  const sy3b = {};
  await p.locator(sel('B', '.dj-bucle-in')).click(); await sleep(1250); await p.locator(sel('B', '.dj-bucle-out')).click(); await sleep(200); await sy('B').click(); await sy('B').click(); await sleep(120); sy3b.fase = await faseSy(); sy3b.gira = await p.locator(sel('B', '.dj-bucle-reloop')).getAttribute('aria-pressed'); await p.locator(sel('B', '.dj-bucle-reloop')).click();
  ok('sy3b_con_un_bucle_girando', Math.abs(sy3b.fase) < 0.02 && sy3b.gira === 'true', sy3b);
  // 7g: TONO con el bundle de verdad (la libreria viaja en su trozo). B sonando y ya igualado: los golpes siguen juntos y Espacio no lo activa.
  const sy13 = {}, tonoB = p.locator(sel('B', '.dj-tono')), puestoB = () => tonoB.getAttribute('aria-pressed'), nodosSy = () => p.evaluate(() => performance.getEntriesByType('resource').filter((r) => /SignalsmithStretch/.test(r.name)).length);
  await sy('B').click(); await sleep(200); await tonoB.focus(); await p.keyboard.press('Space'); await dosCuadros(); sy13.espacio = [await puestoB(), await nodosSy()];
  await tonoB.click(); await dosCuadros(); sy13.pone = [await puestoB(), await p.locator(sel('A', '.dj-tono')).getAttribute('aria-pressed')]; await sleep(1200); sy13.fases = [await faseSy()]; sy13.baja = await nodosSy();
  await sy('B').click(); await sleep(500); sy13.fases.push(await faseSy()); sy13.estado = (await deck('B')).estado; sy13.aviso = await avisoSy(); await tonoB.click(); await sleep(400); sy13.quita = await puestoB(); sy13.fases.push(await faseSy());
  ok('sy13_tono_se_enciende_y_no_corre_los_golpes', sy13.espacio.join() === 'false,0' && sy13.pone.join() === 'true,false' && sy13.baja >= 1 && sy13.fases.every((x) => Math.abs(x) < 0.02) && sy13.estado === 'sonando' && sy13.quita === 'false', sy13);
  const sy4 = {};
  await enviarMidi([[0xb1, 0, 100]]); await dosCuadros(); sy4.lejos = await bpmSy('B'); await enviarMidi([[0xb1, 0, 90]]); await dosCuadros(); sy4.baja = await bpmSy('B'); await enviarMidi([[0xb1, 0, 10]]); await dosCuadros(); sy4.paso = await bpmSy('B');
  ok('sy4_el_fader_fisico_no_brinca_tras_sync', sy4.lejos === '120,0' && sy4.baja === '120,0' && sy4.paso !== '120,0', sy4);
  const sy5 = {};
  await p.locator(sel('A', '.dj-play')).click(); await p.locator(sel('B', '.dj-play')).click(); await esperarDeck('B', (d) => d.estado === 'pausa', 2000);
  await cargarEn('B', n3); await esperarSy('B', '?'); await sy('A').click(); await dosCuadros(); sy5.aviso = await avisoSy(); sy5.A = await bpmSy('A');
  await p.locator(`${sel('B', '.dj-modo')}[data-modo="bucles"]`).click(); await p.locator(sel('B', '.dj-pad')).nth(4).click(); await dosCuadros(); sy5.bucle = await avisoSy(); sy5.gira = await p.locator(sel('B', '.dj-bucle-reloop')).isDisabled();
  ok('sy5_sin_ritmo_claro_avisa_y_no_toca_nada', /ritmo del deck B no es claro/.test(sy5.aviso) && sy5.A === '120,0' && /para usar bucles y saltos/.test(sy5.bucle) && sy5.gira, sy5);
  // Rebanada 7, 7a: los modos de los pads, con el raton y con la DDJ. A va a 120 con un tiempo en 0,25 s.
  const sy7 = {}, sy8 = {}, padA = (i) => p.locator(sel('A', '.dj-pad')).nth(i), modoA = (m) => p.locator(`${sel('A', '.dj-modo')}[data-modo="${m}"]`), posA = async () => Number(await p.locator(sel('A', '.dj-deck-seek')).inputValue()), modoDe = (l) => p.evaluate((s) => document.querySelector(s)?.dataset.modo, sel(l, '.dj-modo[aria-pressed="true"]'));
  await fijar('A', 20.1); await modoA('bucles').click(); sy7.textos = await p.evaluate((s) => [...document.querySelectorAll(s)].map((b) => b.textContent).join(), sel('A', '.dj-pad'));
  await padA(4).click(); await dosCuadros(); sy7.pad = [await padA(4).textContent(), await padA(4).getAttribute('aria-pressed')]; await p.locator(sel('A', '.dj-play')).click(); await sleep(2600); sy7.adentro = await posA();
  await padA(5).click(); await sleep(100); sy7.largo = [await padA(4).getAttribute('aria-pressed'), await padA(5).getAttribute('aria-pressed')]; await padA(5).click(); await sleep(100); sy7.sale = [await padA(5).getAttribute('aria-pressed'), (await deck('A')).estado]; await p.locator(sel('A', '.dj-play')).click();
  ok('sy7_bucles_por_tiempos_desde_los_pads', sy7.textos === '1/4,1/2,1,2,4,8,16,32' && sy7.pad.join() === '4girando,true' && sy7.adentro >= 20.2 && sy7.adentro < 22.3 && sy7.largo.join() === 'false,true' && sy7.sale.join() === 'false,sonando', sy7);
  await fijar('A', 30.1); await modoA('saltos').click(); await padA(5).click(); await dosCuadros(); sy8.adelante = await posA(); await enviarMidi([[0x97, 36, 127], [0x97, 36, 0]]); await dosCuadros(); sy8.atras = await posA();
  await enviarMidi([[0x91, 109, 127]]); await dosCuadros(); sy8.modoB = await modoDe('B'); await enviarMidi([[0x97, 96, 127]]); await dosCuadros(); sy8.sigue = await modoDe('A'); await enviarMidi([[0x90, 27, 127]]); await dosCuadros(); sy8.vuelve = await modoDe('A'); await fijar('A', 0.4); await modoA('saltos').click(); await fijar('A', 1e4); await padA(7).click(); await dosCuadros(); sy8.fin = await avisoSy();
  ok('sy8_saltos_y_modos_con_la_ddj', Math.abs(sy8.adelante - 32.1) < 0.01 && Math.abs(sy8.atras - 30.1) < 0.01 && sy8.modoB === 'bucles' && sy8.sigue === 'bucles' && sy8.vuelve === 'hotcue' && /se sale de la canción/.test(sy8.fin), sy8);
  // Rebanada 7, 7c y 7e: se graba A con eco de medio tiempo (el bombo va cada 0,5 s: con el eco, algo suena tambien a los 0,25) y despues sin el.
  const sy9 = {}, fx = (t) => p.locator('.dj-fx').getByRole('button', { name: t, exact: true }), grab = p.locator('.dj-grabar-btn');
  await fijar('A', 40.1); await p.locator(sel('A', '.dj-play')).click(); await fx('Menos tiempos').click(); await enviarMidi([[0xb4, 2, 127]]); await enviarMidi([[0x94, 71, 127]]); await dosCuadros();
  sy9.puesto = [await p.locator('.dj-fx-encender').textContent(), await p.locator('.dj-fx-tiempos').textContent(), await p.locator('.dj-fx-cuanto input').inputValue()]; await sleep(1200);
  await grab.click(); await sleep(1700); sy9.enVivo = await p.locator('.dj-grabar-datos').textContent(); await p.locator('.dj-fx-encender').click(); await sleep(6500);
  const [bajada] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }), grab.click()]); sy9.nombre = bajada.suggestedFilename();
  { const w = readFileSync(await bajada.path()), n = (w.length - 44) / 4, alto = (t0, t1) => { let m = 0; for (let i = Math.round(t0 * 44100); i < Math.min(n, t1 * 44100); i++) m = Math.max(m, Math.abs(w.readInt16LE(44 + i * 4)) / 32767); return m; };
    let i = 0; while (i < n && Math.abs(w.readInt16LE(44 + i * 4)) < 6500) i++; const t = i / 44100; sy9.segundos = n / 44100; sy9.eco = [alto(t + 0.22, t + 0.34), alto(t + 0.72, t + 0.84)]; const fin = t + Math.floor((n / 44100 - t - 1) * 2) / 2; sy9.sin = alto(fin + 0.22, fin + 0.34); sy9.golpe = alto(fin - 0.02, fin + 0.1); }
  await p.locator(sel('A', '.dj-play')).click(); await dosCuadros(); sy9.otraVez = await p.locator('.dj-grabar-datos a').count();
  ok('sy9_efecto_y_grabacion', sy9.puesto.join() === 'Encendido,1/2,1' && /^0:0\d · \d+ MB$/.test(sy9.enVivo) && /^Mezcla .*\.wav$/.test(sy9.nombre) && sy9.segundos > 7 && sy9.eco.every((x) => x > 0.05) && sy9.sin < 0.01 && sy9.golpe > 0.1 && sy9.otraVez === 1, sy9);
  // Rebanada 7, 7d: el sampler. «+» abre el selector; el sonido queda con su nombre, suena sin tocar los decks, se ve en los dos y sobrevive a recargar.
  const sy11 = {}, son = (l, i) => p.locator(`${sel(l, '.dj-pad')} >> nth=${i}`), modoS = (l) => p.locator(sel(l, '.dj-modo[data-modo=sampler]')).click();
  const tono = (s) => { const n = Math.round(44100 * s), w = Buffer.alloc(44 + n * 2); w.write('RIFF', 0); w.writeUInt32LE(36 + n * 2, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(1, 22); w.writeUInt32LE(44100, 24); w.writeUInt32LE(88200, 28); w.writeUInt16LE(2, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) w.writeInt16LE(Math.round(9000 * Math.sin(i * 0.0627)), 44 + i * 2); return w; };
  const elegir = async (l, i, name, s) => { const [c] = await Promise.all([p.waitForEvent('filechooser', { timeout: 5000 }), son(l, i).click()]); await c.setFiles({ name, mimeType: 'audio/wav', buffer: tono(s) }); };
  await modoS('A'); sy11.vacio = await son('A', 0).textContent(); await elegir('A', 0, 'Bocina de aire.wav', 2); await esperar(async () => (await son('A', 0).textContent()) === 'Bocina de aire', 5000);
  await son('A', 0).click(); await dosCuadros(); sy11.suena = await son('A', 0).textContent(); sy11.decks = await p.evaluate(() => [...document.querySelectorAll('.dj-deck')].map((d) => d.dataset.estado)); await sleep(2300); sy11.termina = await son('A', 0).textContent();
  await modoS('B'); sy11.enB = await son('B', 0).textContent(); await enviarMidi([[0x99, 48, 127]]); await dosCuadros(); sy11.ddj = await son('B', 0).textContent(); await enviarMidi([[0x99, 49, 127]]); await dosCuadros(); sy11.vacioDdj = await p.locator('.dj-ddj-aviso').textContent().catch(() => null);
  ok('sy11_sampler_carga_suena_y_se_ve_en_los_dos', sy11.vacio === '+' && sy11.suena === 'Bocina de airesonando' && !sy11.decks.includes('sonando') && sy11.termina === 'Bocina de aire' && sy11.enB === 'Bocina de aire' && sy11.ddj === 'Bocina de airesonando' && /pad 2 del sampler/.test(sy11.vacioDdj ?? ''), sy11);
  // Otro modelo enchufado en la misma entrada: la capa de deck 3 mueve el deck A y cada boton de efecto enciende el suyo en su deck; el mismo, otra vez, lo apaga.
  const sy20 = {}, estadoFx = async () => [await p.locator('.dj-fx-encender').textContent(), ...(await p.locator('.dj-fx [aria-pressed="true"]:not(.dj-fx-encender)').allTextContents()), await p.locator('.dj-fx-cuanto input').inputValue()].join();
  await p.evaluate(() => window.__fm.modelo('DDJ-REV1')); await dosCuadros(); await enviarMidi([[0x94, 112, 127], [0x94, 112, 0], [0xb5, 2, 0]]); await dosCuadros(); sy20.eco = await estadoFx(); await enviarMidi([[0x95, 114, 127]]); await dosCuadros(); sy20.flanger = await estadoFx(); await enviarMidi([[0x95, 114, 127]]); await dosCuadros(); sy20.apaga = await estadoFx();
  await enviarMidi([[0x92, 11, 127]]); await dosCuadros(); sy20.play = (await deck('A')).estado; await enviarMidi([[0x92, 11, 127]]); await dosCuadros(); sy20.pausa = (await deck('A')).estado;
  await p.evaluate(() => window.__fm.modelo('Mixtrack Pro FX')); await modoA('saltos').click(); await dosCuadros(); await enviarMidi([[0x94, 20, 127], [0x95, 11, 127]]); await dosCuadros(); sy20.modos = [await modoDe('A'), await modoDe('B')].join(); await p.evaluate(() => window.__fm.modelo('DDJ-400')); await dosCuadros();
  ok('sy20_otro_modelo_decks_3_y_4_y_efectos', sy20.eco === 'Encendido,Eco,A,0' && sy20.flanger === 'Encendido,Flanger,B,0' && sy20.apaga === 'Apagado,Flanger,B,0' && sy20.play === 'sonando' && sy20.pausa === 'pausa' && sy20.modos === 'saltos,sampler', sy20);
  // Salir del Modo DJ grabando no pierde lo grabado: baja solo.
  const sy10 = {}; await grab.click(); await sleep(1600);
  { const [b] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }), irA('Biblioteca')]); sy10.nombre = b.suggestedFilename(); sy10.bytes = readFileSync(await b.path()).length; await irA('Modo DJ'); sy10.vuelve = await p.locator('.dj-grabar-datos').textContent(); }
  // Al volver, el sampler trae lo guardado; Shift+clic lo quita y ya no vuelve.
  const sy12 = {}; await modoS('A'); await esperar(async () => (await son('A', 0).textContent()) === 'Bocina de aire', 5000); sy12.vuelve = await son('A', 0).textContent(); await son('A', 0).click({ modifiers: ['Shift'] }); await dosCuadros(); sy12.quitado = await son('A', 0).textContent();
  await irA('Biblioteca'); await irA('Modo DJ'); await modoS('A'); await sleep(500); sy12.otra = await son('A', 0).textContent();
  ok('sy12_sampler_guarda_y_quita', sy12.vuelve === 'Bocina de aire' && sy12.quitado === '+' && sy12.otra === '+', sy12);
  ok('sy10_salir_grabando_baja_lo_grabado', /^Mezcla .*\.wav$/.test(sy10.nombre) && sy10.bytes > 130000 && sy10.vuelve === 'Se guarda en WAV', sy10);
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (/ritmo:|onda$/.test(k)) localStorage.removeItem(k); });
  ok('sy6_sin_errores', errores.length === errSy, { errores: errores.slice(errSy) });
  await recargarDj({ permiso: 'granted' }, '/dj');
  }
  // ── cr (sub-paso e4a): recordar el cue entre recargas (localStorage 'djCue') ──
  // El runner lanza Chromium con --autoplay-policy=no-user-gesture-required: un contexto creado sin gesto NO queda
  // 'suspended' acá, así que «no se abrió nada» se mide CONTANDO setSinkId y contextos de cue (cueCtx), no por estados.
  {
    const WAVE = 'Headphones (Elgato Wave:XLR)';
    const TXT_R = {
      ambigua: 'Hay más de una salida llamada «Headphones». Elige cuál y pulsa «Usar».',
      ausente: `La salida de audífonos guardada «${WAVE}» no está conectada. Conéctala o elige otra.`,
      volvioLista: `Volvió «${WAVE}». Audífonos listos (apagados).`,
      volvioUsar: `«${WAVE}» volvió: pulsa «Usar» para activarla.`,
      sinAbrir: `«${WAVE}» · canales 1-2. Se abre al cargar una pista o al activar la preescucha.`,
    };
    const G = (actual, salidas = []) => JSON.stringify({ v: 1, actual, salidas });
    // Recarga /dj con lo guardado (el texto tal cual; null = sin la clave), la config del mediaDevices falso y la del
    // bloqueo de localStorage (null = sin bloqueo). Se escribe en la página ACTUAL, antes de navegar.
    const recargarCr = async (guardado, cfg = { permiso: 'granted' }, ls = null) => {
      await p.evaluate(({ g, ls }) => {
        if (g === null) localStorage.removeItem('djCue'); else localStorage.setItem('djCue', g);
        if (ls) sessionStorage.setItem('__lsCfg', JSON.stringify(ls)); else sessionStorage.removeItem('__lsCfg');
      }, { g: guardado, ls });
      await recargarCue(cfg);
    };
    const guardadoAhora = () => p.evaluate(() => localStorage.getItem('djCue'));
    const leido = async () => { try { return JSON.parse(await guardadoAhora()); } catch { return null; } };
    const nada = (q) => q.sinks.length === 0 && q.cues === 0;

    // cr1: guardada y presente, permiso dado → preseleccionada (salida y canales), 'lista' SIN contexto, con su desfase;
    // 0 setSinkId y 0 contextos de cue; cues apagados (Cue habilitado) y volumen 0,50.
    await recargarCr(G({ id: 'wave-0001', nombre: WAVE, canales: '1-2' }, [{ id: 'wave-0001', nombre: WAVE, desfaseMs: 17, usada: 1 }]));
    await esperarCue((u) => u.lista === 'lista' && u.salida === 'wave-0001');
    await sleep(300);
    const u1 = await cueUi(), q1 = await cueCtx(), a1 = await ajustes(), b1 = await botones();
    ok('cr1_restaura_sin_abrir_nada', u1.salida === 'wave-0001' && u1.estado === 'lista' && u1.contexto === '0' && u1.sel === 'wave-0001' && u1.radio === '1-2' && u1.canales === '1-2'
      && u1.textoEstado === TXT_R.sinAbrir && u1.alertas === 0 && nada(q1) && a1.volumen === 0.5 && a1.desfase === 17 && a1.activo === ''
      && ['A', 'B'].every((l) => b1[l]?.pressed === 'false' && b1[l].disabled === false),
    { u1: [u1.salida, u1.estado, u1.contexto, u1.sel, u1.radio, u1.textoEstado, u1.alertas], q1, a1: [a1.volumen, a1.desfase, a1.activo], b1 });

    // cr2: el PRIMER «Cargar» abre la salida restaurada: UN setSinkId (al id guardado) y UN contexto de cue; el segundo
    // «Cargar» no abre otro. El master no recibe setSinkId.
    await cargarEn('A', n1);
    const u2 = await esperarCue((u) => u.contexto === '1' && u.estado === 'lista') ?? await cueUi();
    await esperarDeck('A', (d) => d.estado === 'pausa');
    const q2a = await cueCtx();
    await cargarEn('B', n2); await esperarDeck('B', (d) => d.estado === 'pausa');
    await sleep(200);
    const q2b = await cueCtx();
    ok('cr2_el_primer_cargar_abre_la_salida', u2.contexto === '1' && u2.estado === 'lista' && u2.salida === 'wave-0001' && JSON.stringify(q2a.sinks) === JSON.stringify(['wave-0001'])
      && q2a.cues === 1 && q2a.sinksMaster === 0 && JSON.stringify(q2b.sinks) === JSON.stringify(['wave-0001']) && q2b.cues === 1,
    { u2: [u2.contexto, u2.estado], q2a, q2b });

    // cr3: el id cambió → se restaura por el nombre crudo ÚNICO, con su desfase, y lo guardado pasa al id nuevo (la salida y
    // su entrada de desfase). Sin abrir nada.
    await recargarCr(G({ id: 'wave-viejo', nombre: WAVE, canales: '1-2' }, [{ id: 'wave-viejo', nombre: WAVE, desfaseMs: -9, usada: 1 }]));
    const u3 = await esperarCue((u) => u.lista === 'lista' && u.salida === 'wave-0001') ?? await cueUi();
    await sleep(200);
    const a3 = await ajustes(), q3 = await cueCtx(), g3 = await leido();
    ok('cr3_id_cambiado_restaura_por_nombre_y_actualiza_el_id', u3.salida === 'wave-0001' && u3.contexto === '0' && a3.desfase === -9 && nada(q3)
      && g3?.actual?.id === 'wave-0001' && g3.actual.nombre === WAVE && g3.actual.canales === '1-2' && g3.salidas.length === 1 && g3.salidas[0].id === 'wave-0001' && g3.salidas[0].desfaseMs === -9,
    { u3: [u3.salida, u3.contexto], desfase: a3.desfase, q3, g3 });

    // cr4: el nombre guardado está DOS veces (los dos «Headphones») y el id no → no se adivina: aviso, nada elegido, nada
    // abierto y lo guardado IDÉNTICO.
    const g4 = G({ id: 'hp-viejo', nombre: 'Headphones', canales: '1-2' });
    await recargarCr(g4);
    await esperarCue((u) => u.lista === 'lista' && !!u.avisoUi);
    await sleep(200);
    const u4 = await cueUi(), q4 = await cueCtx(), s4 = await guardadoAhora();
    ok('cr4_nombre_repetido_no_restaura_y_conserva', u4.avisoUi === TXT_R.ambigua && u4.estado === 'sin-salida' && u4.salida === '' && u4.sel === '' && nada(q4) && s4 === g4,
      { u4: [u4.avisoUi, u4.estado, u4.sel], q4, igual: s4 === g4 });

    // cr5: guardada pero DESENCHUFADA al abrir → aviso y lo guardado idéntico; vuelve con el MISMO id → se rearma sola sin
    // abrir (decisión 2): 'lista' sin contexto, «Volvió… Audífonos listos (apagados).», cues apagados; lo guardado sigue igual.
    const g5 = G({ id: 'wave-0001', nombre: WAVE, canales: '1-2' });
    await recargarCr(g5, { permiso: 'granted', quitados: ['wave-0001'] });
    const u5a = await esperarCue((u) => u.lista === 'lista' && !!u.avisoUi) ?? await cueUi();
    const s5a = await guardadoAhora(), q5a = await cueCtx();
    await p.evaluate(() => window.__fd.poner('wave-0001'));
    const u5b = await esperarCue((u) => u.salida === 'wave-0001' && u.estado === 'lista') ?? await cueUi();
    await sleep(200);
    const a5 = await ajustes(), q5b = await cueCtx(), b5 = await botones(), s5b = await guardadoAhora();
    ok('cr5_ausente_avisa_conserva_y_se_rearma_al_volver', u5a.avisoUi === TXT_R.ausente && u5a.estado === 'sin-salida' && u5a.salida === '' && s5a === g5 && nada(q5a)
      && u5b.avisoUi === null && u5b.contexto === '0' && u5b.sel === 'wave-0001' && a5.volvio === TXT_R.volvioLista && nada(q5b) && a5.activo === ''
      && ['A', 'B'].every((l) => b5[l]?.pressed === 'false') && s5b === g5,
    { u5a: [u5a.avisoUi, u5a.estado], u5b: [u5b.avisoUi, u5b.contexto, u5b.sel], volvio: a5.volvio, q5a, q5b, igual: [s5a === g5, s5b === g5] });

    // cr5b: se desenchufa y vuelve con OTRO id y el mismo nombre crudo (único) → no se rearma: preseleccionada y «pulsa
    // Usar» (como en e3b). Una desconexión nunca toca lo guardado.
    await p.evaluate(() => window.__fd.quitar('wave-0001'));
    await esperarCue((u) => u.estado === 'sin-salida' && !!u.avisoUi);
    await p.evaluate(() => { window.__fd.cambiarId('wave-0001', 'wave-0009'); window.__fd.poner('wave-0001'); });
    const u5c = await esperarCue((u) => u.opciones.some(([id]) => id === 'wave-0009')) ?? await cueUi();
    await sleep(250);
    const u5d = await cueUi(), a5d = await ajustes(), q5d = await cueCtx(), s5d = await guardadoAhora();
    ok('cr5b_vuelve_solo_por_nombre_pide_usar', !!u5c && u5d.estado === 'sin-salida' && u5d.salida === '' && u5d.sel === 'wave-0009' && u5d.avisoUi === null && a5d.volvio === TXT_R.volvioUsar
      && nada(q5d) && s5d === g5, { u5d: [u5d.estado, u5d.sel, u5d.avisoUi], volvio: a5d.volvio, q5d, igual: s5d === g5 });

    // cr6: permiso 'prompt' → no restaura (sin nombres): el botón como siempre y lo guardado intacto; al pulsarlo (y dar
    // el permiso) restaura, sin abrir.
    const g6 = G({ id: 'wave-0001', nombre: WAVE, canales: '1-2' });
    await recargarCr(g6, { permiso: 'prompt' });
    await sleep(300);
    const u6a = await cueUi(), q6a = await cueCtx(), s6a = await guardadoAhora();
    await clicSiHay('.dj-cue-ver');
    const u6b = await esperarCue((u) => u.lista === 'lista' && u.salida === 'wave-0001') ?? await cueUi();
    const q6b = await cueCtx();
    ok('cr6_sin_permiso_no_restaura_hasta_el_boton', u6a.lista === 'inactivo' && u6a.boton && u6a.estado === 'sin-salida' && u6a.salida === '' && nada(q6a) && s6a === g6
      && u6b.salida === 'wave-0001' && u6b.estado === 'lista' && u6b.contexto === '0' && nada(q6b), { u6a: [u6a.lista, u6a.boton, u6a.estado], u6b: [u6b.salida, u6b.contexto], q6a, q6b });

    // cr7: permiso denegado → no restaura, sin aviso de la guardada, lo guardado intacto.
    await recargarCr(g6, { permiso: 'denied' });
    await esperarCue((u) => u.lista === 'denegado');
    await sleep(250);
    const u7 = await cueUi(), q7 = await cueCtx(), s7 = await guardadoAhora();
    ok('cr7_permiso_denegado_no_restaura', u7.lista === 'denegado' && u7.boton && u7.estado === 'sin-salida' && u7.salida === '' && u7.avisoUi === null && nada(q7) && s7 === g6,
      { u7: [u7.lista, u7.estado, u7.avisoUi], q7 });

    // cr8: la guardada es la salida del master con '1-2' → la confirmación de siempre y NO se aplica nada; la DDJ con '3-4'
    // (también del master) se restaura sin preguntar.
    await recargarCr(G({ id: 'sb-0001', nombre: 'Altavoces (Sound Blaster AE-7)', canales: '1-2' }));
    await esperarCue((u) => u.lista === 'lista' && !!u.confirmacion);
    await sleep(250);
    const u8 = await cueUi(), q8 = await cueCtx();
    await recargarCr(G({ id: 'ddj-0001', nombre: 'Línea (2- DDJ-400)', canales: '3-4' }));
    await esperarCue((u) => u.lista === 'lista' && u.salida === 'ddj-0001');
    await sleep(250);
    const u8b = await cueUi(), q8b = await cueCtx();
    ok('cr8_master_con_12_confirma_y_34_no', u8.confirmacion === TXT.misma && u8.estado === 'sin-salida' && u8.salida === '' && u8.sel === 'sb-0001' && u8.radio === '1-2' && nada(q8)
      && u8b.salida === 'ddj-0001' && u8b.canales === '3-4' && u8b.radio === '3-4' && u8b.estado === 'lista' && u8b.contexto === '0' && u8b.confirmacion === null && nada(q8b),
    { u8: [u8.confirmacion, u8.estado, u8.sel], u8b: [u8b.salida, u8b.canales, u8b.estado, u8b.contexto], q8, q8b });

    // cr10: lo guardado ilegible (JSON roto, otra versión, canales inválidos) → la página como sin nada guardado: sin
    // restaurar ni avisar, y SIN borrarlo.
    const ilegibles = ['{roto', JSON.stringify({ v: 2, actual: { id: 'wave-0001', nombre: WAVE, canales: '1-2' }, salidas: [] }), G({ id: 'wave-0001', nombre: WAVE, canales: 'x' })];
    const r10 = [];
    for (const g of ilegibles) {
      await recargarCr(g);
      await esperarCue((u) => u.lista === 'lista');
      await sleep(250);
      const u = await cueUi(), q = await cueCtx(), s = await guardadoAhora();
      r10.push({ estado: u.estado, salida: u.salida, sel: u.sel, aviso: u.avisoUi, alertas: u.alertas, nada: nada(q), igual: s === g });
    }
    ok('cr10_guardado_ilegible_se_ignora_sin_borrar', r10.every((x) => x.estado === 'sin-salida' && x.salida === '' && x.sel === '' && x.aviso === null && x.alertas === 0 && x.nada && x.igual), { r10 });

    // cr11: ida y vuelta con la interfaz. «Usar» → se guarda (id, nombre crudo, canales); el desfase al aplicarse; un «Usar»
    // que FALLA no pisa lo guardado; recargar → restaurada con su desfase; «Quitar» → olvida la salida y conserva el desfase;
    // recargar → nada restaurado.
    await recargarCr(null);
    await esperarCue((u) => u.lista === 'lista');
    await usar('wave-0001', '1-2');
    await esperarCue((u) => u.salida === 'wave-0001' && u.estado === 'lista' && u.contexto === '1');
    await sleep(150);
    const s11a = await leido();
    await p.locator('.dj-cue-mas').click(); await p.locator('.dj-cue-mas').click();
    await conDesfase(2); await sleep(150);
    await usar('hp-0002', '1-2'); await esperarCue((u) => u.estado === 'error');
    await sleep(150);
    const s11b = await leido();
    await recargarCue({ permiso: 'granted' });
    const u11 = await esperarCue((u) => u.lista === 'lista' && u.salida === 'wave-0001') ?? await cueUi();
    await sleep(200);
    const a11 = await ajustes(), q11 = await cueCtx();
    await clicSiHay('.dj-cue-quitar');
    await esperarCue((u) => u.estado === 'sin-salida');
    const s11c = await leido();
    await recargarCue({ permiso: 'granted' });
    await esperarCue((u) => u.lista === 'lista'); await sleep(250);
    const u11b = await cueUi(), q11b = await cueCtx();
    ok('cr11_usar_recargar_y_quitar_ida_y_vuelta', s11a?.actual?.id === 'wave-0001' && s11a.actual.nombre === WAVE && s11a.actual.canales === '1-2'
      && s11b?.actual?.id === 'wave-0001' && s11b.salidas.some((s) => s.id === 'wave-0001' && s.desfaseMs === 2)
      && u11.salida === 'wave-0001' && u11.contexto === '0' && a11.desfase === 2 && nada(q11)
      && s11c?.actual === null && s11c.salidas.some((s) => s.id === 'wave-0001' && s.desfaseMs === 2)
      && u11b.estado === 'sin-salida' && u11b.salida === '' && u11b.avisoUi === null && nada(q11b),
    { s11a, s11b, u11: [u11.salida, u11.contexto], desfase: a11.desfase, s11c, u11b: [u11b.estado, u11b.salida] });

    // cr12: el cue ENCENDIDO y el volumen no se guardan: con Cue A activo y el volumen en 0,80, recargar → los cues
    // apagados y el volumen en 0,50; en lo guardado no aparecen.
    await usar('wave-0001', '1-2');
    await esperarCue((u) => u.salida === 'wave-0001' && u.contexto === '1');
    await p.locator(aud('A')).click();
    await moverCue('.dj-cue-vol input', 0.8);
    await esperar(async () => ((await ajustes()).volumen === 0.8 ? true : null), 1500);
    const a12a = await ajustes(), b12a = await botones(), s12 = await guardadoAhora();
    await recargarCue({ permiso: 'granted' });
    await esperarCue((u) => u.lista === 'lista' && u.salida === 'wave-0001');
    await sleep(250);
    const u12 = await cueUi(), a12 = await ajustes(), b12 = await botones(), q12 = await cueCtx();
    ok('cr12_cue_encendido_y_volumen_no_se_restauran', b12a.A?.pressed === 'true' && a12a.volumen === 0.8 && typeof s12 === 'string' && !/activo|volumen/.test(s12)
      && u12.salida === 'wave-0001' && u12.contexto === '0' && a12.activo === '' && a12.volumen === 0.5 && ['A', 'B'].every((l) => b12[l]?.pressed === 'false') && nada(q12),
    { antes: [b12a.A?.pressed, a12a.volumen], s12, despues: [a12.activo, a12.volumen, b12.A?.pressed, b12.B?.pressed], q12 });

    // cr13 (e4b): con el Cue deshabilitado, el MOTIVO visible bajo los controles de cada deck, unido al botón con
    // aria-describedby (el elemento existe en el MISMO deck y dice lo mismo), en los tres casos: sin salida, la salida en
    // 'error', y la que falta (recién desconectada y guardada ausente al abrir), con su nombre visible. Nunca motivo y nota
    // a la vez. Con el Cue habilitado: sin motivo y sin aria-describedby (la nota de V1 sigue).
    const TXT_M = { sin: 'Para usar los audífonos, elige una salida abajo, en «Audífonos».',
      err: 'Audífonos no disponibles: la salida falló. Quítala o elige otra.', aus: `Audífonos no disponibles: conecta «${WAVE}» o elige otra salida.` };
    const conMotivo = (b, txt) => ['A', 'B'].every((l) => b[l]?.disabled === true && b[l].motivo === txt && b[l].desc === txt && b[l].describedby === `dj-deck-cue-motivo-${l}` && b[l].nota === null);
    await recargarCr(null);
    await esperarCue((u) => u.lista === 'lista'); await sleep(200);
    const b13a = await botones();
    await usar('hp-0002', '1-2'); await esperarCue((u) => u.estado === 'error');
    const b13b = await botones();
    await clicSiHay('.dj-cue-quitar'); await esperarCue((u) => u.estado === 'sin-salida');
    await usar('wave-0001', '1-2'); await esperarCue((u) => u.salida === 'wave-0001' && u.estado === 'lista' && u.contexto === '1');
    await p.locator(aud('A')).click();
    const b13c = await botones();
    await p.evaluate(() => window.__fd.quitar('wave-0001'));
    const u13d = await esperarCue((u) => u.estado === 'sin-salida' && !!u.avisoUi) ?? await cueUi();
    const b13d = await botones();
    await p.evaluate(() => window.__fd.poner('wave-0001'));
    await esperarCue((u) => u.salida === 'wave-0001' && u.estado === 'lista');
    await recargarCr(G({ id: 'wave-0001', nombre: WAVE, canales: '1-2' }), { permiso: 'granted', quitados: ['wave-0001'] });
    const u13e = await esperarCue((u) => u.lista === 'lista' && !!u.avisoUi) ?? await cueUi();
    await sleep(150);
    const b13e = await botones();
    ok('cr13_motivo_visible_con_cue_deshabilitado', conMotivo(b13a, TXT_M.sin) && conMotivo(b13b, TXT_M.err) && conMotivo(b13d, TXT_M.aus) && conMotivo(b13e, TXT_M.aus)
      && ['A', 'B'].every((l) => b13c[l]?.disabled === false && b13c[l].motivo === null && b13c[l].describedby === null && b13c[l].desc === null)
      && b13c.A?.nota === TXT_E.vacio && b13c.A?.pressed === 'true' && b13d.A?.pressed === 'false' && u13d.quitar && u13e.quitar && u13e.estado === 'sin-salida',
    { b13a: b13a.A, b13b: b13b.A, b13c: [b13c.A, b13c.B], b13d: b13d.A, b13e: b13e.A, quitar: [u13d.quitar, u13e.quitar] });

    // cr14 (e4b): UN solo botón que olvida. Desconexión → su aviso sólo tiene «Cerrar» y la fila ofrece «Quitar salida»;
    // «Cerrar» NO olvida lo guardado ni cancela el rearme (vuelve → se rearma sola) y al recargar se restaura. Error del
    // motor → su aviso sólo tiene «Cerrar»: cerrarlo deja el motor en 'error' y lo guardado igual. «Quitar salida» de la
    // FILA (también en 'error') SÍ olvida: actual null y los desfases conservados; al recargar no se restaura nada.
    await recargarCr(G(null, [{ id: 'wave-0001', nombre: WAVE, desfaseMs: 6, usada: 1 }]));
    await esperarCue((u) => u.lista === 'lista');
    await usar('wave-0001', '1-2');
    await esperarCue((u) => u.salida === 'wave-0001' && u.estado === 'lista' && u.contexto === '1'); await sleep(150);
    const s14a = await guardadoAhora();
    await p.evaluate(() => window.__fd.quitar('wave-0001'));
    const u14a = await esperarCue((u) => u.estado === 'sin-salida' && !!u.avisoUi) ?? await cueUi();
    await clicSiHay('.dj-cue-cerrar'); await sleep(150);
    const u14b = await cueUi(), s14b = await guardadoAhora();
    await p.evaluate(() => window.__fd.poner('wave-0001'));
    const u14c = await esperarCue((u) => u.salida === 'wave-0001' && u.estado === 'lista') ?? await cueUi();
    await recargarCue({ permiso: 'granted' });
    const u14d = await esperarCue((u) => u.lista === 'lista' && u.salida === 'wave-0001') ?? await cueUi();
    await usar('hp-0002', '1-2');
    const u14e = await esperarCue((u) => u.estado === 'error') ?? await cueUi();
    await clicSiHay('.dj-cue-cerrar-error'); await sleep(150);
    const u14f = await cueUi(), s14f = await guardadoAhora();
    await clicSiHay('.dj-cue-quitar');
    const u14g = await esperarCue((u) => u.estado === 'sin-salida') ?? await cueUi();
    const s14g = await leido();
    await recargarCue({ permiso: 'granted' });
    await esperarCue((u) => u.lista === 'lista'); await sleep(250);
    const u14h = await cueUi(), q14h = await cueCtx();
    let g14a = null; try { g14a = JSON.parse(s14a); } catch { /* el caso falla abajo */ }
    ok('cr14_cerrar_no_olvida_y_quitar_de_la_fila_si', g14a?.actual?.id === 'wave-0001'
      && JSON.stringify(u14a.avisoBotones) === JSON.stringify(['Cerrar']) && u14a.quitar && u14a.quitarTxt === 'Quitar salida'
      && u14b.avisoUi === null && u14b.alertas === 0 && u14b.quitar && s14b === s14a
      && u14c.salida === 'wave-0001' && u14c.estado === 'lista' && u14d.salida === 'wave-0001' && u14d.estado === 'lista'
      && JSON.stringify(u14e.avisoBotones) === JSON.stringify(['Cerrar']) && u14e.quitar
      && u14f.estado === 'error' && u14f.salida === 'hp-0002' && u14f.avisoMotor === null && u14f.alertas === 0 && s14f === s14a
      && u14g.estado === 'sin-salida' && !u14g.quitar && s14g?.actual === null && s14g.salidas.some((s) => s.id === 'wave-0001' && s.desfaseMs === 6)
      && u14h.estado === 'sin-salida' && u14h.salida === '' && u14h.avisoUi === null && nada(q14h),
    { g14a, u14a: [u14a.avisoBotones, u14a.quitarTxt], u14b: [u14b.avisoUi, u14b.quitar, s14b === s14a], u14c: [u14c.salida, u14c.estado], u14d: u14d.salida,
      u14e: [u14e.avisoBotones, u14e.quitar], u14f: [u14f.estado, u14f.avisoMotor, s14f === s14a], s14g, u14h: [u14h.estado, u14h.salida], q14h });

    // cr15 (e4b): «Usar» aplica el desfase GUARDADO de esa salida (aunque no sea la guardada como actual); otra salida SIN
    // desfase guardado deja el actual (no lo pone en 0). Registro: con el cue de A sonando, «Usar» a otra salida con otro
    // desfase guardado → cuántas fuentes de cue nuevas (una por resincronización) y cuántos setSinkId.
    await recargarCr(G(null, [{ id: 'wave-0001', nombre: WAVE, desfaseMs: 23, usada: 2 }, { id: 'ddj-0001', nombre: 'Línea (2- DDJ-400)', desfaseMs: -40, usada: 1 }]));
    await esperarCue((u) => u.lista === 'lista'); await sleep(150);
    const a15a = await ajustes();
    await usar('wave-0001', '1-2');
    await esperarCue((u) => u.salida === 'wave-0001' && u.estado === 'lista' && u.contexto === '1');
    const a15b = await conDesfase(23) ?? await ajustes();
    await usar('hp-0001', '1-2');
    await esperarCue((u) => u.salida === 'hp-0001' && u.estado === 'lista'); await sleep(200);
    const a15c = await ajustes(), s15 = await leido();
    ok('cr15_usar_aplica_el_desfase_guardado_o_deja_el_actual', a15a.desfase === 0 && a15b.desfase === 23 && a15b.desTxt === '+23 ms' && a15c.desfase === 23 && a15c.desTxt === '+23 ms'
      && s15?.actual?.id === 'hp-0001' && !s15.salidas.some((s) => s.id === 'hp-0001') && s15.salidas.some((s) => s.id === 'wave-0001' && s.desfaseMs === 23),
    { desfases: [a15a.desfase, a15b.desfase, a15c.desfase], textos: [a15b.desTxt, a15c.desTxt], s15 });
    await cargarEn('A', n1); await esperarDeck('A', (d) => d.estado === 'pausa');
    await p.locator(sel('A', '.dj-play')).click(); await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
    await p.locator(aud('A')).click();
    await esperar(async () => ((await fuentesCue()).n >= 1 ? true : null), 2000);
    await sleep(300);
    const f15a = await fuentesCue(), q15a = await cueCtx();
    await usar('ddj-0001', '3-4');
    await esperarCue((u) => u.salida === 'ddj-0001' && u.estado === 'lista' && u.contexto === '1');
    await sleep(400);
    const f15b = await fuentesCue(), q15b = await cueCtx(), a15d = await ajustes();
    REG.cue_usar_con_cue_sonando = { fuentesNuevas: f15b.n - f15a.n, setSinkId: q15b.sinks.length - q15a.sinks.length, contextosNuevos: q15b.cues - q15a.cues, desfase: a15d.desfase, activo: a15d.activo };
    await p.locator(sel('A', '.dj-play')).click(); await esperarDeck('A', (d) => d.estado === 'pausa', 2000);

    // cr9: localStorage BLOQUEADO para 'djCue' (leer lanza SecurityError, escribir QuotaExceededError) → la página funciona
    // igual que sin nada guardado: «Usar», el desfase y «Quitar» andan, y no hay errores de página. Se intentó leer y escribir.
    const e9 = errores.length;
    await recargarCr(null, { permiso: 'granted' }, { bloquear: true });
    await esperarCue((u) => u.lista === 'lista'); await sleep(250);
    const u9a = await cueUi();
    await usar('wave-0001', '1-2');
    const u9b = await esperarCue((u) => u.salida === 'wave-0001' && u.estado === 'lista' && u.contexto === '1') ?? await cueUi();
    await p.locator('.dj-cue-mas').click(); const a9 = await conDesfase(1);
    await sleep(200);
    await clicSiHay('.dj-cue-quitar');
    const u9c = await esperarCue((u) => u.estado === 'sin-salida') ?? await cueUi();
    const ls9 = await p.evaluate(() => ({ ...window.__ls }));
    ok('cr9_localstorage_bloqueado_la_pagina_funciona', u9a.estado === 'sin-salida' && u9a.avisoUi === null && u9b.contexto === '1' && !!a9 && u9c.estado === 'sin-salida'
      && ls9.lecturas >= 1 && ls9.escrituras >= 3 && errores.length === e9, { u9a: [u9a.estado, u9a.avisoUi], u9b: [u9b.salida, u9b.contexto], ls9, errores: errores.slice(e9) });

    // cs10b (m0): una salida de 2 canales. Con 1-2 y el Cue A sonando, elegir 3-4 y «Usar» → el fallo controlado
    // 'sin-canales-3-4' (no el IndexSizeError del navegador): aviso exacto, 'error', el contexto de cue cerrado y el Cue
    // apagado y deshabilitado; el master intacto ('running', A avanza, sin setSinkId, la mezcla igual) y nada se guarda.
    await recargarCr(null, { permiso: 'granted', canales: 2 }, null);
    await cargarEn('A', n1); await esperarDeck('A', (d) => d.estado === 'pausa');
    await p.locator('.dj-buscar').fill('');
    await esperarCue((u) => u.lista === 'lista');
    await usar('hp-0001', '1-2');
    const u10p = await esperarCue((u) => u.salida === 'hp-0001' && u.estado === 'lista' && u.contexto === '1') ?? await cueUi();
    await p.locator(sel('A', '.dj-play')).click(); await esperarDeck('A', (d) => d.estado === 'sonando', 2000);
    await p.locator(aud('A')).click();
    await esperar(async () => ((await fuentesCue()).n >= 1 ? true : null), 2000);
    const b10p = await botones(), q10p = await cueCtx(), m10p = await valoresUi();
    await usar('ddj-0001', '3-4');
    const u10f = await esperarCue((u) => u.estado === 'error') ?? await cueUi();
    const q10f = await cueCtx(), b10f = await botones(), a10f = await ajustes(), av10 = await avance('A'), d10 = await deck('A'), g10 = await leido();
    ok('cs10b_con_2_canales_rechaza_34', u10p.contexto === '1' && b10p.A?.pressed === 'true' && q10p.cue?.max === 2 && q10p.cue.state === 'running'
      && u10f.estado === 'error' && u10f.avisoMotor === 'La salida «Línea (2- DDJ-400)» no tiene canales 3-4. Audífonos apagados; el master sigue igual.' && u10f.alertas === 1 && u10f.contexto === '0'
      && q10f.cue?.state === 'closed' && q10f.cue.cuenta === 2 && q10f.cues === q10p.cues && a10f.activo === '' && ['A', 'B'].every((l) => b10f[l]?.pressed === 'false' && b10f[l].disabled)
      && q10f.master === 'running' && q10f.sinksMaster === 0 && d10.estado === 'sonando' && av10.p1 - av10.p0 > 0.5 && Math.abs((av10.p1 - av10.p0) - av10.pared) <= TOL_S
      && JSON.stringify(await valoresUi()) === JSON.stringify(m10p) && g10?.actual?.id === 'hp-0001',
    { u10p: [u10p.salida, u10p.estado, u10p.contexto], q10p, u10f: [u10f.estado, u10f.avisoMotor, u10f.alertas, u10f.contexto], q10f, b10f: [b10f.A?.pressed, b10f.A?.disabled], activo: a10f.activo, av10, deckA: d10.estado, guardado: g10?.actual });
    await p.locator(sel('A', '.dj-play')).click(); await esperarDeck('A', (d) => d.estado === 'pausa', 2000);

    await recargarCr(null, { permiso: 'granted' }, null);   // sin bloqueo y sin nada guardado
    await p.evaluate(() => sessionStorage.removeItem('__fdCfg'));
  }

  // t48 (1a T4b): el master NACE a 48 000 (init script: sessionStorage '__acTasaMaster', el constructor del master recibe
  // sampleRate 48 000 en vez de la tasa que pidió el motor) y el cue se pide a 44 100 como siempre. Con las perillas al centro,
  // el lowpass de cada canal de CUE es el Nyquist de SU contexto (22 050), no el del master; el del master, 24 000.
  {
    await p.evaluate(() => sessionStorage.setItem('__acTasaMaster', '48000'));
    await recargarCue({ permiso: 'granted' });
    await cargarEn('A', n1); await esperarDeck('A', (d) => d.estado === 'pausa');
    await p.locator('.dj-buscar').fill('');
    await esperarCue((u) => u.lista === 'lista');
    await usar('wave-0001', '1-2');
    const u48 = await esperarCue((u) => u.salida === 'wave-0001' && u.estado === 'lista' && u.contexto === '1') ?? await cueUi();
    const t48 = await p.evaluate(() => {
      const r = window.__ac, m = r.master(), g = r.canalesCue(), gm = r.grafo();
      return { tasas: [m?.sampleRate ?? null, g?.c.sampleRate ?? null], pedidoMaster: r.opciones[r.lista.indexOf(m)] ?? null,
        lpCue: g ? g.canales.map((k) => k.lp?.frequency.value ?? null) : null, lpMaster: gm ? gm.canales.map((k) => k.lp?.frequency.value ?? null) : null,
        texto: document.querySelector('.dj-tira-a .dj-perilla-filtro [role="slider"]')?.getAttribute('aria-valuetext') ?? null };
    });
    ok('t48_master_a_48000_lp_del_cue_al_centro_22050', u48.contexto === '1' && t48.tasas[0] === 48000 && t48.tasas[1] === 44100 && t48.pedidoMaster?.sampleRate === 44100
      && t48.lpCue?.length === 2 && t48.lpCue.every((x) => x === 22050) && t48.lpMaster?.length === 2 && t48.lpMaster.every((x) => x === 24000) && t48.texto === 'Filtro A: plano',
    { u48: [u48.salida, u48.estado, u48.contexto], ...t48 });
    await clicSiHay('.dj-cue-quitar');
    await p.evaluate(() => { sessionStorage.removeItem('__acTasaMaster'); sessionStorage.removeItem('__fdCfg'); });
  }

  await p.evaluate(() => window.__player()?.pause());

  // p0_3: si el chunk del DJ no llega (sin red, o un despliegue que ya no tiene ese archivo), /dj avisa y la app sigue: la
  // barra lateral vive y no hay error de página. Contexto aparte, porque lazy() recuerda la carga (buena o mala).
  {
    const rutaDj = conDj[0] ?? null;
    const o = await abrir(BASE, '/', { esperar: '.player-bar' });
    if (rutaDj) await o.ctx.route((u) => u.pathname === rutaDj, (r) => r.abort());
    // Con música sonando al entrar: sin DJ que la pause y con la barra oculta, la pausa la tiene que hacer el aviso.
    await o.p.evaluate((pistas) => window.__player().play(pistas, 0), pistas);
    const sonaba = await esperar(() => o.p.evaluate(() => window.__player()?.isPlaying === true), 4000);
    await o.p.locator('.sidebar-nav button', { hasText: /^Modo DJ$/ }).click();
    const aviso = await o.p.waitForSelector('.dj-error-carga', { timeout: 8000 }).then(() => true).catch(() => false);
    const pausado = await esperar(() => o.p.evaluate(() => window.__player()?.isPlaying === false), 2000);
    const e3 = await o.p.evaluate(() => ({
      ruta: location.pathname, texto: document.querySelector('.dj-error-carga .empty-title')?.textContent ?? null,
      lateral: document.querySelectorAll('.sidebar-nav button').length, pagina: !!document.querySelector('.dj-page'),
      isPlaying: window.__player()?.isPlaying ?? null,
    }));
    ok('p0_3_si_el_chunk_falla_avisa_y_la_app_sigue', !!rutaDj && aviso && e3.ruta === '/dj' && e3.texto === 'No se pudo abrir el Modo DJ'
      && e3.lateral > 0 && !e3.pagina && o.errores.length === 0, { rutaDj, ...e3, errores: o.errores });
    ok('p0_4_si_el_chunk_falla_pausa_lo_que_sonaba', !!sonaba && aviso && !!pausado && e3.isPlaying === false, { sonaba: !!sonaba, pausado: !!pausado, isPlaying: e3.isPlaying });
    await o.ctx.close();
  }

  ok('d7_sin_errores_de_pagina', errores.length === 0, { errores });
} catch (e) {
  ok('excepcion', false, { pila: String(e.stack).split('\n').slice(1, 4), error: String(e.message).split('\n')[0].slice(0, 200) });
}

// ar (DJ-V2 0c3): el ARNES de DJRev (perf/djrev-arnes/). Monta SOLO djrev/index.js con un proveedor FALSO (WAV en memoria,
// almacen en memoria), construido con el vite del worktree hacia djrev-arnes/salida/ (NO music-client/dist) y servido
// con ctx.route desde un origen falso, http://djrev.test: no se abre ningun puerto y todo lo que no sea de ese origen
// se aborta y se anota. Contexto propio (sin la sesion ni el /stream falso de tablet-util). Afirma:
//   ar1  carga y suena: el boton A baja la pista por proveedor.bajar, el deck pasa a pausa, play avanza la posicion > 0,5 s en
//        ~1 s, UN AudioContext 'running' y alActivar llamado una vez;
//   ar2  ninguna peticion salio de http://djrev.test (ni http, ni WebSocket) y cada una la atendio el route (aunque ar1 falle);
//   ar3  (sobre el build, aunque ar1 falle) el bundle no trae nada de SonoraRev: ningun modulo de music-client/src fuera de djrev/, y en los archivos
//        servidos no aparece sonorarev, /api/, /stream/, Bearer ni djCue (salvo la puerta window.__djCue).
// data: y blob: no son red (no salen de la pagina): no cuentan como peticion.
if (soloBloque('ar')) {
  const ORIGEN = 'http://djrev.test';
  const t0 = Date.now();
  let arn = null; let errArn = null; let c = null; let RAIZ_AR = null;
  const fuera = []; const pedidos = []; const atendidos = []; const sockets = []; const erroresAr = [];
  let e1 = null; let r1 = null; let av1 = null;
  try {
    const arnes = await import('./djrev-arnes/construir.mjs');
    RAIZ_AR = arnes.RAIZ;
    arn = await arnes.construirArnes();
    const { readFile } = await import('node:fs/promises');
    const { resolve: resolver, relative: relativo, extname } = await import('node:path');
    const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
    c = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    c.on('request', (r) => { const u = r.url(); if (!u.startsWith('data:') && !u.startsWith('blob:')) pedidos.push(u); });
    await c.route('**/*', async (r) => {
      const u = new URL(r.request().url());
      if (u.origin !== ORIGEN) { fuera.push(u.href); return r.abort(); }
      atendidos.push(u.href);
      const f = resolver(arn.salida, '.' + (u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname)));
      const rel = relativo(arn.salida, f);
      if (rel.startsWith('..') || rel === '') return r.fulfill({ status: 404, body: 'fuera' });
      try { return r.fulfill({ status: 200, contentType: TIPOS[extname(f)] ?? 'application/octet-stream', body: await readFile(f) }); } catch { return r.fulfill({ status: 404, body: 'no' }); }
    });
    await c.addInitScript(() => {
      const AC = window.AudioContext;
      if (!AC || window.__ac) return;
      const reg = { creados: 0, lista: [] };
      window.__ac = reg;
      window.AudioContext = class extends AC { constructor(...a) { super(...a); reg.creados++; reg.lista.push(this); } };
    });
    const pg = await c.newPage(); pg.setDefaultTimeout(8000);
    pg.on('pageerror', (e) => erroresAr.push(String(e.message).slice(0, 140)));
    pg.on('websocket', (w) => sockets.push(w.url()));
    await pg.goto(ORIGEN + '/');
    await pg.waitForSelector('.dj-fila[data-id="1"] .dj-cargar-a', { timeout: 15000 });
    const deckAr = () => pg.evaluate(() => { const d = document.querySelector('.dj-deck[data-lado="A"]'); return d ? { estado: d.dataset.estado, titulo: d.querySelector('.dj-deck-titulo')?.textContent ?? null, pos: Number(d.querySelector('.dj-deck-seek')?.value) } : null; });
    const esperarAr = (cond, ms = 8000) => esperar(async () => { const d = await deckAr(); return d && cond(d) ? d : null; }, ms);
    const antes = await pg.evaluate(() => ({ creados: window.__ac?.creados ?? null, valido: window.__arnes?.valido ?? null, alActivar: window.__arnes?.registro.alActivar ?? null }));
    await pg.locator('.dj-fila[data-id="1"] .dj-cargar-a').click();
    const cargado = await esperarAr((d) => d.estado === 'pausa');
    await pg.locator('.dj-deck[data-lado="A"] .dj-play').click();
    const sonando = await esperarAr((d) => d.estado === 'sonando', 3000);
    av1 = await pg.evaluate(async () => {
      const r = document.querySelector('.dj-deck[data-lado="A"] .dj-deck-seek');
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      const p0 = Number(r.value); const w0 = performance.now();
      await new Promise((res) => setTimeout(res, 1000));
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      return { p0, p1: Number(r.value), pared: (performance.now() - w0) / 1000 };
    });
    e1 = await pg.evaluate(() => ({ creados: window.__ac?.creados ?? null, estados: (window.__ac?.lista ?? []).map((x) => x.state), registro: window.__arnes?.registro ?? null }));
    r1 = { antes, cargado, sonando };
    await pg.locator('.dj-deck[data-lado="A"] .dj-play').click();
  } catch (e) {
    errArn = String(e?.message ?? e).split('\n')[0].slice(0, 200);
  }
  ok('ar1_arnes_carga_y_suena', !errArn && r1?.antes.creados === 0 && r1.antes.valido?.ok === true && r1.antes.alActivar === 1
    && r1.cargado?.titulo === 'Seno 440' && !!r1.sonando && av1 && av1.p1 - av1.p0 > 0.5
    && e1?.creados === 1 && e1.estados[0] === 'running' && JSON.stringify(e1.registro?.bajadas) === '[1]' && e1.registro.alActivar === 1 && erroresAr.length === 0,
  { errArn, r1, av1, e1, errores: erroresAr });
  ok('ar2_arnes_ninguna_peticion_fuera_de_su_origen', !!arn && pedidos.length >= 2 && fuera.length === 0 && sockets.length === 0
    && pedidos.every((u) => new URL(u).origin === ORIGEN) && pedidos.length === atendidos.length,
  { errArn, pedidos: pedidos.length, atendidos: atendidos.length, fuera, sockets, ejemplo: pedidos.slice(0, 4) });
  let bundle = null;
  try {
    if (arn) {
      const { readdir, readFile } = await import('node:fs/promises');
      const { join: unir, relative: relativo, sep: SEP } = await import('node:path');
      const archivos = (await readdir(arn.salida, { recursive: true, withFileTypes: true })).filter((d) => d.isFile()).map((d) => unir(d.parentPath ?? d.path, d.name));
      const hallados = [];
      for (const f of archivos) {
        const t = await readFile(f, 'utf8');
        for (const [n, re] of [['sonorarev', /sonorarev/gi], ['/api/', /\/api\//g], ['/stream/', /\/stream\//g], ['Bearer', /Bearer/g], ['djCue', /(?<!__)djCue/g]]) {
          const k = [...t.matchAll(re)].length;
          if (k) hallados.push({ archivo: relativo(arn.salida, f), n, k });
        }
      }
      const SRC = unir(RAIZ_AR, 'music-client', 'src') + SEP; const DJREV = unir(SRC, 'djrev') + SEP;
      const norm = (m) => m.replace(/\0/g, '').split('?')[0].replaceAll('/', SEP);
      const deLaApp = arn.modulos.map(norm).filter((m) => m.toLowerCase().startsWith(SRC.toLowerCase()));
      const fueraDeDjrev = deLaApp.filter((m) => !m.toLowerCase().startsWith(DJREV.toLowerCase()));
      bundle = { archivos: archivos.length, js: archivos.filter((f) => f.endsWith('.js')).length, hallados, modulosDjrev: deLaApp.length - fueraDeDjrev.length, fueraDeDjrev: fueraDeDjrev.map((m) => relativo(RAIZ_AR, m)) };
    }
  } catch (e) { bundle = { error: String(e?.message ?? e).split('\n')[0] }; }
  ok('ar3_arnes_bundle_sin_sonorarev', !!arn && !!bundle && !bundle.error && bundle.js >= 1 && bundle.hallados.length === 0 && bundle.modulosDjrev >= 10 && bundle.fueraDeDjrev.length === 0,
    { errArn, bundle });
  // ar4 (0a C6): el LAYOUT con el CSS real de DJRev, standalone: la base propia del arnes (djrev-arnes/index.html) y
  // ningun mapeo --dj-*, asi que la hoja se ve con sus RESPALDOS. Con las dos pistas cargadas, a 1280 px: (a) los dos decks
  // en la misma fila, (b) sin scroll horizontal en el documento ni en .dj-page, (c) ningun elemento de .dj-page se sale de
  // el, (d) el fondo del deck es el respaldo de --dj-surface (#1a1a1a) y el texto de su boton play el de --dj-text
  // (#f0f0f0); (e) a 1024 px otra vez (a)-(c). Pagina propia en el mismo contexto (mismo route, mismo origen).
  const t4 = Date.now();
  let m4 = null; let err4 = null;
  try {
    if (!arn || !c) throw new Error('sin arnes');
    const p4 = await c.newPage(); p4.setDefaultTimeout(8000);
    p4.on('pageerror', (e) => erroresAr.push(String(e.message).slice(0, 140)));
    await p4.setViewportSize({ width: 1280, height: 800 });
    await p4.goto(ORIGEN + '/');
    await p4.waitForSelector('.dj-fila[data-id="1"] .dj-cargar-a', { timeout: 15000 });
    await p4.locator('.dj-fila[data-id="1"] .dj-cargar-a').click();
    await p4.locator('.dj-fila[data-id="2"] .dj-cargar-b').click();
    const cargados = await esperar(() => p4.evaluate(() => {
      const e = ['A', 'B'].map((l) => document.querySelector(`.dj-deck[data-lado="${l}"]`)?.dataset.estado);
      return e.every((x) => x === 'pausa') ? e : null;
    }), 8000);
    const medir = () => p4.evaluate(async () => {
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      const pagina = document.querySelector('.dj-page'); const pr = pagina.getBoundingClientRect();
      const [a, b] = ['A', 'B'].map((l) => document.querySelector(`.dj-deck[data-lado="${l}"]`));
      const ra = a.getBoundingClientRect(); const rb = b.getBoundingClientRect();
      const fuera = [];
      for (const el of pagina.querySelectorAll('*')) {
        const r = el.getBoundingClientRect();
        if (!r.width && !r.height) continue;
        if (r.left < pr.left - 0.5 || r.right > pr.right + 0.5) fuera.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} ${Math.round(r.left)}..${Math.round(r.right)}`);
      }
      const de = document.documentElement;
      return {
        ancho: innerWidth, mismaFila: Math.abs(ra.top - rb.top) < 1 && rb.left >= ra.right - 0.5,
        decks: [[Math.round(ra.left), Math.round(ra.top), Math.round(ra.width)], [Math.round(rb.left), Math.round(rb.top), Math.round(rb.width)]],
        doc: [de.scrollWidth, de.clientWidth], pagina: [pagina.scrollWidth, pagina.clientWidth, Math.round(pr.left), Math.round(pr.right)],
        fuera: fuera.slice(0, 6), nFuera: fuera.length,
        fondoDeck: getComputedStyle(a).backgroundColor, textoPlay: getComputedStyle(a.querySelector('.dj-play')).color, textoDeck: getComputedStyle(a).color,
      };
    });
    const m1280 = await medir();
    await p4.setViewportSize({ width: 1024, height: 800 });
    const m1024 = await medir();
    m4 = { cargados, m1280, m1024 };
    await p4.close();
  } catch (e) { err4 = String(e?.message ?? e).split('\n')[0].slice(0, 200); }
  const lay = (m, w) => !!m && m.ancho === w && m.mismaFila && m.doc[0] <= m.doc[1] && m.pagina[0] <= m.pagina[1] && m.nFuera === 0;
  ok('ar4_arnes_layout_con_la_hoja_real', !err4 && !!m4?.cargados && lay(m4.m1280, 1280) && lay(m4.m1024, 1024)
    && m4.m1280.fondoDeck === 'rgb(26, 26, 26)' && m4.m1280.textoPlay === 'rgb(240, 240, 240)' && erroresAr.length === 0,
  { err4, ...m4, errores: erroresAr });
  REG.ar4_ms = Date.now() - t4;
  REG.ar_ms = { build: arn?.ms ?? null, total: Date.now() - t0 };
  await c?.close().catch(() => {});
}

// -- 3a-3c-2: el COLOR de cada deck (pe1-pe9). El estado vive en ConsolaDj (colores.js), se recuerda en el almacen del
// proveedor (en SonoraRev, localStorage 'djrev:sonorarev:colores') y llega como estilo inline al anillo y a la letra. Sin
// menu todavia (3a-3c-3): los casos lo conducen con la puerta window.__djColores, que solo existe con ?diag=1. Cada caso
// en un CONTEXTO PROPIO (almacen limpio): no ensucia el de los casos de arriba. Se leen estilos CALCULADOS.
if (soloBloque('color')) {
  const CLAVE_COL = 'djrev:sonorarev:colores', CLAVE_CUE_HOST = 'djCue';
  const canales = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(', ');
  const vista = (h) => ({ anillo: `rgb(${canales(h)})`, letra: `rgb(${canales(h)})`, fondo: `rgba(${canales(h)}, 0.14)` });
  const esperadoAB = (A, B) => ({ A: vista(A), B: vista(B) });
  const igual = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  const pintadoEn = (q) => q.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const leerVista = async (q) => { await pintadoEn(q); return q.evaluate(() => Object.fromEntries(['A', 'B'].map((l) => {
    const d = document.querySelector(`.dj-deck[data-lado="${l}"]`), an = d?.querySelector('.dj-plato-anillo'), et = d?.querySelector('.dj-deck-lado');
    if (!an || !et) return [l, null];
    const ce = getComputedStyle(et);
    return [l, { anillo: getComputedStyle(an).stroke, letra: ce.color, fondo: ce.backgroundColor }];
  }))); };
  const guardadoEn = (q, k = CLAVE_COL) => q.evaluate((k) => { try { return localStorage.getItem(k); } catch (e) { return `lanzo:${e.message}`; } }, k);
  const irDj = async (q, ruta = '/dj?diag=1') => { await q.goto(BASE + ruta); await q.waitForSelector('.dj-mezcla', { timeout: 15000 }).catch(() => {}); await sleep(300); };
  const elegirEn = (q, lado, valor) => q.evaluate(([l, v]) => (window.__djColores ? window.__djColores.elegir(l, v) : 'sin-puerta'), [lado, valor]);
  const leerEstado = (q) => q.evaluate(() => window.__djColores?.leer() ?? null);
  const DEF = esperadoAB('#22c55e', '#60a5fa');

  // pe1-pe4, pe7, pe9 (1.a mitad): un contexto, con un cue guardado sembrado para ver que nadie lo toca.
  let c1 = null;
  try {
    const a = await abrir(BASE, '/dj?diag=1', { esperar: '.dj-mezcla' });
    c1 = a.ctx; const q = a.p, err = a.errores;
    const CUE_SEMBRADO = '{"v":1,"actual":null,"salidas":[{"id":"x","nombre":"Salida de prueba","desfaseMs":12,"usada":1}]}';
    await q.evaluate(([k, v]) => localStorage.setItem(k, v), [CLAVE_CUE_HOST, CUE_SEMBRADO]);
    await irDj(q);
    // pe1: con el almacen vacio, los de fabrica en anillo y letra de los dos decks, la letra sobre su fondo al 14 %; y
    // leer al montar NO escribe (el inicializador es puro: la clave sigue sin existir).
    const v1 = await leerVista(q), g1 = await guardadoEn(q), e1 = await leerEstado(q);
    ok('pe1_almacen_vacio_colores_de_fabrica', igual(v1, DEF) && g1 === null && igual(e1, { A: '#22c55e', B: '#60a5fa' }) && err.length === 0, { v1, g1, e1, errores: err.slice(0, 3) });
    // pe2: elegir rojo tomate en A cambia anillo y letra de A, no los de B, y guarda el JSON exacto en la clave del anfitrion.
    const r2 = await elegirEn(q, 'A', '#ff6347'); const v2 = await leerVista(q), g2 = await guardadoEn(q);
    ok('pe2_elegir_en_A_cambia_A_y_guarda', r2 === true && igual(v2, esperadoAB('#ff6347', '#60a5fa')) && g2 === '{"v":1,"A":"#ff6347","B":"#60a5fa"}', { r2, v2, g2 });
    // pe3: elegir en A el color de B: se intercambian (visible en los dos anillos y las dos letras) y lo guardado coincide.
    const r3 = await elegirEn(q, 'A', '#60a5fa'); const v3 = await leerVista(q), g3 = await guardadoEn(q);
    ok('pe3_elegir_el_color_del_otro_intercambia', r3 === true && igual(v3, esperadoAB('#60a5fa', '#ff6347')) && g3 === '{"v":1,"A":"#60a5fa","B":"#ff6347"}', { r3, v3, g3 });
    // pe4: tras recargar con el mismo almacen, persisten (en pantalla y en el estado).
    await irDj(q);
    const v4 = await leerVista(q), e4 = await leerEstado(q);
    ok('pe4_tras_recargar_persisten', igual(v4, esperadoAB('#60a5fa', '#ff6347')) && igual(e4, { A: '#60a5fa', B: '#ff6347' }) && err.length === 0, { v4, e4 });
    // pe7: 'predeterminado' en B (su #60a5fa lo tiene A) intercambia; despues en A (rojo; su verde esta libre) vuelve solo A.
    const r7a = await elegirEn(q, 'B', 'predeterminado'); const v7a = await leerVista(q), g7a = await guardadoEn(q);
    const r7b = await elegirEn(q, 'A', 'predeterminado'); const v7b = await leerVista(q), g7b = await guardadoEn(q);
    const r7c = await elegirEn(q, 'A', 'predeterminado');
    ok('pe7_predeterminado_con_y_sin_intercambio', r7a === true && igual(v7a, esperadoAB('#ff6347', '#60a5fa')) && g7a === '{"v":1,"A":"#ff6347","B":"#60a5fa"}'
      && r7b === true && igual(v7b, DEF) && g7b === '{"v":1,"A":"#22c55e","B":"#60a5fa"}' && r7c === false, { r7a, v7a, g7a, r7b, v7b, g7b, r7c });
    // pe9: la clave del cue (djCue) quedo byte a byte como se sembro; y recargando SIN ?diag=1 no hay window.__djColores.
    const cue9 = await guardadoEn(q, CLAVE_CUE_HOST);
    await irDj(q, '/dj');
    const d9 = await q.evaluate(() => ({ existe: '__djColores' in window, consola: !!document.querySelector('.dj-mezcla'), url: location.pathname + location.search }));
    ok('pe9_no_toca_djCue_y_sin_diag_no_hay_puerta', cue9 === CUE_SEMBRADO && !d9.existe && d9.consola && d9.url === '/dj' && err.length === 0, { cueIgual: cue9 === CUE_SEMBRADO, d9, errores: err.slice(0, 3) });
  } catch (e) { for (const k of ['pe1_almacen_vacio_colores_de_fabrica', 'pe2_elegir_en_A_cambia_A_y_guarda', 'pe3_elegir_el_color_del_otro_intercambia', 'pe4_tras_recargar_persisten', 'pe7_predeterminado_con_y_sin_intercambio', 'pe9_no_toca_djCue_y_sin_diag_no_hay_puerta']) if (!(k in R)) ok(k, false, { lanzo: String(e?.message ?? e).split('\n')[0].slice(0, 200) }); }
  await c1?.close().catch(() => {});

  // pe5: lo guardado que no se puede leer (JSON roto, v distinta, hex fuera de la paleta) da los de fabrica, sin errores de
  // pagina, y no se reescribe al montar (se ignora sin borrarlo).
  let c5 = null;
  try {
    const a = await abrir(BASE, '/dj?diag=1', { esperar: '.dj-mezcla' });
    c5 = a.ctx; const q = a.p, err = a.errores;
    const malos = ['{"v":1,"A":', '{"v":2,"A":"#ff6347","B":"#94a3b8"}', '{"v":1,"A":"#ef4444","B":"#abcdef"}'];
    const res = [];
    for (const m of malos) {
      await q.evaluate(([k, v]) => localStorage.setItem(k, v), [CLAVE_COL, m]);
      await irDj(q);
      res.push({ m, vista: igual(await leerVista(q), DEF), intacto: (await guardadoEn(q)) === m });
    }
    ok('pe5_guardado_corrupto_colores_de_fabrica', res.every((x) => x.vista && x.intacto) && err.length === 0, { res, errores: err.slice(0, 3) });
  } catch (e) { ok('pe5_guardado_corrupto_colores_de_fabrica', false, { lanzo: String(e?.message ?? e).split('\n')[0].slice(0, 200) }); }
  await c5?.close().catch(() => {});

  // pe6: un almacen que LANZA. El init script hace lanzar getItem y setItem de localStorage para las claves de DJRev
  // ('djrev:' y 'djCue'); las demas (la sesion del anfitrion) siguen andando, si no la pagina ni entra. Al cargar, los
  // de fabrica; elegir cambia los colores en la sesion igual; 0 errores de pagina. Se cuenta que si lanzo.
  let c6 = null;
  try {
    const a = await abrir(BASE, '/', { esperar: '.player-bar' });
    c6 = a.ctx; const q = a.p, err = a.errores;
    await c6.addInitScript(() => {
      const g = Storage.prototype.getItem, s = Storage.prototype.setItem, nuestra = (k) => String(k).startsWith('djrev:') || k === 'djCue';
      window.__lanzados = { leer: 0, escribir: 0 };
      Storage.prototype.getItem = function (k) { if (nuestra(k)) { window.__lanzados.leer++; throw new Error('almacen roto'); } return g.call(this, k); };
      Storage.prototype.setItem = function (k, v) { if (nuestra(k)) { window.__lanzados.escribir++; throw new Error('almacen roto'); } return s.call(this, k, v); };
    });
    await irDj(q);
    const v6a = await leerVista(q);
    const r6 = await elegirEn(q, 'A', '#ff6347'); const v6b = await leerVista(q);
    const lanz = await q.evaluate(() => window.__lanzados);
    ok('pe6_almacen_que_lanza_no_rompe', igual(v6a, DEF) && r6 === true && igual(v6b, esperadoAB('#ff6347', '#60a5fa')) && lanz.leer > 0 && lanz.escribir > 0 && err.length === 0,
      { v6a, r6, v6b, lanz, errores: err.slice(0, 3) });
  } catch (e) { ok('pe6_almacen_que_lanza_no_rompe', false, { lanzo: String(e?.message ?? e).split('\n')[0].slice(0, 200) }); }
  await c6?.close().catch(() => {});

  // pe8: con un color elegido en B y B SONANDO, el anillo sigue avanzando (stroke-dashoffset, el atributo Y el calculado:
  // un style que lo pisara dejaria el calculado quieto) y conserva su color; la marca sigue a la posicion.
  let c8 = null;
  try {
    const a = await abrir(BASE, '/dj?diag=1', { esperar: '.dj-mezcla' });
    c8 = a.ctx; const q = a.p, err = a.errores;
    await irDj(q);
    const r8 = await elegirEn(q, 'B', '#f472b6');
    await q.locator('.dj-fila .dj-cargar-b').first().click();
    const estadoB = () => q.evaluate(() => document.querySelector('.dj-deck[data-lado="B"]')?.dataset.estado ?? null);
    await esperar(async () => (await estadoB()) === 'pausa', 8000);
    await q.locator('.dj-deck[data-lado="B"] .dj-play').click();
    await esperar(async () => (await estadoB()) === 'sonando', 4000);
    const muestra = async () => { await pintadoEn(q); return q.evaluate(() => {
      const d = document.querySelector('.dj-deck[data-lado="B"]'), an = d.querySelector('.dj-plato-anillo'), g = d.querySelector('.dj-plato-svg g');
      const m = /rotate\(([-\d.]+)/.exec(g?.getAttribute('transform') ?? '');
      return { estado: d.dataset.estado, pos: Number(d.querySelector('.dj-deck-seek').value), attr: Number(an.getAttribute('stroke-dashoffset')),
        calc: parseFloat(getComputedStyle(an).strokeDashoffset), stroke: getComputedStyle(an).stroke, ang: m ? Number(m[1]) : null };
    }); };
    await sleep(300); const s1 = await muestra(); await sleep(1200); const s2 = await muestra();
    const angEsp = (pos) => Math.round((((pos * (100 / 3)) / 60) * 360 % 360) * 100) / 100;
    const difA = (x, y) => { const d = Math.abs(x - y) % 360; return Math.min(d, 360 - d); };
    await q.locator('.dj-deck[data-lado="B"] .dj-play').click().catch(() => {});
    const COL8 = 'rgb(244, 114, 182)';
    ok('pe8_sonando_el_anillo_avanza_con_su_color', r8 === true && s1.estado === 'sonando' && s2.estado === 'sonando' && s2.pos > s1.pos + 0.5
      && s2.attr < s1.attr - 0.5 && s2.calc < s1.calc - 0.5 && Math.abs(s2.calc - s2.attr) <= 0.01 && s1.stroke === COL8 && s2.stroke === COL8
      && s1.ang !== null && s2.ang !== s1.ang && difA(s1.ang, angEsp(s1.pos)) <= 0.5 && difA(s2.ang, angEsp(s2.pos)) <= 0.5 && err.length === 0,
    { r8, s1, s2, errores: err.slice(0, 3) });
  } catch (e) { ok('pe8_sonando_el_anillo_avanza_con_su_color', false, { lanzo: String(e?.message ?? e).split('\n')[0].slice(0, 200) }); }
  await c8?.close().catch(() => {});

  // -- 3a-3c-3: el MENU de colores (pm1-pm13, D32 y D33). La letra del deck es un boton que abre un menu con las 12
  // muestras de PALETA y «Predeterminado»; todo cambio pasa por elegirColorDeck. Con raton y teclado REALES (Playwright):
  // clic, Enter, Escape, Tab y un Espacio real que no debe hacer nada (como sp1: el host tapa el keydown en captura, asi
  // que se mide el keyup, que tapa cada boton). Los nombres esperados se escriben ACA (no se importa colores.js).
  const NOMBRES = ['Rojo tomate', 'Naranja', 'Arena', 'Lima', 'Verde', 'Turquesa', 'Celeste', 'Azul', 'Fucsia', 'Rosa', 'Rosa claro', 'Pizarra'];
  const letraSel = (l) => `.dj-deck[data-lado="${l}"] .dj-deck-lado`;
  const muestraSel = (l, n) => `.dj-deck[data-lado="${l}"] .dj-colores .dj-colores-muestra[aria-label="${n}"]`;
  const fabricaSel = (l) => `.dj-deck[data-lado="${l}"] .dj-colores .dj-colores-fabrica`;
  const leerMenu = (q) => q.evaluate(() => {
    const act = document.activeElement;
    const res = { abiertos: document.querySelectorAll('.dj-colores').length };
    for (const l of ['A', 'B']) {
      const d = document.querySelector(`.dj-deck[data-lado="${l}"]`), b = d?.querySelector('.dj-deck-lado'), m = d?.querySelector('.dj-colores');
      const fab = m?.querySelector('.dj-colores-fabrica');
      res[l] = { tag: b?.tagName ?? null, tipo: b?.getAttribute('type') ?? null, nombre: b?.getAttribute('aria-label') ?? null, titulo: b?.getAttribute('title') ?? null,
        exp: b?.getAttribute('aria-expanded') ?? null, popup: b?.getAttribute('aria-haspopup') ?? null, ctrl: b?.getAttribute('aria-controls') ?? null,
        ctrlEsGrupo: !!m && !!b?.getAttribute('aria-controls') && document.getElementById(b.getAttribute('aria-controls')) === m, oculto: b?.getAttribute('aria-hidden') ?? null,
        texto: b?.textContent ?? null, clase: b?.className ?? null, menu: !!m, grupo: m ? [m.getAttribute('role'), m.getAttribute('aria-label')] : null,
        muestras: m ? [...m.querySelectorAll('.dj-colores-muestra')].map((x) => ({ n: x.getAttribute('aria-label'), t: x.getAttribute('title'),
          p: x.getAttribute('aria-pressed'), tipo: x.getAttribute('type'), check: !!x.querySelector('svg[aria-hidden="true"]') })) : [],
        fab: fab ? { texto: fab.textContent.trim(), n: fab.getAttribute('aria-label') } : null,
        foco: act === b ? 'letra' : (m && m.contains(act) ? (act.getAttribute('aria-label') ?? 'menu') : null) };
    }
    res.foco = act ? (act.className || act.tagName) : null;
    return res;
  });
  // Espacio REAL con el foco en `sel`, y antes un keyup de Espacio sintetico y cancelable: los dos tienen que llegar a
  // document.body (que corre despues de React) con defaultPrevented (el boton lo tapo).
  const espacioEn = async (q, sel) => {
    await q.evaluate(() => {
      window.__pmT = []; window.__pmF = (e) => { if (e.key === ' ') window.__pmT.push([e.type, e.isTrusted, e.defaultPrevented]); };
      document.body.addEventListener('keydown', window.__pmF); document.body.addEventListener('keyup', window.__pmF);
    });
    const sinte = await q.evaluate((s) => document.querySelector(s)?.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true, cancelable: true })) ?? null, sel);
    await q.locator(sel).focus(); await q.keyboard.press('Space'); await sleep(200);
    const t = await q.evaluate(() => { document.body.removeEventListener('keydown', window.__pmF); document.body.removeEventListener('keyup', window.__pmF); return window.__pmT; });
    return { sinte, t, tapado: sinte === false && t.some((x) => x[0] === 'keyup' && x[1] === true && x[2] === true) };
  };
  const nombresCon = (otroHex, otro) => NOMBRES.map((n, i) => (['#ff6347', '#fb923c', '#d4a373', '#a3e635', '#22c55e', '#2dd4bf', '#38bdf8', '#60a5fa', '#e879f9', '#f472b6', '#f9a8d4', '#94a3b8'][i] === otroHex
    ? `${n}, lo usa el deck ${otro}: se intercambian` : n));
  const PM = ['pm1_cerrado_la_letra_es_boton', 'pm2_abrir_con_clic_muestras_y_foco', 'pm3_elegir_muestra_libre_guarda_y_cierra', 'pm4_elegir_color_del_otro_intercambia',
    'pm5_enter_elige_espacio_no', 'pm6_escape_cierra_y_devuelve_el_foco', 'pm7_pointerdown_fuera_cierra', 'pm8_tab_fuera_cierra_sin_robar_el_foco',
    'pm9_predeterminado_con_y_sin_intercambio', 'pm10_un_solo_menu_abierto'];
  let cm = null;
  try {
    const a = await abrir(BASE, '/dj?diag=1', { esperar: '.dj-mezcla' });
    cm = a.ctx; const q = a.p, err = a.errores;
    await irDj(q);
    await q.evaluate(() => { window.__escV = 0; window.addEventListener('keydown', (e) => { if (e.key === 'Escape') window.__escV++; }); });
    // pm1: cerrado. La letra es un <button type="button"> con nombre, title y aria-expanded=false, SIN aria-haspopup (es un
    // disclosure, no un menu) y sin aria-controls (cerrado el panel no existe); ya no es aria-hidden, conserva su clase y su
    // texto, y no hay ningun menu en el DOM.
    const m1 = await leerMenu(q);
    const cerrada = (x, l) => x.tag === 'BUTTON' && x.tipo === 'button' && x.nombre === `Color del deck ${l}` && x.titulo === `Cambiar el color del deck ${l}`
      && x.exp === 'false' && x.popup === null && x.ctrl === null && x.oculto === null && x.texto === l && x.clase === 'dj-deck-lado' && !x.menu;
    ok(PM[0], cerrada(m1.A, 'A') && cerrada(m1.B, 'B') && m1.abiertos === 0 && err.length === 0, { A: m1.A, B: m1.B, abiertos: m1.abiertos });
    // pm2: clic en la letra de A. aria-expanded=true, el grupo con nombre, 12 muestras <button> con los nombres de la paleta en
    // su orden (la de B avisa el intercambio) y title igual, una sola con aria-pressed=true (la de A, Verde, con la marca), y
    // «Predeterminado». El foco quedo en la muestra elegida. Disclosure: aria-controls de la letra = 'dj-colores-A', y ese id
    // existe y es el del grupo.
    await q.locator(letraSel('A')).click(); await sleep(150);
    const m2 = await leerMenu(q);
    const esp2 = nombresCon('#60a5fa', 'B');
    const pres2 = m2.A.muestras.filter((x) => x.p === 'true');
    ok(PM[1], m2.A.exp === 'true' && m2.A.ctrl === 'dj-colores-A' && m2.A.ctrlEsGrupo && m2.A.menu && m2.abiertos === 1 && JSON.stringify(m2.A.grupo) === JSON.stringify(['group', 'Colores del deck A'])
      && m2.A.muestras.length === 12 && JSON.stringify(m2.A.muestras.map((x) => x.n)) === JSON.stringify(esp2) && m2.A.muestras.every((x) => x.t === x.n && x.tipo === 'button')
      && pres2.length === 1 && pres2[0].n === 'Verde' && pres2[0].check && m2.A.muestras.filter((x) => x.check).length === 1 && m2.A.muestras.every((x) => x.p === 'true' || x.p === 'false')
      && m2.A.fab?.texto === 'Predeterminado' && m2.A.foco === 'Verde',
    { exp: m2.A.exp, ctrl: [m2.A.ctrl, m2.A.ctrlEsGrupo], abiertos: m2.abiertos, grupo: m2.A.grupo, nombres: m2.A.muestras.map((x) => x.n), pres: pres2, fab: m2.A.fab, foco: m2.A.foco });
    // pm3: clic en una muestra libre (Rojo tomate): cambia anillo y letra de A, se guarda el JSON exacto, se cierra y el foco
    // vuelve a la letra.
    await q.locator(muestraSel('A', 'Rojo tomate')).click(); await sleep(150);
    const v3 = await leerVista(q), g3 = await guardadoEn(q), m3 = await leerMenu(q);
    ok(PM[2], igual(v3, esperadoAB('#ff6347', '#60a5fa')) && g3 === '{"v":1,"A":"#ff6347","B":"#60a5fa"}' && !m3.A.menu && m3.A.exp === 'false' && m3.A.foco === 'letra' && m3.abiertos === 0,
      { v3, g3, exp: m3.A.exp, foco: m3.A.foco });
    // pm4: abrir A, la muestra Azul (la de B) anuncia el intercambio en su nombre y su title; elegirla intercambia los dos
    // decks (letra y anillo) y cierra con el foco en la letra.
    await q.locator(letraSel('A')).click(); await sleep(150);
    const m4a = await leerMenu(q);
    const azul = m4a.A.muestras.find((x) => x.n?.startsWith('Azul'));
    await q.locator(muestraSel('A', 'Azul, lo usa el deck B: se intercambian')).click(); await sleep(150);
    const v4 = await leerVista(q), g4 = await guardadoEn(q), m4 = await leerMenu(q);
    ok(PM[3], azul?.n === 'Azul, lo usa el deck B: se intercambian' && azul?.t === azul?.n && igual(v4, esperadoAB('#60a5fa', '#ff6347'))
      && g4 === '{"v":1,"A":"#60a5fa","B":"#ff6347"}' && !m4.A.menu && m4.A.foco === 'letra', { azul, v4, g4, foco: m4.A.foco });
    // pm5: Enter en la letra abre (foco en la elegida); Enter en otra muestra (Lima) elige y cierra. Espacio REAL sobre la
    // letra cerrada no abre, y sobre una muestra con el menu abierto no elige ni cierra; los dos keyup llegan tapados.
    await q.locator(letraSel('A')).focus(); await q.keyboard.press('Enter'); await sleep(150);
    const m5a = await leerMenu(q);
    await q.locator(muestraSel('A', 'Lima')).focus(); await q.keyboard.press('Enter'); await sleep(150);
    const v5a = await leerVista(q), m5b = await leerMenu(q);
    const e5l = await espacioEn(q, letraSel('A'));
    const v5b = await leerVista(q), m5c = await leerMenu(q);
    await q.locator(letraSel('A')).focus(); await q.keyboard.press('Enter'); await sleep(150);
    const e5m = await espacioEn(q, muestraSel('A', 'Pizarra'));
    const v5c = await leerVista(q), m5d = await leerMenu(q);
    ok(PM[4], m5a.A.exp === 'true' && m5a.A.foco === 'Azul' && igual(v5a, esperadoAB('#a3e635', '#ff6347')) && !m5b.A.menu && m5b.A.foco === 'letra'
      && e5l.tapado && igual(v5b, v5a) && m5c.A.exp === 'false' && !m5c.A.menu
      && e5m.tapado && igual(v5c, v5a) && m5d.A.exp === 'true' && m5d.A.menu && m5d.A.foco === 'Pizarra' && err.length === 0,
    { abre: [m5a.A.exp, m5a.A.foco], elige: v5a.A, cierra: [m5b.A.menu, m5b.A.foco], letra: { ...e5l, exp: m5c.A.exp }, muestra: { ...e5m, exp: m5d.A.exp, foco: m5d.A.foco } });
    // pm6: con el menu abierto (foco en Pizarra), Escape cierra, devuelve el foco a la letra y no cambia el color; y el Escape
    // NO sigue viaje hasta window (el reproductor de la app cierra la cola con un Escape en window).
    const esc0 = await q.evaluate(() => window.__escV);
    await q.keyboard.press('Escape'); await sleep(150);
    const v6 = await leerVista(q), m6 = await leerMenu(q), esc1 = await q.evaluate(() => window.__escV);
    ok(PM[5], !m6.A.menu && m6.A.exp === 'false' && m6.A.foco === 'letra' && igual(v6, v5a) && esc1 === esc0, { menu: m6.A.menu, foco: m6.A.foco, color: v6.A, escVentana: esc1 - esc0 });
    // pm7: un pointerdown DENTRO del menu (en una muestra) o en su propia letra no lo cierra; uno FUERA (sobre el titulo de la
    // pagina, despachado sin mover el foco) si; y un clic real fuera tambien. Ninguno cambia el color.
    await q.locator(letraSel('A')).click(); await sleep(150);
    const pd = (s) => q.evaluate((s) => document.querySelector(s)?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, isPrimary: true })), s);
    await pd(muestraSel('A', 'Naranja')); await pd(letraSel('A')); await sleep(100);
    const m7a = await leerMenu(q);
    await pd('.dj-page .section-title'); await sleep(150);
    const m7b = await leerMenu(q);
    await q.locator(letraSel('A')).click(); await sleep(150);
    const t7 = await q.locator('.dj-page .section-title').boundingBox();
    await q.mouse.click(t7.x + 10, t7.y + t7.height / 2); await sleep(150);
    const m7c = await leerMenu(q), v7 = await leerVista(q);
    ok(PM[6], m7a.A.menu && m7a.A.exp === 'true' && !m7b.A.menu && m7b.A.exp === 'false' && !m7c.A.menu && igual(v7, v5a),
      { dentro: m7a.A.menu, fueraSintetico: m7b.A.menu, fueraReal: m7c.A.menu, color: v7.A });
    // pm8: abierto con Enter (foco en Lima, la 4.a): Tab recorre en orden (Verde, ...) hasta «Predeterminado» sin cerrar; un Tab
    // mas saca el foco: se cierra y el foco NO vuelve a la letra. Shift+Tab desde la primera muestra lleva a la letra y cierra.
    await q.locator(letraSel('A')).focus(); await q.keyboard.press('Enter'); await sleep(150);
    const orden = [];
    for (let i = 0; i < 9; i++) { await q.keyboard.press('Tab'); await sleep(40); const mm = await leerMenu(q); orden.push(mm.A.menu ? mm.A.foco : null); }
    await q.keyboard.press('Tab'); await sleep(150);
    const m8a = await leerMenu(q);
    await q.locator(letraSel('A')).focus(); await q.keyboard.press('Enter'); await sleep(150);
    await q.locator('.dj-deck[data-lado="A"] .dj-colores .dj-colores-muestra').first().focus(); await q.keyboard.press('Shift+Tab'); await sleep(150);
    const m8b = await leerMenu(q), v8 = await leerVista(q);
    const ordenEsp = [...nombresCon('#ff6347', 'B').slice(4), 'Predeterminado'];
    ok(PM[7], JSON.stringify(orden) === JSON.stringify(ordenEsp) && !m8a.A.menu && m8a.A.exp === 'false' && m8a.A.foco !== 'letra' && m8a.foco !== null && m8a.foco !== 'BODY'
      && !m8b.A.menu && m8b.A.foco === 'letra' && igual(v8, v5a), { orden, tabFuera: { menu: m8a.A.menu, foco: m8a.foco }, shiftTab: { menu: m8b.A.menu, foco: m8b.A.foco } });
    // pm9: «Predeterminado». B elige Verde (libre: A es Lima); en A, «Predeterminado» (su Verde lo tiene B) anuncia y hace el
    // intercambio; en B (su Azul esta libre) vuelve solo B. Termina en los de fabrica.
    await q.locator(letraSel('B')).click(); await sleep(150);
    await q.locator(muestraSel('B', 'Verde')).click(); await sleep(150);
    const g9a = await guardadoEn(q);
    await q.locator(letraSel('A')).click(); await sleep(150);
    const f9a = (await leerMenu(q)).A.fab;
    await q.locator(fabricaSel('A')).click(); await sleep(150);
    const v9b = await leerVista(q), g9b = await guardadoEn(q);
    await q.locator(letraSel('B')).click(); await sleep(150);
    const f9c = (await leerMenu(q)).B.fab;
    await q.locator(fabricaSel('B')).click(); await sleep(150);
    const v9c = await leerVista(q), g9c = await guardadoEn(q), m9 = await leerMenu(q);
    ok(PM[8], g9a === '{"v":1,"A":"#a3e635","B":"#22c55e"}' && f9a?.n === 'Predeterminado, lo usa el deck B: se intercambian' && igual(v9b, esperadoAB('#22c55e', '#a3e635'))
      && g9b === '{"v":1,"A":"#22c55e","B":"#a3e635"}' && f9c?.n === 'Predeterminado' && igual(v9c, DEF) && g9c === '{"v":1,"A":"#22c55e","B":"#60a5fa"}' && m9.abiertos === 0,
    { g9a, f9a, v9b: v9b.A, g9b, f9c, g9c });
    // pm10: con A abierto, un clic en la letra de B abre B y cierra A; un click() programatico en la letra de A (sin
    // pointerdown ni cambio de foco) abre A y cierra B. Nunca hay dos menus.
    await q.locator(letraSel('A')).click(); await sleep(150);
    const n10a = await leerMenu(q);
    await q.locator(letraSel('B')).click(); await sleep(150);
    const n10b = await leerMenu(q);
    await q.evaluate((s) => document.querySelector(s)?.click(), letraSel('A')); await sleep(150);
    const n10c = await leerMenu(q);
    await q.keyboard.press('Escape'); await sleep(100);
    ok(PM[9], n10a.abiertos === 1 && n10a.A.menu && n10b.abiertos === 1 && n10b.B.menu && !n10b.A.menu && n10b.A.exp === 'false' && n10b.B.exp === 'true'
      && n10c.abiertos === 1 && n10c.A.menu && !n10c.B.menu && n10c.B.exp === 'false' && err.length === 0,
    { abiertos: [n10a.abiertos, n10b.abiertos, n10c.abiertos], b: [n10b.A.exp, n10b.B.exp], c: [n10c.A.exp, n10c.B.exp], errores: err.slice(0, 3) });
  } catch (e) { for (const k of PM) if (!(k in R)) ok(k, false, { lanzo: String(e?.message ?? e).split('\n')[0].slice(0, 200) }); }
  await cm?.close().catch(() => {});

  // pm11: el menu queda DENTRO de lo visible: a 1280x800 y con la cola abierta a 900x800 (los decks uno sobre otro, cabecera de 318 px),
  // el de A y el de B. Su caja: ~146 x 152, dentro del viewport, de .main-content (que scrollea: no lo recorta) y de su
  // deck (no tapa nada fuera de el); el centro de cada muestra y de «Predeterminado» es ELLA en elementFromPoint (nada la tapa).
  let c11 = null;
  try {
    const a = await abrir(BASE, '/dj?diag=1', { esperar: '.dj-mezcla' });
    c11 = a.ctx; const q = a.p, err = a.errores;
    await irDj(q);
    const caja11 = (l) => q.evaluate((l) => {
      const r = (e) => { const b = e.getBoundingClientRect(); return { x: +b.left.toFixed(1), y: +b.top.toFixed(1), r: +b.right.toFixed(1), b: +b.bottom.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) }; };
      const m = document.querySelector(`.dj-deck[data-lado="${l}"] .dj-colores`); if (!m) return null;
      const M = r(m), V = { x: 0, y: 0, r: innerWidth, b: innerHeight }, C = r(document.querySelector('.main-content')), D = r(document.querySelector(`.dj-deck[data-lado="${l}"]`));
      const dentro = (o, p) => o.x >= p.x - 0.5 && o.y >= p.y - 0.5 && o.r <= p.r + 0.5 && o.b <= p.b + 0.5;
      const tapadas = [...m.querySelectorAll('button')].filter((bt) => { const b = bt.getBoundingClientRect(); const e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !(e === bt || bt.contains(e)); }).length;
      const K = r(document.querySelector(`.dj-deck[data-lado="${l}"] .dj-deck-cabeza`));
      return { M, seccion: D, cabecera: K, viewport: dentro(M, V), main: dentro(M, C), deck: dentro(M, D), tapadas, botones: m.querySelectorAll('button').length };
    }, l);
    const res11 = {};
    const medir11 = async (k) => {
      for (const l of ['A', 'B']) {   // DJ-TREN-3: con la cola a 900 los decks van uno sobre otro y al B se llega scrolleando
        await q.evaluate((l) => document.querySelector(`.dj-deck[data-lado="${l}"]`).scrollIntoView({ block: 'nearest' }), l); await q.locator(letraSel(l)).click(); await sleep(150); res11[`${k}_${l}`] = await caja11(l); await q.keyboard.press('Escape'); await sleep(100); }
    };
    await medir11('1280');
    await q.setViewportSize({ width: 900, height: 800 }); await sleep(200);
    await q.evaluate(() => document.querySelector('.player-bar .queue-btn')?.click());
    await esperar(() => q.evaluate(() => !!document.querySelector('.layout > .queue-panel')), 2000); await sleep(300);
    const cab11 = await q.evaluate(() => Math.round(document.querySelector('.dj-deck[data-lado="A"] .dj-deck-cabeza').getBoundingClientRect().width));
    await medir11('cola900');
    const ok11 = (x) => !!x && x.viewport && x.main && x.deck && x.tapadas === 0 && x.botones === 13 && Math.abs(x.M.w - 146) <= 2 && Math.abs(x.M.h - 152) <= 4;
    ok('pm11_menu_dentro_de_lo_visible', Object.keys(res11).length === 4 && Object.values(res11).every(ok11) && cab11 === 318 && err.length === 0, { cabeceraCola900: cab11, ...res11 });
  } catch (e) { ok('pm11_menu_dentro_de_lo_visible', false, { lanzo: String(e?.message ?? e).split('\n')[0].slice(0, 200) }); }
  await c11?.close().catch(() => {});

  // pm12: lo de 3a-3 y 3a-3c-2 sigue igual: todos los pl* y pe* pasaron SIN tocarlos (la letra conserva su clase y su color
  // por estilo inline, que es lo que leen).
  {
    const previos = Object.entries(R).filter(([k]) => /^(pl|pe)\d/.test(k));
    const malos = previos.filter(([, v]) => !(typeof v === 'object' ? v.ok : v)).map(([k]) => k);
    ok('pm12_pl_y_pe_siguen_pasando', previos.length === 17 && malos.length === 0, { n: previos.length, malos });
  }

  // pm13: un almacen que LANZA (como pe6) no rompe el menu: abrir con clic, elegir Rojo tomate cambia los colores en la
  // sesion, el menu se cierra con el foco en la letra y no hay errores de pagina.
  let c13 = null;
  try {
    const a = await abrir(BASE, '/', { esperar: '.player-bar' });
    c13 = a.ctx; const q = a.p, err = a.errores;
    await c13.addInitScript(() => {
      const g = Storage.prototype.getItem, s = Storage.prototype.setItem, nuestra = (k) => String(k).startsWith('djrev:') || k === 'djCue';
      window.__lanzados = { leer: 0, escribir: 0 };
      Storage.prototype.getItem = function (k) { if (nuestra(k)) { window.__lanzados.leer++; throw new Error('almacen roto'); } return g.call(this, k); };
      Storage.prototype.setItem = function (k, v) { if (nuestra(k)) { window.__lanzados.escribir++; throw new Error('almacen roto'); } return s.call(this, k, v); };
    });
    await irDj(q);
    await q.locator(letraSel('A')).click(); await sleep(150);
    const abierto = (await leerMenu(q)).A.menu;
    await q.locator(muestraSel('A', 'Rojo tomate')).click(); await sleep(150);
    const v13 = await leerVista(q), m13 = await leerMenu(q), lanz = await q.evaluate(() => window.__lanzados);
    ok('pm13_almacen_que_lanza_no_rompe_el_menu', abierto && igual(v13, esperadoAB('#ff6347', '#60a5fa')) && !m13.A.menu && m13.A.foco === 'letra'
      && lanz.escribir > 0 && err.length === 0, { abierto, v13: v13.A, menu: m13.A.menu, foco: m13.A.foco, lanz, errores: err.slice(0, 3) });
  } catch (e) { ok('pm13_almacen_que_lanza_no_rompe_el_menu', false, { lanzo: String(e?.message ?? e).split('\n')[0].slice(0, 200) }); }
  await c13?.close().catch(() => {});
}

soloFiltrar(); const fails = Object.entries(R).filter(([, v]) => (typeof v === 'object' ? !v.ok : !v));
console.log(JSON.stringify(R, null, 1));
console.log('registro (fuera del conteo):', JSON.stringify(REG, null, 1));
console.log(`\ndj-func: ${Object.keys(R).length - fails.length}/${Object.keys(R).length}`);
// El runner sólo imprime el conteo. Con DJ_FUNC_SALIDA=<archivo> en el entorno (el runner lo hereda),
// el resultado completo (casos con su detalle y el registro) queda en ese archivo. Sin la variable, nada.
if (process.env.DJ_FUNC_SALIDA) writeFileSync(process.env.DJ_FUNC_SALIDA, JSON.stringify({ fallan: fails.map(([k]) => k), R, REG }, null, 1));
await browser.close();
process.exit(fails.length ? 1 : 0);

// Canales de la salida FALSOS (m0): el maxChannelCount del destination real es el de la tarjeta de la PC (6 el 2026-11-14,
// 2 el 2026-12-01), y con menos de 4 el motor rechaza '3-4': la suite dependía de qué salida tenía Windows. En el
// destination de los contextos de CUE (los creados con sinkId), maxChannelCount da 4, o { canales: n } en '__fdCfg' (vale
// desde la próxima navegación). channelCount acepta hasta ese número y, si no, lanza IndexSizeError (como el nativo); se
// recuerda el pedido y al nativo le llega sólo lo que la tarjeta admite. El master no se toca: el suyo es el nativo.
// Va al final (la declaración se eleva) para no mover las líneas que cita dj-lab. COPIADO en dj-falsos.mjs: se cambian juntos.
function simularCanales(c) { return c.addInitScript(() => {
  if (window.__canales || typeof AudioDestinationNode !== 'function') return;
  const POR_DEFECTO = 4;
  let cfg = {};
  try { cfg = JSON.parse(sessionStorage.getItem('__fdCfg') || '{}') || {}; } catch { cfg = {}; }
  const can = { max: Number.isInteger(cfg.canales) ? cfg.canales : POR_DEFECTO };
  window.__canales = can;
  const pedidos = new WeakMap();   // destination → el channelCount pedido
  const esCue = (d) => { const r = window.__ac, o = r?.opciones[r.lista.indexOf(d.context)]; return !!o && typeof o === 'object' && 'sinkId' in o; };
  const DN = AudioDestinationNode.prototype;
  const nMax = Object.getOwnPropertyDescriptor(DN, 'maxChannelCount');
  const nCuenta = Object.getOwnPropertyDescriptor(AudioNode.prototype, 'channelCount');
  Object.defineProperty(DN, 'maxChannelCount', { configurable: true, enumerable: nMax.enumerable, get() { return esCue(this) ? can.max : nMax.get.call(this); } });
  Object.defineProperty(DN, 'channelCount', {
    configurable: true, enumerable: nCuenta.enumerable,
    get() { return pedidos.get(this) ?? nCuenta.get.call(this); },
    set(v) {
      if (!esCue(this)) { nCuenta.set.call(this, v); return; }
      if (v > can.max) throw new DOMException('channelCount falso', 'IndexSizeError');
      nCuenta.set.call(this, Math.min(v, nMax.get.call(this) || v));
      pedidos.set(this, v);
    },
  });
}); }

// A1 (2026-12-21): los ganchos de mutar.mjs --solo y --cortar. Van al final (las declaraciones se elevan) para no mover
// las lineas que cita dj-lab. SIN las variables de entorno no hacen nada: corren los tres bloques y cuentan los 206.
//   DJ_SOLO=pm,pl1  corre solo los BLOQUES que tienen algun caso con esos prefijos y cuenta solo esos casos (y 'excepcion').
//                   Dentro de un bloque no se salta nada: el try principal encadena el estado de la pagina de una seccion
//                   a la otra, asi que pedir uno de sus casos corre los ~180. Lo que se ahorra es el bloque que no se pide.
//                   Un caso que lee el resultado de OTROS (pm12 lee los pl* y los pe*) va a REG.solo.noEvaluables si
//                   alguno de esos bloques no corrio, en vez de contar como falla.
//   DJ_CORTAR=1     en el primer caso CONTADO que falla imprime lo de siempre (hasta ese caso) y sale con 1: el resto no
//                   corre. Solo para mutar.mjs: una corrida cortada no sirve como regresion.
// FAMILIAS = las letras antes del numero del id. Si un bloque gana una familia nueva, sumarla aca: con DJ_SOLO, un caso
// cuya familia no esta en la lista de su bloque queda en REG.solo.sinBloque y mutar.mjs no sigue.
function soloCfg() {
  if (soloCfg.v) return soloCfg.v;
  const pref = (process.env.DJ_SOLO ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  soloCfg.v = {
    pref: pref.length ? pref : null, cortar: process.env.DJ_CORTAR === '1', corridos: [], actual: null, sinBloque: [], filtrado: false,
    bloques: { principal: ['p', 'd', 'f', 'm', 'x', 'cf', 'tp', 'pl', 'sp', 'r', 'k', 'kt', 'js', 'on', 'h', 'v', 'cd', 'cc', 'cs', 'ce', 'pc', 'ct', 'cr', 't', 'md', 'bu', 'bd', 'bp', 'sy'], ar: ['ar'], color: ['pe', 'pm'] },
    depende: { pm12_pl_y_pe_siguen_pasando: ['principal', 'color'] },
  };
  return soloCfg.v;
}
function soloFamilia(k) { return /^[a-z]+/.exec(k)?.[0] ?? ''; }
// Un prefijo toca una familia si la cubre ('p' cubre 'pm') o si empieza por ella y sigue un numero ('pm1' es de 'pm', no de 'p').
function soloBloque(nombre) {
  const c = soloCfg();
  const corre = !c.pref || c.pref.some((x) => c.bloques[nombre].some((f) => f.startsWith(x) || (x.startsWith(f) && (x.length === f.length || /\d/.test(x[f.length])))));
  if (corre) { c.corridos.push(nombre); c.actual = nombre; }
  return corre;
}
function soloCuenta(k) { const c = soloCfg(); return !c.pref || k === 'excepcion' || c.pref.some((x) => k.startsWith(x)); }
function soloNoEvaluable(k) { const c = soloCfg(), d = c.depende[k]; return !!(c.pref && d && d.some((b) => !c.corridos.includes(b))); }
function soloRegistro(k, v) {
  const c = soloCfg();
  if (!c.pref && !c.cortar) return;
  if (c.pref && c.actual && k !== 'excepcion' && !c.bloques[c.actual].includes(soloFamilia(k))) c.sinBloque.push(k);
  if (v || !c.cortar || c.cortado || !soloCuenta(k) || soloNoEvaluable(k)) return;
  c.cortado = k;
  soloFiltrar();
  const f = Object.entries(R).filter(([, x]) => (typeof x === 'object' ? !x.ok : !x)).map(([n]) => n);
  REG.cortado = k;
  console.log(JSON.stringify(R, null, 1));
  console.log('registro (fuera del conteo):', JSON.stringify(REG, null, 1));
  console.log(`\ndj-func: ${Object.keys(R).length - f.length}/${Object.keys(R).length}`);
  if (process.env.DJ_FUNC_SALIDA) writeFileSync(process.env.DJ_FUNC_SALIDA, JSON.stringify({ fallan: f, R, REG }, null, 1));
  process.exit(1);
}
function soloFiltrar() {
  const c = soloCfg();
  if (!c.pref || c.filtrado) return;
  c.filtrado = true;
  let fuera = 0;
  const noEvaluables = [];
  for (const k of Object.keys(R)) {
    if (!soloCuenta(k)) { fuera++; delete R[k]; } else if (soloNoEvaluable(k)) { noEvaluables.push(k); delete R[k]; }
  }
  REG.solo = { prefijos: c.pref, bloques: c.corridos, contados: Object.keys(R).length, fuera, noEvaluables, sinBloque: c.sinBloque };
}
