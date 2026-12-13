// dj-identico.mjs - IDENTIDAD de dos corridas de capturas de dj-matriz (DJ-V2 0a C2). Meta: 0 px y estilos iguales.
//
//   node dj-identico.mjs <antes> <despues>
//
// <antes> y <despues> son carpetas de shots/dj-matriz/ (ruta completa o solo su nombre), escritas por dj-matriz con
// DJ_MATRIZ_CAPTURAS=1 (y DJ_MATRIZ_ESTILOS=1 para el volcado de estilos). Compara:
//   1. PNG: el MISMO conjunto de archivos en las dos (uno que falta o sobra es FALLA); por par, mismo ancho y alto y
//      CERO pixeles distintos (cualquier canal RGBA). Se decodifica con canvas en el Chromium de Playwright: sin
//      dependencias nuevas. Por par se reporta cuantos pixeles cambian y su caja (x, y, ancho, alto).
//   2. estilos.json (OBLIGATORIO en las dos: sin el, FALLA; no hay modo solo-pixeles): por captura, la MISMA lista de elementos
//      de .dj-page (ruta), la misma caja y el mismo estilo computado (getComputedStyle sin las propiedades --*). Se
//      reportan las primeras diferencias con el nombre de la propiedad.
// No hay tolerancia: un pixel o una propiedad distinta es FALLA. Escribe <despues>/identico.json.
// Codigo: 0 identico | 1 hay diferencias | 2 uso o carpetas invalidas.
import { loadPlaywright } from '../session.mjs';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'shots', 'dj-matriz');
const carpeta = (x) => (isAbsolute(x) ? x : join(RAIZ, x));
const [A, B] = process.argv.slice(2).map(carpeta);
if (!A || !B || !existsSync(A) || !existsSync(B) || A === B) {
  console.error('uso: node dj-identico.mjs <antes> <despues>   (dos carpetas distintas de shots/dj-matriz/)');
  process.exit(2);
}
const pngs = (d) => readdirSync(d).filter((n) => n.endsWith('.png')).sort();
const pa = pngs(A), pb = pngs(B);
const faltan = pa.filter((n) => !pb.includes(n)), sobran = pb.filter((n) => !pa.includes(n));
const comunes = pa.filter((n) => pb.includes(n));
const res = { antes: A, despues: B, pngs: { antes: pa.length, despues: pb.length, faltan, sobran, distintos: [], pixeles: 0, bytesIguales: 0 }, estilos: null };

if (!comunes.length) { console.error('no hay capturas en comun'); process.exit(2); }

// 1. pixeles
const { chromium } = await loadPlaywright();
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  await p.setContent('<!doctype html><title>dj-identico</title>');
  for (const n of comunes) {
    const ba = readFileSync(join(A, n)), bb = readFileSync(join(B, n));
    if (ba.equals(bb)) res.pngs.bytesIguales++;   // evidencia extra; igual se decodifica y compara
    const a = ba.toString('base64'), b = bb.toString('base64');
    const r = await p.evaluate(async ([a, b]) => {
      const cargar = (s) => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(new Error('png ilegible')); i.src = `data:image/png;base64,${s}`; });
      const [ia, ib] = await Promise.all([cargar(a), cargar(b)]);
      if (ia.naturalWidth !== ib.naturalWidth || ia.naturalHeight !== ib.naturalHeight) return { tam: [[ia.naturalWidth, ia.naturalHeight], [ib.naturalWidth, ib.naturalHeight]] };
      const w = ia.naturalWidth, h = ia.naturalHeight;
      const datos = (i) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); return x.getImageData(0, 0, w, h).data; };
      const da = datos(ia), db = datos(ib);
      let n = 0, x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let k = 0; k < da.length; k += 4) {
        if (da[k] !== db[k] || da[k + 1] !== db[k + 1] || da[k + 2] !== db[k + 2] || da[k + 3] !== db[k + 3]) {
          n++; const px = (k / 4) % w, py = Math.floor(k / 4 / w);
          if (px < x0) x0 = px; if (py < y0) y0 = py; if (px > x1) x1 = px; if (py > y1) y1 = py;
        }
      }
      return { w, h, n, caja: n ? [x0, y0, x1 - x0 + 1, y1 - y0 + 1] : null };
    }, [a, b]);
    if (r.tam || r.n) { res.pngs.distintos.push({ archivo: n, ...r }); res.pngs.pixeles += r.n ?? 0; }
  }
} finally {
  await browser.close();
}

// 2. estilos
const ea = join(A, 'estilos.json'), eb = join(B, 'estilos.json');
{
  const est = { faltaArchivo: !existsSync(ea) && !existsSync(eb) ? 'las dos' : !existsSync(ea) ? 'antes' : !existsSync(eb) ? 'despues' : null, capturas: 0, elementos: 0, distintas: [] };
  if (!est.faltaArchivo) {
    const ja = JSON.parse(readFileSync(ea, 'utf8')), jb = JSON.parse(readFileSync(eb, 'utf8'));
    const props = (j, i) => j.estilos[i];   // tabla deduplicada: { props: [nombres], estilos: [[valores]], capturas: { nombre: [[ruta, caja, i]] } }
    const nombresIguales = JSON.stringify(ja.props) === JSON.stringify(jb.props);
    if (!nombresIguales) est.distintas.push({ props: 'la lista de propiedades no es la misma (otro Chromium?)' });
    const ca = Object.keys(ja.capturas).sort(), cb = Object.keys(jb.capturas).sort();
    for (const n of ca.filter((x) => !cb.includes(x))) est.distintas.push({ captura: n, falta: 'despues' });
    for (const n of cb.filter((x) => !ca.includes(x))) est.distintas.push({ captura: n, falta: 'antes' });
    for (const n of ca.filter((x) => cb.includes(x))) {
      est.capturas++;
      const la = ja.capturas[n], lb = jb.capturas[n];
      if (la.length !== lb.length) { est.distintas.push({ captura: n, elementos: [la.length, lb.length] }); continue; }
      for (let k = 0; k < la.length; k++) {
        est.elementos++;
        const [ra, ka, ia] = la[k], [rb, kb, ib] = lb[k];
        if (ra !== rb) { est.distintas.push({ captura: n, k, ruta: [ra, rb] }); break; }
        if (JSON.stringify(ka) !== JSON.stringify(kb)) est.distintas.push({ captura: n, ruta: ra, caja: [ka, kb] });
        if (nombresIguales) {
          const sa = props(ja, ia), sb = props(jb, ib);
          const cambian = ja.props.filter((_, q) => sa[q] !== sb[q]).map((nombre) => { const q = ja.props.indexOf(nombre); return `${nombre}: ${sa[q]} -> ${sb[q]}`; });
          if (cambian.length) est.distintas.push({ captura: n, ruta: ra, cambian: cambian.slice(0, 8), total: cambian.length });
        }
      }
    }
  }
  res.estilos = est;
}

const okPng = !faltan.length && !sobran.length && !res.pngs.distintos.length;
const okEst = (!res.estilos.faltaArchivo && !res.estilos.distintas.length && res.estilos.capturas > 0);
res.identico = okPng && okEst;
writeFileSync(join(B, 'identico.json'), JSON.stringify(res, null, 1));
console.log(`PNG: ${comunes.length} en comun | faltan ${faltan.length} | sobran ${sobran.length} | distintos ${res.pngs.distintos.length} | pixeles distintos ${res.pngs.pixeles} | iguales byte a byte ${res.pngs.bytesIguales}`);
for (const d of res.pngs.distintos.slice(0, 20)) console.log('  ', JSON.stringify(d));
{
  console.log(`estilos: ${res.estilos.faltaArchivo ? `falta estilos.json en ${res.estilos.faltaArchivo}` : `${res.estilos.capturas} capturas | ${res.estilos.elementos} elementos | ${res.estilos.distintas.length} diferencias`}`);
  for (const d of res.estilos.distintas.slice(0, 20)) console.log('  ', JSON.stringify(d));
}
console.log(`dj-identico: ${res.identico ? 'IDENTICO' : 'DISTINTO'} (${join(B, 'identico.json')})`);
process.exit(res.identico ? 0 : 1);
