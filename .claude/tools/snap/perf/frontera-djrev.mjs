// frontera-djrev.mjs - GUARDA DE FRONTERA de DJRev (DJ-V2 0c3). La usa dj-unit.mjs; no es una suite.
//
// Dos reglas, las dos fallan CERRADAS (lo que no se puede leer o clasificar es FALLA, nunca "ok"):
//   1. djrev/ es un producto aparte: cada import, export ... from, import() y new URL(..., import.meta.url) de
//      music-client/src/djrev/ es relativo y resuelve a un archivo que EXISTE dentro de djrev/, o es exactamente
//      'react', 'react-dom' o 'signalsmith-stretch?raw' (tono.js). Ademas, en su codigo (sin comentarios) no aparece nada del anfitrion ni red propia:
//      /api/, /stream/, location, localStorage, sessionStorage, fetch(, XMLHttpRequest, WebSocket, EventSource,
//      sendBeacon, sonorarev, Bearer ni djCue (salvo la puerta de diagnostico window.__djCue).
//      Sin excepciones desde DJ-V2 1a T6: se quito el getter por defecto de crearAlmacen (cue.js) y el almacen lo da
//      siempre el proveedor. Cualquier aparicion de un prohibido en el codigo de djrev/ es FALLA.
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

export const LISTA_BLANCA = Object.freeze(['react', 'react-dom', 'signalsmith-stretch?raw'])   // la ultima, desde 7g: TONO, con permiso del usuario (2026-12-31);
export const MINIMO_DJREV = 17;   // archivos de djrev/ hoy (0a C4: 16 + dj.css); menos es FALLA (carpeta vacia o mal apuntada)
export const EXTENSIONES = /\.(?:js|jsx)$/;
// DJ-V2 0a C3: LA hoja de DJRev. [importador relativo a djrev/, especificador EXACTO, archivo relativo a djrev/]. Es la
// unica hoja que puede existir en djrev/ (cualquier otro .css sigue siendo extension-inesperada) y la unica importacion
// de CSS permitida (cualquier otra es css-no-permitido, tambien './dj.css' sin ?inline: h3, sin preambulo en la entrada).
export const HOJAS_DJREV = Object.freeze([Object.freeze(['index.js', './dj.css?inline', 'dj.css'])]);
// Desde C4 la hoja es OBLIGATORIA: si falta es hoja-falta; si existe se valida entera y tiene que importarse exactamente
// una vez; si se importa, tiene que existir (en C3, con la hoja todavia sin crear, era opcional).
export const HOJA_OBLIGATORIA = true;
// Las clases dj- (y los keyframes dj-) que son del ANFITRION y pueden quedar en el CSS de music-client/src fuera de
// djrev/ (0a-DIAG: .dj-page, .dj-nota-normal, .dj-solo-escritorio, .dj-cargando y sus keyframes; .layout--dj no empieza
// con dj- y no entra en la regla). Cualquier otra clase dj- ahi es regla-de-djrev-en-anfitrion.
export const CLASES_DJ_ANFITRION = Object.freeze(['dj-page', 'dj-nota-normal', 'dj-solo-escritorio', 'dj-cargando', 'dj-error-carga']);
export const KEYFRAMES_DJ_ANFITRION = Object.freeze(['dj-cargando-aparece']);
// Reglas de DJRev que pueden quedar en el CSS del anfitrion: NINGUNA desde C4 (las 73 de antes, 72 de djrev/ y
// .dj-aviso, se mudaron a djrev/dj.css). dj-unit afirma este numero EXACTO.
export const REGLAS_DJREV_EN_ANFITRION = 0;

export const PROHIBIDOS = Object.freeze([
  ['/api/', /\/api\//g], ['/stream/', /\/stream\//g], ['location', /\blocation\b/g],
  ['localStorage', /localStorage/g], ['sessionStorage', /sessionStorage/g], ['fetch(', /\bfetch\s*\(/g],
  ['XMLHttpRequest', /XMLHttpRequest/g], ['WebSocket', /WebSocket/g], ['EventSource', /EventSource/g],
  ['sendBeacon', /sendBeacon/g], ['sonorarev', /sonorarev/gi], ['Bearer', /Bearer/g], ['djCue', /(?<!__)djCue/g],
]);
// [archivo relativo a djrev/, nombre del prohibido, veces exactas, texto normalizado que debe contener]. VACIA desde 1a
// T6 (se quito el getter por defecto de crearAlmacen en cue.js). El mecanismo queda, y dj-unit lo prueba inyectando una
// excepcion: abrir una puerta nueva es una decision a mano, con su caso.
export const EXCEPCIONES = Object.freeze([]);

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
  // 0a C5: los TOKENS. Toda lectura var( es var(--dj-<nombre>, <respaldo literal>) (respaldo no vacio y sin var() adentro)
  // y la hoja solo define variables --dj-*. Un var( fuera de un valor (selector, @media) tampoco se acepta.
  let enValores = 0;
  raiz.walkDecls((d) => {
    if (d.prop.startsWith('--') && !/^--dj-[\w-]+$/.test(d.prop)) fallas.push({ regla: 'variable-fuera-de-djrev', archivo: r, detalle: d.prop });
    enValores += [...d.value.matchAll(/var\s*\(/gi)].length;
    const ls = lecturasVar(d.value);
    if (ls === null) { fallas.push({ regla: 'var-no-clasificable', archivo: r, detalle: `${d.prop}: ${d.value}`.slice(0, 120) }); return; }
    for (const l of ls) {
      const det = `${d.prop}: ${l.texto}`.slice(0, 120);
      if (!/^--dj-[\w-]+$/.test(l.nombre)) fallas.push({ regla: 'var-fuera-de-djrev', archivo: r, detalle: det });
      else if (l.respaldo === null) fallas.push({ regla: 'var-sin-respaldo', archivo: r, detalle: det });
      else if (!l.respaldo) fallas.push({ regla: 'var-respaldo-vacio', archivo: r, detalle: det });
      else if (/var\s*\(/i.test(l.respaldo)) fallas.push({ regla: 'var-respaldo-anidado', archivo: r, detalle: det });
    }
  });
  const enTotal = [...sinComentarios.matchAll(/var\s*\(/gi)].length;
  if (enTotal !== enValores) fallas.push({ regla: 'var-fuera-de-declaracion', archivo: r, detalle: `${enTotal - enValores} var( fuera de un valor` });
  for (const [nombre, re] of prohibidos) {
    const n = [...sinComentarios.matchAll(re)].length;
    if (n) fallas.push({ regla: 'cadena-prohibida', archivo: r, detalle: `${nombre} x${n}` });
  }
}

/** 0a C5: las lecturas var( de un valor CSS. -> [{ nombre, respaldo (null sin coma), texto }], o null si los parentesis no
 *  cierran. Un var() dentro del respaldo no cuenta como lectura aparte: es parte de ese respaldo (var-respaldo-anidado). */
export function lecturasVar(valor) {
  const out = []; const re = /var\s*\(/gi; let m;
  while ((m = re.exec(valor))) {
    const ini = m.index + m[0].length; let prof = 1; let j = ini;
    for (; j < valor.length && prof; j++) { if (valor[j] === '(') prof++; else if (valor[j] === ')') prof--; }
    if (prof) return null;
    const dentro = valor.slice(ini, j - 1);
    let p = 0; let coma = -1;
    for (let k = 0; k < dentro.length; k++) { const c = dentro[k]; if (c === '(') p++; else if (c === ')') p--; else if (c === ',' && p === 0) { coma = k; break; } }
    out.push({ nombre: (coma < 0 ? dentro : dentro.slice(0, coma)).trim(), respaldo: coma < 0 ? null : dentro.slice(coma + 1).trim(), texto: valor.slice(m.index, j) });
    re.lastIndex = j;
  }
  return out;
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

/** 0a C5: consistencia de los tokens del lado del ANFITRION (la corre dj-unit; djrev/ no sabe nada de esto).
 *  (a) los --dj-* que lee djrev/dj.css son EXACTAMENTE los que mapea la regla .dj-page (de primer nivel) del CSS del
 *  anfitrion; (b) cada mapeo es --dj-x: var(--x); (c) cada respaldo de dj.css es el valor que --x tiene HOY en el :root de
 *  primer nivel, y --x se define UNA sola vez (un tema o un @media que la redefina tambien es FALLA: el respaldo quedaria
 *  viejo en ese contexto). Si el anfitrion cambia su tema, (c) da FALLA a proposito. -> { ok, usados, mapeados, fallas[] } */
export function revisarTokensDj({ raiz, fs = fsReal, postcss, minimo = 1 }) {
  const src = join(raiz, 'music-client', 'src'); const djrev = join(src, 'djrev');
  const fallas = []; const fin = (extra = {}) => ({ ok: fallas.length === 0, usados: [], mapeados: [], fallas, ...extra });
  if (!postcss || typeof postcss.parse !== 'function') { fallas.push({ regla: 'sin-postcss' }); return fin(); }
  const parsear = (f) => {
    const r = rel(raiz, f); let texto;
    try { texto = fs.leer(f); } catch (e) { fallas.push({ regla: 'ilegible', archivo: r, detalle: String(e?.code ?? e?.message ?? e) }); return null; }
    if (typeof texto !== 'string') { fallas.push({ regla: 'ilegible', archivo: r, detalle: typeof texto }); return null; }
    try { const a = postcss.parse(texto); a.walkComments((c) => c.remove()); return a; } catch (e) { fallas.push({ regla: 'no-parsea', archivo: r, detalle: String(e?.reason ?? e?.message ?? e).split('\n')[0].slice(0, 160) }); return null; }
  };
  let archivos = [];
  try { archivos = fs.listar(src).filter((f) => /\.css$/i.test(f) && !dentroDe(djrev, f)); } catch (e) { fallas.push({ regla: 'carpeta-ilegible', archivo: 'music-client/src', detalle: String(e?.code ?? e?.message ?? e) }); return fin(); }
  if (archivos.length < minimo) { fallas.push({ regla: 'menos-archivos-que-el-minimo', detalle: `${archivos.length} < ${minimo}` }); return fin(); }
  const hoja = parsear(join(djrev, 'dj.css'));
  const anfitrion = archivos.map((f) => [rel(raiz, f), parsear(f)]);
  if (!hoja || anfitrion.some(([, a]) => !a)) return fin();
  const usos = new Map();   // nombre sin --dj- -> Set de respaldos
  hoja.walkDecls((d) => { for (const l of lecturasVar(d.value) ?? []) { const m = /^--dj-([\w-]+)$/.exec(l.nombre); if (m && l.respaldo !== null) { if (!usos.has(m[1])) usos.set(m[1], new Set()); usos.get(m[1]).add(l.respaldo); } } });
  const mapeos = new Map(); const defs = new Map();
  for (const [r, a] of anfitrion) a.walkDecls((d) => {
    const enDjPage = d.parent?.type === 'rule' && d.parent.selector.trim() === '.dj-page' && d.parent.parent?.type === 'root';
    const m = /^--dj-([\w-]+)$/.exec(d.prop);
    if (m) {
      if (!enDjPage) fallas.push({ regla: 'mapeo-fuera-de-dj-page', archivo: r, detalle: `${d.parent?.selector ?? '?'} { ${d.prop} }`.slice(0, 120) });
      else if (mapeos.has(m[1])) fallas.push({ regla: 'mapeo-repetido', archivo: r, detalle: d.prop });
      else mapeos.set(m[1], d.value.trim());
    } else if (d.prop.startsWith('--')) {
      const n = d.prop.slice(2); if (!defs.has(n)) defs.set(n, []);
      defs.get(n).push({ r, raiz: d.parent?.type === 'rule' && d.parent.selector.trim() === ':root' && d.parent.parent?.type === 'root', valor: d.value.trim() });
    }
  });
  if (usos.size < minimo) fallas.push({ regla: 'sin-tokens', detalle: `${usos.size} < ${minimo}` });
  for (const n of usos.keys()) if (!mapeos.has(n)) fallas.push({ regla: 'token-sin-mapeo', detalle: `--dj-${n}` });
  for (const [n, v] of mapeos) {
    if (!usos.has(n)) fallas.push({ regla: 'mapeo-sin-uso', detalle: `--dj-${n}` });
    if (v !== `var(--${n})`) fallas.push({ regla: 'mapeo-equivocado', detalle: `--dj-${n}: ${v}` });
  }
  for (const [n, respaldos] of usos) {
    const l = defs.get(n) ?? [];
    if (!l.length) { fallas.push({ regla: 'token-sin-raiz', detalle: `--${n}` }); continue; }
    if (l.length > 1 || !l[0].raiz) { fallas.push({ regla: 'token-redefinido', detalle: `--${n} x${l.length}` }); continue; }
    for (const resp of respaldos) if (resp.toLowerCase() !== l[0].valor.toLowerCase()) fallas.push({ regla: 'respaldo-distinto', detalle: `--dj-${n}: ${resp} != :root ${l[0].valor}` });
  }
  return fin({ usados: [...usos.keys()].sort(), mapeados: [...mapeos.keys()].sort() });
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
