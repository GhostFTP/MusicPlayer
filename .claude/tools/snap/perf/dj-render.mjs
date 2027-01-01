// dj-render.mjs — RENDER OFFLINE de la tira de canal del Modo DJ (DJ-V2 1a T2, la prueba (ii)): la cadena REAL
// (music-client/src/djrev/motor/cadena.js, armarCanal, empaquetada con el esbuild del cliente) en un OfflineAudioContext
// de Chromium headless, a 44 100 y a 48 000 Hz. Sin servidor ni puertos: la página es about:blank y el código entra con
// addScriptTag. Entradas generadas acá (senos y un ruido con semilla fija).
//   · centro: el lowpass del CFX en BYPASS EXACTO (la salida del canal = la suma del aislador pasada por un highpass de
//     referencia en HP_REPOSO con Q_CFX, ≤ 1e-6 muestra por muestra) y el canal plano EN MAGNITUD respecto de la entrada:
//     ±0,05 dB de 40 Hz a 15 kHz y ≤ 0,1 dB a 20 Hz (el highpass en reposo a 2 Hz colorea +0,07 dB ahí). No es idéntico
//     muestra a muestra a la entrada: con las bandas en 1 el aislador LR4 es un allpass (fase), decidido en 1a-DIAG.
//   · kill: cada banda en 0 con senos en sus frecuencias: graves ≤ −45 dB a 60 Hz y ≤ −30 a 100; medios ≤ −30 a 700 y
//     1 kHz; agudos ≤ −30 a 6 kHz y ≤ −50 a 10 kHz (1a-DIAG: −49,6 / −32,1 / −33,3 / −31,1 / −32,5 / −54,5). Sin rebote:
//     con el kill ninguna muestra pasa de la entrada.
//   · cruce del centro, ida y vuelta: la perilla del CFX sale de la zona muerta por un lado, vuelve al centro, sale por el
//     otro y vuelve (izquierda → centro → derecha → centro, y derecha → centro → izquierda → centro), con setTargetAtTime
//     (TAU), como el motor; cada posición dura 1 s y el nivel se mide en su último medio segundo (régimen: el highpass a
//     2 Hz tarda en asentarse a 20 Hz). A 20, 40, 60 Hz, 1 kHz y 15 kHz: clic ≤ CLIC_MAX 1,25 (el mayor salto entre muestras
//     sobre el de un seno limpio) y salto de nivel ≤ 0,1 dB entre tramos consecutivos (el barrido del highpass arranca en su
//     reposo: la curva es continua y el salto esperado es ~0).
//   · determinismo (criterio de 1a T2): el mismo render tres veces, ≤ 1e-6 muestra por muestra HASTA LA SUMA DEL
//     AISLADOR. Más allá no: Chromium suma las tres bandas en orden variable (3e-8 entre renders) y el highpass en reposo
//     a 2 Hz convierte esa diferencia en su propio ruido de redondeo, infrasónico (hasta ~5e-4, 99,8 % bajo 20 Hz). Las
//     cifras de esta suite se comparan entre corridas completas aparte: mismo veredicto, índices de clic ±0,05, saltos
//     de nivel ±0,005 dB, el resto ±1e-3.
//   · cruzado (1a T3): el cue arma la MISMA cadena en SU contexto, con su tasa, que puede no ser la del master. La cadena a
//     44 100 contra la cadena a 48 000, con todo al centro y con trim y EQ movidos: magnitud ±0,05 dB hasta 5 kHz, el kill
//     de graves y medios dentro de su tope a las dos tasas y retardo de grupo (fase de dos senos a f ± 2 Hz) a 60 y 100 Hz
//     con ≤ 20 µs de diferencia. A la MISMA tasa, dos contextos (master y cue) dan lo mismo hasta la suma (≤ 1e-6). Con el
//     CFX movido a la izquierda la curva del lowpass está anclada al Nyquist de cada contexto: ahí master y cue difieren a
//     propósito si las tasas difieren (informativo: lpIzq).
// Uso: node dj-render.mjs   (exit 0 sólo si todo pasa; última línea «dj-render: ok/total»)
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

// Tope del índice de clic. Al volver de la izquierda al centro el lowpass llega a Nyquist exacto y Chromium entra en
// su bypass especial: deja un mini-escalón cuyo tamaño varía entre renders (peor caso medido 1,188 en 30 renders a
// 44 100, 20 Hz; a 48 000, ~1,033). 1,25 le da margen sin tapar las fallas reales, que miden 2,5x, 67x, 141x y 392x.
const CLIC_MAX = 1.25;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const esbuild = await import(pathToFileURL(join(ROOT, 'music-client', 'node_modules', 'esbuild', 'lib', 'main.js')).href);
const { chromium } = createRequire(join(ROOT, '.claude', 'tools', 'snap', 'package.json'))('playwright');

// La libreria de TONO se importa como texto (`?raw` de vite): el mismo archivo, con un cargador de esbuild.
const RAW = { name: 'raw', setup(b) {
  b.onResolve({ filter: /\?raw$/ }, (a) => ({ path: join(ROOT, 'music-client', 'node_modules', 'signalsmith-stretch', 'SignalsmithStretch.mjs'), namespace: 'raw', pluginData: a.path }));
  b.onLoad({ filter: /.*/, namespace: 'raw' }, (a) => ({ contents: readFileSync(a.path, 'utf8'), loader: 'text' }));
} };

const R = {};
const ok = (k, v, extra) => { R[k] = extra === undefined ? !!v : { ...extra, ok: !!v }; };
const TASAS = [44100, 48000];
const CRUCE = [20, 40, 60, 1000, 15000];

const paquete = await esbuild.build({
  entryPoints: [join(ROOT, 'music-client', 'src', 'djrev', 'motor', 'cadena.js')], bundle: true, write: false, format: 'iife', globalName: 'DjCadena', logLevel: 'silent',
});

// DJ-TREN-2, bloque 3: el tempo. (1) La posicion REAL de una fuente a la que se le cambia la velocidad con programarEmpuje, contra la
// cuenta de enEmpuje: la pista es una rampa, asi que la salida ES la posicion. (2) Cuanto agudo se pierde con tempo: el
// navegador interpola entre muestras en cuanto la velocidad no es 1. Se fija lo medido (igual con 2 % que con 16 %).
async function medirTempo(p) {
  const emp = await esbuild.build({ entryPoints: [join(ROOT, 'music-client', 'src', 'djrev', 'motor', 'empuje.js')], bundle: true, write: false, format: 'iife', globalName: 'DjEmpuje', logLevel: 'silent' });
  await p.addScriptTag({ content: emp.outputFiles[0].text });
  return p.evaluate(async () => {
    const { programarEmpuje, enEmpuje } = window.DjEmpuje, TAU = 0.01, fs = 44100, N = fs * 4;
    const render = async (datos, n, prep) => {
      const c = new OfflineAudioContext(1, n, fs), f = c.createBufferSource(), b = c.createBuffer(1, N, fs);
      b.copyToChannel(datos, 0); f.buffer = b; f.connect(c.destination); prep(f);
      return (await c.startRendering()).getChannelData(0);
    };
    const rampa = Float32Array.from({ length: N }, (_, i) => i / N), pos = {}, agudos = {};
    for (const [r0, base, desde] of [[1, 1.02, 0.7777], [1, 1.1, 0.3013], [1, 1.16, 0.41], [1, 0.84, 0.5], [1.1, 0.9, 0.6]]) {
      let e;
      const o = await render(rampa, fs * 3, (f) => { f.playbackRate.value = r0; f.start(0, 0); e = { ...programarEmpuje(f.playbackRate, desde, base, TAU, fs, base, 0), r0, v: base, base }; e.p0 = e.t0 * r0; });
      pos[`${r0}-${base}`] = [e.t0 + 0.02, 1.5, 2.5].map((t) => { const i = Math.round(t * fs); return Math.round((o[i] * N - enEmpuje(e, i / fs, TAU).pos * fs) * 100) / 100; });
    }
    for (const r of [1, 1.02, 1.06, 1.1, 1.16, 0.9]) {
      agudos[r] = {};
      for (const f0 of [1000, 5000, 10000, 16000]) {
        const o = await render(Float32Array.from({ length: N }, (_, i) => 0.5 * Math.sin((2 * Math.PI * f0 * i) / fs)), fs, (f) => { f.playbackRate.value = r; f.start(0, 0); });
        const w = (2 * Math.PI * f0 * r) / fs; let re = 0, im = 0, tot = 0;
        for (let i = 4410; i < fs - 4410; i++) { const h = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i - 4410)) / (fs - 8820)); re += o[i] * Math.cos(w * i) * h; im += o[i] * Math.sin(w * i) * h; tot += h; }
        agudos[r][f0] = Math.round(20 * Math.log10((4 * Math.hypot(re, im)) / tot) * 100) / 100;
      }
    }
    return { pos, agudos };
  });
}
// DJ-TREN-3, bloque 1: los medidores no cambian el sonido. El mismo render (un seno y otro distinto en cada lado) con y sin
// armarMedidor en el camino: identico muestra por muestra; y lo que lee cada lado es el pico del suyo, tambien con mono.
async function medirMedidor(p) {
  const med = await esbuild.build({ entryPoints: [join(ROOT, 'music-client', 'src', 'djrev', 'motor', 'medidor.js')], bundle: true, write: false, format: 'iife', globalName: 'DjMedidor', logLevel: 'silent' });
  await p.addScriptTag({ content: med.outputFiles[0].text });
  return p.evaluate(async () => {
    const fs = 44100, N = fs;
    const render = async (canales, con) => {
      const c = new OfflineAudioContext(2, N, fs), f = c.createBufferSource(), b = c.createBuffer(canales, N, fs), g = c.createGain();
      for (let k = 0; k < canales; k++) b.copyToChannel(Float32Array.from({ length: N }, (_, i) => (k ? 0.2 : 0.7) * Math.sin((2 * Math.PI * (k ? 3000 : 440) * i) / fs)), k);
      f.buffer = b; f.connect(g); g.connect(c.destination); f.start();
      const leer = con ? window.DjMedidor.armarMedidor(c, g) : null;
      const o = await c.startRendering();
      return { o: [o.getChannelData(0), o.getChannelData(1)], picos: leer ? [...leer()] : null };
    };
    const out = {};
    for (const n of [1, 2]) { const a = await render(n, false), z = await render(n, true); let d = 0; for (const k of [0, 1]) for (let i = 0; i < N; i++) d = Math.max(d, Math.abs(a.o[k][i] - z.o[k][i])); out[n] = { dif: d, picos: z.picos }; }
    return out;
  });
}
// DJ-TREN-3, bloque 2: el bucle con el MOTOR REAL en un OfflineAudioContext que se detiene en cada paso. La pista es una rampa y se
// graba lo que da cada fuente, antes de la mezcla: el valor de cada muestra ES la posicion que suena, y se compara con la que dice
// el deck en ese instante. (Fuera de los 30 ms de cada relevo.) Los relevos por empujon esperan 400 ms de reloj de verdad.
async function medirBucle(p) {
  const mot = await esbuild.build({ entryPoints: [join(ROOT, 'music-client', 'src', 'djrev', 'motor', 'motor.js')], bundle: true, write: false, format: 'iife', globalName: 'DjMotor', logLevel: 'silent', plugins: [RAW] });
  await p.addScriptTag({ content: mot.outputFiles[0].text });
  return p.evaluate(async () => {
    const fs = 44100, DUR = 14, N = fs * 20, AC = window.AudioContext;
    const c = new OfflineAudioContext(1, fs * DUR, fs);
    Object.defineProperty(c, 'state', { get: () => 'running' }); c.close = () => Promise.resolve();
    const nueva = c.createBufferSource.bind(c);
    c.createBufferSource = () => { const f = nueva(); f.connect(c.destination); f.connect = () => {}; return f; };
    const sal = c.createGain.bind(c); let g = 0; c.createGain = () => { const n = sal(); if (++g === 2) n.connect = (d) => d; return n; };   // el 2.º es el master: no se conecta
    window.AudioContext = function () { return c; };
    const m = window.DjMotor.crearMotor(); m.asegurarContexto(); window.AudioContext = AC;
    const b = c.createBuffer(1, N, fs); b.copyToChannel(Float32Array.from({ length: N }, (_, i) => i / N), 0);
    const dk = m.decks.A; dk.cargarBuffer(b);
    const dichas = [], estados = [], esperar = () => new Promise((r) => setTimeout(r, 450));
    const pasos = [[0.2, () => dk.play()], [1.2, () => dk.marcarEntrada()], [1.7, () => dk.marcarSalida()], [3.1], [4, () => m.fijarTempo('A', 0.9)], [4.4, esperar], [5.5], [6, () => dk.empujar(0.1)], [6.4, esperar], [7.3],
      [7.6, () => dk.marcarSalida()], [8.3], [9, () => dk.alternarBucle()], [10], [10.5, () => dk.alternarBucle()], [11.4], [12, () => dk.seek(15)], [13]];
    for (const [t, f] of pasos) c.suspend(t).then(async () => { dichas.push([c.currentTime, dk.posicion()]); if (f) await f(); estados.push(dk.bucle()); c.resume(); });
    const o = (await c.startRendering()).getChannelData(0);
    m.cerrar();
    // La muestra ANTERIOR a ese instante (la siguiente ya puede ser de otra fuente: un salto es inmediato), mas una.
    const difs = dichas.slice(1).map(([t, pos]) => [Math.round(t * 100) / 100, Math.round((o[Math.round(t * fs) - 1] * N + 1 - pos * fs) * 100) / 100]);
    const b1 = estados[2]; let fuera = 0, vueltas = 0;
    for (let i = Math.round(1.8 * fs); i < Math.round(3.9 * fs); i++) { const x = o[i] * N; if (x < b1.a * fs - 0.5 || x >= b1.b * fs + 0.5) fuera++; if (x < o[i - 1] * N - 100) vueltas++; }
    let adelante = 0;   // entrar, acortar y salir nunca saltan hacia adelante (el relevo tras un cambio de tempo corrige menos de un bloque)
    for (let i = Math.round(1.3 * fs); i < Math.round(9.9 * fs); i++) if ((o[i] - o[i - 1]) * N > 128) adelante++;
    return { difs, fuera, vueltas, adelante, largo: Math.round((b1.b - b1.a) * fs), fin: estados.at(-1) };
  });
}
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
// Rebanada 7, 7c: los efectos al ritmo (efectos.js) puestos en un punto y sacados a mitad del render, con el motor detenido en cada cambio.
async function medirEfectos(p) {
  const m = await esbuild.build({ entryPoints: [join(ROOT, 'music-client', 'src', 'djrev', 'motor', 'efectos.js')], bundle: true, write: false, format: 'iife', globalName: 'DjEfectos', logLevel: 'silent' });
  await p.addScriptTag({ content: m.outputFiles[0].text });
  return p.evaluate(async () => {
    const { armarPuntoEfecto, EFECTOS } = window.DjEfectos, fs = 44100, seno = (f, a = 0.5) => (i) => a * Math.sin((2 * Math.PI * f * i) / fs);
    const render = async (dur, senal, plan) => {
      const n = Math.round(dur * fs), c = new OfflineAudioContext(1, n, fs), b = c.createBuffer(1, n, fs), d = b.getChannelData(0), f = c.createBufferSource(), pt = armarPuntoEfecto(c);
      for (let i = 0; i < n; i++) d[i] = senal(i);
      f.buffer = b; f.connect(pt.entrada); pt.salida.connect(c.destination); f.start();
      for (const [t, fn] of plan) c.suspend(t).then(() => { fn(pt, c.currentTime); return c.resume(); });
      return { x: d, y: (await c.startRendering()).getChannelData(0) };
    };
    const rms = (y, a, b) => { let s = 0; const i0 = Math.round(a * fs), i1 = Math.round(b * fs); for (let i = i0; i < i1; i++) s += y[i] * y[i]; return Math.sqrt(s / (i1 - i0)); };
    const salto = (y, a = 0, b = y.length / fs) => { let s = 0; for (let i = Math.round(a * fs) + 1; i < b * fs; i++) s = Math.max(s, Math.abs(y[i] - y[i - 1])); return s; };
    const o = { sanos: {} };
    { const r = await render(1, seno(440), []); let d = 0; for (let i = 0; i < fs; i++) d = Math.max(d, Math.abs(r.x[i] - r.y[i])); o.apagado = d; }
    { // El golpe: 2 ms a 1 kHz en 0,5 s.
      const r = await render(2, (i) => (i >= fs / 2 && i < fs / 2 + 88 ? seno(1000, 0.9)(i) : 0), [[0.1, (e) => e.poner({ tipo: 'eco', segundos: 0.25, intensidad: 0.6, ancla: 0 })]]);
      o.eco = { donde: [], altos: [] };
      for (let k = 1; k <= 4; k++) { let alto = 0, en = 0; for (let i = Math.round((0.5 + k * 0.25 - 0.1) * fs); i < (0.5 + k * 0.25 + 0.1) * fs; i++) if (Math.abs(r.y[i]) > alto) { alto = Math.abs(r.y[i]); en = i; } o.eco.altos.push(alto); o.eco.donde.push(en / fs - 0.5 - 0.00025); }
    }
    { // Un tiempo de 0,5 s con el ancla en 0,2 (abierto de 0,2 a 0,45, 0,7 a 0,95...); en 2 s, a 0,25 con el ancla en 0.
      const r = await render(3, seno(1000), [[0.1, (e) => e.poner({ tipo: 'corte', segundos: 0.5, intensidad: 1, ancla: 0.2 })], [2, (e) => e.poner({ tipo: 'corte', segundos: 0.25, intensidad: 1, ancla: 0 })]]);
      o.corte = { abierto: [0.75, 1.25, 1.75].map((t) => rms(r.y, t, t + 0.18)), cerrado: [0.5, 1, 1.5].map((t) => rms(r.y, t, t + 0.18)), nuevo: { abierto: rms(r.y, 2.52, 2.61), cerrado: rms(r.y, 2.64, 2.74) } };
    }
    { const r = await render(3, seno(5000), [[0.1, (e) => e.poner({ tipo: 'filtro', segundos: 1, intensidad: 1, ancla: 0 })]]); o.filtro = { abierto: rms(r.y, 1.98, 2.02), cerrado: rms(r.y, 1.48, 1.52), vuelve: rms(r.y, 2.48, 2.52) }; }
    for (const tipo of EFECTOS) {   // un seno que calla a los 2 s; el efecto, al maximo, cambia de ritmo y se apaga a los 1,5
      const r = await render(9, (i) => (i < 2 * fs ? seno(220)(i) * Math.min(1, (2 * fs - i) / 2000) : 0), [[0.3, (e, t) => e.poner({ tipo, segundos: 0.5, intensidad: 1, ancla: t })], [0.9, (e) => e.poner({ tipo, segundos: 0.4, intensidad: 0.7, ancla: 0.3 })], [1.5, (e) => e.apagar()]]);
      let pico = 0, finito = true; for (const v of r.y) { if (!Number.isFinite(v)) finito = false; pico = Math.max(pico, Math.abs(v)); }
      o.sanos[tipo] = { finito, pico, fin: rms(r.y, 8.5, 9), clic: salto(r.y) / (0.5 * 2 * Math.sin((Math.PI * 220) / fs)) };
    }
    return o;
  });
}

// Rebanada 7, 7e: el WAV de verdad (grabacion.js), muestra por muestra, en un AudioContext en vivo.
async function medirGrabacion(b) {
  const m = await esbuild.build({ entryPoints: [join(ROOT, 'music-client', 'src', 'djrev', 'motor', 'grabacion.js')], bundle: true, write: false, format: 'iife', globalName: 'DjGrabacion', logLevel: 'silent' });
  const p = await b.newPage();   // un AudioWorklet pide un origen seguro: about:blank no lo es
  await p.route('https://djrev.test/', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' })); await p.goto('https://djrev.test/');
  await p.addScriptTag({ content: m.outputFiles[0].text });
  try {
    return await p.evaluate(async () => {
      const { crearGrabadora, nombreGrabacion } = window.DjGrabacion, fs = 44100, o = { avisos: 0 };
      const c = new AudioContext({ sampleRate: fs }), N = fs * 3, buf = c.createBuffer(2, N, fs), g = c.createGain(), f = c.createBufferSource(), gr = crearGrabadora({ avisar: () => o.avisos++ });
      for (let i = 0; i < N; i++) { buf.getChannelData(0)[i] = i < 1 ? 0 : ((i % 20000) + 1) / 32767; buf.getChannelData(1)[i] = 1.5; }   // izquierda: un contador; derecha: pasada de 0 dBFS
      f.buffer = buf; f.connect(g); const mudo = c.createGain(); mudo.gain.value = 0; g.connect(mudo); mudo.connect(c.destination);
      await c.resume(); o.sin = await gr.detener();
      const [a, b2] = await Promise.all([gr.iniciar(c, g), gr.iniciar(c, g)]); o.inicia = [a, b2]; f.start();
      await new Promise((r) => setTimeout(r, 1700)); o.enVivo = gr.datos();
      const r = await gr.detener(), d = new DataView(await r.blob.arrayBuffer()), n = (d.byteLength - 44) / 4;
      o.bytes = d.byteLength; o.segundos = r.segundos; o.cab = [d.getUint32(4, true) === d.byteLength - 8, d.getUint32(24, true), d.getUint16(22, true), d.getUint32(40, true) === d.byteLength - 44];
      let i0 = 0; while (i0 < n && d.getInt16(44 + i0 * 4, true) === 0) i0++;
      o.saltos = 0; o.der = 0; for (let i = i0 + 1; i < n; i++) { const x = d.getInt16(44 + i * 4, true), y = d.getInt16(40 + i * 4, true); if (x !== (y % 20000) + 1) o.saltos++; if (d.getInt16(46 + i * 4, true) !== 32767) o.der++; }
      o.contados = n - i0; o.fin = gr.datos().grabando; o.otra = [await gr.iniciar(c, g), !!(await gr.detener())];
      const ab = new AudioContext(), dec = await ab.decodeAudioData(await r.blob.arrayBuffer()); o.abre = [dec.numberOfChannels, dec.duration]; o.nombre = nombreGrabacion(new Date(2027, 0, 5, 9, 7));
      await c.close(); o.cerrado = await gr.iniciar(c, g);
      return o;
    });
  } finally { await p.close(); }
}

// 7f: el scratch en vivo, con el motor de verdad. La cancion es una rampa (cada muestra dice su posicion): lo grabado antes del EQ cuenta donde
// estaba la aguja. Un pellizco en cada cuerpo del empalme se veria como un salto de la rampa.
async function medirScratch(b) {
  const m = await esbuild.build({ entryPoints: [join(ROOT, 'music-client', 'src', 'djrev', 'motor', 'motor.js')], bundle: true, write: false, format: 'iife', globalName: 'DjMotor', logLevel: 'silent', plugins: [RAW] });
  const p = await b.newPage();
  await p.route('https://djrev.test/', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' })); await p.goto('https://djrev.test/');
  await p.addScriptTag({ content: m.outputFiles[0].text });
  try {
    return await p.evaluate(async () => {
      const fs = 44100, N = fs * 60, o = {}, espera = (ms) => new Promise((r) => setTimeout(r, ms));
      const con = AudioWorkletNode.prototype.connect, st = AudioBufferSourceNode.prototype.start, trozos = [], arranques = []; let entrada = null;
      AudioWorkletNode.prototype.connect = function (d, ...a) { entrada ??= d; return con.call(this, d, ...a); };
      AudioBufferSourceNode.prototype.start = function (...a) { arranques.push(a); return st.apply(this, a); };
      const mot = window.DjMotor.crearMotor(), c = mot.asegurarContexto(), dk = mot.decks.A, buf = c.createBuffer(1, N, fs), y = buf.getChannelData(0);
      for (let i = 0; i < N; i++) y[i] = 0.1 + (0.8 * i) / N;
      const posDe = (v) => ((v - 0.1) / 0.8) * N;
      await c.resume(); dk.cargarBuffer(buf); o.sinPista = mot.decks.B.rascar();
      for (let i = 0; i < 100 && !entrada; i++) await espera(20);
      await c.audioWorklet.addModule(URL.createObjectURL(new Blob(["registerProcessor('tap', class extends AudioWorkletProcessor { process([e]) { this.port.postMessage([currentFrame, e[0] ? e[0].slice() : new Float32Array(128)]); return true; } })"], { type: 'text/javascript' })));
      const tap = new AudioWorkletNode(c, 'tap'); tap.port.onmessage = ({ data: [f, d] }) => trozos.push([f === trozos[trozos.length - 1]?.[0] ? f + 128 : f, d]); const mudo = c.createGain(); mudo.gain.value = 0; entrada.connect(tap); con.call(tap, mudo); mudo.connect(c.destination);
      const mano = async (seg, ms) => { const n = Math.round(ms / 10), t0 = performance.now(); let van = 0; for (;;) { const k = Math.min(1, (performance.now() - t0) / ms); dk.mover(seg * k - van); van = seg * k; if (k === 1) break; await espera(10); } return n; };
      dk.seek(20); dk.play(); await espera(400);
      const t0 = c.currentTime; o.toma = dk.rascar(); await espera(250); const quieto = [dk.posicion()]; await espera(100); quieto.push(dk.posicion()); o.quieto = quieto[1] - quieto[0];
      const a = dk.posicion(), tAtras = c.currentTime; await mano(-0.6, 300); await espera(150); o.atras = dk.posicion() - a; const tFinAtras = c.currentTime;
      await mano(12, 1500); await espera(150); o.lejos = dk.posicion() - a;   // mas alla de la primera ventana
      const antes = arranques.length; o.suelta = dk.soltarPlato(); await espera(600); o.arranques = arranques.length - antes; o.rascando = dk.rascando(); o.sonando = dk.estado().sonando;
      const [tr, desde] = arranques[arranques.length - 1]; o.entera = Math.abs(desde * fs - Math.round(desde * fs));
      const ahora = c.currentTime, dice = dk.posicion(); await espera(120);
      const f0 = trozos[0][0], z = new Float32Array(trozos.length * 128); for (const [f, d] of trozos) z.set(d, f - f0);
      const en = (t) => Math.round(t * fs) - f0, paso = (i) => posDe(z[i + 1]) - posDe(z[i]);
      o.real = (posDe(z[en(ahora)]) / fs - dice) * 1000;
      const rango = (i, j, fn) => { let mal = 0; for (let k = i; k < j; k++) mal = Math.max(mal, fn(k)); return mal; };
      o.empalme = rango(en(tr) - 400, en(tr) + 2000, (k) => Math.abs(paso(k) - 1));
      let e0 = en(t0); while (Math.abs(paso(e0) - 1) < 0.2 && e0 < z.length) e0++; o.entra = [(e0 - en(t0)) / fs, rango(e0 - 1, e0 + 40, (k) => Math.abs(paso(k)))];
      let atras = 0; for (let k = en(tAtras); k < en(tFinAtras); k++) if (z[k] > 0.1 && paso(k) < -0.5 && paso(k) > -8) atras++; o.haciaAtras = atras / fs;
      // En pausa tambien suena, y al soltar se queda ahi. Un seek a medio rasco lo corta.
      dk.pausa(); dk.seek(5); dk.rascar(); await mano(0.5, 200); dk.soltarPlato(); await espera(400); o.pausa = [dk.posicion(), dk.estado().sonando, dk.rascando()];
      dk.play(); await espera(50); dk.rascar(); await espera(50); dk.seek(30); o.corte = [dk.rascando(), dk.posicion(), dk.estado().sonando]; await espera(100); o.sigue = dk.posicion();
      // Al filo del final: soltar mas alla lo deja parado ahi.
      dk.rascar(); dk.mover(100); await espera(300); dk.soltarPlato(); await espera(500); o.final = [dk.posicion(), dk.estado().sonando, dk.rascando()];
      // Bordes: un bucle que gira (en pausa, la posicion queda dentro), tomar otra vez en pleno relevo y un seek en pleno relevo: una sola fuente viva.
      dk.seek(10.5); dk.fijarBucle(10, 12); dk.rascar(); await espera(60); dk.mover(2); await espera(200); dk.soltarPlato(); await espera(300); o.bucle = [dk.posicion(), dk.bucle().activo]; dk.alternarBucle();
      const relevo = async () => { dk.seek(20); if (!dk.estado().sonando) dk.play(); await espera(80); dk.rascar(); await espera(80); const n = arranques.length; dk.soltarPlato(); while (arranques.length === n) await espera(1); };
      await relevo(); const tm = c.currentTime; o.retoma = dk.rascar(); await espera(200); const q = dk.posicion(); await espera(100); o.retomaQuieto = [dk.posicion() - q, dk.rascando()]; dk.soltarPlato(); await espera(400); o.retomaSigue = [dk.rascando(), dk.estado().sonando];
      await relevo(); dk.seek(40); const ts = c.currentTime; await espera(200); const zz = new Float32Array(trozos.length * 128); for (const [f, d] of trozos) zz.set(d, f - f0);
      let hueco = 0, seg = 0; for (let k = en(tm); k < en(tm + 0.05); k++) { seg = zz[k] === 0 ? seg + 1 : 0; hueco = Math.max(hueco, seg); } o.hueco = hueco; o.solo = [zz[en(ts + 0.1)], 0.1 + (0.8 * (40 + 0.1)) / 60];
      mot.cerrar(); return o;
    });
  } finally { await p.close(); }
}

// 7g: TONO en vivo, con el motor de verdad. A velocidad normal el nodo es transparente: con la cancion hecha rampa cada muestra dice su posicion,
// asi que se ve si lo que se oye es lo que dice posicion() y si el cruce, un salto o la pausa pellizcan. Con tempo, la nota de un tono y los golpes.
async function medirTono(b) {
  const m = await esbuild.build({ entryPoints: [join(ROOT, 'music-client', 'src', 'djrev', 'motor', 'motor.js')], bundle: true, write: false, format: 'iife', globalName: 'DjMotor', logLevel: 'silent', plugins: [RAW] });
  const p = await b.newPage();
  await p.route('https://djrev.test/', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' })); await p.goto('https://djrev.test/');
  await p.addScriptTag({ content: m.outputFiles[0].text });
  try {
    return await p.evaluate(async () => {
      const fs = 44100, N = fs * 60, o = {}, espera = (ms) => new Promise((r) => setTimeout(r, ms)), trozos = [];
      const mot = window.DjMotor.crearMotor(), c = mot.asegurarContexto(), dk = mot.decks.A;
      const hacer = (fn) => { const b = c.createBuffer(1, N, fs), y = b.getChannelData(0); for (let i = 0; i < N; i++) y[i] = fn(i); return b; };
      const rampa = hacer((i) => 0.1 + (0.8 * i) / N), seno = hacer((i) => 0.4 * Math.sin((2 * Math.PI * 440 * i) / fs)), golpes = hacer((i) => { const k = i % (fs / 2); return k < 2000 ? 0.8 * Math.exp(-k / 300) * Math.sin((2 * Math.PI * 180 * k) / fs) : 0; });
      const con = AudioNode.prototype.connect, salidas = new Set(), entradas = new Set(); AudioNode.prototype.connect = function (d, ...a) { if (this instanceof AudioBufferSourceNode && !(d instanceof AudioWorkletNode)) entradas.add(d); return con.call(this, d, ...a); };
      await c.resume(); await c.audioWorklet.addModule(URL.createObjectURL(new Blob(["registerProcessor('tap', class extends AudioWorkletProcessor { process([e]) { this.port.postMessage([currentFrame, e[0] ? e[0].slice() : new Float32Array(128)]); return true; } })"], { type: 'text/javascript' })));
      const tap = new AudioWorkletNode(c, 'tap'); tap.port.onmessage = ({ data: [f, d] }) => trozos.push([f === trozos[trozos.length - 1]?.[0] ? f + 128 : f, d]);   // a veces Chromium repite el numero de cuadro en dos bloques seguidos
      const mudo = c.createGain(); mudo.gain.value = 0; con.call(tap, mudo); mudo.connect(c.destination);
      dk.cargarBuffer(rampa); dk.play(); await espera(50); con.call([...entradas][0], tap); dk.pausa();   // la entrada del canal
      const oido = (t0, t1) => { const a = Math.round(t0 * fs), n = Math.round((t1 - t0) * fs), x = new Float32Array(n); for (const [f, d] of trozos) for (let i = 0; i < 128; i++) if (f + i >= a && f + i < a + n) x[f + i - a] = d[i]; return x; };
      const paso = (x) => { let z = 0; for (let i = 1; i < x.length; i++) z = Math.max(z, Math.abs(x[i] - x[i - 1])); return z; };
      const posDe = (v) => ((v - 0.1) / 0.8) * 60, real = async () => { let t, q; do { t = c.currentTime; q = dk.posicion(); } while (c.currentTime !== t); await espera(120); return (posDe(oido(t, t + 0.001)[0]) - q) * 1000; };
      o.carga = await mot.fijarTono('A', true); o.puesto = mot.tono('A');
      dk.seek(10); const t0 = c.currentTime; dk.play(); await espera(60); o.directo = await real(); await espera(400); const t1 = c.currentTime; o.enNodo = [dk._reloj().tono, await real()];
      o.cruce = paso(oido(t0 + 0.03, t1)); await espera(100);
      const t2 = c.currentTime; dk.saltar(4); await espera(500); o.salto = [dk._reloj().tono, await real()]; o.hueco = Math.min(...oido(t2, t2 + 0.5));
      dk.fijarBucle(dk.posicion() - 0.5, dk.posicion() + 0.5); await espera(1600); o.bucle = [dk.bucle().activo, await real()]; dk.alternarBucle(); await espera(400);
      dk.pausa(); const t3 = c.currentTime; await espera(200); o.pausa = Math.max(...oido(t3 + 0.03, t3 + 0.15).map(Math.abs));
      dk.play(); await espera(500); dk.rascar(); await espera(300); const q = dk.posicion(); dk.mover(-1); await espera(300); o.scratch = dk.posicion() - q; dk.soltarPlato(); await espera(600); o.trasScratch = [dk._reloj().tono, dk.rascando(), await real()];
      const t4 = c.currentTime; await mot.fijarTono('A', false); await espera(300); o.apagado = [dk._reloj().tono, await real()]; o.apagar = paso(oido(t4, t4 + 0.3));
      // Lo que se toca MIENTRAS pasa al nodo (170 ms) no deja la fuente de antes sonando debajo; y la pista que llego sola al final vuelve a oirse tras un scratch.
      const enDirecto = async (p) => { await mot.fijarTono('A', false); dk.pausa(); await espera(200); dk.seek(p); dk.play(); await espera(300); };
      await enDirecto(10); { const ta = c.currentTime; mot.fijarTono('A', true); await espera(60); mot.fijarTono('A', false); await espera(300); o.doble = [Math.max(...oido(ta, ta + 0.3)) / Math.max(...oido(ta - 0.05, ta)), await real()]; }
      o.debajo = []; for (const on of [false, true]) { await mot.fijarTono('A', on); dk.pausa(); await espera(200); dk.seek(10); dk.play(); await espera(60); dk.rascar(); const ta = c.currentTime; await espera(500); o.debajo.push(oido(ta, ta + 0.4).findLastIndex((z) => Math.abs(z) > 0.01) / fs); dk.soltarPlato(); await espera(600); }   // cuanto tarda en callarse la aguja quieta, sin TONO y con el
      dk.seek(59.3); await espera(1300); o.acabo = dk.estado().sonando; dk.rascar(); await espera(100); dk.mover(-5); await espera(200); dk.play(); dk.soltarPlato(); await espera(100); o.trasFinDirecto = await real(); await espera(600); o.trasFin = [dk._reloj().tono, await real()]; dk.pausa(); await mot.fijarTono('A', false);
      // Con tempo: +6 % y -8 %. La nota (440) y donde caen los golpes segun posicion().
      const nota = (x) => { let g = 0, h = 0; for (let f = 380; f < 500; f += 0.5) { let a = 0, b = 0; for (let i = 0; i < x.length; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / x.length); a += w * x[i] * Math.cos((2 * Math.PI * f * i) / fs); b += w * x[i] * Math.sin((2 * Math.PI * f * i) / fs); } const z = Math.hypot(a, b); if (z > g) { g = z; h = f; } } return h; };
      const probar = async (v, on) => {
        await mot.fijarTono('A', on); mot.fijarTempo('A', v, 10); dk.cargarBuffer(seno); dk.play(); await espera(1200); let t = c.currentTime; await espera(50); const n = nota(oido(t - 0.6, t)); dk.pausa();
        dk.cargarBuffer(golpes); dk.play(); await espera(1500); t = c.currentTime; const q = dk.posicion(), r = mot.tempo('A').tasa; await espera(800); const mal = []; for (let g = Math.ceil(q * 2) / 2; g < q + 0.6 * r; g += 0.5) { const e = t + (g - q) / r, x = oido(e - 0.05, e + 0.05); let mx = 0; for (const z of x) mx = Math.max(mx, Math.abs(z)); mal.push((x.findIndex((z) => Math.abs(z) > mx * 0.4) / fs - 0.05) * 1000); } dk.pausa(); return [n, r, mal];
      };
      o.mas = await probar(0.8, true); o.menos = await probar(0.1, true); o.sin = await probar(0.8, false);
      // Mover el fader sonando con TONO: la nota vuelve a ser la misma. Y los dos decks, uno con TONO y el otro sin: SYNC los deja juntos.
      await mot.fijarTono('A', true); mot.fijarTempo('A', 0.5, 10); dk.cargarBuffer(seno); dk.play(); await espera(600); for (let k = 0; k < 20; k++) { mot.fijarTempo('A', 0.5 + k * 0.02, 10); await espera(16); } await espera(1300); { const t = c.currentTime; await espera(50); o.fader = nota(oido(t - 0.6, t)); }
      dk.cargarBuffer(golpes); const db = mot.decks.B; db.cargarBuffer(golpes); mot.fijarTempo('B', mot.tempo('A').pos, 10); dk.play(); await espera(230); db.play(); await espera(500); o.acomoda = mot.acomodar('A', (x, y) => Math.round(x * 2) / 2 + (y * 2 - Math.floor(y * 2)) / 2); await espera(500); const dd = (dk.posicion() - db.posicion()) * 2; o.juntos = Math.abs(dd - Math.round(dd)) / 2;
      // Los audifonos (otro contexto, con una salida que no existe): la misma nota y, contra el master, a la misma distancia con TONO y sin el.
      db.pausa(); dk.pausa(); await mot.fijarTono('A', false); mot.fijarTempo('A', 0.5, 10); AudioContext.prototype.setSinkId = async () => {};
      dk.cargarBuffer(rampa); dk.seek(5); dk.play(); entradas.clear(); await mot.fijarSalidaCue('x', 'x', { abrir: true }); mot.fijarCue('A', true); await espera(300);
      const cc = mot.contextoCue(), oidos = []; await cc.audioWorklet.addModule(URL.createObjectURL(new Blob(["registerProcessor('tap', class extends AudioWorkletProcessor { process([e]) { this.port.postMessage([currentFrame, e[0] ? e[0].slice() : new Float32Array(128)]); return true; } })"], { type: 'text/javascript' })));
      const tc = new AudioWorkletNode(cc, 'tap'), mc = cc.createGain(); mc.gain.value = 0; tc.port.onmessage = (e) => oidos.push(e.data); con.call(tc, mc); mc.connect(cc.destination);
      const ec = [...entradas].find((n) => n.context === cc); con.call(ec, tc);
      const ultimo = (n) => { const x = []; for (const [, d] of oidos.slice(-Math.ceil(n / 128))) x.push(...d); return Float32Array.from(x); };
      const lejos = async () => { const v = []; for (let k = 0; k < 9; k++) { await espera(60); const u = oidos[oidos.length - 1]; v.push(posDe(u[1][0]) + ((cc.currentTime * fs - u[0]) / fs) - dk.posicion()); } return v.sort((a, b) => a - b)[4] * 1000; };
      await espera(700); mot.fijarDesfaseCue(0); await espera(200); const l0 = await lejos();   // realineado aca: al abrir, los relojes de los dos contextos todavia se acomodan
      await mot.fijarTono('A', true); await espera(900); const l1 = await lejos(); o.cueCorre = [l0, l1];   // a velocidad normal: con tempo la libreria toca apenas una rampa, que es la regla de medir
      mot.fijarTempo('A', 0.8, 10); dk.cargarBuffer(seno); dk.play(); await espera(1300); o.cueNota = nota(ultimo(0.6 * fs)); dk.pausa(); await espera(200); o.cueCalla = Math.max(...ultimo(2000).map(Math.abs)); o.cueEstado = mot.cue().estado;
      mot.fijarTempo('A', 0.5, 10); dk.cargarBuffer(rampa); dk.seek(10); dk.play(); await espera(90); dk.pausa(); await espera(110); o.cueCallaYa = Math.max(...ultimo(0.05 * fs).map(Math.abs));
      mot.cerrar(); return o;
    });
  } finally { await p.close(); }
}

let res = null, scratch, tono = null, tempo = null, medidor = null, bucle = null, efectos = null, grabacion = null;
try {
  const p = await b.newPage();
  tempo = await medirTempo(p);
  medidor = await medirMedidor(p);
  bucle = await medirBucle(p);
  efectos = await medirEfectos(p);
  grabacion = await medirGrabacion(b);
  scratch = await medirScratch(b);
  tono = await medirTono(b);
  await p.addScriptTag({ content: paquete.outputFiles[0].text });
  res = await p.evaluate(async ({ TASAS, CRUCE }) => {
    const { armarCanal, objetivosCanal, CANAL_INICIAL, Q_CFX } = window.DjCadena;
    const TAU = 0.01;
    const sen = (f, fs, n) => Float32Array.from({ length: n }, (_, i) => 0.5 * Math.sin(2 * Math.PI * f * i / fs));
    const ruido = (n) => { let x = 7; return Float32Array.from({ length: n }, () => { x = (x * 1103515245 + 12345) >>> 0; return (x / 2 ** 32 - 0.5) * 0.5; }); };
    // Renderiza `entrada` por un canal armado con `pos`. Canal 0 = salida del canal; canal 1 = la suma del aislador por
    // un highpass de REFERENCIA con el objetivo del centro (lo que el canal debe dar si el lowpass está en bypass exacto).
    async function render(fs, entrada, pos, antes) {
      const c = new OfflineAudioContext(3, entrada.length, fs);
      const bf = c.createBuffer(1, entrada.length, fs); bf.copyToChannel(entrada, 0);
      const s = c.createBufferSource(); s.buffer = bf;
      const k = armarCanal(c, pos);
      const ref = c.createBiquadFilter(); ref.type = 'highpass'; ref.Q.value = Q_CFX; ref.frequency.value = objetivosCanal(CANAL_INICIAL, fs).hp;
      const m = c.createChannelMerger(3);
      s.connect(k.entrada); k.salida.connect(m, 0, 0); k.suma.connect(ref); ref.connect(m, 0, 1); k.suma.connect(m, 0, 2); m.connect(c.destination);
      if (antes) antes(k);
      s.start();
      const out = await c.startRendering();
      return { y: out.getChannelData(0), ref: out.getChannelData(1), suma: out.getChannelData(2), tasa: c.sampleRate };
    }
    const nivel = (y, fs, a, z) => { let e = 0; const i0 = Math.round(a * fs), i1 = Math.round(z * fs); for (let i = i0; i < i1; i++) e += y[i] * y[i]; return 10 * Math.log10(e / (i1 - i0)); };
    const maxDif = (a, z) => { let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - z[i])); return m; };
    const salida = {};
    for (const fs of TASAS) {
      const r = {};
      const N = fs;   // 1 s
      // Centro: lowpass en bypass exacto y canal plano en magnitud.
      const rn = await render(fs, ruido(N), CANAL_INICIAL);
      r.tasa = rn.tasa;
      r.lpExacto = maxDif(rn.y, rn.ref);
      r.planoDb = {};
      for (const f of [20, 40, 100, 250, 1000, 2500, 8000, 15000]) {
        const x = sen(f, fs, N);
        r.planoDb[f] = nivel((await render(fs, x, CANAL_INICIAL)).y, fs, 0.5, 1) - nivel(x, fs, 0.5, 1);
      }
      // Kill por banda.
      const KILL = { graves: [60, 100], medios: [700, 1000], agudos: [6000, 10000] };
      r.kill = {}; r.rebote = {};
      for (const [banda, fr] of Object.entries(KILL)) {
        r.kill[banda] = {};
        for (const f of fr) {
          const x = sen(f, fs, N);
          const rk = await render(fs, x, { ...CANAL_INICIAL, [banda]: 0 });
          r.kill[banda][f] = nivel(rk.y, fs, 0.5, 1) - nivel(x, fs, 0.5, 1);
          let mx = 0; for (let i = 0; i < N; i++) mx = Math.max(mx, Math.abs(rk.y[i]));
          r.rebote[`${banda}@${f}`] = mx;   // la entrada tiene pico 0,5
        }
      }
      // Cruce del centro, ida y vuelta: justo fuera de la zona muerta (0,02 + 0,001) por cada lado.
      const izq = 0.5 - 0.021, der = 0.5 + 0.021;
      const TRAMOS = [[0.5, 1], [1.5, 2], [2.5, 3], [3.5, 4]];
      r.cruce = {};
      for (const [nombre, a, z] of [['izq_der', izq, der], ['der_izq', der, izq]]) {
        r.cruce[nombre] = {};
        const plan = [[1, 0.5], [2, z], [3, 0.5]];
        for (const f of CRUCE) {
          const n = Math.round(4 * fs);
          const x = sen(f, fs, n);
          const rc = await render(fs, x, { ...CANAL_INICIAL, cfx: a }, (k) => {
            for (const [t, v] of plan) {
              const o = objetivosCanal({ ...CANAL_INICIAL, cfx: v }, fs);
              k.lp.frequency.setTargetAtTime(o.lp, t, TAU); k.hp.frequency.setTargetAtTime(o.hp, t, TAU);
            }
          });
          let salto = 0; for (let i = Math.round(0.1 * fs); i < n; i++) salto = Math.max(salto, Math.abs(rc.y[i] - rc.y[i - 1]));
          const limpio = 2 * 0.5 * Math.sin(Math.PI * f / fs);
          const niveles = TRAMOS.map(([t0, t1]) => nivel(rc.y, fs, t0, t1) - nivel(x, fs, t0, t1));
          r.cruce[nombre][f] = { clic: salto / limpio, pasoDb: Math.max(...niveles.slice(1).map((v, i) => Math.abs(v - niveles[i]))), niveles };
        }
      }
      // Determinismo: el mismo render tres veces.
      const pos = { ...CANAL_INICIAL, medios: 0.2, cfx: 0.3 };
      const d = [await render(fs, ruido(N), pos), await render(fs, ruido(N), pos), await render(fs, ruido(N), pos)];
      r.determinismo = Math.max(maxDif(d[0].suma, d[1].suma), maxDif(d[0].suma, d[2].suma));
      r.salidaEntreRenders = Math.max(maxDif(d[0].y, d[1].y), maxDif(d[0].y, d[2].y));   // informativo: el ruido del HP
      salida[fs] = r;
    }
    // Cruzado (1a T3): la cadena del master y la del cue con tasas distintas.
    const POS_X = { centro: CANAL_INICIAL, eq: { ...CANAL_INICIAL, trim: 0.3, graves: 0.25, medios: 0.75, agudos: 0.4 },
      killGraves: { ...CANAL_INICIAL, graves: 0 }, killMedios: { ...CANAL_INICIAL, medios: 0 } };
    const FX = [20, 60, 100, 250, 700, 1000, 2500, 5000];
    const mag = {};
    for (const fs of TASAS) {
      mag[fs] = {};
      for (const [nombre, pos] of Object.entries(POS_X)) {
        mag[fs][nombre] = {};
        for (const f of FX) { const x = sen(f, fs, fs); mag[fs][nombre][f] = nivel((await render(fs, x, pos)).y, fs, 0.5, 1) - nivel(x, fs, 0.5, 1); }
      }
    }
    // Fase de un seno respecto de la entrada (proyección en [0,5; 1] s: con f par, número entero de períodos).
    const fase = (y, f, fs) => { let a = 0, c = 0; for (let i = Math.round(0.5 * fs); i < fs; i++) { const w = 2 * Math.PI * f * i / fs; a += y[i] * Math.sin(w); c += y[i] * Math.cos(w); } return Math.atan2(c, a); };
    const retardo = {};
    for (const fs of TASAS) {
      retardo[fs] = {};
      for (const nombre of ['centro', 'eq']) {
        retardo[fs][nombre] = {};
        for (const f of [60, 100]) {
          const ph = [];
          for (const ff of [f - 2, f + 2]) ph.push(fase((await render(fs, sen(ff, fs, fs), POS_X[nombre])).y, ff, fs));
          let d = ph[1] - ph[0];
          while (d > Math.PI) d -= 2 * Math.PI;
          while (d < -Math.PI) d += 2 * Math.PI;
          retardo[fs][nombre][f] = -d / (2 * Math.PI * 4);   // s
        }
      }
    }
    const pm = await render(44100, ruido(44100), POS_X.eq), pc = await render(44100, ruido(44100), POS_X.eq);
    salida.cruzado = { mag, retardo, mismaTasa: maxDif(pm.suma, pc.suma), lpIzq: Object.fromEntries(TASAS.map((fs) => [fs, objetivosCanal({ ...CANAL_INICIAL, cfx: 0.25 }, fs).lp])) };
    return salida;
  }, { TASAS, CRUCE });
} catch (e) {
  ok('render_corre', false, { error: String(e?.message ?? e).split('\n')[0] });
} finally {
  await b.close();
}

if (res) {
  const red = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v * 1e4) / 1e4]));
  for (const fs of TASAS) {
    const r = res[fs];
    ok(`render_${fs}_tasa_del_contexto`, r.tasa === fs, { tasa: r.tasa });
    ok(`render_${fs}_centro_lp_en_bypass_exacto`, r.lpExacto <= 1e-6, { maxAbs: r.lpExacto });
    ok(`render_${fs}_centro_plano_en_magnitud`, Object.entries(r.planoDb).every(([f, v]) => Math.abs(v) <= (+f < 40 ? 0.1 : 0.05)), { planoDb: red(r.planoDb) });
    const k = r.kill;
    ok(`render_${fs}_kill_graves`, k.graves[60] <= -45 && k.graves[100] <= -30, { kill: red(k.graves) });
    ok(`render_${fs}_kill_medios`, k.medios[700] <= -30 && k.medios[1000] <= -30, { kill: red(k.medios) });
    ok(`render_${fs}_kill_agudos`, k.agudos[6000] <= -30 && k.agudos[10000] <= -50, { kill: red(k.agudos) });
    ok(`render_${fs}_kill_sin_rebote`, Object.values(r.rebote).every((m) => m <= 0.5), { rebote: red(r.rebote) });
    for (const nombre of ['izq_der', 'der_izq']) {
      const c = r.cruce[nombre];
      ok(`render_${fs}_cruce_${nombre}_sin_clic`, Object.values(c).every((x) => x.clic <= CLIC_MAX), { clic: red(Object.fromEntries(Object.entries(c).map(([f, x]) => [f, x.clic]))) });
      ok(`render_${fs}_cruce_${nombre}_sin_salto_de_nivel`, Object.values(c).every((x) => x.pasoDb <= 0.1),
        { pasoDb: red(Object.fromEntries(Object.entries(c).map(([f, x]) => [f, x.pasoDb]))), niveles20: c[20].niveles.map((v) => Math.round(v * 1e4) / 1e4) });
    }
    ok(`render_${fs}_determinista_hasta_la_suma`, r.determinismo <= 1e-6, { maxDif: r.determinismo, salidaEntreRenders: r.salidaEntreRenders });
  }
  const x = res.cruzado, [t1, t2] = TASAS;
  const difMag = (nombre) => Object.fromEntries(Object.keys(x.mag[t1][nombre]).map((f) => [f, x.mag[t1][nombre][f] - x.mag[t2][nombre][f]]));
  const dC = difMag('centro'), dE = difMag('eq');
  ok('render_cruzado_magnitud_44100_vs_48000', [dC, dE].every((d) => Object.entries(d).every(([f, v]) => +f > 5000 || Math.abs(v) <= 0.05)), { centro: red(dC), eq: red(dE) });
  const kG = (fs) => x.mag[fs].killGraves, kM = (fs) => x.mag[fs].killMedios;
  ok('render_cruzado_kill_dentro_del_tope', TASAS.every((fs) => kG(fs)[60] <= -45 && kG(fs)[100] <= -30 && kM(fs)[700] <= -30 && kM(fs)[1000] <= -30),
    { graves: Object.fromEntries(TASAS.map((fs) => [fs, red(kG(fs))])), medios: Object.fromEntries(TASAS.map((fs) => [fs, red(kM(fs))])) });
  const us = (v) => Math.round(v * 1e8) / 100;   // s → µs, 2 decimales
  const difRet = ['centro', 'eq'].flatMap((n) => [60, 100].map((f) => Math.abs(x.retardo[t1][n][f] - x.retardo[t2][n][f])));
  ok('render_cruzado_retardo_de_grupo_60_100', difRet.every((d) => d <= 20e-6) && TASAS.every((fs) => x.retardo[fs].centro[60] > 1e-3 && x.retardo[fs].centro[60] < 3e-3),
    { difUs: difRet.map(us), retardoUs: Object.fromEntries(TASAS.map((fs) => [fs, Object.fromEntries(['centro', 'eq'].map((n) => [n, { 60: us(x.retardo[fs][n][60]), 100: us(x.retardo[fs][n][100]) }]))])) });
  ok('render_cruzado_misma_tasa_identico_hasta_la_suma', x.mismaTasa <= 1e-6, { maxDif: x.mismaTasa, lpIzq: red(x.lpIzq) });
}

if (tempo) {
  ok('tempo_la_posicion_real_es_la_de_la_cuenta', Object.values(tempo.pos).every((xs) => xs.every((x) => Math.abs(x) <= 1)), { difMuestras: tempo.pos });
  const { 1: normal, ...otras } = tempo.agudos;
  ok('tempo_a_velocidad_1_no_pierde_agudos', Object.values(normal).every((x) => Math.abs(x) <= 0.01), { normal });
  ok('tempo_agudos_perdidos_no_pasan_de_lo_medido', Object.values(otras).every((x) => x[5000] > -0.5 && x[10000] > -1.7 && x[16000] > -4.3), { otras });
}

if (medidor) {
  const cerca = (a, v) => Math.abs(a - v) < 0.005;
  ok('medidor_no_cambia_el_sonido', medidor[1].dif === 0 && medidor[2].dif === 0, medidor);
  ok('medidor_pico_por_lado_y_mono_en_los_dos', medidor[1].picos.every((x) => cerca(x, 0.7)) && cerca(medidor[2].picos[0], 0.7) && cerca(medidor[2].picos[1], 0.2), medidor);
}

if (bucle) {
  ok('bucle_lo_que_suena_es_la_posicion', bucle.difs.length === 17 && bucle.difs.every(([t, d]) => Math.abs(d) <= (t === 4.4 ? 128 : 1.5)), bucle);   // 4,4: cambiando de velocidad, a lo sumo un bloque hasta el relevo
  ok('bucle_no_se_sale_y_la_vuelta_mide_justo', bucle.fuera === 0 && bucle.adelante === 0 && bucle.vueltas === Math.floor((3.9 - 1.7) * 44100 / bucle.largo) && bucle.fin.activo === false && bucle.fin.b !== null, bucle);
}

if (efectos) {
  const e = efectos, db = (x) => 20 * Math.log10(x + 1e-9);
  ok('efecto_apagado_identico', e.apagado === 0, { dif: e.apagado });
  // Un golpe cada 0,25 s de retardo: 0,8 x 0,35..0,7 cada vez; el primero, entero.
  ok('efecto_eco_cae_en_su_tiempo_y_baja', e.eco.donde.every((x, i) => Math.abs(x - 0.25 * (i + 1)) < 0.002) && e.eco.altos.every((x, i) => i === 0 || x < e.eco.altos[i - 1] * 0.75) && e.eco.altos[0] > 0.3, e.eco);
  ok('efecto_corte_abre_y_cierra_con_el_tiempo', e.corte.abierto.every((x) => Math.abs(db(x / 0.3536)) < 0.3) && e.corte.cerrado.every((x) => db(x) < -60) && e.corte.nuevo.abierto > 0.3 && e.corte.nuevo.cerrado < 0.001, e.corte);
  ok('efecto_filtro_barre_y_vuelve', db(e.filtro.abierto) - db(e.filtro.cerrado) > 25, e.filtro);
  ok('efecto_ninguno_se_dispara_ni_deja_clic', Object.values(e.sanos).every((x) => x.finito && x.pico < 2.2 && x.fin < 1e-3 && x.clic < 6), e.sanos);
}

if (tono) {
  const c = tono, junto = (x) => Math.abs(x) < 0.05, golpe = (l) => l.length > 0 && l.every((x) => Math.abs(x) < 4), cerca = (f) => Math.abs(f - 440) <= 1.5;
  ok('tono_la_nota_no_cambia_con_el_tempo', c.carga && c.puesto && cerca(c.mas[0]) && cerca(c.menos[0]) && cerca(c.fader) && Math.abs(c.sin[0] - 440 * c.sin[1]) <= 1.5, c);
  ok('tono_se_oye_donde_dice_la_posicion', junto(c.directo) && c.enNodo[0] && junto(c.enNodo[1]) && c.salto[0] && junto(c.salto[1]) && c.bucle[0] && junto(c.bucle[1]) && !c.apagado[0] && junto(c.apagado[1]) && golpe(c.mas[2]) && golpe(c.menos[2]) && c.acomoda && c.juntos < 0.001, c);
  ok('tono_entra_y_sale_sin_pellizco', c.cruce < 2e-3 && c.apagar < 2e-3 && c.hueco > 0.2 && c.pausa < 2e-3, c);
  ok('tono_con_scratch', Math.abs(c.scratch + 1) < 0.002 && c.trasScratch[0] && !c.trasScratch[1] && junto(c.trasScratch[2]), c);
  ok('tono_tocar_a_medio_paso_no_dobla', c.doble[0] < 1.05 && junto(c.doble[1]) && Math.abs(c.debajo[0] - c.debajo[1]) < 0.02 && c.cueCallaYa < 2e-3, c);
  ok('tono_tras_llegar_al_final_vuelve_a_oirse', !c.acabo && junto(c.trasFinDirecto) && c.trasFin[0] && junto(c.trasFin[1]), c);
  ok('tono_en_los_audifonos', c.cueEstado === 'lista' && cerca(c.cueNota) && Math.abs(c.cueCorre[0] - c.cueCorre[1]) < 15 && c.cueCalla < 2e-3, c);
}
if (scratch) {
  const c = scratch;
  ok('scratch_sigue_la_mano_y_suena_hacia_atras', c.sinPista === false && c.toma && Math.abs(c.quieto) < 1e-4 && Math.abs(c.atras + 0.6) < 0.002 && c.haciaAtras > 0.15 && Math.abs(c.lejos - 11.4) < 0.002, c);
  ok('scratch_entra_y_sale_sin_salto', c.suelta && c.arranques === 1 && !c.rascando && c.sonando && c.entera < 1e-3 && c.empalme < 1.6 && c.entra[1] < 3 && Math.abs(c.real) < 3, c);
  ok('scratch_en_los_bordes', Math.abs(c.bucle[0] - 10.5) < 0.001 && c.bucle[1] && c.retoma && Math.abs(c.retomaQuieto[0]) < 1e-4 && c.retomaQuieto[1] && !c.retomaSigue[0] && c.retomaSigue[1] && c.hueco < 4 && Math.abs(c.solo[0] - c.solo[1]) < 0.001, c);
  ok('scratch_en_pausa_corte_y_final', Math.abs(c.pausa[0] - 5.5) < 1e-4 && !c.pausa[1] && !c.pausa[2] && !c.corte[0] && Math.abs(c.corte[1] - 30) < 0.01 && c.corte[2] && c.sigue > 30.05 && c.final.join() === '60,false,false', c);
}

if (grabacion) {
  const g = grabacion;
  ok('grabacion_no_pierde_ni_una_muestra', g.contados > 44100 && g.saltos === 0 && g.der === 0, g);
  ok('grabacion_wav_valido_y_una_a_la_vez', g.cab.join() === 'true,44100,2,true' && g.abre[0] === 2 && Math.abs(g.abre[1] - g.segundos) < 0.001 && g.sin === null && g.inicia.join() === 'true,false' && g.enVivo.grabando && g.enVivo.segundos > 1 && !g.fin && g.otra.join() === 'true,true' && g.cerrado === false && g.nombre === 'Mezcla 2027-01-05 09.07.wav', g);
}

const fails = Object.entries(R).filter(([, v]) => (typeof v === 'object' ? !v.ok : !v));
console.log(JSON.stringify(R, null, 1));
console.log(`\ndj-render: ${Object.keys(R).length - fails.length}/${Object.keys(R).length}`);
process.exit(fails.length ? 1 : 0);
