// MODO DJ - el BPM y la rejilla de una pista (rebanada 6, 6a). PURO: sin imports, sin DOM y sin audio; el reloj y el ceder se
// reciben (lo prueba dj-unit con node). Lo usa la consola al cargar una pista (rejilla.js dice como se corrige).
//
// Sale del AudioBuffer que el deck YA tiene decodificado. Se trabaja por PARTES de a lo sumo PARTE_MS, cediendo el hilo entre una y otra
// (como calcularPicos), y `vigente()` en false (otra pista, consola cerrada) lo corta.
//
// COMO:
//   1. ATAQUES: el audio en mono a ~22 050 Hz, una ventana de 1024 cada 110 muestras (5 ms), 8 bandas de una octava; lo que SUBE cada
//      banda (en log) sumado es la curva de ataques. Aparte, la de los graves (43 a 344 Hz): el bombo dice cual es el tiempo.
//   2. TEMPO GRUESO: autocorrelacion de la curva en 1, 2, 3 y 4 tiempos, de BPM_MIN a BPM_MAX, con una preferencia suave por 120. La
//      mitad, el doble o 3:2 pueden ganar: eso no se puede saber siempre, y se corrige a mano.
//   3. TEMPO FINO: el BPM que mejor junta los ataques de TODA la pista en una misma fase (0,002 de paso).
//   4. FASE: el ataque mas fuerte del tiempo promedio, cerca de la fase de los graves.
//   5. FIRME: la pista se parte en tramos iguales de unos TRAMO_S (nunca menos de 5) y cada uno se compara con la rejilla entera. Es
//      firme si TRAMOS_MIN de ellos tienen ritmo y caen en su lugar, a lo sumo FUERA_MAX lo tienen corrido (mas de FUERA_CICLOS de
//      tiempo) y la mediana de lo que se corren es chica. Puede quedar corrida en un pedazo. Si no (banda sin metronomo, cambios de tempo, sin bateria), `firme` es false: NO hay que dibujarla ni usarla.
//
// CERCA (6b): con `cerca` = { bpm, tiempo } (lo que marco una persona) el tempo se busca solo a CERCA de ahi, y la fase, junto a ese
// tiempo (s): los toques dicen cual es el tempo y el analisis lo afina para toda la pista.
//
// La rejilla es CONSTANTE: tiempo n = primero + n * 60 / bpm, en segundos de pista. No dice cual es el 1 del compas.

export const BPM_MIN = 70, BPM_MAX = 180;
export const TRAMO_S = 20;
export const DERIVA_MAX_S = 0.025;    // la mediana de lo que se corre un tramo
export const TRAMOS_MIN = 0.6;        // la parte de los tramos con ritmo y en su lugar
export const FUERA_MAX = 0.2;
const FUERA_CICLOS = 0.12;            // de un tiempo: 58 ms a 124
const COHERENCIA_MIN = 0.08;          // 0 = ataques en cualquier lado, 1 = todos en la misma fase
const DURACION_MIN_S = 10;
const PARTE_MS = 6;
const TASA = 22050, N = 1024, SALTO = 110, BANDAS = 8, GRAVES = 3;
const CERCA = 0.04;
const RETRASO = 0.873;                // del comienzo de la ventana al ataque que la hace subir, en ventanas (medido con clics: dj-unit)

const SIN_RITMO = Object.freeze({ bpm: null, primero: null, firme: false, fuerza: 0, deriva: null });

// FFT de N puntos, en su lugar. Las tablas se arman la primera vez.
let tablas = null;
function armarTablas() {
  const cos = new Float32Array(N / 2), sen = new Float32Array(N / 2), inv = new Uint16Array(N), ventana = new Float32Array(N);
  const bits = Math.log2(N);
  for (let i = 0; i < N / 2; i++) { cos[i] = Math.cos((2 * Math.PI * i) / N); sen[i] = -Math.sin((2 * Math.PI * i) / N); }
  for (let i = 0; i < N; i++) {
    let r = 0;
    for (let b = 0; b < bits; b++) if ((i >> b) & 1) r |= 1 << (bits - 1 - b);
    inv[i] = r;
    ventana[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
  }
  return { cos, sen, inv, ventana };
}
function fft(re, im, { cos, sen }) {
  for (let s = 2; s <= N; s *= 2) {
    const h = s / 2, paso = N / s;
    for (let i = 0; i < N; i += s) {
      for (let j = 0; j < h; j++) {
        const c = cos[j * paso], d = sen[j * paso], a = i + j, b = a + h;
        const x = re[b] * c - im[b] * d, y = re[b] * d + im[b] * c;
        re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
      }
    }
  }
}

// Le quita la media del ultimo medio segundo: queda lo que sobresale.
function sobresale(curva, tasa) {
  const w = Math.round(tasa / 2), r = new Float32Array(curva.length);
  let suma = 0;
  for (let i = 0; i < curva.length; i++) {
    suma += curva[i];
    if (i >= w) suma -= curva[i - w];
    r[i] = Math.max(0, curva[i] - suma / Math.min(i + 1, w));
  }
  return r;
}

// Cuanto se juntan los ataques en una fase con `f` ciclos por muestra de la curva: { m: 0 a 1, fase en ciclos, 0 a 1 }. El giro se
// lleva por recurrencia (un coseno por muestra costaba casi todo el analisis) y se rehace cada 1024.
function coherencia(curva, f, desde = 0, hasta = curva.length) {
  const w = 2 * Math.PI * f, dc = Math.cos(w), ds = Math.sin(w);
  let re = 0, im = 0, suma = 0;
  for (let a = desde; a < hasta; a += 1024) {
    let c = Math.cos(w * a), s = Math.sin(w * a);
    for (let t = a, b = Math.min(hasta, a + 1024); t < b; t++) {
      const v = curva[t];
      re += v * c; im += v * s; suma += v;
      const n = c * dc - s * ds;
      s = s * dc + c * ds; c = n;
    }
  }
  const fase = Math.atan2(im, re) / (2 * Math.PI);
  return { m: suma > 0 ? Math.hypot(re, im) / suma : 0, fase: fase < 0 ? fase + 1 : fase };
}
const corrimiento = (a, b) => { const d = a - b; return d - Math.round(d); };   // en ciclos, por el camino corto

// Las cuentas, como generador: cada `yield` es un lugar donde se puede ceder el hilo.
function* analizar(buffer, cerca) {
  if (!(buffer.duration >= DURACION_MIN_S)) return SIN_RITMO;
  const t = (tablas ??= armarTablas());
  const canales = [];
  for (let c = 0; c < buffer.numberOfChannels; c++) canales.push(buffer.getChannelData(c));
  const paso = Math.max(1, Math.round(buffer.sampleRate / TASA)), fs = buffer.sampleRate / paso, tasa = fs / SALTO;
  const nf = Math.floor((Math.floor(buffer.length / paso) - N) / SALTO) & ~1;   // par: van de a dos ventanas por FFT

  // 1. Ataques.
  const todas = new Float32Array(nf), graves = new Float32Array(nf);
  const mono = new Float32Array(N + SALTO), re = new Float32Array(N), im = new Float32Array(N), antes = new Float32Array(BANDAS);
  const escala = 1 / (paso * canales.length);
  const anotar = (f, banda, energia) => {
    const nivel = Math.log1p(100 * Math.sqrt(energia / (1 << (banda + 1)))), sube = nivel - antes[banda];
    antes[banda] = nivel;
    if (sube > 0 && f > 0) { todas[f] += sube; if (banda < GRAVES) graves[f] += sube; }
  };
  for (let f = 0; f < nf; f += 2) {
    const o = f * SALTO, listas = f === 0 ? 0 : N - SALTO;
    if (listas) mono.copyWithin(0, 2 * SALTO);
    for (let i = listas; i < N + SALTO; i++) {
      let s = 0;
      const k0 = (o + i) * paso;
      for (const datos of canales) for (let k = k0; k < k0 + paso; k++) s += datos[k];
      mono[i] = s * escala;
    }
    for (let i = 0; i < N; i++) { const j = t.inv[i], v = t.ventana[i]; re[j] = mono[i] * v; im[j] = mono[i + SALTO] * v; }
    fft(re, im, t);
    // Dos ventanas reales en una FFT: la de f en la parte par y la de f + 1 en la impar.
    const e1 = [], e2 = [];
    for (let b = 0; b < BANDAS; b++) {
      let x = 0, y = 0;
      for (let k = 1 << (b + 1), fin = Math.min(N / 2, 1 << (b + 2)); k < fin; k++) {
        const r1 = re[k], i1 = im[k], r2 = re[N - k], i2 = im[N - k];
        x += (r1 + r2) ** 2 + (i1 - i2) ** 2; y += (i1 + i2) ** 2 + (r2 - r1) ** 2;
      }
      e1.push(x / 4); e2.push(y / 4);
    }
    for (let b = 0; b < BANDAS; b++) anotar(f, b, e1[b]);
    for (let b = 0; b < BANDAS; b++) anotar(f + 1, b, e2[b]);
    if ((f & 31) === 0) yield;
  }
  const curva = sobresale(todas, tasa), bajos = sobresale(graves, tasa);

  // 2. Tempo grueso (con `cerca`, ya se sabe).
  let grueso = cerca?.bpm ?? null, mejor = 0;
  if (!cerca) {
    const largo = Math.ceil((tasa * 60 * 4) / BPM_MIN) + 2, ac = new Float64Array(largo + 1);
    for (let l = Math.floor((tasa * 60) / BPM_MAX) - 1; l <= largo && l < nf; l++) {
      let s = 0;
      for (let i = l; i < nf; i++) s += curva[i] * curva[i - l];
      ac[l] = s / (nf - l);
      if ((l & 3) === 0) yield;
    }
    const en = (l) => { const k = Math.floor(l); return ac[k] + (ac[k + 1] - ac[k]) * (l - k); };
    for (let b = BPM_MIN; b <= BPM_MAX; b += 0.25) {
      const l = (tasa * 60) / b, peso = Math.exp(-0.5 * (Math.log2(b / 120) / 0.7) ** 2);
      const p = peso * (en(l) + en(2 * l) + en(3 * l) + en(4 * l));
      if (p > mejor) { mejor = p; grueso = b; }
    }
  }
  if (grueso === null) return SIN_RITMO;   // silencio

  // 3. Tempo fino: primero de a 0,02 y despues de a 0,002.
  const junta = (b) => coherencia(curva, b / 60 / tasa).m + coherencia(curva, b / 30 / tasa).m;
  let bpm = grueso;
  for (const [ancho, fino] of [[cerca ? grueso * CERCA : 1.5, 0.02], [0.03, 0.002]]) {
    const centro = bpm;
    mejor = -1;
    for (let i = -Math.round(ancho / fino); i <= Math.round(ancho / fino); i++) {
      const b = centro + i * fino, m = junta(b);
      if (m > mejor) { mejor = m; bpm = b; }
      yield;
    }
  }
  // Todos los golpes iguales al doble de ese tempo: a la mitad no hay una fase, y el tempo es el doble.
  if (!cerca && bpm * 2 <= BPM_MAX && coherencia(curva, bpm / 60 / tasa).m < COHERENCIA_MIN && coherencia(curva, bpm / 30 / tasa).m > 2 * COHERENCIA_MIN) bpm *= 2;
  const f = bpm / 60 / tasa;
  const total = coherencia(curva, f), bajo = coherencia(bajos, f);

  // 4. Fase: la curva doblada sobre un solo tiempo, y su pico cerca (un sexto de tiempo) de la fase de los graves.
  const atraso = (RETRASO * N) / fs, periodo = 60 / bpm;
  const pedida = cerca ? (cerca.tiempo - atraso) / periodo : 0;
  const guia = cerca ? pedida - Math.floor(pedida) : bajo.m >= COHERENCIA_MIN ? bajo.fase : total.fase;
  const cajas = Math.round(1 / f), doblada = new Float64Array(cajas);
  for (let i = 0; i < nf; i++) { const c = i * f; doblada[Math.floor((c - Math.floor(c)) * cajas) % cajas] += curva[i]; }
  yield;
  const caja = (k) => doblada[((k % cajas) + cajas) % cajas];
  const c0 = Math.floor(guia * cajas), radio = Math.round(cajas / 6);
  let pico = c0;
  for (let k = c0 - radio; k <= c0 + radio; k++) if (caja(k) > caja(pico)) pico = k;
  // Entre cajas: el vertice de la parabola que pasa por el pico y sus vecinas.
  const y0 = caja(pico - 1), y1 = caja(pico), y2 = caja(pico + 1), curvatura = y0 - 2 * y1 + y2;
  // Solo si es un pico de verdad: en el borde de la busqueda puede ser una subida, y el vertice caeria en cualquier lado.
  const esPico = y1 >= y0 && y1 >= y2 && curvatura < 0;
  const fase = (pico + 0.5 + (esPico ? (0.5 * (y0 - y2)) / curvatura : 0)) / cajas;
  const crudo = fase * periodo + atraso;
  const primero = crudo - Math.floor(crudo / periodo) * periodo;

  // 5. Firme.
  const tramos = Math.max(5, Math.round(buffer.duration / TRAMO_S)), corridos = [];
  let fuera = 0;
  for (let k = 0; k < tramos; k++) {
    const c = coherencia(curva, f, Math.floor((k * nf) / tramos), Math.floor(((k + 1) * nf) / tramos));
    yield;
    if (c.m < COHERENCIA_MIN) continue;
    const d = Math.abs(corrimiento(c.fase, total.fase));
    if (d > FUERA_CICLOS) fuera++;
    corridos.push(d * periodo);
  }
  corridos.sort((x, y) => x - y);
  const deriva = corridos.length ? corridos[corridos.length >> 1] : null;
  const firme = deriva !== null && deriva <= DERIVA_MAX_S && fuera <= FUERA_MAX * tramos && corridos.length - fuera >= TRAMOS_MIN * tramos;
  return Object.freeze({ bpm, primero, firme, fuerza: total.m, deriva });
}

// AudioBuffer -> { bpm, primero (s, el primer tiempo, de 0 a un periodo), firme, fuerza, deriva (s) }. Sin ritmo que medir: bpm null y
// firme false. Cortado por `vigente`: null.
export async function analizarRitmo(buffer, { cerca = null, vigente = () => true, ceder = () => new Promise((r) => setTimeout(r, 0)), ahora = () => performance.now() } = {}) {
  const pasos = analizar(buffer, cerca);
  for (;;) {
    if (!vigente()) return null;
    const t0 = ahora();
    do {
      const { done, value } = pasos.next();
      if (done) return vigente() ? value : null;
    } while (ahora() - t0 < PARTE_MS);
    await ceder();
  }
}
