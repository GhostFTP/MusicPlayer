// MODO DJ · la forma de onda de un deck (DJ-TREN-1, bloque 4). Sin React. calcularPicos no toca el navegador salvo el
// `ceder` que recibe (lo prueba dj-unit con node); dibujarOnda escribe en un contexto 2D.
//
// PICOS: el maximo absoluto de todos los canales en tramos de 1/PICOS_POR_S segundos, del AudioBuffer que el deck YA tiene
// decodificado (no se vuelve a bajar ni a decodificar nada). Un byte por tramo: 15 minutos son 135 KB. Se calculan por
// PARTES de a lo sumo PARTE_MS y entre parte y parte se cede el hilo, asi la interfaz no se congela; `vigente()` en false
// (otra pista, consola cerrada) corta el calculo.

export const PICOS_POR_S = 150;
export const SEGUNDOS_VISTA = 8;      // lo que se ve a todo el ancho: 4 s a cada lado de la linea
const PARTE_MS = 6;
const POR_REVISION = 200;             // tramos entre dos miradas al reloj

// Corre `tramo(desde, hasta)` sobre 0..n por partes de PARTE_MS, cediendo el hilo. false = cortado.
async function porPartes(n, tramo, { vigente, ceder, ahora }) {
  let i = 0;
  while (i < n) {
    if (!vigente()) return false;
    const t0 = ahora();
    do { const tope = Math.min(n, i + POR_REVISION); tramo(i, tope); i = tope; } while (i < n && ahora() - t0 < PARTE_MS);
    if (i < n) await ceder();
  }
  return vigente();
}
const RELOJ = { vigente: () => true, ceder: () => new Promise((r) => setTimeout(r, 0)), ahora: () => performance.now() };

export async function calcularPicos(buffer, opciones = {}) {
  const canales = [];
  for (let c = 0; c < buffer.numberOfChannels; c++) canales.push(buffer.getChannelData(c));
  const paso = buffer.sampleRate / PICOS_POR_S;
  const n = Math.ceil(buffer.length / paso);
  const picos = new Uint8Array(n);
  const listo = await porPartes(n, (desde, hasta) => {
    for (let i = desde; i < hasta; i++) {
      const a = Math.floor(i * paso), b = Math.min(buffer.length, Math.floor((i + 1) * paso));
      let max = 0;
      for (const datos of canales) for (let k = a; k < b; k++) { const x = datos[k]; if (x > max) max = x; else if (-x > max) max = -x; }
      picos[i] = max >= 1 ? 255 : Math.round(max * 255);
    }
  }, { ...RELOJ, ...opciones });
  return listo ? picos : null;
}

// BANDAS (6b): los mismos picos, de los graves (< 200 Hz), los medios y los agudos (> 2500 Hz) del audio en mono, para la vista «por
// frecuencias». Cada corte es un Butterworth de 2.o orden. Cada banda va a su propia escala (su maximo llega arriba): asi se ve cuando
// pega el bombo aunque la voz sea mas fuerte. Una banda casi muda (menos de BANDA_MUDA) no se agranda mas que eso.
export const CORTES = Object.freeze({ graves: 200, agudos: 2500 });
const BANDA_MUDA = 0.05;
function coeficientes(alto, corte, fs) {
  const w = (2 * Math.PI * corte) / fs, cw = Math.cos(w), al = Math.sin(w) / Math.SQRT2, a0 = 1 + al;
  return { b: (alto ? 1 + cw : 1 - cw) / 2 / a0, s: alto ? -2 : 2, a1: (-2 * cw) / a0, a2: (1 - al) / a0 };   // b0 = b2 = b; b1 = s * b
}
export async function calcularBandas(buffer, opciones = {}) {
  const nc = buffer.numberOfChannels, izq = buffer.getChannelData(0), der = buffer.getChannelData(nc > 1 ? 1 : 0);   // de mas de dos canales, los dos primeros
  const fs = buffer.sampleRate, paso = fs / PICOS_POR_S, n = Math.ceil(buffer.length / paso);
  const crudo = [new Float32Array(n), new Float32Array(n), new Float32Array(n)], tope = [BANDA_MUDA, BANDA_MUDA, BANDA_MUDA];
  // Los cuatro filtros van escritos a mano en un solo bucle: son 10 millones de muestras por pista.
  const G = coeficientes(false, CORTES.graves, fs), M = coeficientes(true, CORTES.graves, fs), N = coeficientes(false, CORTES.agudos, fs), A = coeficientes(true, CORTES.agudos, fs);
  const z = new Float64Array(8);
  const listo = await porPartes(n, (desde, hasta) => {
    let [g1, g2, m1, m2, n1, n2, a1, a2] = z;
    for (let i = desde; i < hasta; i++) {
      let mg = 0, mm = 0, ma = 0;
      for (let k = Math.floor(i * paso), fin = Math.min(buffer.length, Math.floor((i + 1) * paso)); k < fin; k++) {
        const x = (izq[k] + der[k]) / 2;
        let e = G.b * x, y = e + g1; g1 = G.s * e - G.a1 * y + g2; g2 = e - G.a2 * y;
        if (y > mg) mg = y; else if (-y > mg) mg = -y;
        e = M.b * x; y = e + m1; m1 = M.s * e - M.a1 * y + m2; m2 = e - M.a2 * y;
        e = N.b * y; y = e + n1; n1 = N.s * e - N.a1 * y + n2; n2 = e - N.a2 * y;
        if (y > mm) mm = y; else if (-y > mm) mm = -y;
        e = A.b * x; y = e + a1; a1 = A.s * e - A.a1 * y + a2; a2 = e - A.a2 * y;
        if (y > ma) ma = y; else if (-y > ma) ma = -y;
      }
      crudo[0][i] = mg; crudo[1][i] = mm; crudo[2][i] = ma;
      if (mg > tope[0]) tope[0] = mg;
      if (mm > tope[1]) tope[1] = mm;
      if (ma > tope[2]) tope[2] = ma;
    }
    z.set([g1, g2, m1, m2, n1, n2, a1, a2]);
  }, { ...RELOJ, ...opciones });
  if (!listo) return null;
  const [graves, medios, agudos] = crudo.map((f, b) => Uint8Array.from(f, (v) => Math.round((v / tope[b]) * 255)));
  return { graves, medios, agudos };
}

// VISTAS (6b): las formas de dibujar la onda. La consola recuerda la elegida (CLAVE_ONDA en el almacen). `bandas`: necesita calcularBandas.
export const VISTAS = Object.freeze([
  Object.freeze({ id: 'solida', nombre: 'Sólida' }),
  Object.freeze({ id: 'barras', nombre: 'Barras' }),
  Object.freeze({ id: 'frecuencias', nombre: 'Por frecuencias', bandas: true }),
  Object.freeze({ id: 'montana', nombre: 'Montaña' }),
  Object.freeze({ id: 'contorno', nombre: 'Contorno' }),
  Object.freeze({ id: 'reflejo', nombre: 'Reflejo' }),
  Object.freeze({ id: 'puntos', nombre: 'Puntos' }),
  Object.freeze({ id: 'bloques', nombre: 'Bloques' }),
  Object.freeze({ id: 'calor', nombre: 'Calor' }),
  Object.freeze({ id: 'carriles', nombre: 'Tres carriles', bandas: true }),
]);
export const CLAVE_ONDA = 'onda';
export const leerVista = (texto) => (VISTAS.some((v) => v.id === texto) ? texto : VISTAS[0].id);
export const usaBandas = (id) => VISTAS.some((v) => v.id === id && v.bandas === true);
export const COLORES_BANDAS = Object.freeze({ graves: '#f43f5e', medios: '#fbbf24', agudos: '#e0f2fe' });
const ALTO_BANDAS = Object.freeze({ graves: 1, medios: 0.72, agudos: 0.42 });   // de atras para adelante: los graves asoman

// Recorre las columnas de `paso` pixeles y llama fn(x, h) con h de 0 a 1, el mayor de los picos que cubre.
// La rejilla de columnas va pegada a la PISTA y no a la pantalla (primera columna entera): asi la forma no tiembla.
function columnas(picos, { pos, ancho, segundos, paso = 1 }, fn) {
  const porCol = (segundos * PICOS_POR_S * paso) / ancho, centro = (pos * PICOS_POR_S) / porCol - ancho / 2 / paso;
  const c0 = Math.floor(centro), corrido = centro - c0;
  for (let c = 0; c * paso <= ancho + paso; c++) {
    const a = Math.floor((c0 + c) * porCol), b = Math.max(a + 1, Math.floor((c0 + c + 1) * porCol));
    if (b <= 0 || a >= picos.length) continue;
    let max = 0;
    for (let k = Math.max(0, a); k < b && k < picos.length; k++) if (picos[k] > max) max = picos[k];
    fn((c - corrido) * paso, max / 255);
  }
}
// Columna por columna con fillRect: un solo path de miles de rectangulos tarda decenas de ms en rasterizarse sin GPU.
// Las columnas de 1 px se pintan de 2: con x fraccionaria cada pixel queda entero cubierto por alguna (y con transparencia se suman dos).
const llenar = (g, color, picos, vista, rect) => { g.fillStyle = color; columnas(picos, vista, (x, h) => g.fillRect(...rect(x, h))); };
const FILAS_BLOQUES = 11, AMARILLO_DESDE = 8, ROJO_DESDE = 10;
const TONOS_CALOR = Object.freeze(Array.from({ length: 24 }, (_, i) => {   // de morado (suave) a rojo (a tope)
  const v = i / 23;
  return v < 0.5 ? `hsl(${Math.round(265 - v * 460)} 85% 62%)` : `hsl(${Math.round(35 - (v - 0.5) * 70)} 95% ${Math.round(58 + (v - 0.5) * 20)}%)`;
}));
const PINTORES = {
  solida(g, { picos, color, alto, vista }) {
    llenar(g, color, picos, vista, (x, v) => { const h = Math.max(1, v * (alto - 2)); return [x, alto / 2 - h / 2, 2, h]; });
  },
  barras(g, { picos, color, alto, vista, k }) {
    const paso = Math.round(6 * k);
    g.fillStyle = color;
    g.beginPath();
    columnas(picos, { ...vista, paso }, (x, v) => { const h = Math.max(4 * k, v * (alto - 2)); g.roundRect(x + k, alto / 2 - h / 2, paso - 2 * k, h, 2 * k); });
    g.fill();
  },
  frecuencias(g, { picos, bandas, color, alto, vista, k }) {
    if (!bandas) { PINTORES.solida(g, { picos, color, alto, vista, k }); return; }   // todavia se calculan
    for (const b of ['graves', 'medios', 'agudos']) llenar(g, COLORES_BANDAS[b], bandas[b], vista, (x, v) => { const h = Math.max(1, v * ALTO_BANDAS[b] * (alto - 2)); return [x, alto / 2 - h / 2, 2, h]; });
  },
  montana(g, { picos, color, alto, vista }) {
    const deg = g.createLinearGradient(0, 0, 0, alto);   // el color entero arriba y mas transparente en la base
    deg.addColorStop(0, color); deg.addColorStop(1, `${color}33`);
    llenar(g, deg, picos, vista, (x, v) => { const h = Math.max(1, v * (alto - 2)); return [x, alto - h, 2, h]; });
  },
  contorno(g, { picos, color, alto, vista, k }) {
    const puntos = [];
    columnas(picos, { ...vista, paso: Math.round(2 * k) }, (x, v) => puntos.push([x, Math.max(0.5, (v * (alto - 2 - 2 * k)) / 2)]));
    if (!puntos.length) return;
    g.beginPath();
    for (const [x, h] of puntos) g.lineTo(x, alto / 2 - h);
    for (let i = puntos.length - 1; i >= 0; i--) g.lineTo(puntos[i][0], alto / 2 + puntos[i][1]);
    g.closePath();
    g.fillStyle = color; g.globalAlpha = 0.22; g.fill(); g.globalAlpha = 1;
    g.strokeStyle = color; g.lineWidth = 1.5 * k; g.stroke();
  },
  reflejo(g, { picos, color, alto, vista, k }) {
    const piso = Math.round(alto * 0.66);
    llenar(g, color, picos, vista, (x, v) => { const h = Math.max(1, v * (piso - 1)); return [x, piso - h, 2, h]; });
    g.globalAlpha = 0.2;
    llenar(g, color, picos, vista, (x, v) => [x, piso + k, 2, Math.max(1, v * (alto - piso - k))]);
    g.globalAlpha = 1;
  },
  puntos(g, { picos, color, alto, vista, k }) {
    const paso = Math.round(5 * k), radio = paso * 0.36, filas = Math.floor((alto / 2 - radio) / paso);
    g.fillStyle = color;
    g.beginPath();
    columnas(picos, { ...vista, paso }, (x, v) => {
      const cx = x + paso / 2, n = Math.round(v * filas);
      for (let f = -n; f <= n; f++) { g.moveTo(cx + radio, alto / 2 + f * paso); g.arc(cx, alto / 2 + f * paso, radio, 0, 2 * Math.PI); }
    });
    g.fill();
  },
  bloques(g, { picos, color, alto, vista, k }) {
    const fila = alto / FILAS_BLOQUES, cols = [];
    columnas(picos, { ...vista, paso: Math.round(8 * k) }, (x, v) => cols.push([x, Math.max(1, Math.round(v * FILAS_BLOQUES))]));
    for (const [tono, desde, hasta] of [[color, 0, AMARILLO_DESDE], [COLORES_BANDAS.medios, AMARILLO_DESDE, ROJO_DESDE], [COLORES_BANDAS.graves, ROJO_DESDE, FILAS_BLOQUES]]) {
      g.fillStyle = tono;
      g.beginPath();
      for (const [x, n] of cols) for (let f = desde; f < Math.min(n, hasta); f++) g.rect(x + k / 2, alto - (f + 1) * fila + k / 2, Math.round(8 * k) - k, fila - k);
      g.fill();
    }
  },
  calor(g, { picos, alto, vista }) {
    const porTono = TONOS_CALOR.map(() => []);
    columnas(picos, vista, (x, v) => porTono[Math.round(v * (TONOS_CALOR.length - 1))].push([x, Math.max(1, v * (alto - 2))]));
    porTono.forEach((cols, i) => {
      if (!cols.length) return;
      g.fillStyle = TONOS_CALOR[i];
      for (const [x, h] of cols) g.fillRect(x, alto / 2 - h / 2, 2, h);
    });
  },
  carriles(g, { picos, bandas, color, alto, vista, k }) {
    if (!bandas) { PINTORES.solida(g, { picos, color, alto, vista, k }); return; }
    ['agudos', 'medios', 'graves'].forEach((b, i) => llenar(g, COLORES_BANDAS[b], bandas[b], vista, (x, v) => { const h = Math.max(k, v * (alto / 3 - 2 * k)); return [x, ((i + 0.5) * alto) / 3 - h / 2, 2, h]; }));
  },
};

// Las rayas de la rejilla, encima de la onda: una lila por tiempo y, en el 1 de cada compas, una blanca
// mas gruesa. Las dos llevan un borde oscuro: se ven sobre cualquier color.
function dibujarRejilla(g, { rejilla, duracion, pos, ancho, alto, segundos, k }) {
  const p = 60 / rejilla.bpm, x = (s) => ancho / 2 + ((s - pos) * ancho) / segundos;
  const desde = Math.max(-0.02, pos - segundos / 2), hasta = Math.min(duracion, pos + segundos / 2);
  for (let n = Math.ceil((desde - rejilla.uno) / p); rejilla.uno + n * p <= hasta; n++) {
    const uno = n % 4 === 0, px = x(rejilla.uno + n * p), w = (uno ? 2 : 1) * k;
    g.globalAlpha = 0.55;
    g.fillStyle = '#0f0f0f';
    g.fillRect(px - w / 2 - k, 0, w + 2 * k, alto);
    g.globalAlpha = 1;
    g.fillStyle = uno ? '#f0f0f0' : '#a78bfa';
    g.fillRect(px - w / 2, 0, w, alto);
  }
  g.globalAlpha = 1;
}

// Dibuja la onda con `pos` (s) en el centro. ancho y alto en pixeles del canvas. Antes del inicio y despues del final, nada.
// Cada columna toma el mayor de los picos que cubre: al desplazarse, un golpe no parpadea ni desaparece.
// `bucle` (DJ-TREN-3): la zona entre IN y OUT, detras de la onda; mas clara si no esta girando. Con solo IN, su raya.
export const COLOR_BUCLE = '#a78bfa';
function dibujarBucle(g, { bucle, pos, ancho, alto, segundos }) {
  const x = (s) => ancho / 2 + ((s - pos) * ancho) / segundos, raya = Math.max(2, Math.round(ancho / 600));
  g.fillStyle = COLOR_BUCLE;
  if (bucle.b !== null) {
    const a = Math.max(0, x(bucle.a)), b = Math.min(ancho, x(bucle.b));
    g.globalAlpha = bucle.activo ? 0.38 : 0.16;
    if (b > a) g.fillRect(a, 0, b - a, alto);
  }
  g.globalAlpha = 1;
  for (const s of [bucle.a, bucle.b]) if (s !== null && x(s) > -raya && x(s) < ancho + raya) g.fillRect(x(s) - raya / 2, 0, raya, alto);
}
// `vista`: el id de VISTAS. `rejilla`: { bpm, uno, firme } de rejilla.js; solo se dibuja la firme. `k`: pixeles del canvas por pixel CSS.
export function dibujarOnda(g, { picos, bandas = null, pos, ancho, alto, color, segundos = SEGUNDOS_VISTA, bucle = null, vista = 'solida', rejilla = null, duracion = Infinity, k = 1 }) {
  g.clearRect(0, 0, ancho, alto);
  if (bucle && ancho > 0) dibujarBucle(g, { bucle, pos, ancho, alto, segundos });
  if (!picos || !(ancho > 0)) return;
  PINTORES[vista]?.(g, { picos, bandas, color, alto, k, vista: { pos, ancho, segundos } });
  if (rejilla?.firme) dibujarRejilla(g, { rejilla, duracion, pos, ancho, alto, segundos, k });
}

// Las muestras del menu: cuatro segundos inventados (un bombo cada medio segundo, un platillo entre medio y una voz), con el mismo dibujo.
const muestra = (fn) => Uint8Array.from({ length: 4 * PICOS_POR_S }, (_, i) => Math.round(255 * Math.min(1, fn(i / PICOS_POR_S, 0.75 + 0.25 * Math.sin(i * 12.9898) * Math.sin(i * 4.1)))));
const golpe = (t, cada, cae) => Math.exp(-(t % cada) / cae);
const M_BANDAS = { graves: muestra((t, r) => golpe(t, 0.5, 0.1) * r), medios: muestra((t, r) => (0.35 + 0.3 * Math.sin(t * 2.4) ** 2) * r), agudos: muestra((t, r) => (0.2 + 0.8 * golpe(t + 0.25, 0.5, 0.05)) * r) };
const M_PICOS = muestra((t, r) => Math.max(golpe(t, 0.5, 0.12), 0.3 + 0.25 * Math.sin(t * 2.4) ** 2) * r);
export function dibujarMuestra(g, { vista, color, ancho, alto, k }) {
  dibujarOnda(g, { picos: M_PICOS, bandas: M_BANDAS, pos: 2, ancho, alto, color, segundos: 4, vista, k });
}
