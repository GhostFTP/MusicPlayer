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
// Uso: node dj-render.mjs   (exit 0 sólo si todo pasa; última línea «dj-render: ok/total»)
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

const R = {};
const ok = (k, v, extra) => { R[k] = extra === undefined ? !!v : { ...extra, ok: !!v }; };
const TASAS = [44100, 48000];
const CRUCE = [20, 40, 60, 1000, 15000];

const paquete = await esbuild.build({
  entryPoints: [join(ROOT, 'music-client', 'src', 'djrev', 'motor', 'cadena.js')], bundle: true, write: false, format: 'iife', globalName: 'DjCadena', logLevel: 'silent',
});

const b = await chromium.launch();
let res = null;
try {
  const p = await b.newPage();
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
}

const fails = Object.entries(R).filter(([, v]) => (typeof v === 'object' ? !v.ok : !v));
console.log(JSON.stringify(R, null, 1));
console.log(`\ndj-render: ${Object.keys(R).length - fails.length}/${Object.keys(R).length}`);
process.exit(fails.length ? 1 : 0);
