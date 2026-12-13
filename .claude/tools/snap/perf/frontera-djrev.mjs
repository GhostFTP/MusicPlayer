// frontera-djrev.mjs - GUARDA DE FRONTERA de DJRev (DJ-V2 0c3). La usa dj-unit.mjs; no es una suite.
//
// Dos reglas, las dos fallan CERRADAS (lo que no se puede leer o clasificar es FALLA, nunca "ok"):
//   1. djrev/ es un producto aparte: cada import, export ... from, import() y new URL(..., import.meta.url) de
//      music-client/src/djrev/ es relativo y resuelve a un archivo que EXISTE dentro de djrev/, o es exactamente
//      'react' o 'react-dom'. Ademas, en su codigo (sin comentarios) no aparece nada del anfitrion ni red propia:
//      /api/, /stream/, location, localStorage, sessionStorage, fetch(, XMLHttpRequest, WebSocket, EventSource,
//      sendBeacon, sonorarev, Bearer ni djCue (salvo la puerta de diagnostico window.__djCue).
//      UNICA excepcion, exacta: cue.js tiene UNA vez el getter por defecto de crearAlmacen
//      (obtener = () => globalThis.localStorage). Una segunda aparicion, o esa misma con otro texto, es FALLA.
//   2. Inversa: en music-client/src/ nadie fuera de src/dj/ importa djrev/, y src/dj/ solo importa djrev/index.js.
//
// COMO LEE EL CODIGO: con esbuild.transformSync del propio worktree (music-client/node_modules/esbuild, la misma
// dependencia que usa vite; ninguna nueva), con minifyWhitespace y jsx 'preserve': quita TODOS los comentarios sin
// tocar strings ni identificadores, y deja cada import en una forma fija (import{a}from"x"). esbuild convierte
// export{a}from"x" en un import; export*from"x" queda tal cual y tambien se lee. Si esbuild no esta o no puede
// parsear un archivo, es FALLA. Es un cable trampa sobre el texto, no un sandbox: un '/str' + 'eam/' armado por
// partes no lo ve (lo que si ve el arnes de dj-func: ninguna peticion sale de su origen).
//
// Todo entra por `fs` (listar, leer, existe) y `esb`, para que dj-unit pruebe los controles con archivos falsos.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

export const LISTA_BLANCA = Object.freeze(['react', 'react-dom']);
export const MINIMO_DJREV = 16;   // archivos de djrev/ hoy (0c3); menos es FALLA (carpeta vacia o mal apuntada)
export const EXTENSIONES = /\.(?:js|jsx)$/;
// DJ-V2 0a C3: LA hoja de DJRev. [importador relativo a djrev/, especificador EXACTO, archivo relativo a djrev/]. Es la
// unica hoja que puede existir en djrev/ (cualquier otro .css sigue siendo extension-inesperada) y la unica importacion
// de CSS permitida (cualquier otra es css-no-permitido, tambien './dj.css' sin ?inline: h3, sin preambulo en la entrada).
export const HOJAS_DJREV = Object.freeze([Object.freeze(['index.js', './dj.css?inline', 'dj.css'])]);
// En C3 djrev/dj.css todavia no existe: la hoja es OPCIONAL (si existe, se valida y tiene que importarse exactamente una
// vez; si se importa, tiene que existir). C4 la vuelve OBLIGATORIA (true) y sube MINIMO_DJREV de 16 a 17.
export const HOJA_OBLIGATORIA = false;
// Las clases dj- (y los keyframes dj-) que son del ANFITRION y pueden quedar en el CSS de music-client/src fuera de
// djrev/ (0a-DIAG: .dj-page, .dj-nota-normal, .dj-solo-escritorio, .dj-cargando y sus keyframes; .layout--dj no empieza
// con dj- y no entra en la regla). Cualquier otra clase dj- ahi es regla-de-djrev-en-anfitrion.
export const CLASES_DJ_ANFITRION = Object.freeze(['dj-page', 'dj-nota-normal', 'dj-solo-escritorio', 'dj-cargando']);
export const KEYFRAMES_DJ_ANFITRION = Object.freeze(['dj-cargando-aparece']);
// Antes de C4 las 73 reglas de DJRev siguen en main.css (72 de djrev/ y .dj-aviso): dj-unit afirma ese numero EXACTO,
// asi que no puede entrar una regla nueva de DJRev en main.css mientras tanto. En C4 pasa a 0.
export const REGLAS_DJREV_EN_ANFITRION = 73;

export const PROHIBIDOS = Object.freeze([
  ['/api/', /\/api\//g], ['/stream/', /\/stream\//g], ['location', /\blocation\b/g],
  ['localStorage', /localStorage/g], ['sessionStorage', /sessionStorage/g], ['fetch(', /\bfetch\s*\(/g],
  ['XMLHttpRequest', /XMLHttpRequest/g], ['WebSocket', /WebSocket/g], ['EventSource', /EventSource/g],
  ['sendBeacon', /sendBeacon/g], ['sonorarev', /sonorarev/gi], ['Bearer', /Bearer/g], ['djCue', /(?<!__)djCue/g],
]);
// [archivo relativo a djrev/, nombre del prohibido, veces exactas, texto normalizado que debe contener]
export const EXCEPCIONES = Object.freeze([
  ['motor/cue.js', 'localStorage', 1, 'function crearAlmacen(obtener=()=>globalThis.localStorage){'],
]);

export const fsReal = {
  listar(dir) {
    const out = [];
    const ir = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) ir(p); else out.push(p); } };
    ir(dir);
    return out;
  },
  leer: (f) => readFileSync(f, 'utf8'),
  existe: (f) => { try { return statSync(f).isFile(); } catch { return false; } },
};

export async function cargarEsbuild(raiz) {
  return import(pathToFileURL(join(raiz, 'music-client', 'node_modules', 'esbuild', 'lib', 'main.js')).href);
}

// postcss del worktree (lo trae vite: ninguna dependencia nueva). Si no esta, la hoja no se puede validar: FALLA.
export function cargarPostcss(raiz) {
  return createRequire(join(raiz, 'music-client', 'package.json'))('postcss');
}

export function normalizar(esb, texto) {
  return esb.transformSync(texto, { loader: 'jsx', jsx: 'preserve', format: 'esm', target: 'esnext', legalComments: 'none', minifyWhitespace: true }).code;
}

const LIT = String.raw`("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')`;
const RE_URL = new RegExp(String.raw`new\s+URL\(\s*${LIT}\s*,\s*import\.meta\.url\s*\)`, 'g');
const RE_DINAMICO = new RegExp(String.raw`^import\s*\(\s*${LIT}\s*\)`);
const RE_ESTATICO = new RegExp(String.raw`^import\s*(?:(?:[\w$]+\s*,\s*)?(?:\*\s*as\s+[\w$]+|\{[^}]*\})\s*from\s*|[\w$]+\s*from\s*)?${LIT}`);
const RE_EXPORT_FROM = new RegExp(String.raw`^export\s*(?:\*(?:\s*as\s+[\w$]+)?|\{[^}]*\})\s*from\s*${LIT}`);
const literal = (s) => (s.includes('\\') ? null : s.slice(1, -1));

/** Especificadores de un codigo YA normalizado. -> { specs: [{ via, spec }], noClasificables: [texto] } */
export function extraer(code) {
  const specs = []; const noClasificables = [];
  const recorte = (i) => code.slice(i, i + 80);
  const usados = new Set();   // indices de 'import' que ya consumio un new URL(..., import.meta.url)
  for (const m of code.matchAll(RE_URL)) {
    const s = literal(m[1]);
    if (s === null) noClasificables.push(m[0]); else specs.push({ via: 'new URL', spec: s });
    usados.add(m.index + m[0].indexOf('import.meta'));
  }
  for (const m of code.matchAll(/\bimport\b/g)) {
    if (usados.has(m.index)) continue;
    const resto = code.slice(m.index);
    let r = null; let via = null;
    if (/^import\s*\./.test(resto)) r = null;   // import.meta fuera de new URL(..., import.meta.url)
    else if (/^import\s*\(/.test(resto)) { r = RE_DINAMICO.exec(resto); via = 'import()'; } else { r = RE_ESTATICO.exec(resto); via = 'import'; }
    const s = r ? literal(r[1]) : null;
    if (s === null) noClasificables.push(recorte(m.index)); else specs.push({ via, spec: s });
  }
  for (const m of code.matchAll(/\bexport\b/g)) {
    const r = RE_EXPORT_FROM.exec(code.slice(m.index));
    if (!r) continue;   // un export sin from no trae nada de afuera
    const s = literal(r[1]);
    if (s === null) noClasificables.push(recorte(m.index)); else specs.push({ via: 'export from', spec: s });
  }
  for (const m of code.matchAll(/\brequire\s*\(/g)) noClasificables.push(recorte(m.index));
  return { specs, noClasificables };
}

const dentroDe = (dir, f) => { const r = relative(dir, f); return r !== '' && !r.startsWith('..') && !/^[a-zA-Z]:/.test(r) && !r.startsWith(sep); };
const rel = (raiz, f) => relative(raiz, f).split(sep).join('/');

const CLASES = (sel) => [...sel.replace(/\[[^\]]*\]/g, '').matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]);
const AT_HOJA = new Set(['media', 'keyframes']);

/** La hoja de djrev/ (0a C3). Empuja fallas con archivo = ruta relativa a djrev/. */
function revisarHoja(r, texto, { postcss, prohibidos }, fallas) {
  if (!postcss || typeof postcss.parse !== 'function') { fallas.push({ regla: 'sin-postcss', archivo: r }); return; }
  let raiz;
  try { raiz = postcss.parse(texto); } catch (e) { fallas.push({ regla: 'no-parsea', archivo: r, detalle: String(e?.reason ?? e?.message ?? e).split('\n')[0].slice(0, 160) }); return; }
  raiz.walkComments((c) => c.remove());   // los comentarios no son CSS (igual que en el JS)
  const sinComentarios = raiz.toString();
  raiz.walkAtRules((a) => {
    if (!AT_HOJA.has(a.name.toLowerCase())) { fallas.push({ regla: 'css-prohibido', archivo: r, detalle: `@${a.name} ${a.params}`.slice(0, 120) }); return; }
    if (a.name.toLowerCase() === 'keyframes' && !/^dj-[\w-]+$/.test(a.params.trim())) fallas.push({ regla: 'keyframes-fuera-de-djrev', archivo: r, detalle: a.params });
  });
  if (/url\s*\(/i.test(sinComentarios)) fallas.push({ regla: 'css-prohibido', archivo: r, detalle: 'url(' });
  raiz.walkRules((regla) => {
    if (regla.parent?.type === 'atrule' && regla.parent.name.toLowerCase() === 'keyframes') return;
    for (const s of regla.selectors) {
      const cls = CLASES(s); const sb = s.replace(/\[[^\]]*\]/g, '');   // sin [atributos]: [class*=x] no es un *
      const ajeno = !cls.length || cls.some((c) => !c.startsWith('dj-')) || /(^|[\s>+~(,])(?:html|body)(?![\w-])|:root|#|\*/i.test(sb);
      if (ajeno) fallas.push({ regla: 'selector-fuera-de-djrev', archivo: r, detalle: s.slice(0, 120) });
    }
  });
  for (const [nombre, re] of prohibidos) {
    const n = [...sinComentarios.matchAll(re)].length;
    if (n) fallas.push({ regla: 'cadena-prohibida', archivo: r, detalle: `${nombre} x${n}` });
  }
}

/** Regla 3 (0a C3): en el CSS de music-client/src fuera de djrev/ solo quedan las clases dj- del anfitrion.
 *  -> { ok, archivos, reglasDeDjrev, fallas[] } */
export function revisarCssAnfitrion({ raiz, fs = fsReal, postcss, minimo = 1 }) {
  const src = join(raiz, 'music-client', 'src'); const djrev = join(src, 'djrev');
  const fallas = []; let archivos = []; let reglasDeDjrev = 0;
  try { archivos = fs.listar(src).filter((f) => /\.css$/i.test(f) && !dentroDe(djrev, f)); } catch (e) { fallas.push({ regla: 'carpeta-ilegible', archivo: 'music-client/src', detalle: String(e?.code ?? e?.message ?? e) }); }
  if (!postcss || typeof postcss.parse !== 'function') { fallas.push({ regla: 'sin-postcss' }); return { ok: false, archivos: archivos.length, reglasDeDjrev, fallas }; }
  if (archivos.length < minimo) fallas.push({ regla: 'menos-archivos-que-el-minimo', detalle: `${archivos.length} < ${minimo}` });
  for (const f of archivos) {
    const r = rel(raiz, f);
    let texto;
    try { texto = fs.leer(f); } catch (e) { fallas.push({ regla: 'ilegible', archivo: r, detalle: String(e?.code ?? e?.message ?? e) }); continue; }
    if (typeof texto !== 'string') { fallas.push({ regla: 'ilegible', archivo: r, detalle: typeof texto }); continue; }
    let arbol;
    try { arbol = postcss.parse(texto); } catch (e) { fallas.push({ regla: 'no-parsea', archivo: r, detalle: String(e?.reason ?? e?.message ?? e).split('\n')[0].slice(0, 160) }); continue; }
    arbol.walkRules((regla) => {
      if (regla.parent?.type === 'atrule' && /keyframes$/i.test(regla.parent.name)) return;
      const ajenas = [...new Set(regla.selectors.flatMap(CLASES))].filter((c) => c.startsWith('dj-') && !CLASES_DJ_ANFITRION.includes(c));
      if (ajenas.length) { reglasDeDjrev++; fallas.push({ regla: 'regla-de-djrev-en-anfitrion', archivo: r, detalle: `${regla.selector.replace(/\s+/g, ' ').slice(0, 100)} (${ajenas.join(', ')})` }); }
    });
    arbol.walkAtRules(/keyframes$/i, (a) => {
      const n = a.params.trim();
      if (n.startsWith('dj-') && !KEYFRAMES_DJ_ANFITRION.includes(n)) { reglasDeDjrev++; fallas.push({ regla: 'regla-de-djrev-en-anfitrion', archivo: r, detalle: `@keyframes ${n}` }); }
    });
  }
  return { ok: fallas.length === 0, archivos: archivos.length, reglasDeDjrev, fallas };
}

/** Lee y normaliza; devuelve el codigo o empuja la falla. */
function leerNormalizado(f, { fs, esb, raiz }, fallas) {
  let texto;
  try { texto = fs.leer(f); } catch (e) { fallas.push({ regla: 'ilegible', archivo: rel(raiz, f), detalle: String(e?.code ?? e?.message ?? e) }); return null; }
  if (typeof texto !== 'string') { fallas.push({ regla: 'ilegible', archivo: rel(raiz, f), detalle: typeof texto }); return null; }
  try { return normalizar(esb, texto); } catch (e) { fallas.push({ regla: 'no-parsea', archivo: rel(raiz, f), detalle: String(e?.message ?? e).split('\n')[0].slice(0, 160) }); return null; }
}

/** Regla 1 sobre djrev/. -> { ok, archivos, specs, fallas[] } */
export function revisarDjrev({ raiz, fs = fsReal, esb, minimo = MINIMO_DJREV, prohibidos = PROHIBIDOS, excepciones = EXCEPCIONES, postcss = null, hojaObligatoria = HOJA_OBLIGATORIA }) {
  const dir = join(raiz, 'music-client', 'src', 'djrev');
  const fallas = [];
  let archivos = [];
  try { archivos = fs.listar(dir); } catch (e) { fallas.push({ regla: 'carpeta-ilegible', archivo: rel(raiz, dir), detalle: String(e?.code ?? e?.message ?? e) }); }
  if (!esb || typeof esb.transformSync !== 'function') fallas.push({ regla: 'sin-esbuild' });
  if (archivos.length < minimo) fallas.push({ regla: 'menos-archivos-que-el-minimo', detalle: `${archivos.length} < ${minimo}` });
  let nSpecs = 0;
  const vistos = new Map();   // archivo relativo a djrev -> { prohibido: [n, code] }
  const importsHoja = new Map(HOJAS_DJREV.map(([, , h]) => [h, 0]));   // hoja -> veces importada por su importador exacto
  const hojasPresentes = new Set();
  for (const f of archivos) {
    const r = rel(dir, f);
    const hoja = HOJAS_DJREV.find(([, , h]) => h === r);
    if (hoja) {
      hojasPresentes.add(r);
      let texto;
      try { texto = fs.leer(f); } catch (e) { fallas.push({ regla: 'ilegible', archivo: r, detalle: String(e?.code ?? e?.message ?? e) }); continue; }
      if (typeof texto !== 'string') { fallas.push({ regla: 'ilegible', archivo: r, detalle: typeof texto }); continue; }
      revisarHoja(r, texto, { postcss, prohibidos }, fallas);
      continue;
    }
    if (!EXTENSIONES.test(f)) { fallas.push({ regla: 'extension-inesperada', archivo: r }); continue; }
    if (!esb || typeof esb.transformSync !== 'function') continue;
    const code = leerNormalizado(f, { fs, esb, raiz }, fallas);
    if (code === null) continue;
    const { specs, noClasificables } = extraer(code);
    for (const t of noClasificables) fallas.push({ regla: 'no-clasificable', archivo: r, detalle: t });
    for (const { via, spec } of specs) {
      nSpecs++;
      if (LISTA_BLANCA.includes(spec)) continue;
      if (/\.css(?:[?#]|$)/i.test(spec)) {
        const permitida = HOJAS_DJREV.find(([imp, sp]) => imp === r && sp === spec && via === 'import');
        if (!permitida) { fallas.push({ regla: 'css-no-permitido', archivo: r, detalle: `${via} '${spec}'` }); continue; }
        importsHoja.set(permitida[2], importsHoja.get(permitida[2]) + 1);
        if (!fs.existe(join(dir, permitida[2]))) fallas.push({ regla: 'no-resuelve', archivo: r, detalle: `${via} '${spec}'` });
        continue;
      }
      if (!spec.startsWith('./') && !spec.startsWith('../')) { fallas.push({ regla: 'fuera-de-djrev', archivo: r, detalle: `${via} '${spec}'` }); continue; }
      const destino = resolve(dirname(f), spec);
      if (!dentroDe(dir, destino)) { fallas.push({ regla: 'fuera-de-djrev', archivo: r, detalle: `${via} '${spec}'` }); continue; }
      if (!fs.existe(destino)) fallas.push({ regla: 'no-resuelve', archivo: r, detalle: `${via} '${spec}'` });
    }
    for (const [nombre, re] of prohibidos) {
      const n = [...code.matchAll(re)].length;
      if (!n) continue;
      vistos.set(`${r}\u0000${nombre}`, { n, code });
    }
  }
  for (const [h, n] of importsHoja) {
    if (n > 1) fallas.push({ regla: 'hoja-importada-mas-de-una-vez', archivo: h, detalle: `x${n}` });
    if (n === 0 && hojasPresentes.has(h)) fallas.push({ regla: 'hoja-sin-importar', archivo: h });
    if (n === 0 && !hojasPresentes.has(h) && hojaObligatoria) fallas.push({ regla: 'hoja-falta', archivo: h });
  }
  for (const [k, { n, code }] of vistos) {
    const [r, nombre] = k.split('\u0000');
    const ex = excepciones.find(([a, p]) => a === r && p === nombre);
    if (ex && n === ex[2] && code.includes(ex[3])) continue;
    fallas.push({ regla: 'cadena-prohibida', archivo: r, detalle: ex ? `${nombre} x${n} (la excepcion permite x${ex[2]} con su texto exacto)` : `${nombre} x${n}` });
  }
  // Una excepcion que ya no aparece tambien es FALLA: la regla se estrecha a mano, no queda una puerta abierta.
  for (const [a, p] of excepciones) if (!vistos.has(`${a}\u0000${p}`) && archivos.some((f) => rel(dir, f) === a)) fallas.push({ regla: 'excepcion-sin-uso', archivo: a, detalle: p });
  return { ok: fallas.length === 0, archivos: archivos.length, specs: nSpecs, fallas };
}

/** Regla 2 (inversa) sobre el resto de music-client/src/. -> { ok, archivos, haciaDjrev: [{ archivo, destino }], fallas[] } */
export function revisarInversa({ raiz, fs = fsReal, esb, minimo = 1 }) {
  const src = join(raiz, 'music-client', 'src');
  const djrev = join(src, 'djrev'); const dj = join(src, 'dj'); const indice = join(djrev, 'index.js');
  const fallas = []; const haciaDjrev = [];
  let archivos = [];
  try { archivos = fs.listar(src).filter((f) => /\.(?:m?js|jsx|tsx?)$/.test(f) && !dentroDe(djrev, f)); } catch (e) { fallas.push({ regla: 'carpeta-ilegible', archivo: 'music-client/src', detalle: String(e?.code ?? e?.message ?? e) }); }
  if (!esb || typeof esb.transformSync !== 'function') fallas.push({ regla: 'sin-esbuild' });
  else if (archivos.length < minimo) fallas.push({ regla: 'menos-archivos-que-el-minimo', detalle: `${archivos.length} < ${minimo}` });
  else for (const f of archivos) {
    const code = leerNormalizado(f, { fs, esb, raiz }, fallas);
    if (code === null) continue;
    const r = rel(raiz, f);
    const { specs, noClasificables } = extraer(code);
    for (const t of noClasificables) fallas.push({ regla: 'no-clasificable', archivo: r, detalle: t });
    for (const { via, spec } of specs) {
      if (!spec.startsWith('./') && !spec.startsWith('../')) continue;   // paquetes: no llegan a djrev/
      const destino = resolve(dirname(f), spec);
      if (destino !== djrev && !dentroDe(djrev, destino)) continue;
      haciaDjrev.push({ archivo: r, destino: rel(raiz, destino) });
      if (!dentroDe(dj, f)) fallas.push({ regla: 'importa-djrev-fuera-de-dj', archivo: r, detalle: `${via} '${spec}'` });
      else if (destino !== indice) fallas.push({ regla: 'dj-salta-el-indice', archivo: r, detalle: `${via} '${spec}'` });
    }
  }
  return { ok: fallas.length === 0, archivos: archivos.length, haciaDjrev, fallas };
}
