// MODO DJ · motor de audio (Web Audio). Sin React. Independiente del reproductor normal: no toca el
// <audio> de PlayerContext ni MediaSession.
//
// GRAFO (sub-paso c, la mezcla; con ratón y, desde el sub-paso d, con el DDJ-400 por midi.js; DJ-V2 1a T2: la tira
// de canal por deck):
//   deck A: fuente ─ [canal A] ─ volA ─ xfA ─┐
//                                            ├─ bus ─ master ─ destination
//   deck B: fuente ─ [canal B] ─ volB ─ xfB ─┘
//   · [canal] (cadena.js, armarCanal): trim ─ aislador de 3 bandas (LR4 250/2500) ─ filtro CFX ('lowpass' y
//     'highpass' fijos; al centro, lowpass en Nyquist y highpass en reposo a 2 Hz). Curvas de canal.js; tasa del contexto.
//   · volA/volB (GainNode): volumen del deck, ganancia = v² (gananciaVolumen de mezcla.js). Va DESPUÉS del canal.
//   · xfA/xfB (GainNode): crossfader de igual potencia (potenciaIgual: cos / sin).
//   · bus (GainNode, 1): suma los dos decks. El filtro de V1 sobre la mezcla ya no existe, y desde 1a T6 tampoco su
//     perilla única (fijarFiltro): el CFX se mueve canal por canal, con fijarFiltroCanal.
//   · MEDIDORES (DJ-TREN-3, medidor.js): una rama lateral a la salida de cada [canal] y otra del master. No suenan.
//   · master (GainNode, 1). SIN limitador ni compresor: dos pistas fuertes sumadas pueden pasar de 0 dBFS.
//
// LOS VALORES DE MEZCLA (fijarVolumen, fijarCrossfader, la tira de canal) viven en el motor, no en el
// contexto: antes del primer «Cargar» sólo se guardan, y se usan como valor inicial al crear los nodos.
// Con el contexto vivo, todo cambio va con setTargetAtTime(valor, currentTime, TAU): una rampa
// exponencial corta en vez de un salto (un salto de ganancia o de frecuencia se oye como clic o
// «zipper»). Después de crear un nodo NUNCA se escribe .value. Los nodos de mezcla no se recrean con
// play, seek ni al cargar otra pista (cada fuente nueva se conecta al vol de su deck), así que los
// valores siguen.
//
// EL AudioContext:
//   · Se crea PEREZOSO, en asegurarContexto(), que DjPage llama dentro del clic de «Cargar» (gesto del
//     usuario: sin gesto Chrome lo deja 'suspended'). Crear el motor NO crea el contexto: por eso el
//     doble montaje de StrictMode (crear → cerrar → crear) no abre ninguno.
//   · UNO SOLO en toda la página: si al crear uno hay otro motor con su contexto abierto, primero se
//     cierra ése (duenoActual). DjPage además cierra el suyo al desmontarse (cerrar()).
//   · Opciones: sampleRate (por defecto TASA_DJ = 44 100, ver abajo; se puede pedir otra) y
//     latencyHint 'interactive'.
//
// UN DECK: un AudioBufferSourceNode es de UN SOLO USO (start() una vez), así que cada play y cada seek
// sonando crean uno nuevo; pausar es pararlo y recordar dónde iba.
// posicion() = context.currentTime − (momento en que «empezó» la posición 0), recortada a [0, duración].
// Es la posición en el GRAFO; lo que se OYE va atrasado en context.outputLatency (no se descuenta).
// EMPUJAR (DJ-TREN-1, el plato y el jog): empujar(v) cambia playbackRate un instante y vuelve solo a 1 (empuje.js). Mientras
// dura, la posición es la integral de esa rampa; al terminar, `cero` queda corrido y vuelve a valer la cuenta de siempre.
// Girar no recrea la fuente, y el cue a audífonos recibe la misma rampa en su reloj. RELEVO: un empujón deja a la fuente
// leyendo ENTRE dos muestras y desde ahí el navegador interpola (medido en Chromium: hasta −4,4 dB a 16 kHz, −1,7 a 10 kHz).
// Por eso, ESPERA_RELEVO_MS después del último giro, otra fuente toma su lugar en una muestra entera, en el mismo instante en
// que la vieja se para; y la del cue se vuelve a alinear.
// TONO (7g, tono.js): con el encendido, la fuente pasa por un nodo que le devuelve la nota y la atrasa 120 ms. Se la alimenta esos 120 ms antes
// (`atraso`): todo lo de la fuente (cero, inicio, emp) va en SU reloj y la posicion es siempre la que se oye. Play y seek arrancan directo, sin
// esperar, y el relevo la pasa al nodo unos 170 ms despues.
// BUCLE (DJ-TREN-3, bucle.js): la fuente repite sola (loop, loopStart y loopEnd) y la posición sigue contándose lineal; se envuelve
// al leerla. Esos tres valores se ponen SÓLO en una fuente que todavía no arrancó: sonando, entrar, salir o acortarlo es un RELEVO
// (30 ms después, en una muestra entera), porque el navegador, si se le cambian en vivo, vuelve a la entrada sin guardar el resto.
//
// CUE A AUDÍFONOS (sub-paso e2). Un SEGUNDO AudioContext, sólo para los audífonos; el master no cambia
// (sigue en la salida predeterminada y NUNCA se le llama setSinkId):
//   deck A: fuenteCueA ─ [canal A del cue] ─ cueA (Gain 0|1) ─┐
//                                                              ├─ cueVol (Gain v², volumenCue) ─ destination (audífonos)
//   deck B: fuenteCueB ─ [canal B del cue] ─ cueB (Gain 0|1) ─┘
//   · PRE-fader: el cue no pasa por vol, xf ni bus, y no se conecta a ningún nodo del master.
//     fuenteCue.buffer es el MISMO AudioBuffer del deck (decodificado una vez, con el master).
//   · [canal del cue] (DJ-V2 1a T3): la MISMA cadena del master (armarCanal: trim, aislador, CFX), armada en el
//     contexto de cue con SU tasa (cue.ctx.sampleRate, que puede no ser la del master). Un solo estado (mezcla.canal):
//     los setters de la tira llevan con rampa el canal del master y el del cue (también con el cue apagado, si sus
//     nodos existen); el canal del cue nace con los valores del estado al crear los nodos. El retardo de fase del
//     aislador es el mismo en los dos caminos: planCue, K y el desfase no se compensan.
//   · PEREZOSO: se crea al activar el primer cue (fijarCue, dentro de un clic) con sinkId { type: 'none' }
//     (no abre ningún dispositivo), después setSinkId(id) y se espera 'running' (tope ESPERA_CUE_MS).
//     Desde e3a también al ELEGIR la salida con fijarSalidaCue(id, nombre, { abrir: true }) (el «Usar» de
//     la página, otro clic): se abre sin activar ningún cue y queda abierto y en silencio (cueA/cueB en 0).
//     Desde e4a también con abrirSalidaCue() (el primer «Cargar» de la página) cuando la salida quedó elegida sin
//     contexto (restaurada de localStorage, o la que volvió con el mismo id).
//     Recién entonces se crean los nodos. Si setSinkId falla, el contexto queda en 'none' (mudo) y se
//     cierra: nunca suena por la salida predeterminada, que es la del master. (Un contexto creado SIN
//     sinkId que falla setSinkId se queda en la predeterminada: medido en Chromium, ver cue.js.)
//   · SINCRONÍA: cada fuente de cue se crea con planCue (cue.js) en play y seek (también los del CUE de
//     transporte), al encender los audífonos de un lado, al cambiar el desfase o la salida y cuando el contexto de cue vuelve a 'running'. NUNCA en
//     continuo (recrear la fuente se oye). Deck en pausa o terminado → sin fuente de cue.
//   · FALLOS (setSinkId que rechaza, no llega a 'running', 'error', sinkchange que no se pidió, 'closed'
//     inesperado): el cue se apaga, su contexto se cierra, estado 'error' con un aviso (textoAviso) y el
//     master no se toca. El motor nunca lanza.
//   · Lo cierra cerrar(), junto con el master; duenoActual no cambia (cerrar un motor cierra los dos).
//   · CANALES (sub-paso e2c; opt-in con fijarSalidaCue(id, nombre, { canales })). '1-2' (por defecto):
//     cueVol ─ destination, sin tocar el destination. '3-4' (el jack de audífonos de la DDJ-400):
//       cueVol ─ adaptador (Gain, 2 canales 'explicit' 'speakers') ─ ChannelSplitter(2) ─┬─ 0 → entrada 2 ─ ChannelMerger(4) ─ destination
//                                                                                        └─ 1 → entrada 3 ─┘   (entradas 0 y 1 sin conectar = silencio)
//     destination.channelCount = 4 y channelInterpretation = 'discrete' se ponen con el contexto ya en
//     'running', después de setSinkId y ANTES de conectar nada al destination; con maxChannelCount < 4 →
//     fallo 'sin-canales-3-4'. El adaptador NO es opcional: el splitter es 'discrete' y fijo, así que una
//     pista mono le llegaría sólo al canal 0 (un oído); 'speakers' la copia a los dos (medido en Chromium
//     con un OfflineAudioContext). La etapa está DESPUÉS de cueA/cueB, donde se conectan las fuentes: no
//     cambia K, planCue ni cuándo se resincroniza. Cambiar `canales` en la misma salida rearma sólo esta
//     etapa (sin setSinkId, sin contexto nuevo, sin resincronizar); antes de un setSinkId a otra salida la
//     etapa '3-4' se desmonta y el destination vuelve a 2 canales 'speakers'.

import { potenciaIgual, gananciaVolumen } from './mezcla.js';
import { armarCanal, objetivosCanal, Q_CFX, BANDAS, CANAL_INICIAL } from './cadena.js';
import { tasaTempo, RANGOS_TEMPO, TEMPO_INICIAL } from './tempo.js';
import { bloquesRestantes, enEmpuje, finEmpuje, programarEmpuje, GUARDA_EMPUJE } from './empuje.js';
import { armarMedidor } from './medidor.js';
import { armarPuntoEfecto } from './efectos.js';
import { crearGrabadora } from './grabacion.js';
import { crearSampler } from './sampler.js';
import { MARGEN_S, cortarVentana, ponerAguja } from './aguja.js';
import { CRUCE_S, ponerTono } from './tono.js';
import { BUCLE_MIN_S, adentro, darVuelta, enMuestra, envolver, envolverMuestra, gira } from './bucle.js';
import { VOLUMEN_CUE_INICIAL, volumenCue, recortarDesfase, offsetRelojes, planCue, textoAviso, validarCanales } from './cue.js';

// TASA DEL CONTEXTO DEL MODO DJ: 44 100 Hz, no la nativa de la salida. decodeAudioData remuestrea a la
// tasa del contexto, así que ésta decide cuánto tarda decodificar y cuánto ocupa cada deck.
// Medido en Edge 157 con el prototipo DJ (ronda 4, fuera del repo), frente al contexto a 96 kHz nativo
// de la máquina de desarrollo:
//   · decodificar es ≈ 3 veces más rápido y ocupa 2,18 veces menos memoria (96 000 / 44 100 = 2,18);
//   · la latencia que REPORTA el navegador es idéntica a 44 100, 48 000 y 96 000 (10 ms base, 42 ms
//     de salida; es lo que dice el navegador, no una medición física);
//   · los latencyHint numéricos (0, 3, 5, 10 ms) no cambian nada, así que latencyHint sigue en
//     'interactive'.
export const TASA_DJ = 44100;

// Constante de tiempo de las rampas de mezcla (s): en 5·TAU = 50 ms el parámetro recorre el 99,3 % del
// salto. Es la del prototipo (sección 5, «sin zipper»).
export const TAU = 0.01;
// Q de los dos biquad del filtro, la del prototipo (desde 1a T2, los del CFX de cada canal: Q_CFX de cadena.js). En
// 'lowpass'/'highpass' la Q de BiquadFilterNode es una resonancia en dB en el corte, no la Q clásica.
export const Q_FILTRO = Q_CFX;
// Valores de mezcla de un motor nuevo: volumen al máximo, crossfader al centro y cada canal al centro.
export const MEZCLA_INICIAL = Object.freeze({ volumen: Object.freeze({ A: 1, B: 1 }), crossfader: 0.5, canal: Object.freeze({ A: CANAL_INICIAL, B: CANAL_INICIAL }) });
// Cue: cada fuente de cue arranca GUARDA_CUE s después de programarla (así el instante no queda en el
// pasado del reloj del cue), y el contexto de cue tiene ESPERA_CUE_MS para volver a 'running' después
// de setSinkId (en Chromium pasa ~5 ms por 'suspended'); si no vuelve, es un error.
export const GUARDA_CUE = 0.025;
export const ESPERA_CUE_MS = 2000;
// El relevo tras un empujón: espera más de lo que dura uno entero (finEmpuje: 0,25 s) y se programa GUARDA_RELEVO s adelante.
export const ESPERA_RELEVO_MS = 400;
const GUARDA_RELEVO = 0.03;

let duenoActual = null;   // el motor que tiene un AudioContext abierto ahora (a lo sumo uno)

const recortar = (x, min, max) => (x < min ? min : x > max ? max : x);
const finito = (v) => typeof v === 'number' && Number.isFinite(v);

// `alFuente(evento)`: el cue se entera cuando el deck arranca una fuente ('arranco': play, seek sonando)
// y cuando la suelta o termina ('solto': pausa, seek, cargar, descargar, fin), o con un empujón o un cambio de tempo
// ('empuje', con { v, base, bloques } de programarEmpuje) y su relevo ('relevo'). No cambia nada del master.
function crearDeck(avisar, alFuente = () => {}, alFallarTono = () => {}) {
  const avisarCue = (evento, dato) => { try { alFuente(evento, dato); } catch { /* el cue nunca frena al master */ } };
  let ctx = null;
  let entrada = null;   // la entrada del canal del deck (el trim, 1a T2): cada fuente nueva se conecta acá
  let buffer = null;
  let meta = null;
  let fuente = null;
  let sonando = false;
  let parado = 0;    // posición mientras NO suena (s)
  let cero = 0;      // context.currentTime que corresponde a la posición 0 mientras suena (a la velocidad `tasa`)
  let tasa = 1;      // la velocidad del deck: 1 + el tempo (DJ-TREN-2). Es del deck, no de la pista: cargar otra la conserva
  let emp = null;    // el empujón o el cambio de tempo en curso ({ t0, dur, p0, r0, v, base } de empuje.js) o null
  let inicio = 0;    // el instante en que arranca la fuente (0 = ya)
  const viejas = new Map();   // las fuentes relevadas, hasta que se paran → { hasta, alNodo } (dos saltos muy seguidos dejan dos)
  let relevo = 0;    // el temporizador del relevo
  let bucle = null;  // { a, b, activo } de bucle.js o null. Es de la pista: cargar otra o descargar lo borra
  let aguja = null;  // la del scratch (aguja.js), mientras hay contexto
  let rasco = null;  // { n, t, pos, vel, ventana: [ini, fin], suelta } mientras se rasca: lo ultimo que dijo la aguja (s y s/s, reloj de ctx)
  let turno = 0;
  let callaEn = 0;   // hasta cuando (cuadro) suena la aguja de un rasco ya relevado
  let tono = false;  // TONO encendido. Es del deck, como el tempo
  let tn = null;     // su nodo (tono.js), desde la primera vez que se enciende
  let atraso = 0;    // cuanto despues de salir de la fuente se oye: la latencia del nodo, o 0 si va directo

  const conTono = () => tono && !!tn?.lista();
  // Desde `t` ese camino es de otra: las viejas que iban a seguir por ahi (esperando un cruce que ya no va) se paran en esa muestra.
  function cortarViejas(alNodo, t) { for (const [v, d] of viejas) if (d.alNodo === alNodo && d.hasta > t) { d.hasta = t; try { v.stop(t); } catch { /* ya parada */ } } }
  // Que se oiga el camino directo ya. Calla tambien la cola que le queda al nodo.
  function alSeco(t = ctx.currentTime) { if (atraso) tn.cambiar(false, t); atraso = 0; }
  // Un relevo dentro de poco, si lo que suena no va por donde tiene que ir.
  function pedirTono(ms = 20) {
    clearTimeout(relevo);
    relevo = setTimeout(() => { if (fuente && conTono() !== atraso > 0 && !relevar() && ctx && ctx.state !== 'running') pedirTono(200); }, ms);
  }
  function crearTono() {
    tn = ponerTono(ctx, entrada, () => {
      if (fuente) { fuente.disconnect(); fuente.connect(tn.seco); }
      pedirTono(0);
    });
    const este = tn;
    este.cargado.then((bien) => { if (!bien && tn === este) { tn = null; tono = false; este.soltar(); alFallarTono(); } });
  }

  // La posición sin recortar en el instante t, mientras suena. Un empujón que ya terminó se pasa a `cero` y se olvida.
  function posicionEn(cuando) {
    const t = cuando - atraso;
    if (!emp) return (t - cero) * tasa;
    const { pos } = enEmpuje(emp, t, TAU);
    if (t >= finEmpuje(emp, TAU)) { cero = t - pos / tasa; emp = null; }
    return pos;
  }

  // ── Scratch (7f). Mientras se rasca no hay fuente: suena la aguja, y `sonando` dice si la pista sigue al soltar. Lo que mueva la pista
  // (un pad, seek, un bucle, cargar, descargar) pasa por soltarFuente y corta el rasco ahi. Los audifonos llevan los mismos mensajes.
  function aLaAguja(m, transferir) { avisarCue('aguja', m); aguja.decir(m, transferir); }
  function mandarVentana(m, pos) {
    const ventana = cortarVentana(buffer, pos);
    rasco.ventana = [ventana.ini, ventana.fin];
    aLaAguja({ ...m, ventana }, [ventana.L.buffer, ventana.R.buffer]);
  }
  function dejarDeRascar(cuadro, suave) { aLaAguja({ que: 'callar', cuadro, suave }); rasco = null; callaEn = cuadro; }
  // Respuesta de la aguja. `lista`: va pareja desde ese cuadro; la fuente del deck la releva en una muestra exacta.
  function oirAguja(m) {
    if (!rasco || m.n !== rasco.n || !buffer || !ctx) return;
    const fs = ctx.sampleRate;
    Object.assign(rasco, { t: m.cuadro / fs, pos: m.pos / fs, vel: m.vel });
    const [ini, fin] = rasco.ventana, borde = MARGEN_S * fs;
    if ((ini > 0 && m.pos - ini < borde) || (fin < buffer.length && fin - m.pos < borde)) mandarVentana({ que: 'ventana' }, m.pos);
    if (!m.lista || !rasco.suelta) return;
    const meta = sonando ? tasa : 0;
    if (m.vel !== meta && m.pos < buffer.length) { aLaAguja({ que: 'soltar', vel: meta }); return; }   // cambio el tempo, o se puso o quito la pausa
    const t = Math.ceil((ctx.currentTime + GUARDA_RELEVO) * fs) / fs, p = rasco.pos + (t - rasco.t) * m.vel;
    if (!sonando || (p >= buffer.duration && !gira(bucle))) { dejarDeRascar(0, true); parado = envolverMuestra(recortar(p, 0, buffer.duration), sonando ? null : bucle, fs); sonando = false; avisar(); return; }
    const desde = envolverMuestra(enMuestra(p, fs), bucle, fs), f = nuevaFuente();
    try { f.start(t, desde); } catch { return; }
    fuente = f; inicio = t; emp = null; cero = t - desde / tasa;
    dejarDeRascar(Math.round(t * fs), false);
    if (conTono()) pedirTono();
    avisarCue('arranco'); avisar();
  }

  function soltarFuente() {
    clearTimeout(relevo);
    if (rasco || (ctx && callaEn > ctx.currentTime * ctx.sampleRate)) dejarDeRascar(0, true);
    for (const v of viejas.keys()) { v.onended = null; try { v.stop(); } catch { /* ya parada */ } v.disconnect(); }
    viejas.clear();
    if (!fuente) return;
    const f = fuente;
    fuente = null;
    emp = null;
    f.onended = null;
    try { f.stop(); } catch { /* ya parada */ }
    f.disconnect();
    alSeco();
    avisarCue('solto');
  }

  function nuevaFuente(b = bucle, alNodo = false) {
    const f = ctx.createBufferSource();
    f.buffer = buffer;
    if (gira(b)) { f.loop = true; f.loopStart = b.a; f.loopEnd = b.b; }
    if (tasa !== 1) f.playbackRate.value = tasa;   // el valor INICIAL de un nodo que todavía no suena; después, sólo rampas
    f.connect(alNodo ? tn.entrada : tn?.lista() ? tn.seco : entrada);
    // Llega al final: queda parado AL FINAL (play de nuevo arranca desde 0, ver play()).
    f.onended = () => {
      if (fuente !== f) return;
      fuente = null;
      emp = null;
      sonando = false;
      parado = buffer ? buffer.duration : 0;
      avisarCue('solto');
      avisar();
    };
    return f;
  }

  // En una muestra ENTERA: con el arranque entre dos, el navegador interpola toda la pista y pierde agudos (como el relevo).
  function arrancar(pedido) {
    const desde = Math.round(pedido * ctx.sampleRate) / ctx.sampleRate;
    alSeco();   // si la anterior llego sola al final, el nodo quedo puesto
    const f = nuevaFuente();
    f.start(0, desde);
    fuente = f;
    inicio = 0;
    cero = ctx.currentTime - desde / tasa;
    sonando = true;
    if (conTono()) pedirTono();
    avisarCue('arranco');
  }

  // Ver RELEVO en la cabecera. Cerca del final no vale la pena: la fuente termina sola. `nuevo` = el bucle que rige desde ahí: si es
  // el mismo, la cuenta lineal sigue; si cambia, sigue desde donde está sonando. true si se hizo.
  // `mover` (SYNC y los saltos): (posición, instante) → la posición desde la que sigue; con un bucle nuevo, ya medida en él.
  function relevar(nuevo = bucle, mover = null) {
    clearTimeout(relevo);
    if (!fuente || !sonando || !ctx || ctx.state !== 'running') return false;
    const fs = ctx.sampleRate;
    const alNodo = conTono(), cambia = alNodo !== atraso > 0, antes = alNodo ? tn.latencia : 0;
    const t = Math.ceil((ctx.currentTime + GUARDA_RELEVO + antes) * fs) / fs, sale = Math.round((t - antes) * fs) / fs;   // cuando se oye y cuando arranca la fuente
    const lineal = enMuestra(mover ? mover(envolver(posicionEn(t), bucle), t) : posicionEn(t), fs), base = nuevo === bucle || mover ? lineal : envolverMuestra(lineal, bucle, fs);
    const desde = envolverMuestra(base, nuevo, fs);
    if (desde >= buffer.duration - 0.05 && !gira(nuevo)) return false;
    const v = fuente, f = nuevaFuente(nuevo, alNodo), hasta = cambia ? t + CRUCE_S : sale;
    try {
      f.start(sale, desde);
      v.onended = () => { viejas.delete(v); v.disconnect(); };
      v.stop(hasta);
    } catch { return false; }   // contexto cerrándose
    cortarViejas(alNodo, sale);
    viejas.set(v, { hasta, alNodo: atraso > 0 });
    if (cambia) tn.cambiar(alNodo, t);
    if (alNodo) tn.fijar(tasa);
    fuente = f;
    inicio = sale;
    bucle = nuevo;
    cero = sale - base / tasa;
    atraso = antes;
    emp = null;
    avisarCue('relevo');
    return true;
  }

  // Lo mismo sin relevo: a `p` con ese bucle, ya. No es seek: una posición antes de la entrada no lo apaga (se entra desde ahí).
  function ponerEn(p, nuevo) {
    const s = envolverMuestra(recortar(p, 0, buffer.duration), nuevo, buffer.sampleRate);
    bucle = nuevo;
    soltarFuente();
    if (sonando) arrancar(s); else parado = s;
    avisar();
    return true;
  }
  // Cambia el bucle. Sonando, con un relevo; si no se puede (contexto suspendido, o al filo del final), con otra fuente ya mismo.
  function ponerBucle(nuevo) {
    if (sonando && !relevar(nuevo)) return ponerEn(deck.posicion(), nuevo);
    bucle = nuevo;
    if (rasco) return ponerEn(deck.posicion(), nuevo);
    if (!sonando && gira(nuevo)) parado = envolverMuestra(parado, nuevo, buffer.sampleRate);
    avisar();
    return true;
  }

  // Lleva la velocidad a la base con una rampa, pasando antes por `v` durante `bloques` (el empujón; 0 = directo, el tempo). La
  // tasa de antes se lee acá, con la base vieja. Después, el relevo. false = contexto cerrándose.
  function cambiarVelocidad(v, base, bloques) {
    let r;
    try { r = programarEmpuje(fuente.playbackRate, Math.max(ctx.currentTime + GUARDA_EMPUJE, inicio), v, TAU, ctx.sampleRate, base, bloques); } catch { return false; }
    const antes = emp ? enEmpuje(emp, r.t0, TAU) : { pos: (r.t0 - cero) * tasa, tasa };
    emp = { ...r, p0: antes.pos, r0: antes.tasa, v, base };
    tasa = base;
    clearTimeout(relevo);
    relevo = setTimeout(relevar, ESPERA_RELEVO_MS);
    avisarCue('empuje', { v, base, bloques });
    return true;
  }

  const deck = {
    _conectar(c, nodoEntrada) {
      ctx = c;
      entrada = nodoEntrada;
      aguja = ponerAguja(c, nodoEntrada, oirAguja);
      if (tono) crearTono();
    },
    _soltar() { soltarFuente(); aguja?.soltar(); aguja = null; tn?.soltar(); tn = null; sonando = false; buffer = null; bucle = null; meta = null; parado = 0; ctx = null; entrada = null; },
    // Para el cue: el buffer (el MISMO que suena en el master), si suena y su `cero` (el currentTime DEL
    // MASTER que corresponde a la posición 0 mientras suena). Con un empujón en curso, el `cero` que queda AL TERMINAR: una
    // fuente de cue creada en ese momento nace a la velocidad del deck y coincide cuando el empujón acaba. Si se sigue girando
    // queda corrida unos ms hasta el relevo, que la vuelve a alinear. `cero` es el de lo que se OYE; `tono`: va por el nodo de TONO.
    _reloj() {
      if (rasco) return { buffer, sonando: false, cero, tasa, bucle };
      if (!emp) return { buffer, sonando, cero: cero + atraso, tasa, bucle, tono: atraso > 0 };
      const fin = finEmpuje(emp, TAU);
      return { buffer, sonando, cero: fin - enEmpuje(emp, fin, TAU).pos / tasa + atraso, tasa, bucle, tono: atraso > 0 };
    },

    // Reemplaza lo cargado (lo que sonaba se para). `meta`: lo que la página quiera guardar (pista, registro).
    cargarBuffer(b, m = null) {
      soltarFuente();
      sonando = false;
      buffer = b;
      bucle = null;
      meta = m;
      parado = 0;
      avisar();
    },
    play() {
      if (!buffer || !ctx || sonando || ctx.state === 'closed') return false;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (rasco) { sonando = true; if (rasco.suelta) aLaAguja({ que: 'soltar', vel: tasa }); avisar(); return true; }
      arrancar(parado >= buffer.duration ? 0 : parado);
      avisar();
      return true;
    },
    pausa() {
      if (!sonando) return;
      if (rasco) { sonando = false; if (rasco.suelta) aLaAguja({ que: 'soltar', vel: 0 }); avisar(); return; }
      parado = deck.posicion();
      soltarFuente();
      sonando = false;
      avisar();
    },
    // Mueve la posición; si sonaba sigue sonando desde ahí. Más allá del final = parado al final. Fuera del bucle, lo apaga (queda
    // marcado: alternarBucle vuelve a entrar).
    seek(segundos) {
      if (!buffer) return;
      const t = recortar(Number(segundos) || 0, 0, buffer.duration);
      if (gira(bucle) && !adentro(enMuestra(t, buffer.sampleRate), bucle)) bucle = { ...bucle, activo: false };
      soltarFuente();
      if (sonando) {
        if (t >= buffer.duration) { sonando = false; parado = buffer.duration; }
        else arrancar(t);
      } else {
        parado = t;
      }
      avisar();
    },
    // Vuelve a 0 sin cambiar si suena o no (como seek(0)).
    alInicio() { deck.seek(0); },
    posicion() {
      if (!buffer) return 0;
      if (rasco && ctx) return recortar(rasco.pos + (ctx.currentTime - rasco.t) * rasco.vel, 0, buffer.duration);
      if (!sonando || !ctx) return parado;
      return recortar(envolver(posicionEn(ctx.currentTime), bucle), 0, buffer.duration);
    },
    // Lo que usa el jog en pausa: como seek, pero en un bucle da la vuelta en vez de apagarlo.
    buscar(segundos) { deck.seek(gira(bucle) ? darVuelta(segundos, bucle) : segundos); },
    // ── Bucle manual (DJ-TREN-3). false = no se podía y no cambió nada.
    bucle() { return bucle; },
    // IN: la entrada, acá. Descarta el bucle anterior (si estaba girando, sale).
    marcarEntrada() {
      if (!buffer) return false;
      return ponerBucle({ a: enMuestra(deck.posicion(), buffer.sampleRate), b: null, activo: false });
    },
    // OUT: la salida, acá, y a repetir. Con el bucle girando, lo acorta.
    marcarSalida() {
      if (!buffer || !bucle) return false;
      const b = enMuestra(deck.posicion(), buffer.sampleRate);
      if (b - bucle.a < BUCLE_MIN_S) return false;
      return ponerBucle({ a: bucle.a, b, activo: true });
    },
    // Un bucle ya medido (7a, tiempos.js), a girar. Sigue sonando desde donde está; pasada la salida, da la vuelta.
    fijarBucle(a, b) {
      if (!buffer || !finito(a) || !finito(b)) return false;
      const fs = buffer.sampleRate, x = enMuestra(a, fs), y = enMuestra(b, fs);
      return x >= 0 && y <= buffer.duration && y - x >= BUCLE_MIN_S && ponerBucle({ a: x, b: y, activo: true });
    },
    // Salta `ds` segundos sin parar, en una muestra exacta (en pausa, sólo mueve). Girando, el bucle se muda con el salto. Antes del
    // comienzo = al comienzo. false = no cabe (ni él ni su bucle) y no cambió nada.
    saltar(ds) {
      if (!buffer || !finito(ds)) return false;
      const fs = buffer.sampleRate, d = enMuestra(ds, fs), va = gira(bucle), a = va ? enMuestra(bucle.a + d, fs) : 0;
      const nuevo = va ? { a: Math.max(0, a), b: enMuestra(Math.max(0, a) + bucle.b - bucle.a, fs), activo: true } : bucle;   // el redondeo puede pasarse del 0 por una muestra
      if (va ? a < -1.5 / fs || nuevo.b > buffer.duration : deck.posicion() + d >= buffer.duration - 0.1) return false;
      if (sonando && relevar(nuevo, (pos) => Math.max(0, pos + d))) { avisar(); return true; }
      return ponerEn(deck.posicion() + d, nuevo);
    },
    // RELOOP: girando, sale y la pista sigue de largo; si no, salta a la entrada y repite. No cambia si suena o no.
    alternarBucle() {
      if (!buffer || !bucle || bucle.b === null) return false;
      if (gira(bucle)) return ponerBucle({ ...bucle, activo: false });
      bucle = { ...bucle, activo: true };
      deck.seek(bucle.a);
      return true;
    },
    // SYNC (rebanada 6, 6c): sigue sonando desde otra posición, sin parar, en una muestra exacta: `mover` recibe la que tendría en ese
    // instante. false = no suena, el contexto está suspendido o cae al filo del final.
    _mover(mover) { return relevar(bucle, mover); },
    // La de otro instante; con un empujón en curso, la de cuando termine (como _reloj): si no, los golpes quedarían corridos.
    _posicionEn(t) { return envolver((t - deck._reloj().cero) * tasa, bucle); },
    // Suma `v` a la velocidad del deck, tempo incluido (0,05 = 5 % más rápido; negativo, más lento; a lo sumo ±50 %) durante EMPUJE_S y vuelve sola
    // a la normal. Llamarlo otra vez antes de que termine lo renueva. Sólo sonando: si no, false y no cambia nada.
    empujar(v) {
      if (!fuente || !sonando || !ctx || !finito(v)) return false;
      return cambiarVelocidad(tasa + recortar(v, -0.5, 0.5), tasa, undefined);
    },
    // SCRATCH: la mano toma el plato. Suene o no la pista. false = no se puede (sin pista, contexto suspendido, la aguja aun no carga): que
    // el que llama empuje, como siempre.
    rascar() {
      if (!buffer || !ctx || ctx.state !== 'running' || !aguja?.lista()) return false;
      if (rasco) { rasco.suelta = false; aLaAguja({ que: 'agarrar' }); return true; }
      const fs = ctx.sampleRate, cuadro = Math.ceil((ctx.currentTime + GUARDA_RELEVO) * fs), t = cuadro / fs, v = fuente;
      const pos = v ? envolver(posicionEn(t), bucle) : parado, vel = v ? (emp ? enEmpuje(emp, t - atraso, TAU).tasa : tasa) : 0, suave = atraso > 0;   // del nodo de TONO no se sale en una muestra exacta: la aguja entra en 3 ms
      if (v && pos >= buffer.duration) return false;
      clearTimeout(relevo);
      rasco = { n: ++turno, t, pos, vel, ventana: null, suelta: false };
      mandarVentana({ que: 'tomar', n: turno, cuadro, pos: pos * fs, vel, fin: buffer.length, suave }, pos * fs);
      if (v) {
        v.onended = () => { viejas.delete(v); v.disconnect(); };
        try { v.stop(t); } catch { /* contexto cerrandose */ }
        viejas.set(v, { hasta: t, alNodo: suave }); fuente = null; emp = null;
        avisarCue('solto');
      }
      cortarViejas(false, t);
      alSeco(t);   // tambien sin fuente: si la pista llego sola al final por el nodo, sigue puesto
      return true;
    },
    // `ds` segundos de pista, con signo. false = no se esta rascando.
    mover(ds) {
      if (!rasco || !finito(ds)) return false;
      aLaAguja({ que: 'mover', d: ds * ctx.sampleRate });
      return true;
    },
    // La mano suelta: la pista vuelve a su velocidad y sigue desde ahi; en pausa, se queda ahi.
    soltarPlato() {
      if (!rasco || rasco.suelta) return false;
      rasco.suelta = true;
      aLaAguja({ que: 'soltar', vel: sonando ? tasa : 0 });
      return true;
    },
    rascando() { return !!rasco; },
    // La velocidad base del deck (tempo.js). Sonando va con rampa; en pausa sólo se guarda y la usa la próxima fuente.
    _fijarTasa(t) {
      if (t === tasa) return;
      // Un empujón a medias sigue, sumado a la velocidad nueva, los bloques que le faltaban.
      const n = ctx ? bloquesRestantes(emp, ctx.currentTime + GUARDA_EMPUJE, ctx.sampleRate) : 0;
      if (!fuente || !sonando || !ctx || !cambiarVelocidad(n ? t + emp.v - emp.base : t, t, n)) tasa = t;
      else if (atraso) tn.fijar(t, atraso / 2);
    },
    // TONO: promesa de false si se pidio y no se pudo cargar (queda apagado).
    async _fijarTono(on) {
      tono = on;
      if (!ctx) return true;
      if (on && !tn) crearTono();
      else pedirTono(0);
      return !on || tn.cargado;
    },
    _tono() { return tono; },
    // Libera el buffer (y la memoria decodificada, cuando el GC lo recoja).
    descargar() {
      soltarFuente();
      sonando = false;
      buffer = null;
      bucle = null;
      meta = null;
      parado = 0;
      avisar();
    },
    estado() {
      return { cargado: !!buffer, sonando, duracion: buffer ? buffer.duration : 0, meta };
    },
  };
  return deck;
}

// `sampleRate`: TASA_DJ si no se pasa. Para volver a la nativa de la salida, pasar null o 0 (el
// AudioContext se crea sin sampleRate). `esperaCueMs`: el tope para que el contexto de cue vuelva a
// 'running' después de setSinkId (ESPERA_CUE_MS; las pruebas lo bajan).
export function crearMotor({ sampleRate = TASA_DJ, latencyHint = 'interactive', esperaCueMs = ESPERA_CUE_MS, alFallarTono = () => {} } = {}) {
  let ctx = null;
  let nodos = null;   // { A: { canal, vol, xf }, B: { canal, vol, xf }, bus, master } mientras hay contexto
  let cerrado = false;
  const puntos = {};   // los puntos de efecto ya intercalados, por destino
  const oyentes = new Set();
  const alCierre = new Set();   // lo que hay que soltar al cerrar (alCerrar)
  const avisar = () => { for (const fn of oyentes) fn(); };
  const grabadora = crearGrabadora({ avisar });
  // Estado del cue (ver la cabecera). `gen` crece con cada apertura/setSinkId y con cada cierre o fallo:
  // un resultado de setSinkId que llega con otra generación es viejo y se descarta (gana el último).
  const cue = {
    ctx: null, nodos: null,              // nodos = { A: Gain, B: Gain, vol: Gain, canal: { A, B } } con el contexto en 'running'
    salida: null, nombre: '', pedido: null,   // pedido = el id del último setSinkId
    estado: 'sin-salida', aviso: null,
    activo: { A: false, B: false },
    volumen: VOLUMEN_CUE_INICIAL, desfaseMs: 0,
    fuentes: { A: null, B: null },
    cuando: { A: 0, B: 0 },   // el instante en que arranca cada fuente
    viejas: { A: new Map(), B: new Map() },   // las relevadas, como en el deck
    tonal: { A: false, B: false },   // va por el nodo de TONO de su canal
    gen: 0, quitarOyentes: null, cortarEspera: null,
    ultimaSync: null,   // { K, t (performance.now) } de la última fuente de cue creada; sólo lo lee diagCue
    canales: '1-2',     // los elegidos (e2c)
    etapa: null,        // { canales, nodos } = la salida armada entre cueVol y el destination
  };
  const ahora = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const falloTono = (lado) => () => { if (cerrado) return; avisar(); alFallarTono(lado); };   // ya quedo apagado
  const decks = { A: crearDeck(avisar, (ev, dato) => alFuenteDeck('A', ev, dato), falloTono('A')), B: crearDeck(avisar, (ev, dato) => alFuenteDeck('B', ev, dato), falloTono('B')) };
  // Valores OBJETIVO de la mezcla (los del control, no lo que vale el AudioParam en este instante).
  const mezcla = { volumen: { ...MEZCLA_INICIAL.volumen }, crossfader: MEZCLA_INICIAL.crossfader,
    canal: { A: { ...CANAL_INICIAL }, B: { ...CANAL_INICIAL } } };
  const tempos = { A: { ...TEMPO_INICIAL }, B: { ...TEMPO_INICIAL } };
  // La tasa con la que se calculan las frecuencias del CFX: la del contexto si existe (la REAL); si todavía no hay, la
  // pedida, y si se pidió la nativa, TASA_DJ (sólo para mezcla(): al crear el contexto se recalcula desde las posiciones).
  const tasa = () => ctx?.sampleRate ?? sampleRate ?? TASA_DJ;
  // Lleva un canal a sus objetivos con rampas: sólo los AudioParam de `claves` (trim, graves, medios, agudos, lp, hp). En
  // el master si está vivo y, desde 1a T3, en el cue si tiene nodos (encendido o apagado), cada uno con la tasa y el
  // reloj de SU contexto. Sin ninguno de los dos, nada: el valor ya quedó en mezcla.canal.
  function rampaCanal(lado, claves) {
    const llevar = (n, tasaCtx, fn) => {
      const v = objetivosCanal(mezcla.canal[lado], tasaCtx);
      const param = { trim: n.trim.gain, graves: n.bandas.graves.gain, medios: n.bandas.medios.gain, agudos: n.bandas.agudos.gain, lp: n.lp.frequency, hp: n.hp.frequency };
      for (const k of claves) fn(param[k], v[k]);
    };
    if (vivo()) llevar(nodos[lado].canal, ctx.sampleRate, rampa);
    if (cue.nodos && cue.ctx) llevar(cue.nodos.canal[lado], cue.ctx.sampleRate, rampaCue);
  }

  // Con el contexto vivo, una rampa hacia `v`; sin contexto (o cerrado), nada: el valor ya quedó
  // guardado en `mezcla` y se aplica al crear los nodos. Nunca lanza.
  const vivo = () => !!ctx && !!nodos && ctx.state !== 'closed';
  function rampa(param, v) {
    try { param.setTargetAtTime(v, ctx.currentTime, TAU); } catch { /* contexto cerrándose */ }
  }

  // ── Cue (ver la cabecera) ──
  const cueListo = () => !!cue.ctx && !!cue.nodos && cue.estado === 'lista' && cue.ctx.state === 'running';
  function rampaCue(param, v) {
    try { param.setTargetAtTime(v, cue.ctx.currentTime, TAU); } catch { /* contexto cerrándose */ }
  }
  // Para la fuente de cue de un deck. `enRampa`: apagar el cue (la ganancia ya baja con TAU; la fuente
  // se para en 6·TAU, cuando ya no se oye). Si no, de golpe (resincronizar, pausa, fin, cierre).
  function pararFuenteCue(lado, enRampa = false) {
    const f = cue.fuentes[lado];
    if (!enRampa || !cue.ctx) callarViejasCue(lado);
    if (!f) return;
    if (enRampa && cue.ctx) {
      try { f.stop(cue.ctx.currentTime + 6 * TAU); } catch { /* ya parada */ }
      return;   // sigue en cue.fuentes hasta su onended (o hasta que se pare de golpe)
    }
    cue.fuentes[lado] = null;
    cueAlSeco(lado);
    f.onended = null;
    try { f.stop(); } catch { /* ya parada */ }
    try { f.disconnect(); } catch { /* ya desconectada */ }
  }
  function callarViejasCue(lado) {
    for (const v of cue.viejas[lado].keys()) { v.onended = null; try { v.stop(); } catch { /* ya parada */ } v.disconnect(); }
    cue.viejas[lado].clear();
  }
  function cueAlSeco(lado) {
    if (cue.tonal[lado]) cue.nodos?.canal[lado].tono?.cambiar(false, cue.ctx.currentTime);
    cue.tonal[lado] = false;
  }
  // Crea la fuente de cue de un deck en la posición que el deck tiene en el master (planCue). Sólo con el
  // cue de ese deck activo, el contexto de cue en 'running' y el deck sonando.
  // Como en el master, con TONO arranca directa y enseguida un relevo la pasa al nodo (`alNodo`, lo pide relevarCue).
  function sincronizarCue(lado, alNodo = false, relevo = false) {
    if (!relevo) pararFuenteCue(lado);
    if (!alNodo) cueAlSeco(lado);
    if (cerrado || !cue.activo[lado] || !cueListo() || !ctx || ctx.state === 'closed') return;
    const r = decks[lado]._reloj();
    if (!r.sonando || !r.buffer) return;
    const cc = cue.ctx;
    const salida = (c) => { try { return c.getOutputTimestamp?.() ?? null; } catch { return null; } };
    const canal = cue.nodos.canal[lado], tnc = canal.tono, antes = alNodo ? tnc.latencia : 0;
    // Los dos relojes en la MISMA tarea.
    const k = offsetRelojes({ salidaMaster: salida(ctx), salidaCue: salida(cc), tiempoMaster: ctx.currentTime, tiempoCue: cc.currentTime });
    if (!k) return;
    const plan = planCue({ cero: r.cero, K: k.K, desfaseMs: cue.desfaseMs, cuandoCue: cc.currentTime + GUARDA_CUE + antes, duracion: r.buffer.duration, tasa: r.tasa, bucle: r.bucle });
    if (!plan.crear) return;
    try {
      const f = cc.createBufferSource();
      f.buffer = r.buffer;
      if (gira(r.bucle)) { f.loop = true; f.loopStart = r.bucle.a; f.loopEnd = r.bucle.b; }
      if (r.tasa !== 1) f.playbackRate.value = r.tasa;   // valor inicial, como en el master
      f.connect(alNodo ? tnc.entrada : tnc?.lista() ? tnc.seco : canal.entrada);
      f.onended = () => {
        if (cue.fuentes[lado] !== f) return;
        cue.fuentes[lado] = null;
        try { f.disconnect(); } catch { /* ya desconectada */ }
      };
      f.start(plan.cuando - antes, plan.offset);
      cue.fuentes[lado] = f;
      cue.cuando[lado] = plan.cuando - antes;
      cue.ultimaSync = { K: k.K, t: ahora() };   // sólo para diagCue
      if (alNodo) tnc.fijar(r.tasa);
      else if (r.tono && tnc?.lista()) relevarCue(lado);
      else if (r.tono && !tnc) {
        const este = canal.tono = ponerTono(cc, canal.entrada, () => {
          if (cue.ctx !== cc) return;
          const g = cue.fuentes[lado];
          if (g) { g.disconnect(); g.connect(este.seco); if (decks[lado]._reloj().tono) relevarCue(lado); }
        });
        este.cargado.then((bien) => { if (!bien && canal.tono === este) { canal.tono = null; este.soltar(); } });   // la fuente siguiente lo intenta otra vez
      }
    } catch { /* contexto cerrándose */ }
  }
  const sincronizarCues = () => { for (const lado of ['A', 'B']) sincronizarCue(lado); };
  // El relevo del master (ver RELEVO en la cabecera) también en el cue: la fuente nueva, alineada, arranca cuando la vieja se
  // para, sin el hueco de GUARDA_CUE.
  function relevarCue(lado) {
    const vieja = cue.fuentes[lado];
    if (!cue.activo[lado]) return;
    if (!vieja) { sincronizarCue(lado); return; }   // se le había terminado la pista (va adelantado) y el salto fue para atrás
    cue.fuentes[lado] = null;
    const viejas = cue.viejas[lado];
    vieja.onended = () => { viejas.delete(vieja); try { vieja.disconnect(); } catch { /* ya desconectada */ } };
    const tnc = cue.nodos?.canal[lado].tono, era = cue.tonal[lado], va = !!decks[lado]._reloj().tono && !!tnc?.lista();
    cue.tonal[lado] = false;   // la cola del nodo la apaga el cruce, no cueAlSeco
    sincronizarCue(lado, va, true);
    const hay = !!cue.fuentes[lado], oye = cue.cuando[lado] + (va ? tnc.latencia : 0);
    if (hay && va !== era) tnc.cambiar(va, oye);
    cue.tonal[lado] = hay ? va : era;
    const hasta = va !== era ? oye + CRUCE_S : cue.cuando[lado];
    viejas.set(vieja, { hasta, alNodo: era });
    if (!hay) { cueAlSeco(lado); callarViejasCue(lado); return; }
    try { vieja.stop(hasta); } catch { /* ya parada */ }
    for (const [v, d] of viejas) if (v !== vieja && d.alNodo === va && d.hasta > cue.cuando[lado]) { d.hasta = cue.cuando[lado]; try { v.stop(d.hasta); } catch { /* ya parada */ } }
  }
  // El scratch en los audifonos: otra aguja en su contexto, con los mismos mensajes (sin esperar al cuadro del master: es otro reloj). Se
  // arma la primera vez que hace falta, asi que el primer rasco puede no oirse ahi. Encenderlos a medio rasco: se oyen al soltar.
  function agujaCue(lado, m) {
    const c = cue.nodos?.canal[lado];
    if (m.que === 'callar') { c?.aguja?.decir({ ...m, cuadro: 0, suave: true }); return; }   // siempre: apagados a medio rasco, si no seguiria sola
    if (!cue.activo[lado] || !cueListo()) return;
    c.aguja ??= ponerAguja(cue.ctx, c.entrada);
    const { ventana } = m, r = cue.ctx.sampleRate / ctx.sampleRate;
    if (r !== 1) return;   // los dos contextos nacen a la misma tasa; si no, la ventana no serviria
    c.aguja.decir({ ...m, cuadro: 0, suave: true, ...(ventana ? { ventana: { ...ventana, L: ventana.L.slice(), R: ventana.R.slice() } } : null) });
  }
  function alFuenteDeck(lado, evento, dato) {
    if (cerrado) return;
    if (evento === 'aguja') agujaCue(lado, dato);
    else if (evento === 'arranco') sincronizarCue(lado);
    else if (evento === 'empuje') {   // la MISMA rampa en el reloj del cue: al terminar, los dos avanzaron lo mismo
      // Con desfase, el cue toca lo que el master tocó hace `desfase`: su rampa también va `desfase` después. Con uno negativo no se
      // puede adelantar: queda corrido desfase · cambio de velocidad hasta el relevo.
      const f = cue.fuentes[lado], d = Math.max(0, cue.desfaseMs / 1000);
      if (f && cue.ctx) programarEmpuje(f.playbackRate, Math.max(cue.ctx.currentTime + GUARDA_EMPUJE + d, cue.cuando[lado]), dato.v, TAU, cue.ctx.sampleRate, dato.base, dato.bloques);
      if (cue.tonal[lado]) { const c = cue.nodos.canal[lado].tono; c.fijar(dato.base, c.latencia / 2 + d); }
    } else if (evento === 'relevo') relevarCue(lado);
    else pararFuenteCue(lado);
  }
  function ponerEstadoCue(estado, aviso = null) {
    cue.estado = estado;
    cue.aviso = aviso;
    avisar();
  }
  // Cierra el contexto de cue (sin aviso). Invalida lo que esté en vuelo (gen) y corta la espera de 'running'.
  function cerrarCtxCue() {
    cue.gen++;
    cue.cortarEspera?.();
    cue.cortarEspera = null;
    for (const lado of ['A', 'B']) pararFuenteCue(lado);
    cue.quitarOyentes?.();
    cue.quitarOyentes = null;
    const c = cue.ctx;
    for (const lado of ['A', 'B']) cue.nodos?.canal[lado].tono?.soltar();
    cue.ctx = null;
    cue.nodos = null;
    cue.etapa = null;
    cue.pedido = null;
    cue.ultimaSync = null;   // la K de otro contexto no vale para el próximo
    if (c) { try { c.close().catch(() => {}); } catch { /* ya cerrado */ } }
  }
  // Un fallo del cue: se apaga, se cierra su contexto y queda el aviso. El master no se toca.
  function fallaCue(motivo) {
    if (cue.nodos) rampaCue(cue.nodos.vol.gain, 0);
    cerrarCtxCue();
    cue.activo = { A: false, B: false };
    ponerEstadoCue('error', textoAviso(motivo, cue.nombre));
  }
  // Espera a que el contexto esté en 'running' (tope esperaCueMs). Rechaza con { name }.
  function esperarRunning(c) {
    if (c.state === 'running') return Promise.resolve();
    if (c.state === 'closed') return Promise.reject({ name: 'desconectada' });
    try { c.resume().catch(() => {}); } catch { /* sin resume */ }
    return new Promise((res, rej) => {
      let t = 0;
      const f = () => { if (c.state === 'running') fin(); else if (c.state === 'closed') fin({ name: 'desconectada' }); };
      const fin = (err) => {
        clearTimeout(t);
        c.removeEventListener('statechange', f);
        if (cue.cortarEspera === cortar) cue.cortarEspera = null;
        if (err) rej(err); else res();
      };
      const cortar = () => fin({ name: 'InvalidStateError' });
      cue.cortarEspera = cortar;
      t = setTimeout(() => fin({ name: 'TimeoutError' }), esperaCueMs);
      c.addEventListener('statechange', f);
    });
  }
  // Crea el contexto de cue (perezoso, DENTRO DEL GESTO): con sinkId { type: 'none' }, sin abrir ningún
  // dispositivo. Sus oyentes vigilan lo que no se pidió. Lanza si el navegador no puede (lo atrapa abrirCue).
  function crearCtxCue() {
    if (typeof AudioContext !== 'function' || typeof AudioContext.prototype.setSinkId !== 'function') {
      throw Object.assign(new Error('setSinkId no existe'), { name: 'NotSupportedError' });
    }
    const c = new AudioContext({ sampleRate: TASA_DJ, latencyHint: 'interactive', sinkId: { type: 'none' } });
    const alEstado = () => {
      if (cue.ctx !== c) return;
      if (c.state === 'closed') fallaCue('desconectada');
      else if (c.state === 'running' && cue.estado === 'lista') sincronizarCues();   // volvió a 'running'
    };
    const alError = () => { if (cue.ctx === c) fallaCue('desconectada'); };
    const alSink = () => {
      if (cue.ctx !== c || cue.estado === 'abriendo') return;
      if (typeof c.sinkId === 'string' && c.sinkId === cue.pedido) return;   // es el nuestro (tarde)
      fallaCue('desconectada');
    };
    c.addEventListener('statechange', alEstado);
    c.addEventListener('error', alError);
    c.addEventListener('sinkchange', alSink);
    cue.quitarOyentes = () => {
      c.removeEventListener('statechange', alEstado);
      c.removeEventListener('error', alError);
      c.removeEventListener('sinkchange', alSink);
    };
    cue.ctx = c;
  }
  // La etapa de salida del cue (ver CANALES en la cabecera), entre cueVol y el destination. Con el contexto
  // en 'running' y los nodos creados. → null si quedó armada; si no, el motivo del fallo (lo atiende quien
  // llama, con fallaCue: cierra el contexto, así que lo que haya quedado a medias no importa). No lanza.
  function montarSalidaCue(c) {
    const vol = cue.nodos.vol;
    if (cue.canales === '1-2') {
      vol.connect(c.destination);
      cue.etapa = { canales: '1-2', nodos: [] };
      return null;
    }
    const d = c.destination;
    let max = 0;
    try { max = d.maxChannelCount; } catch { /* sin dato = sin canales */ }
    if (!(max >= 4)) return 'sin-canales-3-4';
    try {
      d.channelCount = 4;
      d.channelInterpretation = 'discrete';
      const ad = c.createGain();   // ganancia 1 por defecto: sin escribir .value
      ad.channelCount = 2;
      ad.channelCountMode = 'explicit';
      ad.channelInterpretation = 'speakers';
      const sp = c.createChannelSplitter(2);
      const mg = c.createChannelMerger(4);
      vol.connect(ad);
      ad.connect(sp);
      sp.connect(mg, 0, 2);
      sp.connect(mg, 1, 3);
      mg.connect(d);
      cue.etapa = { canales: '3-4', nodos: [ad, sp, mg] };
      return null;
    } catch (e) {
      return e?.name || 'error';
    }
  }
  // Desarma la etapa: desconecta cueVol y sus nodos y, si era '3-4', el destination vuelve a 2 canales
  // 'speakers' (sus valores por defecto). No lanza.
  function desmontarSalidaCue(c) {
    const e = cue.etapa;
    cue.etapa = null;
    if (!e || !cue.nodos) return;
    try { cue.nodos.vol.disconnect(); } catch { /* ya desconectado */ }
    for (const n of e.nodos) { try { n.disconnect(); } catch { /* ya desconectado */ } }
    if (e.canales === '3-4') {
      try { c.destination.channelCount = 2; c.destination.channelInterpretation = 'speakers'; } catch { /* contexto cerrándose */ }
    }
  }
  // setSinkId a la salida elegida (creando el contexto si no hay), espera 'running', crea los nodos si
  // faltan, arma la etapa de salida (canales) y resincroniza. → { ok, error? }; NUNCA rechaza. Gana la
  // última llamada (gen).
  async function abrirCue() {
    const gen = ++cue.gen;
    const id = cue.salida;
    try {
      if (!cue.ctx) crearCtxCue();
    } catch (e) {
      cue.ctx = null;
      fallaCue(e?.name || 'error');
      return { ok: false, error: e?.name || 'error' };
    }
    const c = cue.ctx;
    // Con la etapa '3-4' armada, el destination vuelve a 2 canales ANTES de cambiar de dispositivo (la
    // salida nueva puede tener menos). La de '1-2' queda: la salida vieja suena hasta que la nueva esté.
    if (cue.etapa?.canales === '3-4') desmontarSalidaCue(c);
    cue.pedido = id;
    ponerEstadoCue('abriendo');
    let error = null;
    try {
      await c.setSinkId(id);
      if (gen === cue.gen && cue.ctx === c) await esperarRunning(c);
    } catch (e) {
      error = e?.name || 'error';
    }
    if (cerrado || gen !== cue.gen || cue.ctx !== c) return { ok: false, error: 'reemplazada' };
    if (error) { fallaCue(error); return { ok: false, error }; }
    if (!cue.nodos) {
      // Los valores iniciales son la ÚNICA escritura de .value: cueA/cueB en 0 (suben con rampa al
      // activarse), cueVol en la ganancia del volumen de cue.
      const ganancia = (v) => { const g = c.createGain(); g.gain.value = v; return g; };
      const vol = ganancia(volumenCue(cue.volumen));
      const A = ganancia(0), B = ganancia(0);
      A.connect(vol);
      B.connect(vol);
      // 1a T3: la tira de canal de cada deck, con los valores del estado y la tasa de ESTE contexto, antes de cueA/cueB.
      const canal = { A: armarCanal(c, mezcla.canal.A), B: armarCanal(c, mezcla.canal.B) };
      canal.A.salida.connect(A);
      canal.B.salida.connect(B);
      cue.nodos = { A, B, vol, canal };
    }
    if (!cue.etapa || cue.etapa.canales !== cue.canales) {
      desmontarSalidaCue(c);
      const motivo = montarSalidaCue(c);
      if (motivo) { fallaCue(motivo); return { ok: false, error: motivo }; }
    }
    ponerEstadoCue('lista');
    for (const lado of ['A', 'B']) if (cue.activo[lado]) rampaCue(cue.nodos[lado].gain, 1);
    sincronizarCues();
    return { ok: true };
  }

  const sampler = crearSampler({ avisar, destino: () => (nodos && ctx && ctx.state !== 'closed' ? { ctx, nodo: nodos.bus } : null) });

  const motor = {
    decks,
    // El AudioContext del motor, creándolo si hace falta. LLAMAR DENTRO DE UN GESTO. null si el motor
    // ya se cerró.
    asegurarContexto() {
      if (cerrado) return null;
      if (ctx) {
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        return ctx;
      }
      if (duenoActual && duenoActual !== motor) duenoActual.cerrar();
      ctx = new AudioContext(sampleRate ? { sampleRate, latencyHint } : { latencyHint });
      // Los valores guardados son los INICIALES de cada nodo: es la única vez que se escribe .value.
      const xf = potenciaIgual(mezcla.crossfader);
      const ganancia = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
      const bus = ganancia(1);
      const master = ganancia(1);
      bus.connect(master);
      master.connect(ctx.destination);
      nodos = { bus, master, medir: { master: armarMedidor(ctx, master) }, mudo: false };
      for (const lado of ['A', 'B']) {
        const canal = armarCanal(ctx, mezcla.canal[lado]);
        const vol = ganancia(gananciaVolumen(mezcla.volumen[lado]));
        const cruce = ganancia(lado === 'A' ? xf.a : xf.b);
        canal.salida.connect(vol);
        vol.connect(cruce);
        cruce.connect(bus);
        nodos[lado] = { canal, vol, xf: cruce };
        nodos.medir[lado] = armarMedidor(ctx, canal.salida);
        decks[lado]._conectar(ctx, canal.entrada);
      }
      duenoActual = motor;
      return ctx;
    },
    contexto() { return ctx; },
    // DJ-TREN-3: el pico lineal de cada lado [izquierdo, derecho] del canal A, del B (despues de EQ y filtro, antes del volumen) y
    // del master. Se llama en cada cuadro: los arreglos son siempre los mismos. null = sin contexto, suspendido, o nada suena y
    // ya se midio el silencio.
    niveles() {
      if (!vivo() || ctx.state !== 'running') return null;
      const suena = ['A', 'B'].some((l) => decks[l].estado().sonando || decks[l].rascando());
      if (!suena && nodos.mudo && !sampler.suena()) return null;
      const n = { A: nodos.medir.A(), B: nodos.medir.B(), master: nodos.medir.master() };
      nodos.mudo = !Object.keys(puntos).length && [n.A, n.B, n.master].every((p) => p[0] < 1e-4 && p[1] < 1e-4);
      return n;
    },
    suscribir(fn) { oyentes.add(fn); return () => { oyentes.delete(fn); }; },
    // Lo que se pidió al crear el motor (el sampleRate REAL es el del contexto): lo lee la medición MIDI.
    opciones: Object.freeze({ sampleRate: sampleRate || null, latencyHint }),
    // `fn` se llama UNA vez al cerrar el motor (sub-paso d: la conexión MIDI quita ahí sus oyentes).
    alCerrar(fn) {
      if (cerrado) { fn(); return () => {}; }
      alCierre.add(fn);
      return () => { alCierre.delete(fn); };
    },

    // ── Mezcla. Cada setter guarda el valor (recortado a su rango) y, si hay contexto, lo lleva al
    // AudioParam con una rampa. Un valor que no es un número finito se DESCARTA (devuelve false y no
    // cambia nada): un control roto no debe mover la mezcla.
    fijarVolumen(lado, v) {
      if (!(lado in decks) || !finito(v)) return false;
      mezcla.volumen[lado] = recortar(v, 0, 1);
      if (vivo()) rampa(nodos[lado].vol.gain, gananciaVolumen(mezcla.volumen[lado]));
      avisar();
      return true;
    },
    // x = 0 → sólo A; x = 1 → sólo B.
    fijarCrossfader(x) {
      if (!finito(x)) return false;
      mezcla.crossfader = recortar(x, 0, 1);
      if (vivo()) {
        const g = potenciaIgual(mezcla.crossfader);
        rampa(nodos.A.xf.gain, g.a);
        rampa(nodos.B.xf.gain, g.b);
      }
      avisar();
      return true;
    },
    // ── Tira de canal (1a T2). lado 'A' | 'B'; v de 0 a 1 (centro 0,5 = plano), recortado. Un lado o una banda que no
    // existen, o un v que no es un número finito, se DESCARTAN (false, sin cambiar nada). Las curvas, en canal.js.
    fijarTrim(lado, v) {
      if (!(lado in decks) || !finito(v)) return false;
      mezcla.canal[lado].trim = recortar(v, 0, 1);
      rampaCanal(lado, ['trim']);
      avisar();
      return true;
    },
    // banda 'graves' | 'medios' | 'agudos': kill (0 exacto) a la izquierda, +6 dB a la derecha.
    fijarEq(lado, banda, v) {
      if (!(lado in decks) || !BANDAS.includes(banda) || !finito(v)) return false;
      mezcla.canal[lado][banda] = recortar(v, 0, 1);
      rampaCanal(lado, [banda]);
      avisar();
      return true;
    },
    // El CFX de UN canal: el único setter del filtro desde 1a T6 (la UI y el MIDI lo llaman por canal). Sólo frecuencias, nunca .type.
    fijarFiltroCanal(lado, v) {
      if (!(lado in decks) || !finito(v)) return false;
      mezcla.canal[lado].cfx = recortar(v, 0, 1);
      rampaCanal(lado, ['lp', 'hp']);
      avisar();
      return true;
    },
    // ── Tempo (DJ-TREN-2, tempo.js): el fader de 0 a 1 (0,5 = 0 %, 1 = lo más rápido) y su rango en %. No finito o un rango que no
    // existe → false, sin cambiar nada.
    fijarTempo(lado, v, rango = tempos[lado]?.rango) {
      if (!(lado in decks) || !finito(v) || !RANGOS_TEMPO.includes(rango)) return false;
      tempos[lado].rango = rango;
      tempos[lado].pos = recortar(v, 0, 1);
      decks[lado]._fijarTasa(tasaTempo(tempos[lado].pos, tempos[lado].rango));
      avisar();
      return true;
    },
    // TONO (7g): la nota no cambia con el tempo. → Promise<boolean>, false = no se pudo y quedo apagado. Nunca rechaza.
    async fijarTono(lado, on) {
      if (cerrado || !(lado in decks)) return false;
      const p = decks[lado]._fijarTono(!!on);
      avisar();
      return p;
    },
    tono(lado) { return decks[lado]._tono(); },
    fijarRangoTempo(lado, rango) { return lado in decks && rango !== undefined && motor.fijarTempo(lado, tempos[lado].pos, rango); },
    // Los dos sonando: mueve `lado` a cuenta(su posición, la del otro), las dos en el mismo instante. Si no, false y no cambia nada.
    acomodar(lado, cuenta) {
      const otro = decks[lado === 'A' ? 'B' : 'A'];
      if (!(lado in decks) || !decks[lado].estado().sonando || !otro.estado().sonando || decks[lado].rascando() || otro.rascando()) return false;
      return decks[lado]._mover((pos, t) => cuenta(pos, otro._posicionEn(t)));
    },
    tempo(lado) { return { ...tempos[lado], tasa: tasaTempo(tempos[lado].pos, tempos[lado].rango) }; },
    // Los valores objetivo (copia): los del control y lo que se le pide a cada AudioParam. `tasa` es la de las
    // frecuencias (la del contexto si existe).
    mezcla() {
      const g = potenciaIgual(mezcla.crossfader);
      const t = tasa();
      const obj = { A: objetivosCanal(mezcla.canal.A, t), B: objetivosCanal(mezcla.canal.B, t) };
      const gan = (o) => ({ trim: o.trim, graves: o.graves, medios: o.medios, agudos: o.agudos });
      return {
        volumen: { ...mezcla.volumen },
        crossfader: mezcla.crossfader,
        canal: { A: { ...mezcla.canal.A }, B: { ...mezcla.canal.B } },
        tasa: t,
        ganancias: { volA: gananciaVolumen(mezcla.volumen.A), volB: gananciaVolumen(mezcla.volumen.B), xfA: g.a, xfB: g.b, A: gan(obj.A), B: gan(obj.B) },
        frecuencias: { A: { lp: obj.A.lp, hp: obj.A.hp }, B: { lp: obj.B.lp, hp: obj.B.hp } },
      };
    },

    // ── Cue a audífonos (sub-paso e2; ver la cabecera). Nada de esto lanza ni toca el master.
    // La salida de audífonos: un deviceId (string no vacío) y su nombre (para los avisos); null = sin
    // audífonos (cierra el contexto de cue y apaga los cues). Con el contexto de cue abierto, cambia la
    // salida con setSinkId y resincroniza; sin contexto sólo la guarda (se abre al encender los audífonos de un lado).
    // → Promise<{ ok, error? }> que NUNCA rechaza: error = el name del error, 'valor-invalido',
    // 'cerrado', 'reemplazada' (otra llamada más nueva ganó) o 'sin-canales-3-4'.
    // `opciones` (e2c): undefined, null o { canales: '1-2' | '3-4', abrir: boolean } (validarCanales; sin
    // canales = '1-2'). Cambiar SÓLO los canales de la salida que ya está lista rearma la etapa de salida:
    // sin setSinkId, sin contexto nuevo y sin resincronizar (las fuentes de cue están antes de esa etapa).
    // `abrir: true` (e3a, el botón «Usar» de la página; LLAMAR DENTRO DEL GESTO): sin contexto de cue, lo
    // abre YA (setSinkId, 'running' y la etapa de canales) sin activar ningún cue, así un error de la
    // salida se ve al elegirla y no al primer cue en plena sesión; la promesa resuelve con la salida
    // 'lista' con contexto, o con el error. Sin `abrir` (o false), perezoso como en e2. `abrir` que no es
    // booleano → 'valor-invalido' sin cambiar nada.
    fijarSalidaCue(deviceId, nombre = '', opciones) {
      if (cerrado) return Promise.resolve({ ok: false, error: 'cerrado' });
      if (deviceId === null) {
        cerrarCtxCue();
        cue.salida = null;
        cue.nombre = '';
        cue.canales = '1-2';
        cue.activo = { A: false, B: false };
        ponerEstadoCue('sin-salida');
        return Promise.resolve({ ok: true });
      }
      if (typeof deviceId !== 'string' || deviceId === '') return Promise.resolve({ ok: false, error: 'valor-invalido' });
      const op = opciones ?? {};
      const canales = typeof op === 'object' && !Array.isArray(op) ? validarCanales(op.canales) : null;
      if (canales === null) return Promise.resolve({ ok: false, error: 'valor-invalido' });
      const abrir = op.abrir;
      if (abrir !== undefined && typeof abrir !== 'boolean') return Promise.resolve({ ok: false, error: 'valor-invalido' });
      const soloCanales = !!cue.ctx && cueListo() && deviceId === cue.salida && canales !== cue.canales;
      cue.salida = deviceId;
      cue.nombre = typeof nombre === 'string' ? nombre : '';
      cue.canales = canales;
      if (soloCanales) {
        desmontarSalidaCue(cue.ctx);
        const motivo = montarSalidaCue(cue.ctx);
        if (motivo) { fallaCue(motivo); return Promise.resolve({ ok: false, error: motivo }); }
        avisar();
        return Promise.resolve({ ok: true });
      }
      if (cue.ctx || abrir) return abrirCue();
      ponerEstadoCue('lista');
      return Promise.resolve({ ok: true });
    },
    // Sub-paso e4a: abre YA la salida de cue que quedó elegida SIN contexto (la restaurada de localStorage o la que
    // volvió con el mismo id: las dos se fijan sin `abrir`). LLAMAR DENTRO DE UN GESTO (DjPage lo llama en el clic de
    // «Cargar», justo después de asegurarContexto). Sólo actúa con salida, estado 'lista' y SIN contexto de cue; si no
    // (sin salida, ya abierta o abriéndose, en 'error'), no hace nada → { ok: false, error: 'nada' }. Con fijarCue no
    // se pisan: los dos miran cue.ctx, que abrirCue crea de forma SÍNCRONA (crearCtxCue, antes del primer await), así
    // que el que llega segundo encuentra el contexto y no abre otro. → Promise<{ ok, error? }> que NUNCA rechaza.
    abrirSalidaCue() {
      if (cerrado || cue.ctx || !cue.salida || cue.estado !== 'lista') return Promise.resolve({ ok: false, error: 'nada' });
      return abrirCue();
    },
    // Activa o apaga el cue de un deck (se pueden los dos). LLAMAR DENTRO DE UN GESTO: el primero crea el
    // contexto de cue. Sin salida elegida → false. Activar: la ganancia del deck sube con rampa y se crea
    // su fuente de cue; apagar: rampa a 0 y la fuente se para en 6·TAU.
    fijarCue(lado, activo) {
      if (cerrado || !(lado in decks) || !cue.salida) return false;
      const on = !!activo;
      cue.activo[lado] = on;
      if (on) {
        if (!cue.ctx) abrirCue();   // nunca rechaza; al quedar lista activa y sincroniza
        else if (cueListo()) { rampaCue(cue.nodos[lado].gain, 1); sincronizarCue(lado); }
      } else if (cue.nodos && cue.ctx) {
        rampaCue(cue.nodos[lado].gain, 0);
        pararFuenteCue(lado, true);
      } else {
        pararFuenteCue(lado);
      }
      avisar();
      return true;
    },
    // Volumen de los audífonos, 0..1 con curva v² (volumenCue). No finito → false (no cambia nada).
    fijarVolumenCue(v) {
      const g = volumenCue(v);
      if (g === null) return false;
      cue.volumen = recortar(v, 0, 1);
      if (cue.nodos && cue.ctx) rampaCue(cue.nodos.vol.gain, g);
      avisar();
      return true;
    },
    // Desfase de los audífonos en ms (+ = suenan más tarde), recortado a ±250 (recortarDesfase). Se aplica
    // y se resincroniza YA (el debounce al arrastrar es de la página). No finito → false.
    fijarDesfaseCue(ms) {
      const d = recortarDesfase(ms);
      if (d === null) return false;
      cue.desfaseMs = d;
      if (!cerrado) sincronizarCues();
      avisar();
      return true;
    },
    // Copia del estado del cue.
    cue() {
      return { salida: cue.salida, nombre: cue.nombre, canales: cue.canales, estado: cue.estado, activo: { ...cue.activo }, volumen: cue.volumen, desfaseMs: cue.desfaseMs, aviso: cue.aviso };
    },
    contextoCue() { return cue.ctx; },
    // Diagnóstico del cue (sub-paso e2b; lo expone DjPage con ?diag=1 en window.__djCue.diag). null sin
    // contexto de cue. Si hay: K y fuente de offsetRelojes con los dos relojes leídos AHORA (en la misma
    // tarea); derivaMs = (K ahora − K de la última sincronización) × 1000 y desdeS = segundos desde esa
    // sincronización (null los dos si todavía no hubo ninguna en este contexto de cue); y lo que dice cada
    // contexto (cada campo leído aparte: en un contexto cerrado puede lanzar → null). Sólo lee: no
    // resincroniza ni cambia nada. Nunca lanza.
    diagCue() {
      try {
        const cc = cue.ctx;
        if (!cc) return null;
        const leer = (f) => { try { const v = f(); return v === undefined ? null : v; } catch { return null; } };
        const salida = (c) => (c ? leer(() => c.getOutputTimestamp?.()) : null);
        const k = offsetRelojes({ salidaMaster: salida(ctx), salidaCue: salida(cc), tiempoMaster: ctx ? leer(() => ctx.currentTime) : null, tiempoCue: leer(() => cc.currentTime) });
        const u = cue.ultimaSync;
        const sink = (c) => { const s = c.sinkId; return s && typeof s === 'object' ? { type: s.type } : s; };
        const datos = (c) => (c ? {
          state: leer(() => c.state), sampleRate: leer(() => c.sampleRate), baseLatency: leer(() => c.baseLatency),
          outputLatency: leer(() => c.outputLatency), sinkId: leer(() => sink(c)),
          channelCount: leer(() => c.destination.channelCount), maxChannelCount: leer(() => c.destination.maxChannelCount),
          channelInterpretation: leer(() => c.destination.channelInterpretation),
        } : null);
        return {
          canales: cue.canales,
          K: k ? k.K : null,
          fuente: k ? k.fuente : null,
          derivaMs: k && u ? (k.K - u.K) * 1000 : null,
          desdeS: u ? (ahora() - u.t) / 1000 : null,
          contextos: { master: datos(ctx), cue: datos(cc) },
        };
      } catch {
        return null;
      }
    },

    // ── Efectos al ritmo (rebanada 7, 7c; efectos.js): uno a la vez, sobre 'A', 'B' (despues del crossfader) o 'master'. `o` = { tipo,
    // segundos, intensidad, ancla, destino } o null (apagado). El punto de cada destino se intercala la primera vez que se usa. false = sin
    // contexto o algo no vale. Los audifonos no lo llevan.
    fijarEfecto(o) {
      if (!nodos || !ctx || ctx.state === 'closed') return false;
      if (o && !['A', 'B', 'master'].includes(o.destino)) return false;
      for (const [d, p] of Object.entries(puntos)) if (d !== o?.destino) p.apagar();
      if (!o) return true;
      if (!puntos[o.destino]) {
        const [de, a] = o.destino === 'master' ? [nodos.bus, nodos.master] : [nodos[o.destino].xf, nodos.bus], p = armarPuntoEfecto(ctx);
        de.disconnect(a); de.connect(p.entrada); p.salida.connect(a);
        puntos[o.destino] = p;
      }
      return puntos[o.destino].poner(o);
    },
    efecto() { for (const [destino, p] of Object.entries(puntos)) if (p.puesto()) return { ...p.puesto(), destino }; return null; },
    // ── El sampler (7d; sampler.js): 8 sonidos que entran en el bus. Sus avisos son los del motor.
    sampler,
    // ── Grabar la mezcla (7e; grabacion.js): lo que sale del master, efectos incluidos.
    async grabar() { return !!nodos && grabadora.iniciar(ctx, nodos.master); },
    dejarDeGrabar() { return grabadora.detener(); },
    rescatarGrabacion() { return grabadora.rescatar(); },
    grabacion() { return grabadora.datos(); },

    // Para todo, suelta los buffers y cierra LOS DOS contextos (master y cue; un setSinkId pendiente del
    // cue rechaza con InvalidStateError y se descarta). Idempotente; después el motor no suena más (los
    // setters de mezcla siguen sin lanzar: sólo guardan).
    cerrar() {
      if (cerrado) return;
      cerrado = true;
      oyentes.clear();
      decks.A._soltar();
      decks.B._soltar();
      cerrarCtxCue();
      sampler.cerrar();
      for (const d of Object.keys(puntos)) { puntos[d].soltar(); delete puntos[d]; }
      if (ctx) ctx.close().catch(() => {});
      ctx = null;
      nodos = null;
      if (duenoActual === motor) duenoActual = null;
      for (const fn of [...alCierre]) { try { fn(); } catch { /* uno que falla no frena a los demás */ } }
      alCierre.clear();
    },
    get cerrado() { return cerrado; },
  };
  return motor;
}
