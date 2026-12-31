import { cargarModulo } from './modulo.js';

// MODO DJ · la AGUJA del scratch (rebanada 7, 7f): lee la cancion a la velocidad de la mano, tambien hacia atras, que una fuente normal del
// navegador no puede. Un AudioWorklet por deck, mudo salvo mientras se rasca; entra donde entra la fuente del deck (trim, EQ, volumen).
//   · Recibe una VENTANA de la cancion alrededor de la aguja (VENTANA_S a cada lado), no la cancion entera; el deck manda otra al acercarse
//     al borde.
//   · La mano mueve un OBJETIVO y la aguja lo alcanza como un resorte sin rebote (RIGIDEZ): los movimientos llegan cada 8 a 16 ms y seguirlos
//     de golpe sonaria a escalones. Queda unos 13 ms detras de la mano.
//   · Al soltar, vuelve a la velocidad del deck y avisa la posicion EXACTA en que la tomo: desde ahi es una recta y el deck pone su fuente
//     normal en una muestra exacta, como un relevo.
//   · Casi quieta, se calla: una muestra sostenida seria un golpe de continua en los parlantes.
// Mensajes (posiciones en muestras del buffer, `cuadro` en muestras del contexto, `n` = el turno, que vuelve en cada respuesta):
//   → tomar { n, cuadro, pos, vel, fin, ventana, suave } · mover { d } · agarrar · soltar { vel } · ventana { ventana } · callar { cuadro, suave }
//   ← { n, cuadro, pos, vel, lista }   lista = ya va a la velocidad del deck (o llego a una punta)

export const VENTANA_S = 10;
export const MARGEN_S = 4;      // con menos que esto hasta el borde de la ventana, se pide otra

// AUTOCONTENIDA: viaja como texto al worklet (no puede usar nada de afuera). La prueba dj-unit la corre tal cual.
export function crearAguja(fs, decir) {
  const RIGIDEZ = 150, SOLTAR_S = 0.015, dt = 1 / fs, K = RIGIDEZ * RIGIDEZ * dt * dt, F = 2 * RIGIDEZ * dt, S = dt / SOLTAR_S, G = dt / 0.003;
  let modo = '', n = 0, v = null, pos = 0, vel = 0, obj = 0, meta = 0, fin = 0, desde = 0, hasta = Infinity, suave = false, g = 0, van = 0, prox = null;
  const contar = (cuadro, lista) => decir({ n, cuadro, pos, vel, lista });
  const frenar = () => { obj = Math.min(fin, Math.max(0, pos + vel / (RIGIDEZ * dt))); };   // el objetivo donde el resorte se detiene sin volver atras
  const empezar = (m) => {
    modo = 'mano'; n = m.n; v = m.ventana; pos = m.pos; vel = m.vel; fin = m.fin; desde = m.cuadro; hasta = Infinity; suave = false; g = vel && !m.suave ? 1 : 0; van = 0; frenar();
    for (const x of m.luego) recibir(x);
  };
  // `tomar` espera su cuadro: si la aguja aun suena (el relevo de un rasco anterior), termina antes. Lo que llegue mientras tanto es del nuevo.
  const recibir = (m) => {
    if (m.que === 'tomar') { prox = { ...m, luego: [] }; return; }
    if (prox && m.que !== 'callar') { prox.luego.push(m); return; }
    if (m.que === 'callar') prox = null;
    if (!modo) return;
    if (m.que === 'mover') obj = Math.min(fin, Math.max(0, obj + m.d));
    else if (m.que === 'agarrar') { modo = 'mano'; frenar(); }
    else if (m.que === 'soltar') { if (modo !== 'mano' && !m.vel) frenar(); modo = 'suelta'; meta = m.vel; }
    else if (m.que === 'ventana') v = m.ventana;
    else if (m.que === 'callar') { hasta = m.cuadro; suave = m.suave; }
  };
  const leer = (c, x) => {
    const i = Math.floor(x), t = x - i, k = i - v.ini;
    if (t === 0) return c[k] || 0;
    const a = c[k - 1] || 0, b = c[k] || 0, d = c[k + 1] || 0, e = c[k + 2] || 0;
    return b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a)));
  };
  return {
    recibir,
    procesar(L, R, cuadro) {
      for (let i = 0; i < L.length; i++) {
        const f = cuadro + i;
        if (modo && f >= hasta && (!suave || g < 1e-3)) { modo = ''; v = null; }   // suelta la ventana: son unos 7 MB
        if (prox && f >= prox.cuadro) { const m = prox; prox = null; empezar(m); }
        if (!modo || f < desde) { L[i] = 0; R[i] = 0; continue; }
        const calla = suave && f >= hasta;
        g += ((calla ? 0 : modo === 'pareja' ? (meta ? 1 : 0) : Math.min(1, Math.abs(vel) * 50)) - g) * G;
        if (modo === 'pareja' && meta && g > 0.999) g = 1;
        L[i] = leer(v.L, pos) * g; R[i] = leer(v.R, pos) * g;
        if (modo === 'mano' || (modo === 'suelta' && !meta)) vel += K * (obj - pos) - F * vel;
        else if (modo === 'suelta') vel += (meta - vel) * S;
        if (modo === 'suelta') {
          if (!meta && Math.abs(vel) < 1e-4 && Math.abs(obj - pos) < 0.5) { pos = obj; vel = 0; modo = 'pareja'; contar(f + 1, true); continue; }   // en pausa termina de llegar a donde la dejo la mano
          if (meta && Math.abs(meta - vel) < 1e-4) { vel = meta; modo = 'pareja'; pos += vel; contar(f + 1, true); continue; }
        }
        pos += vel;
        if (pos < 0 || pos > fin) { pos = pos < 0 ? 0 : fin; vel = 0; if (modo === 'suelta' && pos === fin) { modo = 'pareja'; meta = 0; contar(f + 1, true); } }
      }
      van += L.length;
      if (modo && cuadro >= desde && van >= 1024) { van = 0; contar(cuadro + L.length, modo === 'pareja'); }
    },
  };
}

const NOMBRE = 'dj-aguja';
const texto = () => `const crearAguja = ${crearAguja.toString()};
registerProcessor('${NOMBRE}', class extends AudioWorkletProcessor {
  constructor() { super(); this.a = crearAguja(sampleRate, (m) => this.port.postMessage(m)); this.port.onmessage = (e) => this.a.recibir(e.data); }
  process(_, [s]) { this.a.procesar(s[0], s[1], currentFrame); return true; }
});`;

// La aguja en un contexto, conectada a `entrada`. Se carga aparte: hasta entonces `decir` devuelve false (el deck no rasca y girar empuja).
export function ponerAguja(ctx, entrada, alOir = () => {}) {
  let nodo = null, suelta = false;
  if (ctx?.audioWorklet) cargarModulo(ctx, NOMBRE, texto()).then(() => {
    if (suelta || ctx.state === 'closed') return;
    nodo = new AudioWorkletNode(ctx, NOMBRE, { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
    nodo.port.onmessage = (e) => alOir(e.data);
    nodo.connect(entrada);
  }).catch(() => { /* sin worklet: no hay scratch */ });
  return {
    lista: () => !!nodo,
    decir(m, transferir = []) { if (!nodo) return false; nodo.port.postMessage(m, transferir); return true; },
    soltar() { suelta = true; if (nodo) { nodo.port.onmessage = null; nodo.disconnect(); nodo = null; } },
  };
}

// El trozo de la cancion alrededor de `pos` (muestras). Una pista mono va a los dos lados.
export function cortarVentana(buffer, pos) {
  const n = Math.round(VENTANA_S * buffer.sampleRate), ini = Math.max(0, Math.floor(pos) - n), fin = Math.min(buffer.length, Math.ceil(pos) + n);
  const L = buffer.getChannelData(0).slice(ini, fin), R = buffer.numberOfChannels > 1 ? buffer.getChannelData(1).slice(ini, fin) : L.slice();
  return { ini, fin, L, R };
}
