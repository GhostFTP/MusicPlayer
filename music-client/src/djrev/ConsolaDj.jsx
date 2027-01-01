import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { crearMotor, MEZCLA_INICIAL, TASA_DJ } from './motor/motor.js';
import { antesDeBajar, cargarPista, mbTexto } from './motor/carga.js';
import PerillaDj from './PerillaDj.jsx';
import { crearConexionMidi } from './motor/midi.js';
import CueDj from './CueDj.jsx';
import ControlDj, { num } from './ControlDj.jsx';
import AvisoDdj, { TEXTOS_DDJ } from './AvisoDdj.jsx';
import { estadoBotonCue, textoNotaCue } from './motor/cue.js';
import BibliotecaDj from './BibliotecaDj.jsx';
import { mmss, khz } from './formato.js';
import { validarProveedor, almacenSeguro, llamarGancho } from './proveedor.js';
import { crearTransporte } from './transporte.js';
import { RPM_PLATO, anguloPlato, offsetAnillo, debeEscribirAnillo } from './plato.js';
import { crearJog, difGrados } from './jog.js';
import { crearPads, tocarPad } from './hotcues.js';
import PadsDj from './PadsDj.jsx';
import EfectosDj from './EfectosDj.jsx';
import GrabarDj from './GrabarDj.jsx';
import { EFECTOS, TIEMPOS_EFECTO, ritmoEfecto, seCorrio } from './motor/efectos.js';
import { BUCLES_T, SALTOS_T, bucleDe, cualGira, saltoDe, textoErrorTiempos } from './tiempos.js';
import BucleDj from './BucleDj.jsx';
import TempoDj, { pintarTempo } from './TempoDj.jsx';
import { siguienteRango, TEMPO_INICIAL } from './motor/tempo.js';
import { crearMedidores, pintarMedidores, BarraNivel, MasterDj } from './MedidorDj.jsx';
import { calcularPicos, calcularBandas, dibujarOnda, leerVista, usaBandas, CLAVE_ONDA, SEGUNDOS_VISTA } from './onda.js';
import { analizarRitmo } from './motor/ritmo.js';
import { crearRejillas, deAnalisis, deToques, afinar, SIN_REJILLA } from './rejilla.js';
import { planSync, posSync, textoSync } from './sincro.js';
import RitmoDj, { pintarBpm } from './RitmoDj.jsx';
import VistasDj from './VistasDj.jsx';
import { CLAVE_COLORES, leerColores, elegirColor, serializarColores, fondoLetra, PALETA, PREDETERMINADO, nombreMuestra } from './colores.js';

// DJRev / la consola del Modo DJ: el motor, los dos decks, la Mezcla, el cue y la Biblioteca (DJ-V2 0c2: sale de
// dj/DjPage.jsx tal cual; la cabecera de esa pagina sigue explicando su conducta). Lo del anfitrion llega por el
// PROVEEDOR (contrato en proveedor.js): bajar (el audio), biblioteca (la lista), almacen (lo que se recuerda) y
// anfitrion (alActivar/alDesactivar al montar y desmontar, insignia junto a cada pista). La entrada publica es
// ConsolaDjRev, al final de este archivo (index.js la exporta).

// ── Consola: el motor, los dos decks y la biblioteca ─────────────────────────────────────────────

const LADOS = ['A', 'B'];
const DECK_VACIO = Object.freeze({ cargando: null, aviso: null, confirmar: null });

// DJ-V2 rebanada 1, 3a-2: el CUE de transporte de un lado = su transporte (transporte.js) y el gesto del botón en curso
// ('puntero', 'enter' o null). `tragarClick`: el click que llega detrás de un gesto de puntero ya se manejó (D17).
const nuevoCue = (deck) => ({ t: crearTransporte(deck), gesto: null, tragarClick: false });
// Corta el gesto en curso y suelta el CUE (cancelar = soltarCue sólo si estaba apretado: una vez por gesto). `sinClick`:
// el gesto terminó sin un click detrás (pointercancel), no hay nada que tragar. true si había algo que soltar.
function cortarCue(c, sinClick = false) {
  if (!c) return false;
  const habia = c.gesto !== null || c.t.estado().cueApretado;
  c.gesto = null;
  if (sinClick) c.tragarClick = false;
  c.t.cancelar();
  return habia;
}
// Sub-paso 4: el gesto que aprieta y el que suelta, los mismos para el raton, Enter y la DDJ. c.gesto vale null, 'puntero',
// 'enter' o 'midi'. soltarGesto suelta SOLO si el gesto en curso es ese; true si habia algo que soltar.
function apretarGesto(c, gesto) {
  c.gesto = gesto;
  c.t.apretarCue();
}
const soltarGesto = (c, gesto, sinClick) => c?.gesto === gesto && cortarCue(c, sinClick);
// Sub-paso 4: PLAY y CUE de la DDJ. midi.js despacha alTransporte(lado, accion) con lado 'A' o 'B' y accion 'play',
// 'cue-apretar' o 'cue-soltar'. El CUE de la DDJ es un gesto mas ('midi'): no aprieta si hay otro en curso y solo suelta
// el suyo (el soltar que llega despues de un corte por foco no hace nada). Nunca crea contexto de audio: deck.play() sin
// contexto devuelve false. true = hay que repintar (un render por pulsacion, no por cuadro).
function accionMidi(c, accion) {
  if (!c) return false;
  if (accion === 'play') { c.t.play(); return true; }
  if (accion === 'cue-apretar') {
    if (c.gesto) return false;
    apretarGesto(c, 'midi');
    return true;
  }
  if (accion === 'cue-soltar') return soltarGesto(c, 'midi', false);
  return false;
}
const nuevaOnda = () => ({ canvas: null, g: null, picos: null, gen: 0, hecho: null, buffer: null, clave: null, auto: null, bandas: null, pidio: {} });
const TITULO_CUE_TRANSPORTE = 'Mantén apretado para escuchar desde el punto cue; al soltar, vuelve a él';

// 3a-3: la geometría del plato (PlatoDj), en unidades del viewBox (240 de lado; en pantalla, hasta 240 px o, en tres columnas, 300).
// El anillo de progreso es un círculo de radio PLATO_R; su stroke-dashoffset va de PLATO_CIRC (nada reproducido) a 0.
const PLATO_C = 120;
const PLATO_R = 114;
const PLATO_CIRC = 2 * Math.PI * PLATO_R;
const PLATO_RANURAS = [92, 80, 68];

function ConsolaDj({ diag, proveedor }) {
  const proveedorRef = useRef(proveedor);
  proveedorRef.current = proveedor;
  const Insignia = proveedor.anfitrion?.insignia ?? null;
  // El almacen del proveedor, envuelto: un almacen que lanza no rompe la consola (proveedor.js).
  const almacen = useMemo(() => almacenSeguro(proveedor.almacen), [proveedor.almacen]);
  // 3a-3c-2: el color de cada deck (colores.js). Se lee UNA vez, en el inicializador (puro: StrictMode lo corre dos
  // veces y no pasa nada); se escribe sólo desde elegirColorDeck, nunca desde un efecto. coloresRef es lo que el handler
  // compara: se actualiza en el handler, no al renderizar. Si el almacén no escribe (falla o devuelve false), el color
  // cambia igual en esta sesión.
  const [colores, setColores] = useState(() => leerColores(almacen.leer(CLAVE_COLORES)));
  const coloresRef = useRef(colores);
  const elegirColorDeck = useCallback((lado, valor) => {
    const antes = coloresRef.current;
    const nuevo = elegirColor(antes, lado, valor);
    if (nuevo === antes) return false;
    coloresRef.current = nuevo;
    setColores(nuevo);
    almacen.escribir(CLAVE_COLORES, serializarColores(nuevo));
    return true;
  }, [almacen]);
  // Sólo con ?diag=1 (como __djCue): window.__djColores conduce el estado sin menú (dj-func, casos pe*).
  useEffect(() => {
    const expuestoColores = diag ? { elegir: (lado, valor) => elegirColorDeck(lado, valor), leer: () => ({ ...coloresRef.current }) } : null;
    if (expuestoColores) window.__djColores = expuestoColores;
    return () => { if (expuestoColores && window.__djColores === expuestoColores) delete window.__djColores; };
  }, [diag, elegirColorDeck]);
  // 3a-3c-3 (D32): qué menú de colores está abierto ('A', 'B' o null). Uno solo en toda la consola: abrir el de un deck
  // cierra el del otro. Cambia sólo con clics y teclas, nunca por cuadro.
  const [menuColor, setMenuColor] = useState(null);

  // El motor se crea al montar pero SIN AudioContext (lo crea el primer «Cargar»). Al desmontar se
  // cierra: para lo que suena, suelta los buffers y cierra el contexto, y (alCerrar) la conexión MIDI
  // quita sus oyentes.
  const motorRef = useRef(null);
  const midiRef = useRef(null);
  const [midi, setMidi] = useState({ estado: 'inactivo', nombre: null });
  const [, setVersion] = useState(0);
  // DJ-TREN-2, bloque 2: los puntos de los pads, por pista (hotcues.js). Raton, teclado y DDJ entran por tocarPadDe.
  const padsRef = useRef(null);
  if (!padsRef.current) padsRef.current = crearPads(almacen);
  const refrescar = useCallback(() => setVersion((v) => v + 1), []);
  // Rebanada 6, 6b: las rejillas corregidas, por pista (rejilla.js), y la vista de las ondas (onda.js). El rAF lee la vista del ref.
  const rejillasRef = useRef(null);
  if (!rejillasRef.current) rejillasRef.current = crearRejillas(almacen);
  const [vistaOnda, setVistaOnda] = useState(() => leerVista(almacen.leer(CLAVE_ONDA)));
  const vistaOndaRef = useRef(vistaOnda);
  const [menuOndas, setMenuOndas] = useState(null);   // 'A' o 'B' (que BPM se esta corrigiendo), 'onda' (las vistas) o null: uno a la vez
  // Avisos del motor → a lo sumo UN render por cuadro. `pendienteRef` se apaga en cada render ya pintado
  // (useLayoutEffect de abajo): si el ratón ya forzó el render, el cuadro no repite otro.
  const pendienteRef = useRef(false);
  // 1a T4b: el arrastre de una perilla llama a su setter EN SILENCIO (enSilencio): sin render por cuadro; al soltar, refrescar.
  const silencioRef = useRef(false);
  const enSilencio = useCallback((fn) => { silencioRef.current = true; try { return fn(); } finally { silencioRef.current = false; } }, []);
  const controlesRef = useRef({ A: null, B: null });   // AbortController de la carga en curso por deck
  // 1a T5: cada PerillaDj montada deja acá su pintor ('lado:tipo' → (v, sinSync) => …). El MIDI de una perilla llama al
  // setter en silencio y después pinta ESA perilla con el valor que el motor ya tiene: 0 renders por mensaje.
  const perillasRef = useRef(new Map());
  // 3a-2 (D19): un CUE de transporte por lado (nuevoCue) sobre el deck de ESTE motor. Vive en un ref para que el MIDI
  // (sub-paso 4) use las mismas instancias. Con StrictMode el efecto corre dos veces: la limpieza cancela los suyos y el
  // segundo montaje los reemplaza, así que nunca hay dos por deck.
  const transportesRef = useRef({ A: null, B: null });
  // DJ-TREN-1, bloque 3: el giro del plato de cada lado (jog.js), el mismo para el raton y para la DDJ. EN SILENCIO: buscar en
  // pausa avisa en cada movimiento y no debe costar un render; la posicion, la marca y el anillo los escribe el rAF.
  const jogsRef = useRef({ A: null, B: null });
  const girarPlato = useCallback((lado, grados, t) => enSilencio(() => !!jogsRef.current[lado]?.girar(grados, t)), [enSilencio]);
  const tomarPlato = useCallback((lado, si) => (si ? jogsRef.current[lado]?.tomar() : jogsRef.current[lado]?.soltar()), []);
  // Rebanada 7, 7a: el modo de los pads de cada deck. No se guarda: al abrir, hot cue. Un pad de la DDJ trae el suyo y la pantalla lo sigue.
  const [modosPads, setModosPads] = useState({ A: 'hotcue', B: 'hotcue' });
  const modosPadsRef = useRef(modosPads);
  modosPadsRef.current = modosPads;
  const ponerModo = useCallback((lado, modo) => setModosPads((m) => (m[lado] === modo ? m : { ...m, [lado]: modo })), []);
  const rejillaDe = (lado) => { const o = ondasRef.current[lado]; return rejillasRef.current.de(o.clave) ?? o.auto; };   // solo lee refs
  // Rebanada 7, 7d: un pad del sampler. `mano` = del raton o el teclado: solo ahi hay gesto para crear el contexto o abrir el selector.
  const archivoRef = useRef(null);
  const padVacioRef = useRef(0);
  const tocarSonido = useCallback((i, borrar, mano) => {
    const m = motorRef.current, s = m?.sampler;
    if (!s) return;
    if (borrar) { s.quitar(i).then((si) => { if (si === false) setAvisoDdj({ texto: 'El sonido se quitó, pero el navegador no lo pudo borrar: puede volver al recargar.' }); }); return; }
    const p = s.estado()[i];
    if (p?.cargando) return;
    if (p?.roto) { setAvisoDdj({ texto: `«${p.nombre}» ya no se puede leer. Quítalo con Shift+clic y elígelo otra vez.` }); return; }
    if (!p) {
      if (mano) { padVacioRef.current = i; archivoRef.current?.click(); } else setAvisoDdj({ texto: `El pad ${i + 1} del sampler está vacío. Elige un sonido con «+» en la pantalla.` });
      return;
    }
    if (mano) m.asegurarContexto();
    if ((!mano && m.contexto()?.state !== 'running') || !s.tocar(i)) setAvisoDdj({ texto: 'Para oír el sampler, toca primero un pad en la pantalla o carga una canción.' });
  }, []);
  const ponerSonido = useCallback(async (e) => {
    const archivo = e.target.files?.[0], i = padVacioRef.current, s = motorRef.current?.sampler;
    e.target.value = '';
    if (!archivo || !s) return;
    const r = await s.poner(i, archivo);
    if (!r.ok) setAvisoDdj({ texto: r.error }); else if (!r.guardado && !r.viejo) setAvisoDdj({ texto: 'El sonido sirve, pero este navegador no lo pudo guardar: al recargar se pierde.' });
  }, []);
  const tocarPadDe = useCallback((lado, i, borrar, modo = 'hotcue', mano = false) => {
    const d = motorRef.current?.decks[lado], c = transportesRef.current[lado];
    ponerModo(lado, modo);
    if (modo === 'sampler') { tocarSonido(i, borrar, mano); return; }
    if (modo !== 'hotcue') {
      const e = d?.estado();
      if (!e?.cargado) return;
      const rejilla = rejillaDe(lado), bucle = d.bucle(), decir = (error) => setAvisoDdj(error ? { texto: textoErrorTiempos(error, lado) } : null);
      if (modo === 'bucles' && cualGira({ rejilla, bucle }) === i) { d.alternarBucle(); return; }
      const plan = modo === 'bucles' ? bucleDe({ rejilla, pos: d.posicion(), n: BUCLES_T[i], duracion: e.duracion, bucle }) : saltoDe({ rejilla, n: SALTOS_T[i] });
      if (plan.error) { decir(plan.error); return; }
      cortarCue(c);   // un CUE apretado, al soltarse, desharia esto
      const hecho = modo === 'bucles' ? d.fijarBucle(plan.a, plan.b) : d.saltar(plan.ds);
      decir(hecho ? null : modo === 'bucles' ? 'final' : 'salto');
      return;
    }
    if (tocarPad({ pads: padsRef.current, deck: d, clave: d?.estado().meta?.pista?.clave, i, borrar, cortar: () => cortarCue(c) })) setVersion((v) => v + 1);
  }, [ponerModo, tocarSonido]);
  const tocarPadMano = useCallback((lado, i, borrar, modo) => tocarPadDe(lado, i, borrar, modo, true), [tocarPadDe]);
  // DJ-TREN-3, bloque 2: IN, OUT y RELOOP, del raton, el teclado y la DDJ. Si algo cambia, el deck avisa y la consola se repinta.
  const tocarBucle = useCallback((lado, accion) => {
    const d = motorRef.current?.decks[lado];
    if (accion === 'in') d?.marcarEntrada(); else if (accion === 'out') d?.marcarSalida(); else if (accion === 'reloop') d?.alternarBucle();
  }, []);
  // DJ-TREN-3, bloque 3: BROWSE, LOAD y el CUE de audifonos de la DDJ. Un mensaje MIDI no es un gesto: nunca crea un contexto de
  // audio; si falta, se avisa. Lo que hacen se arma mas abajo (accionDdj), donde estan cargar y los audifonos.
  const mandoRef = useRef(null);
  const accionDdjRef = useRef(null);
  const [avisoDdj, setAvisoDdj] = useState(null);
  useEffect(() => {
    const m = crearMotor({ alFallarTono: (lado) => setAvisoDdj({ texto: `No se pudo encender TONO en el deck ${lado}. Revisa tu conexión y recarga la página.` }) });
    motorRef.current = m;
    const transportes = { A: nuevoCue(m.decks.A), B: nuevoCue(m.decks.B) };
    transportesRef.current = transportes;
    const jogs = { A: crearJog(m.decks.A, { rpm: RPM_PLATO }), B: crearJog(m.decks.B, { rpm: RPM_PLATO }) };
    jogsRef.current = jogs;
    // Ventana sin foco o pestaña oculta con un CUE apretado: se suelta (el pointerup o el keyup pueden no llegar nunca).
    // La DDJ tambien olvida el suyo (olvidarCues): si no, sin su soltar, el toque siguiente se ignoraria.
    const soltarTodos = () => { let hubo = false; midiRef.current?.olvidarCues(); for (const lado of LADOS) { hubo = cortarCue(transportes[lado]) || hubo; jogs[lado].soltar(); } if (hubo) setVersion((v) => v + 1); };
    const alOcultar = () => { if (document.visibilityState === 'hidden') soltarTodos(); };
    window.addEventListener('blur', soltarTodos);
    document.addEventListener('visibilitychange', alOcultar);
    let cuadro = 0;
    const quitar = m.suscribir(() => {
      if (silencioRef.current) return;
      pendienteRef.current = true;
      if (cuadro) return;
      cuadro = requestAnimationFrame(() => { cuadro = 0; if (pendienteRef.current) setVersion((v) => v + 1); });
    });
    const conexion = crearConexionMidi({
      motor: m, diag, alCambiar: () => setMidi(conexion.estado()), silencio: enSilencio,
      alPerilla: (lado, tipo) => (tipo === 'tempo' ? pintarTempo(vistasRef.current[lado], m.tempo(lado)) : perillasRef.current.get(`${lado}:${tipo}`)?.(m.mezcla().canal[lado][CANAL_TIRA[tipo]], conexion.sinSincronizar(lado, tipo))),
      // Sub-paso 4: los transportes LOCALES de este efecto (no el ref): con StrictMode cada conexion usa los suyos.
      alTransporte: (lado, accion) => { if (accionMidi(transportes[lado], accion)) setVersion((v) => v + 1); },
      alJog: (lado, grados, t) => { enSilencio(() => jogs[lado].girar(grados, t)); },
      alToque: (lado, si) => { marcarPlato(vistasRef.current[lado]?.plato, 'tocado', si); if (si) jogs[lado].tomar(); else jogs[lado].soltar(); },
      alPad: (lado, i, borrar, modo) => { const m = modo ?? modosPadsRef.current[lado]; if (!borrar || m === 'hotcue') tocarPadDe(lado, i, borrar, m); },   // null = la controladora no dijo en que modo esta: vale el de la pantalla
      alBoton: (accion, lado) => { if (accion.startsWith('bucle-')) tocarBucle(lado, accion.slice(6)); else if (accion.startsWith('modo-')) ponerModo(lado, accion.slice(5)); else accionDdjRef.current?.(accion, lado); },
      alIntensidad: (v) => { accionDdjRef.current?.('fx-cuanto', v); },
      alBrowse: (pasos) => { mandoRef.current?.mover(pasos); },
    });
    midiRef.current = conexion;
    setMidi(conexion.estado());
    conexion.autoConectar();
    m.sampler.traer();
    const expuesto = diag ? { stats: () => conexion.stats(), reiniciar: () => conexion.reiniciar() } : null;
    if (expuesto) window.__djMidi = expuesto;
    // Sub-paso e2b: el cue a audífonos desde la consola, antes de que exista el selector. Envoltorios finos
    // del motor; sólo con ?diag=1. fijarCue(lado, true) crea el contexto de cue y NECESITA UN GESTO DEL
    // USUARIO (si no, el contexto nace 'suspended'): desde la consola de Edge sirve porque la página ya
    // tuvo clics (la activación del usuario queda pegada a la página). Ej.: tras «Cargar» y play en A,
    //   const s = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audiooutput');
    //   await __djCue.fijarSalidaCue(s[1].deviceId, s[1].label); __djCue.fijarCue('A', true); __djCue.diag();
    // Con la DDJ-400 (audífonos en los canales 3-4): __djCue.fijarSalidaCue(id, nombre, { canales: '3-4' }).
    // Abrir la salida sin encender los audífonos de ningún lado (e3a): __djCue.fijarSalidaCue(id, nombre, { canales: '3-4', abrir: true }).
    const expuestoCue = diag ? {
      fijarSalidaCue: (deviceId, nombre, opciones) => m.fijarSalidaCue(deviceId, nombre, opciones),
      fijarCue: (lado, activo) => m.fijarCue(lado, activo),
      fijarVolumenCue: (v) => m.fijarVolumenCue(v),
      fijarDesfaseCue: (ms) => m.fijarDesfaseCue(ms),
      cue: () => m.cue(),
      diag: () => m.diagCue(),
    } : null;
    if (expuestoCue) window.__djCue = expuestoCue;
    setVersion((v) => v + 1);
    const controles = controlesRef.current, ondas = ondasRef.current;
    return () => {
      quitar();
      cancelAnimationFrame(cuadro);
      window.removeEventListener('blur', soltarTodos);
      document.removeEventListener('visibilitychange', alOcultar);
      for (const lado of LADOS) cortarCue(transportes[lado]);   // antes de cerrar el motor: el deck todavía responde
      if (transportesRef.current === transportes) transportesRef.current = { A: null, B: null };
      if (jogsRef.current === jogs) jogsRef.current = { A: null, B: null };
      for (const lado of LADOS) { controles[lado]?.abort(); controles[lado] = null; ondas[lado].buffer = null; }
      m.cerrar();          // también cierra la conexión MIDI (alCerrar)
      conexion.cerrar();   // idempotente
      if (expuesto && window.__djMidi === expuesto) delete window.__djMidi;
      if (expuestoCue && window.__djCue === expuestoCue) delete window.__djCue;
      if (motorRef.current === m) motorRef.current = null;
      if (midiRef.current === conexion) midiRef.current = null;
    };
  }, [diag, tocarPadDe, tocarBucle, ponerModo]);
  useLayoutEffect(() => { pendienteRef.current = false; });
  const conectarMidi = useCallback(() => { midiRef.current?.conectar(); }, []);

  const [ui, setUi] = useState({ A: DECK_VACIO, B: DECK_VACIO });
  const ponerUi = useCallback((lado, cambios) => setUi((u) => ({ ...u, [lado]: { ...u[lado], ...cambios } })), []);

  // Rebanada 6, 6b: lo que sale del buffer despues de los picos, por partes y a lo sumo una vez por carga (o.pidio). La rejilla automatica
  // (motor/ritmo.js) no se calcula si la pista ya trae una corregida; las bandas, solo con una vista que las use.
  const pedir = useCallback(async (lado, que, calcular) => {
    const m = motorRef.current, o = ondasRef.current[lado], { gen, buffer } = o;
    if (!m || !buffer || !o.picos || o[que] || o.pidio[que] === gen) return;
    o.pidio[que] = gen;
    const vigente = () => motorRef.current === m && o.gen === gen;
    let r = null;
    try { r = await calcular(buffer, { vigente }); } catch { /* sin ese dato: el deck funciona igual */ }
    if (!vigente()) return;
    o[que] = que === 'auto' ? deAnalisis(r) : r;
    refrescar();
  }, [refrescar]);
  const pedirRitmo = useCallback((lado) => { if (!rejillasRef.current.de(ondasRef.current[lado].clave)) pedir(lado, 'auto', analizarRitmo); }, [pedir]);
  const pedirBandas = useCallback((lado) => { if (usaBandas(vistaOndaRef.current)) pedir(lado, 'bandas', calcularBandas); }, [pedir]);
  const elegirVista = useCallback((id) => {
    if (id === vistaOndaRef.current) return;
    vistaOndaRef.current = id;
    setVistaOnda(id);
    almacen.escribir(CLAVE_ONDA, id);
    for (const lado of LADOS) pedirBandas(lado);
  }, [almacen, pedirBandas]);
  const afinandoRef = useRef(new Map());   // clave -> la tanda de toques que se esta afinando
  // Una correccion es de la pista: vale en los dos decks. null = volver a la automatica.
  const corregirRitmo = useCallback((lado, rejilla) => {
    const { clave } = ondasRef.current[lado];
    afinandoRef.current.delete(clave);   // lo ultimo que se hizo a mano manda sobre un afinado en curso
    if (rejilla) rejillasRef.current.guardar(clave, rejilla); else rejillasRef.current.borrar(clave);
    for (const l of LADOS) pedirRitmo(l);
    refrescar();
  }, [pedirRitmo, refrescar]);
  // Los toques dan el tempo aproximado y cual es el 1; el analisis los afina para toda la pista (rejilla.js, afinar).
  const ritmoTocado = useCallback(async (lado, toques, clave) => {
    const base = deToques(toques), m = motorRef.current, o = ondasRef.current[lado], { gen, buffer } = o;
    if (!m || !base || !buffer || o.clave !== clave) return;
    const afinandoAhora = afinandoRef.current;
    afinandoAhora.set(clave, toques);
    refrescar();
    const vigente = () => motorRef.current === m && o.gen === gen && afinandoAhora.get(clave) === toques;
    let fina = base;
    try { fina = await afinar(base, (cerca) => analizarRitmo(buffer, { cerca, vigente })); } catch { /* valen los toques */ }
    if (vigente()) corregirRitmo(lado, fina);
    else if (afinandoAhora.get(clave) === toques) afinandoAhora.delete(clave);
  }, [corregirRitmo, refrescar]);

  // `ddj`: la pidio LOAD. Usa el contexto que ya existe (no lo crea ni abre la salida de audifonos) y, si el deck empezo a sonar
  // mientras bajaba, no lo pisa.
  const cargar = useCallback(async (lado, pista, { forzar = false, ddj = false } = {}) => {
    // El contexto se crea ANTES de revisar la pista, dentro del clic (el gesto que Chrome pide): así
    // antesDeBajar estima la memoria con su sampleRate REAL (decodeAudioData remuestrea a esa tasa).
    // Consecuencia: el primer clic en «A»/«B» crea el AudioContext aunque la pista se rechace (y, desde e4a,
    // abre la salida de cue restaurada aunque la pista se rechace).
    const m = motorRef.current;
    const contexto = ddj ? m?.contexto() : m?.asegurarContexto();
    if (!contexto) return;
    // Sub-paso e4a: la salida de audífonos restaurada (elegida sin contexto) se abre en este mismo clic, así un error
    // de la salida se ve al cargar y no al primer Cue en plena mezcla. Sin salida pendiente no hace nada; no espera.
    if (!ddj) m.abrirSalidaCue();
    const pre = antesDeBajar(pista, { tasa: contexto.sampleRate });
    if (!pre.ok) { ponerUi(lado, { aviso: pre.error.mensaje, confirmar: null }); return; }
    if (pre.aviso && !forzar) { ponerUi(lado, { aviso: pre.aviso, confirmar: pista }); if (ddj) setAvisoDdj({ texto: TEXTOS_DDJ.otraVez(lado) }); return; }
    controlesRef.current[lado]?.abort();
    const ctrl = new AbortController();
    controlesRef.current[lado] = ctrl;
    ponerUi(lado, { cargando: { pista, pct: null }, aviso: null, confirmar: null });
    let ultimoPct = -1;
    const r = await cargarPista(pista, {
      contexto, bajar: (p, o) => proveedorRef.current.bajar(p, o), signal: ctrl.signal,
      onProgreso: ({ recibidos, total }) => {
        const pct = total ? Math.floor((recibidos / total) * 100) : null;
        if (pct === ultimoPct) return;
        ultimoPct = pct;
        ponerUi(lado, { cargando: { pista, pct } });
      },
    });
    if (ctrl.signal.aborted || controlesRef.current[lado] !== ctrl) return;   // otra carga o desmontaje
    controlesRef.current[lado] = null;
    // Si falla, el deck queda EXACTAMENTE como estaba (lo cargado antes sigue ahí): sólo sale el aviso.
    if (!r.ok) { ponerUi(lado, { cargando: null, aviso: r.error.mensaje }); return; }
    if (ddj && m.decks[lado].estado().sonando) { ponerUi(lado, { cargando: null }); setAvisoDdj({ texto: TEXTOS_DDJ.sonando(lado) }); return; }
    // 3a-2: otra pista en el deck: se corta un CUE en curso y el punto cue vuelve a 0 (reiniciar, R11 de transporte.js).
    const cueLado = transportesRef.current[lado];
    cortarCue(cueLado);
    m.decks[lado].cargarBuffer(r.buffer, { pista, registro: r.registro });
    cueLado?.t.reiniciar();
    ponerUi(lado, { cargando: null, aviso: null });
    // DJ-TREN-1, bloque 4: la onda, del MISMO buffer ya decodificado y por partes (onda.js). Otra pista o la consola cerrada la
    // cortan; mientras se calcula, la onda va vacia y el deck ya se puede tocar.
    const onda = ondasRef.current[lado];
    const gen = ++onda.gen;
    onda.picos = onda.bandas = onda.auto = null;
    onda.buffer = r.buffer;
    onda.clave = pista.clave;
    if (onda.canvas) delete onda.canvas.dataset.picos;
    calcularPicos(r.buffer, { vigente: () => motorRef.current === m && onda.gen === gen }).then((picos) => {
      if (!picos) return;
      onda.picos = picos;
      if (onda.canvas) onda.canvas.dataset.picos = String(picos.length);
      pedirRitmo(lado);
      pedirBandas(lado);
    }, () => { if (onda.gen === gen) { onda.auto = SIN_REJILLA; refrescar(); } /* sin onda ni BPM: el deck funciona igual */ });
  }, [ponerUi, pedirRitmo, pedirBandas, refrescar]);

  // DJ-TREN-2, bloque 3: el tempo. El fader va en silencio y pinta sus nodos (0 renders); el rango si repinta (cambia su boton).
  const moverTempo = useCallback((lado, v) => {
    const m = motorRef.current;
    if (m && enSilencio(() => m.fijarTempo(lado, v))) pintarTempo(vistasRef.current[lado], m.tempo(lado));
  }, [enSilencio]);
  const cambiarTono = useCallback((lado) => {
    const m = motorRef.current;
    if (m) { m.fijarTono(lado, !m.tono(lado)); refrescar(); }   // si no se puede cargar, el motor lo apaga y avisa (alFallarTono)
  }, [refrescar]);
  const cambiarRango = useCallback((lado) => { const m = motorRef.current; if (m?.fijarRangoTempo(lado, siguienteRango(m.tempo(lado).rango))) refrescar(); }, [refrescar]);
  // Rebanada 6, 6c: SYNC, del raton, el teclado y la DDJ. El tempo cambia siempre; el salto a los golpes del otro, solo con los dos sonando.
  const sincronizar = useCallback((lado) => {
    const m = motorRef.current;
    if (!m) return;
    const datos = (l) => { const o = ondasRef.current[l]; return { cargado: !!o.buffer, rejilla: rejillasRef.current.de(o.clave) ?? o.auto, tasa: m.tempo(l).tasa }; };
    const mia = datos(lado), otra = datos(lado === 'A' ? 'B' : 'A'), plan = planSync({ mia, otra, rango: m.tempo(lado).rango });
    if (plan.error) { setAvisoDdj({ texto: textoSync(plan, lado) }); return; }
    setAvisoDdj(null);
    m.fijarTempo(lado, plan.pos, plan.rango);
    midiRef.current?.esperarTempo(lado);
    const dos = LADOS.every((l) => m.decks[l].estado().sonando && !m.decks[l].rascando()), bucle = m.decks[lado].bucle();
    if (dos && !m.acomodar(lado, (pos, posOtra) => posSync({ mia: mia.rejilla, otra: otra.rejilla, k: plan.k, pos, posOtra, bucle }))) setAvisoDdj({ texto: textoSync({ error: 'sinGolpes', cual: 'mia' }, lado) });
    refrescar();
  }, [refrescar]);
  // Rebanada 7, 7c: el efecto al ritmo. Lo elegido va en el estado y en el ref (que lee el cuadro); la intensidad, solo en el ref. El ritmo sale
  // del deck al que se aplica (en el master, el que mas se oye); revisarEfecto lo corrige si cambio el tempo, el BPM o el lugar de la pista.
  const [efecto, setEfecto] = useState({ tipo: 'eco', tiempos: 1, destino: 'A', encendido: false, intensidad: 0.5 });
  const efectoRef = useRef({ ...efecto, puesto: null, visto: 0 });
  const rangoFxRef = useRef(null);
  const aplicarEfecto = useCallback((siempre) => {
    const m = motorRef.current, f = efectoRef.current;
    if (!m || !f.encendido) return;
    const x = m.mezcla(), oye = (l) => (m.decks[l].estado().sonando ? (l === 'A' ? 1 - x.crossfader : x.crossfader) * x.volumen[l] : -1);
    const lado = f.destino !== 'master' ? f.destino : oye('B') > oye('A') ? 'B' : 'A', o = ondasRef.current[lado];
    const r = ritmoEfecto({ rejilla: rejillasRef.current.de(o.clave) ?? o.auto, n: f.tiempos, tasa: m.tempo(lado).tasa, pos: m.decks[lado].posicion(), ahora: m.contexto()?.currentTime ?? 0 });
    const b = m.decks[lado].bucle(), vueltas = b?.activo && b.b !== null ? (b.b - b.a) / (r.segundos * m.tempo(lado).tasa) : 1, libre = !m.decks[lado].estado().sonando || m.decks[lado].rascando() || vueltas < 0.98 || Math.abs(vueltas - Math.round(vueltas)) > 0.02;
    if (!siempre && f.puesto && !seCorrio(f.tipo, f.puesto, r, libre)) return;
    if (siempre !== 'intensidad' || !f.puesto) f.puesto = r;
    m.fijarEfecto({ tipo: f.tipo, destino: f.destino, intensidad: f.intensidad, ...f.puesto });
  }, []);
  const cambiarEfecto = useCallback((cambio) => {
    const f = efectoRef.current, m = motorRef.current;
    if (cambio.encendido && !m?.contexto()) { setAvisoDdj({ texto: 'Carga una canción antes de encender un efecto.' }); return; }
    Object.assign(f, cambio);
    const { tipo, tiempos, destino, encendido, intensidad } = f;
    setEfecto({ tipo, tiempos, destino, encendido, intensidad });
    if (encendido) aplicarEfecto(true); else { f.puesto = null; m?.fijarEfecto(null); }
  }, [aplicarEfecto]);
  const fijarIntensidad = useCallback((v) => { efectoRef.current.intensidad = v; aplicarEfecto('intensidad'); }, [aplicarEfecto]);
  const cancelarAviso = useCallback((lado) => ponerUi(lado, { aviso: null, confirmar: null }), [ponerUi]);
  // 3a-2: PLAY pasa por el transporte (R6/R7): con CUE apretado deja sonando al soltar (D6); si no, play o pausa como antes.
  const tocarPlay = useCallback((lado) => { transportesRef.current[lado]?.t.play(); }, []);
  // Sub-paso e3b (desde 3a-1, «Audífonos A/B» bajo la tira de su canal): enciende o apaga los audífonos de ese lado.
  // Dentro del clic (el primero puede crear el contexto de cue).
  const alternarCue = useCallback((lado) => {
    const m = motorRef.current;
    if (m && m.fijarCue(lado, !m.cue().activo[lado])) refrescar();
  }, [refrescar]);

  // Tiempo de los decks: un rAF mientras la consola está montada, escribiendo sólo si cambió. Desde 3a-3 el MISMO cuadro
  // escribe el plato (la marca y el anillo), por ref y sin React.
  // { tiempo, rango, arrastrando, ultimo, ultimoTxt, plato, marca, anillo, ultimoAng, ultimoOff, dur }
  const vistasRef = useRef({ A: null, B: null });
  // DJ-TREN-1, bloque 4: la onda de cada lado = { canvas, g, picos, gen, hecho } y, desde 6b, { buffer, clave, auto, bandas, pidio }. `hecho` = lo ultimo dibujado (posicion en
  // pixeles, picos, color y tamano): si nada cambio, el cuadro no dibuja.
  const ondasRef = useRef({ A: nuevaOnda(), B: nuevaOnda() });
  const ritmosRef = useRef({ A: {}, B: {} });   // los nodos del BPM de cada lado (pintarBpm)
  const medidoresRef = useRef(null);   // DJ-TREN-3: las barras de nivel (MedidorDj.jsx), escritas por el mismo cuadro
  if (!medidoresRef.current) medidoresRef.current = crearMedidores();
  useEffect(() => {
    let id = 0;
    // 3a-3 (D14/D23): con movimiento reducido la marca queda fija en 0 grados y el anillo sigue (es el progreso).
    const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    let quieto = !!mq?.matches;
    const alMovimiento = (e) => { quieto = e.matches; };
    mq?.addEventListener?.('change', alMovimiento);
    const paso = (t) => {
      const m = motorRef.current;
      if (efectoRef.current.encendido && t - efectoRef.current.visto > 200) { efectoRef.current.visto = t; aplicarEfecto(false); }
      pintarMedidores(medidoresRef.current, m, t, decksRef.current?.dataset.cols === 'tres');
      for (const lado of LADOS) {
        const v = vistasRef.current[lado];
        if (!m || !v?.tiempo || !v.rango) continue;
        const pos = m.decks[lado].posicion();
        const txt = mmss(pos);
        if (txt !== v.ultimoTxt) { v.tiempo.textContent = txt; v.ultimoTxt = txt; }
        if (!v.arrastrando && pos !== v.ultimo) { v.rango.value = String(pos); v.ultimo = pos; }
        // El giro sale de la POSICIÓN (plato.js), nunca del reloj: en pausa no cambia y un seek lo mueve con ella.
        if (v.marca) {
          const ang = quieto ? 0 : Math.round(anguloPlato(pos, RPM_PLATO) * 100) / 100;
          if (ang !== v.ultimoAng) { v.marca.setAttribute('transform', `rotate(${ang} ${PLATO_C} ${PLATO_C})`); v.ultimoAng = ang; }
        }
        if (v.anillo) {
          const off = offsetAnillo(pos, v.dur, PLATO_CIRC);
          if (debeEscribirAnillo(off, v.ultimoOff)) { v.anillo.setAttribute('stroke-dashoffset', off.toFixed(2)); v.ultimoOff = off; }
        }
        const o = ondasRef.current[lado], corregida = rejillasRef.current.de(o.clave), rejilla = corregida ?? o.auto;
        pintarBpm(ritmosRef.current[lado], { cargado: !!o.buffer, rejilla, tasa: m.tempo(lado).tasa, corregida: !!corregida });
        if (o.g && o.cssAncho > 0) {
          const k = Math.min(2, window.devicePixelRatio || 1);
          const ancho = Math.round(o.cssAncho * k), alto = Math.round(o.cssAlto * k), color = coloresRef.current[lado];
          // Con tempo entran mas o menos segundos de pista: la onda pasa a la velocidad de siempre y los golpes quedan a la distancia
          // que se oye (dos pistas a la misma velocidad se ven parejas).
          const seg = SEGUNDOS_VISTA * m.tempo(lado).tasa;
          const px = o.picos || m.decks[lado].bucle() ? Math.round((pos * ancho * 4) / seg) / 4 : 0;   // al cuarto de pixel
          const h = o.hecho, bucle = m.decks[lado].bucle(), vista = vistaOndaRef.current;
          if (!h || h.rejilla !== rejilla || h.vista !== vista || h.bandas !== o.bandas || h.bucle !== bucle || h.px !== px || h.seg !== seg || h.picos !== o.picos || h.color !== color || h.ancho !== ancho || h.alto !== alto) {
            // El tamaño se aplica pegado al dibujo: asignarlo borra el canvas, y al redimensionar se vería vacío.
            if (o.canvas.width !== ancho) o.canvas.width = ancho;
            if (o.canvas.height !== alto) o.canvas.height = alto;
            dibujarOnda(o.g, { picos: o.picos, pos: (px * seg) / ancho, ancho, alto, color, segundos: seg, bucle, vista, bandas: o.bandas, rejilla, duracion: v.dur, k });
            o.hecho = { rejilla, vista, bandas: o.bandas, bucle, px, seg, picos: o.picos, color, ancho, alto };
          }
        }
      }
      id = requestAnimationFrame(paso);
    };
    id = requestAnimationFrame(paso);
    return () => { cancelAnimationFrame(id); mq?.removeEventListener?.('change', alMovimiento); };
  }, [aplicarEfecto]);

  // DJ-TREN-1, bloque 2: deck A | mezclador | deck B. data-cols = 'tres' si el ancho PROPIO de la consola alcanza
  // (TRES_COLS_PX), 'dos' si los decks van arriba y el mezclador debajo, 'una' si ademas las dos tiras de perillas no caben
  // lado a lado y 'pila' si tampoco los dos decks. Se escribe sobre el nodo (ResizeObserver), sin pasar por React.
  const decksRef = useRef(null);
  useLayoutEffect(() => {
    const el = decksRef.current;
    if (!el) return undefined;
    const fijar = (ancho) => {
      const c = ancho >= TRES_COLS_PX ? 'tres' : ancho >= DOS_TIRAS_PX ? 'dos' : ancho >= DOS_DECKS_PX ? 'una' : 'pila';
      if (el.dataset.cols === c) return;
      el.dataset.cols = c;
      for (const f of el.querySelectorAll('.dj-vol-a input, .dj-vol-b input')) f.setAttribute('aria-orientation', c === 'tres' ? 'vertical' : 'horizontal');
    };
    fijar(el.getBoundingClientRect().width);
    if (typeof ResizeObserver !== 'function') return undefined;
    const ro = new ResizeObserver((es) => { for (const e of es) fijar(e.borderBoxSize?.[0]?.inlineSize ?? e.contentRect.width); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const motor = motorRef.current;
  const cue = motor?.cue() ?? null;
  const [cueFalta, setCueFalta] = useState(null);   // e4b: el nombre visible de la salida que falta (CueDj, alFaltar)
  accionDdjRef.current = (accion, lado) => {
    const m = motorRef.current, avisar = (texto) => setAvisoDdj({ texto });
    if (!m) return;
    if (accion.startsWith('fx-')) {
      const que = accion.slice(3), f = efectoRef.current, paso = (n) => TIEMPOS_EFECTO[TIEMPOS_EFECTO.indexOf(f.tiempos) + n];
      if (que === 'cuanto') { fijarIntensidad(lado); if (rangoFxRef.current) rangoFxRef.current.value = String(lado); }   // aca `lado` es el valor
      else if (que === 'encender') cambiarEfecto({ encendido: !f.encendido });
      else if (que.startsWith('tocar-')) { const tipo = que.slice(6), ya = f.encendido && f.tipo === tipo && f.destino === lado; cambiarEfecto(ya ? { encendido: false } : { tipo, destino: lado, encendido: true }); }
      else if (que === 'siguiente') cambiarEfecto({ tipo: EFECTOS[(EFECTOS.indexOf(f.tipo) + 1) % EFECTOS.length] });
      else if (que === 'menos' || que === 'mas') { const n = paso(que === 'mas' ? 1 : -1); if (n) cambiarEfecto({ tiempos: n }); }
      else cambiarEfecto({ destino: que });
    } else if (accion === 'sync') sincronizar(lado);
    else if (accion === 'tono') cambiarTono(lado);
    else if (accion === 'cargar') {
      const pista = mandoRef.current?.elegida();
      if (m.decks[lado].estado().sonando) avisar(TEXTOS_DDJ.sonando(lado));
      else if (!pista) avisar(TEXTOS_DDJ.sinElegida);
      else if (!m.contexto()) avisar(TEXTOS_DDJ.sinAudio);
      else {
        setAvisoDdj(null);
        mandoRef.current.revelar();
        decksRef.current?.querySelector(`.dj-deck[data-lado="${lado}"]`)?.scrollIntoView({ block: 'nearest' });
        // Una pista que pide confirmar («Cargar igual»): LOAD otra vez, con la misma elegida, la confirma.
        cargar(lado, pista, { ddj: true, forzar: ui[lado].confirmar?.id === pista.id });
      }
    } else if (accion === 'audifonos') {
      const e = m.cue(), b = estadoBotonCue(e.estado, cueFalta);
      if (!b.habilitado) avisar(b.titulo);
      else if (!e.activo[lado] && !m.contextoCue()) avisar(TEXTOS_DDJ.sinAudifonos(lado));
      else { setAvisoDdj(null); alternarCue(lado); }
    }
  };
  const textosA = textosCanal(motor, cue, cueFalta, 'A'), textosB = textosCanal(motor, cue, cueFalta, 'B');
  const deck = (lado) => (
    <Deck lado={lado} deck={motor?.decks[lado] ?? null} estado={motor?.decks[lado].estado() ?? null}
      ui={ui[lado]} vistas={vistasRef.current} onCargar={cargar} onCancelar={cancelarAviso}
      cueActivo={!!cue?.activo[lado]} Insignia={Insignia} color={colores[lado]} diag={diag}
      colores={colores} onElegirColor={elegirColorDeck} menuAbierto={menuColor === lado} onMenuColor={setMenuColor}
      transporte={transportesRef.current[lado]} onPlay={tocarPlay} onGirar={girarPlato} onTomar={tomarPlato} refrescar={refrescar}
      puntos={padsRef.current.de(motor?.decks[lado].estado().meta?.pista?.clave)} onPad={tocarPadMano} sonidos={motor?.sampler.estado()} modo={modosPads[lado]} onModo={ponerModo} rejilla={rejillaDe(lado)} onBucle={tocarBucle}
      tempo={motor?.tempo(lado) ?? null} onTempo={moverTempo} onRango={cambiarRango} tono={!!motor?.tono(lado)} onTono={cambiarTono} onSync={sincronizar} hayDos={LADOS.every((l) => motor?.decks[l].estado().cargado)} />
  );
  const ritmo = (lado) => {
    const o = ondasRef.current[lado], corregida = rejillasRef.current.de(o.clave);
    return (
      <RitmoDj lado={lado} color={colores[lado]} reg={ritmosRef.current[lado]} clave={o.clave} abierto={menuOndas === lado} onAbrir={setMenuOndas}
        rejilla={corregida ?? o.auto} corregida={!!corregida} afinando={afinandoRef.current.has(o.clave)} cargado={!!o.buffer} sonando={!!motor?.decks[lado].estado().sonando}
        posicion={() => motorRef.current?.decks[lado].posicion() ?? 0} onCorregir={corregirRitmo} onRitmo={ritmoTocado} />
    );
  };
  return (
    <>
      <AvisoDdj aviso={avisoDdj} onFin={setAvisoDdj} />
      <input ref={archivoRef} type="file" accept="audio/*,.flac" className="dj-archivo" hidden tabIndex={-1} aria-label="Sonido para el sampler" onChange={ponerSonido} />
      <div className="dj-panel-ondas">
        <div className="dj-ritmos">{ritmo('A')}{ritmo('B')}</div>
        <OndasDj ondas={ondasRef.current} />
        <VistasDj vista={vistaOnda} color={colores.A} abierto={menuOndas === 'onda'} onAbrir={setMenuOndas} onElegir={elegirVista} />
      </div>
      <div className="dj-decks" ref={decksRef}>
        {deck('A')}
        <MezclaDj motor={motor} refrescar={refrescar} enSilencio={enSilencio} midi={midi} onConectarMidi={conectarMidi}
          conexion={midiRef.current} registro={perillasRef.current} cue={cue} colores={colores} botones={{ A: textosA.boton, B: textosB.boton }} onCue={alternarCue}
          medidores={medidoresRef.current} />
        {deck('B')}
        <LectorNotas textos={{ A: textosA, B: textosB }} />
        {(textosA.texto || textosB.texto) && (
          <div className="dj-canal-notas">
            <NotaCanal lado="A" textos={textosA} otro={textosB} color={colores.A} />
            <NotaCanal lado="B" textos={textosB} otro={textosA} color={colores.B} />
          </div>
        )}
      </div>
      <div className="dj-extras">
        <EfectosDj efecto={efecto} onCambiar={cambiarEfecto} onIntensidad={fijarIntensidad} rango={rangoFxRef} />
        <GrabarDj motor={motor} onError={(texto) => setAvisoDdj({ texto })} />
      </div>
      <CueDj motor={motor} refrescar={refrescar} alFaltar={setCueFalta} almacen={almacen} />
      <BibliotecaDj onCargar={cargar} biblioteca={proveedor.biblioteca} Insignia={Insignia} mando={mandoRef} />
    </>
  );
}

// DJ-TREN-1, bloque 4: las dos ondas, A arriba y B abajo, entre el BPM de cada una y el boton de la vista; la linea fija del centro es donde va la pista
// (dj.css). Decorativas (aria-hidden: la posicion la dicen la barra y los tiempos). React monta los canvas una vez; el
// ResizeObserver solo anota su tamano CSS, y el rAF de la consola les pone los pixeles (a lo sumo 2 por pixel CSS) y los dibuja. Con movimiento reducido
// siguen avanzando, como el anillo: son la posicion de la pista, no un adorno.
function OndasDj({ ondas }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const lienzos = LADOS.map((lado) => [ondas[lado], ref.current.querySelector(`canvas[data-lado="${lado}"]`)]);
    const medir = () => { for (const [o, c] of lienzos) { o.cssAncho = c.clientWidth; o.cssAlto = c.clientHeight; } };
    for (const [o, c] of lienzos) { o.canvas = c; o.g = c.getContext('2d'); }
    medir();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(medir) : null;
    ro?.observe(ref.current);
    return () => { ro?.disconnect(); for (const [o] of lienzos) { o.canvas = null; o.g = null; o.hecho = null; } };
  }, [ondas]);
  return (
    <div className="dj-ondas" ref={ref} aria-hidden="true">
      {LADOS.map((lado) => <canvas key={lado} className="dj-onda" data-lado={lado} />)}
    </div>
  );
}

// 3a-2: el botón CUE de transporte (D18: momentáneo, apretar y soltar; sin aria-pressed, data-apretado="1" mientras
// está apretado). Puntero principal con captura, o Enter sin repetición; Espacio no hace nada (D15): desde 3a-3 el botón
// tapa él mismo su keydown y su keyup, sin depender de que el host tape el click nativo que sigue a soltar Espacio.
// Soltar, pointercancel, perder la captura o el foco: se suelta una sola vez por gesto (cortarCue). El click sólo actúa
// sin un gesto antes (D17: la tecnología asistiva activa el botón sin puntero ni teclado) y es un toque rápido.
function CueTransporte({ lado, c, cargado, refrescar }) {
  const apretar = (gesto) => { apretarGesto(c, gesto); refrescar(); };
  const soltar = (gesto, sinClick) => { if (soltarGesto(c, gesto, sinClick)) refrescar(); };
  return (
    <button type="button" className="dj-btn dj-cue-transporte" data-lado={lado} disabled={!cargado || !c}
      data-apretado={c?.t.estado().cueApretado ? '1' : undefined}
      aria-label={`CUE del deck ${lado}`} title={TITULO_CUE_TRANSPORTE}
      onPointerDown={(e) => {
        if (!c || e.button !== 0 || c.gesto) return;
        c.tragarClick = true;
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* sin un puntero activo con ese id */ }
        apretar('puntero');
      }}
      onPointerUp={() => soltar('puntero', false)}
      onPointerCancel={() => soltar('puntero', true)}
      onLostPointerCapture={() => soltar('puntero', false)}
      onKeyDown={(e) => {
        if (e.key === ' ') { e.preventDefault(); return; }   // D15: Espacio no aprieta ni activa el botón
        if (e.key !== 'Enter' || !c) return;   // cualquier otra tecla no hace nada acá
        e.preventDefault();                     // sin el click que Enter sintetiza en un botón
        if (e.repeat || c.gesto) return;
        apretar('enter');
      }}
      onKeyUp={(e) => {
        if (e.key === ' ') { e.preventDefault(); return; }   // sin el click nativo que sigue a soltar Espacio
        if (e.key === 'Enter') soltar('enter', false);
      }}
      onBlur={() => { if (c?.gesto === 'puntero' || c?.gesto === 'enter') soltar(c.gesto, false); }}   // un CUE de la DDJ no se suelta por el foco
      onClick={(e) => {
        if (!c) return;
        // detail 0 = teclado o lector de pantalla: no viene detras de un gesto del raton (cuyo click pudo no llegar tras un blur).
        if (c.tragarClick) { c.tragarClick = false; if (e.detail !== 0) return; }
        if (c.gesto) return;
        c.t.apretarCue(); c.t.soltarCue(); refrescar();
      }}>
      CUE
    </button>
  );
}

// 3a-3: el PLATO de un deck (D9: min(240px, 100%) y, en tres columnas, hasta 300; cuadrado, centrado). Decorativo (D22: el SVG va aria-hidden; el progreso
// lo dicen la barra de posición y los tiempos): un aro de fondo, el anillo de progreso (su color, el del deck, llega como
// estilo inline desde el estado de colores: 3a-3c-2, D26),
// el disco con tres ranuras y la marca que gira. El anillo y la marca los escribe el rAF de la consola por ref (refAnillo,
// refMarca): React sólo pinta su offset y su giro iniciales, que no cambian entre renders (el color sí, por style).
// Los tiempos van al centro (children).
// DJ-TREN-1, bloque 3: se arrastra con el puntero (onGirar → jog.js): en pausa busca, sonando empuja o frena. El giro es el
// cambio de ANGULO del puntero alrededor del centro, a la derecha = adelante; cerca del centro el angulo no dice nada y no
// cuenta. data-girando (raton) y data-tocado (la DDJ) solo aclaran el disco; los escriben los eventos, sin React. Con el
// teclado se busca con la barra de posicion.
const CENTRO_MUERTO = 0.12;   // del ancho del plato, desde el centro
const marcarPlato = (el, cual, si) => { if (!el) return; if (si) el.dataset[cual] = '1'; else delete el.dataset[cual]; };
const CENTRO_SCRATCH = 0.283;   // hasta la ranura de adentro: ahi se rasca; mas afuera, se empuja
function PlatoDj({ lado, vista, color, cargado, onGirar, onTomar, children }) {
  const refPlato = useCallback((el) => { vista.plato = el; }, [vista]);
  const giro = useRef(null);   // { id, ang, rasca } del arrastre en curso
  const enCentro = (e) => { const r = e.currentTarget.getBoundingClientRect(); return Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) < r.width * CENTRO_SCRATCH; };
  const angulo = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
    return Math.hypot(x, y) < r.width * CENTRO_MUERTO ? null : (Math.atan2(y, x) * 180) / Math.PI;
  };
  const alApretar = (e) => {
    if (!cargado || e.button !== 0 || giro.current) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* sin un puntero activo con ese id */ }
    giro.current = { id: e.pointerId, ang: angulo(e), rasca: enCentro(e) && !!onTomar(lado, true) };
    marcarPlato(e.currentTarget, 'girando', true);
  };
  const alMover = (e) => {
    const g = giro.current;
    if (!g || g.id !== e.pointerId) return;
    if (!(e.buttons & 1)) { alSoltar(e); return; }   // se solto fuera y no hubo captura
    const ang = angulo(e);
    if (ang !== null && g.ang !== null) onGirar(lado, difGrados(g.ang, ang), e.timeStamp);
    g.ang = ang;
  };
  const alSoltar = (e) => {
    if (giro.current?.id !== e.pointerId) return;
    const { rasca } = giro.current;
    giro.current = null;
    if (rasca) onTomar(lado, false);
    marcarPlato(e.currentTarget, 'girando', false);
  };
  const refAnillo = useCallback((el) => { vista.anillo = el; vista.ultimoOff = null; }, [vista]);
  const refMarca = useCallback((el) => { vista.marca = el; vista.ultimoAng = null; }, [vista]);
  return (
    <div className="dj-plato" ref={refPlato} data-lado={lado} data-cargado={cargado ? '1' : '0'}
      onPointerDown={alApretar} onPointerMove={alMover} onPointerUp={alSoltar} onPointerCancel={alSoltar} onLostPointerCapture={alSoltar}>
      <svg className="dj-plato-svg" viewBox={`0 0 ${2 * PLATO_C} ${2 * PLATO_C}`} aria-hidden="true" focusable="false">
        <circle className="dj-plato-aro" cx={PLATO_C} cy={PLATO_C} r={PLATO_R} strokeWidth="6" />
        {/* style sólo lleva stroke: stroke-dashoffset es ATRIBUTO y lo escribe el rAF (un style lo taparía). */}
        <circle className="dj-plato-anillo" cx={PLATO_C} cy={PLATO_C} r={PLATO_R} strokeWidth="6" ref={refAnillo} style={{ stroke: color }}
          strokeDasharray={PLATO_CIRC.toFixed(2)} strokeDashoffset={PLATO_CIRC.toFixed(2)} transform={`rotate(-90 ${PLATO_C} ${PLATO_C})`} />
        <circle className="dj-plato-disco" cx={PLATO_C} cy={PLATO_C} r="104" />
        {PLATO_RANURAS.map((r) => <circle key={r} className="dj-plato-ranura" cx={PLATO_C} cy={PLATO_C} r={r} strokeWidth="1" />)}
        <g ref={refMarca} transform={`rotate(0 ${PLATO_C} ${PLATO_C})`}>
          <line className="dj-plato-marca" x1={PLATO_C} y1="22" x2={PLATO_C} y2="54" strokeWidth="4" />
        </g>
      </svg>
      {children}
    </div>
  );
}

// 3a-3c-3 (D33): Espacio no aprieta ni activa la letra ni una muestra (el mismo tapado que el CUE, D15): el host ya tapa
// el keydown en captura, pero el keyup lo tapa cada boton por su cuenta. Enter sostenido no repite (reabriria el menu).
const tapaEspacio = (e) => { if (e.key === ' ' || (e.key === 'Enter' && e.repeat)) e.preventDefault(); };
const CHECK_MUESTRA = 'M4 8.5l3 3 5-6';

// 3a-3c-3 (D32): el menu de colores de un deck. Solo existe abierto (Deck lo monta y lo desmonta). Las 12 muestras de
// PALETA, en su orden, y «Predeterminado»; todo cambio pasa por onElegir (= elegirColorDeck, la unica via de escritura).
// Al abrir, el foco va a la muestra elegida. Cierra: elegir (devuelve el foco a la letra), Escape (idem, sin cambiar el
// color; stopPropagation para que el Escape de la app no cierre ademas la cola), un pointerdown fuera del menu y de su
// letra, y el foco que sale del menu con Tab (ahi no se devuelve: el usuario se fue a otro lado). Sin flechas.
function SelectorColor({ lado, colores, refLetra, punteroEnLetra, onElegir, onCerrar }) {
  const refCaja = useRef(null);
  useLayoutEffect(() => {
    const caja = refCaja.current;
    (caja?.querySelector('[aria-pressed="true"]') ?? caja?.querySelector('.dj-colores-fabrica'))?.focus();
  }, []);
  useEffect(() => {
    const fuera = (e) => {
      if (refCaja.current?.contains(e.target) || refLetra.current?.contains(e.target)) return;
      onCerrar(false);
    };
    document.addEventListener('pointerdown', fuera, true);
    return () => document.removeEventListener('pointerdown', fuera, true);
  }, [refLetra, onCerrar]);
  const elegir = (valor) => { onElegir(lado, valor); onCerrar(true); };
  const fabrica = nombreMuestra(colores, lado, PREDETERMINADO);
  return (
    <div ref={refCaja} id={`dj-colores-${lado}`} className="dj-colores" role="group" aria-label={`Colores del deck ${lado}`}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault(); e.stopPropagation();
        onCerrar(true);
      }}
      onBlur={(e) => {
        const a = e.relatedTarget;
        if (a && refCaja.current?.contains(a)) return;            // Tab dentro del menu
        if (a && a === refLetra.current && punteroEnLetra.current) return;   // el clic en la letra lo cierra ella
        onCerrar(false);
      }}>
      <div className="dj-colores-muestras">
        {PALETA.map((c) => {
          const elegida = c.hex === colores[lado];
          const texto = nombreMuestra(colores, lado, c.hex);
          return (
            <button key={c.hex} type="button" className="dj-colores-muestra" style={{ background: c.hex }}
              aria-label={texto} title={texto} aria-pressed={elegida ? 'true' : 'false'}
              onKeyDown={tapaEspacio} onKeyUp={tapaEspacio} onClick={() => elegir(c.hex)}>
              {elegida && (
                <svg className="dj-colores-check" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                  <path d={CHECK_MUESTRA} fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </button>
          );
        })}
      </div>
      <button type="button" className="dj-btn dj-colores-fabrica" aria-label={fabrica} title={fabrica}
        onKeyDown={tapaEspacio} onKeyUp={tapaEspacio} onClick={() => elegir(PREDETERMINADO)}>
        Predeterminado
      </button>
    </div>
  );
}

function Deck({ lado, deck, estado, ui, vistas, onCargar, onCancelar, cueActivo, Insignia, transporte, onPlay, onGirar, onTomar, refrescar, color, diag, puntos, onPad, sonidos, modo, onModo, rejilla, onBucle, tempo, onTempo, onRango, onSync, tono, onTono, hayDos,
  colores, onElegirColor, menuAbierto, onMenuColor }) {
  const cargado = !!estado?.cargado;
  // 3a-3c-3: la letra abre y cierra el menu de colores de este deck. punteroEnLetra: un pointerdown en la letra con el
  // menu abierto mueve el foco a ella antes del click; el menu no se cierra por ese blur (lo cierra el click).
  const refLetra = useRef(null);
  const punteroEnLetra = useRef(false);
  const cerrarMenu = useCallback((foco) => {
    if (foco) refLetra.current?.focus();
    onMenuColor((m) => (m === lado ? null : m));
  }, [lado, onMenuColor]);
  const pista = estado?.meta?.pista ?? null;
  const registro = estado?.meta?.registro ?? null;
  const duracion = estado?.duracion ?? 0;
  const sonando = !!estado?.sonando;

  // Refs por callback: el rAF de la consola escribe en estos nodos. `dur`: la duración que usa el anillo del plato.
  const vista = (vistas[lado] ??= { tiempo: null, rango: null, arrastrando: false, ultimo: null, ultimoTxt: null,
    plato: null, marca: null, anillo: null, ultimoAng: null, ultimoOff: null, dur: 0, tempo: null, tempoTxt: null });
  vista.dur = duracion;
  const refTiempo = useCallback((el) => { vista.tiempo = el; vista.ultimoTxt = null; }, [vista]);
  const refTempoTxt = useCallback((el) => { vista.tempoTxt = el; }, [vista]);
  useLayoutEffect(() => { pintarTempo(vista, tempo); });
  const refRango = useCallback((el) => { vista.rango = el; vista.ultimo = null; }, [vista]);

  // Barra de posición: arrastrando con el puntero sólo se mueve el número; el seek va al soltar (si
  // no, cada píxel recrearía la fuente). Con el teclado (flechas) el seek es inmediato.
  const alMover = (e) => {
    const v = Number(e.target.value);
    if (vista.arrastrando) { if (vista.tiempo) vista.tiempo.textContent = mmss(v); return; }
    deck?.seek(v);
  };
  // El fin del arrastre se escucha en window: el puntero puede soltarse fuera de la barra.
  const alApretar = (e) => {
    const el = e.currentTarget;
    vista.arrastrando = true;
    const fin = () => {
      window.removeEventListener('pointerup', fin);
      window.removeEventListener('pointercancel', fin);
      if (!vista.arrastrando) return;
      vista.arrastrando = false;
      deck?.seek(Number(el.value));
    };
    window.addEventListener('pointerup', fin);
    window.addEventListener('pointercancel', fin);
  };

  const textoEstado = ui.cargando
    ? `Cargando${ui.cargando.pct != null ? ` ${ui.cargando.pct} %` : '…'}`
    : !cargado ? 'Vacío' : sonando ? 'Sonando' : 'En pausa';
  const dataEstado = ui.cargando ? 'cargando' : !cargado ? 'vacio' : sonando ? 'sonando' : 'pausa';
  // DJ-V2 rebanada 1, 3a-1: el botón de audífonos (antes «Cue», acá) vive bajo la tira de su canal en la Mezcla (CanalDj).
  // data-cue se queda en el deck: dice si el lado está en los audífonos.
  const fader = <TempoDj lado={lado} vista={vista} rango={(tempo ?? TEMPO_INICIAL).rango} color={color} hayDos={hayDos} onTempo={onTempo} onRango={onRango} onSync={onSync} tono={tono} onTono={onTono} />;

  return (
    <section className={`dj-deck dj-deck--${lado.toLowerCase()}`} data-lado={lado} data-estado={dataEstado} data-cue={cueActivo ? '1' : '0'} aria-label={`Deck ${lado}`}
      data-bytes={registro?.bytes} data-ms-bajada={registro?.msBajada} data-ms-decodificacion={registro?.msDecodificacion}
      data-duracion={registro?.duracion} data-sample-rate={registro?.sampleRate} data-canales={registro?.canales}
      data-memoria={registro?.memoriaBytes}>
      <div className="dj-deck-cabeza">
        {/* 3a-3c-3 (D32): la letra es el boton del menu de colores, con el mismo aspecto cerrado. Es un DISCLOSURE: boton
            con aria-expanded y, solo abierto (cerrado el panel no existe en el DOM), aria-controls al id del grupo. Sin
            aria-haspopup: su valor "true" equivale a "menu", y este panel no lo es (un grupo de botones, sin flechas ni
            role="menu"); tampoco "dialog": no es modal ni atrapa el foco. */}
        <button type="button" ref={refLetra} className="dj-deck-lado" style={{ color, background: fondoLetra(color) }}
          aria-label={`Color del deck ${lado}`} aria-expanded={menuAbierto ? 'true' : 'false'}
          aria-controls={menuAbierto ? `dj-colores-${lado}` : undefined}
          title={`Cambiar el color del deck ${lado}`}
          onPointerDown={() => { punteroEnLetra.current = menuAbierto; }}
          onPointerCancel={() => { punteroEnLetra.current = false; }}
          onKeyDown={tapaEspacio} onKeyUp={tapaEspacio}
          onClick={() => { punteroEnLetra.current = false; onMenuColor((m) => (m === lado ? null : lado)); }}>
          {lado}
        </button>
        {menuAbierto && (
          <SelectorColor lado={lado} colores={colores} refLetra={refLetra} punteroEnLetra={punteroEnLetra}
            onElegir={onElegirColor} onCerrar={cerrarMenu} />
        )}
        <div className="dj-deck-pista">
          <div className="dj-deck-titulo">{pista ? pista.titulo : 'Sin pista'}</div>
          <div className="dj-deck-artista" style={{ color }}>{pista ? (pista.artista ?? '') : 'Carga una canción con el botón ' + lado}</div>
        </div>
        {pista && Insignia && <Insignia pista={pista} />}
      </div>

      {/* 3a-3 (D21): los tiempos, los MISMOS elementos de siempre, al centro del plato; la barra de posición sigue abajo. */}
      {/* DJ-TREN-2: el fader de tempo, del lado de afuera: a la izquierda en A y a la derecha en B (tambien en el orden del DOM). */}
      <div className="dj-plato-fila">
        {lado === 'A' && fader}
        <PlatoDj lado={lado} vista={vista} color={color} cargado={cargado} onGirar={onGirar} onTomar={onTomar}>
          <div className="dj-deck-tiempos">
            <span className="dj-deck-transcurrido" ref={refTiempo}>0:00</span>
            <span className="dj-deck-duracion">{mmss(duracion)}</span>
            <span className="dj-deck-tempo" style={{ color }} ref={refTempoTxt}>0,0 %</span>
            <span className="dj-deck-estado" style={{ color }}>{textoEstado}</span>
          </div>
        </PlatoDj>
        {lado === 'B' && fader}
      </div>
      <input
        type="range" className="dj-deck-seek" ref={refRango}
        min="0" max={cargado ? duracion : 0} step="any" defaultValue="0"
        disabled={!cargado} aria-label={`Posición del deck ${lado}`}
        onPointerDown={alApretar}
        onChange={alMover}
      />

      <div className="dj-deck-controles">
        {/* 3a-2: CUE a la izquierda de PLAY; «Al inicio» ya no está (D4: CUE con el punto cue en 0 hace lo mismo). */}
        <CueTransporte lado={lado} c={transporte} cargado={cargado} refrescar={refrescar} />
        <button type="button" className="dj-btn dj-play" disabled={!cargado}
          aria-label={`${sonando ? 'Pausar' : 'Reproducir'} el deck ${lado}`}
          onClick={() => onPlay(lado)}>
          {sonando ? 'Pausa' : 'Play'}
        </button>
        {/* DJ-TREN-3: el bucle en la misma fila; el estado del deck paso al centro del plato para hacerle lugar. */}
        <BucleDj lado={lado} bucle={deck?.bucle() ?? null} cargado={cargado} color={color} onBucle={onBucle} />
      </div>
      <PadsDj lado={lado} puntos={puntos} color={color} cargado={cargado} onPad={onPad} modo={modo} onModo={onModo} bucle={deck?.bucle() ?? null} rejilla={rejilla} sonidos={sonidos} />

      {/* La linea tecnica es para diagnosticar: solo con ?diag=1. Los mismos datos van siempre en los data-* del deck. */}
      {diag && registro && (
        <p className="dj-deck-registro" title={`Bajada ${registro.msBajada} ms · decodificación ${registro.msDecodificacion} ms · ${khz(registro.sampleRate)} · ${registro.canales === 1 ? '1 canal' : `${registro.canales} canales`} · ${mbTexto(registro.memoriaBytes)} en memoria`}>
          Bajada {registro.msBajada} ms · decodificación {registro.msDecodificacion} ms · {khz(registro.sampleRate)} ·{' '}
          {registro.canales === 1 ? '1 canal' : `${registro.canales} canales`} · {mbTexto(registro.memoriaBytes)} en memoria
        </p>
      )}

      {ui.aviso && (
        <div className="dj-deck-aviso" role="alert">
          <p>{ui.aviso}</p>
          {ui.confirmar ? (
            <div className="dj-deck-aviso-acciones">
              <button type="button" className="dj-btn dj-confirmar" onClick={() => onCargar(lado, ui.confirmar, { forzar: true })}>Cargar igual</button>
              <button type="button" className="dj-btn dj-cancelar" onClick={() => onCancelar(lado)}>Cancelar</button>
            </div>
          ) : (
            <button type="button" className="dj-btn dj-cancelar" onClick={() => onCancelar(lado)}>Cerrar</button>
          )}
        </div>
      )}
    </section>
  );
}

// ── Mezcla: las dos tiras de canal (1a T4b), volumen A y B y crossfader ──────────────────────────────
// Los valores se leen del motor en cada render (la consola se re-renderiza con sus avisos, agrupados por
// cuadro; con el ratón, al momento) y se cambian con sus setters, que llevan cada valor a su AudioParam
// con una rampa. El DDJ-400 llama a los mismos setters desde midi.js. Antes del primer «Cargar» no
// hay AudioContext: el setter sólo guarda el valor. Doble clic vuelve al valor por defecto.

// 1a T4b: cada tira son 5 perillas (PerillaDj) cableadas a SU lado: trim → fijarTrim, agudos/medios/graves → fijarEq y
// filtro → fijarFiltroCanal; cada una lee su valor de mezcla().canal[lado] (v de 0 a 1, centro 0,5). El slider «Filtro»
// único de V1 ya no está en pantalla. 1a T5: el MIDI también va por canal (midi.js, MAPA_DDJ400: 7:23 → Filtro A,
// 7:24 → Filtro B); desde 1a T6 el motor ya no tiene fijarFiltro. sinSync = la marca «sin sincronizar» (conexion.sinSincronizar).
const TIPOS_TIRA = ['trim', 'agudos', 'medios', 'graves', 'filtro'];
const SETTER_TIRA = {
  trim: (mo, lado, v) => mo.fijarTrim(lado, v),
  agudos: (mo, lado, v) => mo.fijarEq(lado, 'agudos', v),
  medios: (mo, lado, v) => mo.fijarEq(lado, 'medios', v),
  graves: (mo, lado, v) => mo.fijarEq(lado, 'graves', v),
  filtro: (mo, lado, v) => mo.fijarFiltroCanal(lado, v),
};
const CANAL_TIRA = { trim: 'trim', agudos: 'agudos', medios: 'medios', graves: 'graves', filtro: 'cfx' };
// Los umbrales de data-cols (el efecto de ConsolaDj), sobre el ANCHO PROPIO de .dj-decks y no el de la ventana: la cola
// abierta le quita 320 px y djrev/ no nombra nada del anfitrión (frontera-djrev: sólo selectores dj-, sólo @media).
// El que manda es el PLATO (DJ-TREN-3): nunca menos de PLATO_MIN_PX, con el fader de tempo al lado (30 y 4 de separación). TRES
// columnas: dos decks así (26 px de relleno y borde), el mezclador en su mínimo de 240 y dos separaciones de 12. A 1024 px sin la
// cola hay 796, o 790 con la barra de scroll de 6 px; con la cola, desde 1366 para abajo el mezclador baja.
const PLATO_MIN_PX = 200, TEMPO_PX = 34;
const TRES_COLS_PX = 2 * (PLATO_MIN_PX + TEMPO_PX + 26) + 240 + 2 * 12;
// Con el mezclador debajo, a todo el ancho (34 px de relleno y borde): las dos tiras caben lado a lado si cada una tiene
// 5 perillas de 48 px con 4 huecos de 8 (272 px, dj.css) y 24 entre ellas; si no, cada tira en su fila ('una').
const DOS_TIRAS_PX = 2 * (5 * 48 + 4 * 8) + 24 + 34;
// Dos decks lado a lado sin el mezclador (34 px de relleno y borde cada uno); con menos, uno sobre otro ('pila').
const DOS_DECKS_PX = 2 * (PLATO_MIN_PX + TEMPO_PX + 34) + 16;

function TiraDj({ lado, m, con, enSilencio, motor, refrescar, conexion, registro }) {
  const tasa = m.tasa ?? TASA_DJ;
  return (
    <div className={`dj-tira dj-tira-${lado.toLowerCase()}`} role="group" aria-label={`Canal ${lado}`}>
      {TIPOS_TIRA.map((tipo) => (
        <PerillaDj key={tipo} tipo={tipo} lado={lado} valor={m.canal[lado][CANAL_TIRA[tipo]]} tasa={tasa}
          onCambio={con((mo, v) => SETTER_TIRA[tipo](mo, lado, v))}
          onArrastre={(v) => { if (motor) enSilencio(() => SETTER_TIRA[tipo](motor, lado, v)); }}
          onSoltar={refrescar} sinSync={!!conexion?.sinSincronizar(lado, tipo)} registro={registro} />
      ))}
    </div>
  );
}

// DJ-V2 rebanada 1, 3a-1: el canal = la tira y, debajo, el botón de AUDÍFONOS de ese lado (sub-paso e3b: estadoBotonCue).
// Ocupa el área ta / tb del grid de .dj-mezcla-controles. onCue(lado) alterna los audífonos de ESE lado. Desde DJ-TREN-1
// su nota (el límite de V1: sin fuente de cue en pausa) o su motivo (e4b: por qué está deshabilitado) van en NotaCanal, en
// una fila propia bajo las tres columnas: en la del centro no cabe un texto largo sin alargarla.
const textosCanal = (motor, cue, cueFalta, lado) => {
  const e = motor?.decks[lado].estado() ?? null;
  const boton = estadoBotonCue(cue?.estado ?? null, cueFalta);
  const nota = boton.habilitado ? textoNotaCue({ activo: !!cue?.activo[lado], cargado: !!e?.cargado, sonando: !!e?.sonando }) : null;
  return { boton, esNota: !!nota, texto: nota ?? boton.motivo ?? null };
};
// La nota o el motivo de un lado. `otro` = los textos del otro lado: si los dos dicen lo mismo se ve uno solo («A y B») y el de
// B queda oculto en el DOM, donde aria-describedby lo sigue leyendo.
function NotaCanal({ lado, textos, otro, color }) {
  if (!textos.texto) return null;
  const igual = textos.texto === otro.texto;
  return (
    <p className={`${textos.esNota ? 'dj-deck-cue-nota' : 'dj-deck-cue-motivo'} dj-canal-nota dj-canal-nota-${lado.toLowerCase()}`}
      id={textos.esNota ? undefined : `dj-deck-cue-motivo-${lado}`} aria-hidden={textos.esNota ? 'true' : undefined}
      data-lados={igual ? 'A y B' : lado} hidden={igual && lado === 'B'} style={igual ? undefined : { borderLeftColor: color }}>
      {textos.texto}
    </p>
  );
}
// Lo que oye un lector de pantalla cuando aparece una nota: una region viva POR LADO, montada siempre (una que nace con su texto
// puede no anunciarse) y con el lado en el texto. Asi se anuncian las dos aunque en pantalla se vea una sola («A y B»), y
// por eso la visible va aria-hidden. Los motivos no van aca: los lee el boton con aria-describedby.
function LectorNotas({ textos }) {
  return LADOS.map((lado) => (
    <span key={lado} className="dj-lector" role="status" data-lado={lado}>{textos[lado].esNota ? `Deck ${lado}. ${textos[lado].texto}` : ''}</span>
  ));
}
function CanalDj({ lado, cueActivo, onCue, boton: botonCue, ...tira }) {
  const idMotivo = `dj-deck-cue-motivo-${lado}`;
  return (
    <div className={`dj-canal dj-canal-${lado.toLowerCase()}`}>
      <TiraDj lado={lado} {...tira} />
      <button type="button" className="dj-btn dj-audifonos" data-lado={lado} aria-pressed={cueActivo} disabled={!botonCue.habilitado}
        aria-describedby={botonCue.motivo ? idMotivo : undefined}
        title={botonCue.titulo ?? `Preescuchar el deck ${lado} en los audífonos`}
        onClick={() => onCue(lado)}>
        {`Audífonos ${lado}`}
      </button>
    </div>
  );
}

// Estado de la conexión MIDI → texto corto. El botón sólo sale cuando hace falta un clic.
const TEXTO_MIDI = {
  'sin-soporte': 'Este navegador no tiene Web MIDI',
  inactivo: '',
  pidiendo: 'Pidiendo permiso de MIDI…',
  denegado: 'Permiso de MIDI denegado',
  error: 'No se pudo abrir MIDI',
  esperando: 'Esperando la controladora…',
  desconectado: 'Controladora desconectada',
};
const CON_BOTON = new Set(['inactivo', 'denegado', 'error']);

// El fader de volumen vertical va con direction: rtl (arriba = 1) y con eso el navegador daria vuelta ← y →: aca → sube y
// ← baja, igual que cuando es horizontal. ↑ y ↓ son las suyas.
const teclasFader = (valor, fijar) => ({ onKeyDown: (e) => {
  const paso = e.key === 'ArrowRight' ? 0.01 : e.key === 'ArrowLeft' ? -0.01 : 0;
  if (!paso || e.currentTarget.closest('.dj-decks')?.dataset.cols !== 'tres') return;
  e.preventDefault();
  fijar(Math.min(1, Math.max(0, valor + paso)));
} });

function MezclaDj({ motor, refrescar, enSilencio, midi, onConectarMidi, conexion, registro, cue, colores, botones, onCue, medidores }) {
  const m = motor?.mezcla() ?? MEZCLA_INICIAL;
  const canal = (lado) => ({ lado, m, con, enSilencio, motor, refrescar, conexion, registro, cueActivo: !!cue?.activo[lado], boton: botones[lado], onCue });
  // Con el ratón: el setter y el render en el MISMO evento (ver la cabecera: el <input> es controlado).
  const con = (fijar) => (v) => { if (motor && fijar(motor, v)) refrescar(); };
  const textoMidi = midi.estado === 'conectado' ? `Conectado: ${midi.nombre}` : TEXTO_MIDI[midi.estado] ?? '';
  return (
    <section className="dj-mezcla" aria-label="Mezcla">
      <div className="dj-mezcla-cabeza">
        <h2 className="dj-mezcla-titulo">Mezcla</h2>
        <div className="dj-midi" data-estado={midi.estado}>
          {CON_BOTON.has(midi.estado) && (
            <button type="button" className="dj-btn dj-midi-conectar" onClick={onConectarMidi}>Conectar controladora</button>
          )}
          {textoMidi && <span className="dj-midi-estado" role="status">{textoMidi}</span>}
        </div>
      </div>
      <div className="dj-mezcla-controles">
        <CanalDj {...canal('A')} />
        <ControlDj clase="dj-vol-a" etiqueta="Volumen A" color={colores.A} min={0} max={1} valor={m.volumen.A} porDefecto={1}
          extra={<BarraNivel cual="A" reg={medidores} color={colores.A} />}
          texto={num(m.volumen.A)} onCambio={con((mo, v) => mo.fijarVolumen('A', v))} entrada={teclasFader(m.volumen.A, con((mo, v) => mo.fijarVolumen('A', v)))} />
        <ControlDj clase="dj-crossfader" etiqueta="Crossfader" min={0} max={1} valor={m.crossfader} porDefecto={0.5}
          texto={num(m.crossfader)} extremos={['A', 'B']} coloresExtremos={[colores.A, colores.B]} onCambio={con((mo, v) => mo.fijarCrossfader(v))} />
        <ControlDj clase="dj-vol-b" etiqueta="Volumen B" color={colores.B} min={0} max={1} valor={m.volumen.B} porDefecto={1}
          extra={<BarraNivel cual="B" reg={medidores} color={colores.B} />}
          texto={num(m.volumen.B)} onCambio={con((mo, v) => mo.fijarVolumen('B', v))} entrada={teclasFader(m.volumen.B, con((mo, v) => mo.fijarVolumen('B', v)))} />
        <CanalDj {...canal('B')} />
        <MasterDj reg={medidores} />
      </div>
    </section>
  );
}

// -- DJRev: la entrada publica (index.js) -------------------------------------------------------------
// Con `ocupado` NO se monta la consola (cero AudioContext) ni se llama alActivar: el anfitrion pone su aviso (en
// SonoraRev, la radio). Los ganchos alActivar/alDesactivar reemplazan al efecto de pausa que tenia DjPage y estan en
// el MISMO lugar del arbol (el padre de la consola): corren despues de los efectos de la consola al montar, como
// aquel. Se leen por ref: cambiar de anfitrion no vuelve a llamarlos. Un proveedor incompleto no monta nada y lo dice.
export default function ConsolaDjRev({ proveedor, diag = false, ocupado = false }) {
  const valido = useMemo(() => validarProveedor(proveedor), [proveedor]);
  const anfitrionRef = useRef(proveedor?.anfitrion);
  anfitrionRef.current = proveedor?.anfitrion;
  useEffect(() => {
    if (ocupado || !valido.ok) return undefined;
    llamarGancho(anfitrionRef.current, 'alActivar');
    return () => llamarGancho(anfitrionRef.current, 'alDesactivar');
  }, [ocupado, valido.ok]);
  if (ocupado) return null;
  if (!valido.ok) return <p className="dj-aviso" role="alert">{`No se puede abrir la consola: al proveedor le falta ${valido.faltan.join(', ')}.`}</p>;
  return <ConsolaDj diag={diag} proveedor={proveedor} />;
}
