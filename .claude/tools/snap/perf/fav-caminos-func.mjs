// fav-caminos-func.mjs — TODOS LOS CAMINOS que meten o sacan una canción de «Mis favoritos» mueven el
// MISMO corazón (1.46.4, FAV-CORAZON). Antes el corazón sólo se enteraba de sus propios toques: el «+»
// y «Agregar a playlist» del menú guardaban bien en el servidor y el corazón seguía apagado hasta
// recargar (reproducido en FAV-CORAZON-0). Ahora toda alta/baja avisa tras el ÉXITO del servidor
// (utils/playlistActions.js) y utils/favorites.js escucha; al volver a la pestaña se vuelve a pedir
// con freno de 30 s.
// Casos (escritorio 1440 salvo A3):
//   A1 «+» de la barra → se encienden la barra, el expandido y el menú de la fila; JUNTO con «Añadida»
//      y NO antes (con el POST demorado, el corazón sigue apagado mientras viaja).
//   A2 «+» del EXPANDIDO, por separado.   A3 375 px: «+» del expandido → corazón de la barra mini.
//   B  menú contextual → «Agregar a playlist» → «Mis favoritos».
//   C  agregada con el «+», «Quitar de esta playlist» en el detalle la apaga al instante.
//   C_modulo (sin navegador): quitarPista/agregarPista avisan {playlistId, trackIds, on} SÓLO tras el
//      éxito. Es el único caso que ve el aviso de quitarPista: en la web de hoy toda baja de una
//      favorita que el corazón conoce pasa por el store, así que ningún recorrido del navegador lo nota.
//   D  sin «Mis favoritos», crearla desde el «+» (Nueva playlist…) enciende el corazón.
//   E  otra pestaña: corazón en la 1; la 2, al volver al frente pasado el freno, se entera sin recargar.
//   F  «+» con el servidor en 500: el corazón sigue apagado, sale el aviso y el servidor no la tiene.
//   G  freno: volver al frente dentro de los 30 s (y dos veces seguidas) no pide la lista otra vez.
//   H  agregar a OTRA playlist no enciende el corazón.
//   I  sí/no rápido con el servidor lento: después del «no» el corazón no vuelve a encenderse nunca.
// ⚠️ ESCRIBE (vacía «Mis favoritos» y borra «Caminos otra» en la cuenta de prueba; para D quita «Mis
// favoritos» directo en la COPIA del runner, ver fav-limpieza.mjs): sólo con regresion.mjs.
// Capturas sólo con FAV_SHOTS=<carpeta> (prefijo despues-). FAV_SALIDA=<archivo> guarda ahí el JSON de los
// casos (el runner sólo imprime el conteo).
// Uso: SNAP_BASE=http://localhost:4173 [FAV_SHOTS=C:/Dev/herramientas/fav-corazon] node fav-caminos-func.mjs
import { getToken, preflight, loadPlaywright, BASE } from '../session.mjs';
import { clienteApi, limpiarFavoritos, favoritaVacia, sinFavoritos } from './fav-limpieza.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SHOTS = process.env.FAV_SHOTS ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const shot = async (p, nombre) => { if (SHOTS) await p.screenshot({ path: join(SHOTS, `despues-${nombre}.png`) }); };

await preflight();
const token = await getToken();
const { chromium } = await loadPlaywright();
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

function wav(sec = 120, sr = 8000) {
  const n = sec * sr, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  return b;
}
const WAV = wav();
const API = clienteApi(BASE, token);
const FAV = 'Mis favoritos', OTRA = 'Caminos otra';
const listas = async (name, api = API) => (await api.j('/api/playlists')).body.filter((p) => p.name.trim() === name);
// «Mis favoritos» ya no se borra (409 desde la papelera): se VACÍA; «Caminos otra» sí se borra
// (papelera y para siempre). Ver fav-limpieza.mjs.
const wipe = () => limpiarFavoritos(API, { otras: [OTRA] });
const crear = async (name) => (name === FAV ? favoritaVacia(API)
  : (await API.j('/api/playlists', { method: 'POST', body: JSON.stringify({ name }) })).body.id);
const idsDe = async (name, api = API) => { const [p] = await listas(name, api); return p ? (await api.j(`/api/playlists/${p.id}/tracks`)).body.map((t) => t.id) : []; };
const LIB = '.library-tracks .track-row';
const RE_TRACKS = /\/api\/playlists\/\d+\/tracks$/;

const R = {};
const ok = (k, v, extra = {}) => { R[k] = { ok: !!v, ...extra }; };
const bloque = async (claves, fn) => {
  try { await fn(); } catch (e) { for (const k of claves) if (!(k in R)) ok(k, false, { error: String(e.message).split('\n')[0].slice(0, 160) }); }
};

async function contexto({ movil = false } = {}) {
  const ctx = await browser.newContext(movil
    ? { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true }
    : { viewport: { width: 1440, height: 900 } });
  await ctx.route('**/stream/**', (r) => {
    const h = r.request().headers().range; const total = WAV.length;
    if (!h) return r.fulfill({ status: 200, contentType: 'audio/wav', headers: { 'Accept-Ranges': 'bytes' }, body: WAV });
    const [, a, b] = h.match(/bytes=(\d*)-(\d*)/); const start = a ? +a : 0; const end = b ? +b : total - 1;
    r.fulfill({ status: 206, contentType: 'audio/wav', headers: { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${total}` }, body: WAV.subarray(start, end + 1) });
  });
  await ctx.addInitScript((t) => localStorage.setItem('token', t), token);
  return ctx;
}

// Una página con la primera fila de la Biblioteca sonando. `historial()` = los cambios de aria-pressed
// del corazón de la barra (escritorio y mini) con su hora, para "no antes" y "no vuelve".
async function pagina(ctx, { movil = false } = {}) {
  const p = await ctx.newPage();
  const errores = []; p.on('pageerror', (e) => errores.push(String(e.message).slice(0, 160)));
  let sonandoId = null; const pedidosTracks = [];
  p.on('request', (r) => {
    const m = r.url().match(/\/stream\/(\d+)/); if (m) sonandoId = +m[1];
    if (r.method() === 'GET' && RE_TRACKS.test(new URL(r.url()).pathname)) pedidosTracks.push(Date.now());
  });
  await p.goto(BASE + '/'); await p.waitForSelector(LIB);
  const fila = p.locator(LIB).first();
  if (movil) await fila.tap(); else await fila.click();
  await p.waitForTimeout(1200);
  const sel = movil ? '.player-bar .fav-mini' : '.player-bar .fav-player';
  await p.evaluate((s) => {
    window.__hist = [];
    const el = document.querySelector(s);
    const anota = () => window.__hist.push({ t: performance.now(), v: el.getAttribute('aria-pressed') });
    anota();
    new MutationObserver(anota).observe(el, { attributes: true, attributeFilter: ['aria-pressed'] });
    window.__toasts = [];
    new MutationObserver(() => {
      for (const n of document.querySelectorAll('.toast-text')) {
        const tx = n.textContent;
        if (!window.__toasts.some((x) => x.tx === tx)) window.__toasts.push({ t: performance.now(), tx });
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }, sel);
  const u = {
    p, errores, pedidosTracks,
    id: () => sonandoId,
    wait: (ms) => p.waitForTimeout(ms),
    corazon: async () => p.locator(sel).getAttribute('aria-pressed'),
    historial: () => p.evaluate(() => window.__hist),
    toasts: () => p.evaluate(() => window.__toasts),
    ahora: () => p.evaluate(() => performance.now()),
    async hasta(v, ms = 3000) {
      for (let i = 0; i < ms / 100; i++) { if ((await u.corazon()) === v) return true; await p.waitForTimeout(100); }
      return (await u.corazon()) === v;
    },
    async esperarToast(re, ms = 4000) {
      for (let i = 0; i < ms / 100; i++) { const t = (await u.toasts()).find((x) => re.test(x.tx)); if (t) return t; await p.waitForTimeout(100); }
      return null;
    },
    async masDeLaBarra(nombre) {
      await p.locator('.player-bar .ptp-player .ptp-btn').click();
      await p.waitForSelector('.ptp-player .ptp-menu .ptp-item-main');
      await p.locator('.ptp-player .ptp-item-main', { hasText: nombre }).first().click();
    },
    async abrirExpandido() {
      const art = p.locator('.player-bar .player-art').first();
      if (movil) await art.tap(); else await art.click();
      await p.waitForTimeout(900);
    },
    async masDelExpandido(nombre) {
      const btn = p.locator('.ptp-exp .ptp-btn:visible').first();
      if (movil) await btn.tap(); else await btn.click();
      await p.waitForSelector('.ptp-exp .ptp-menu .ptp-item-main');
      const it = p.locator('.ptp-exp .ptp-item-main:visible', { hasText: nombre }).first();
      if (movil) await it.tap(); else await it.click();
    },
    corazonExpandido: () => p.locator('.fav-exp:visible').first().getAttribute('aria-pressed').catch(() => null),
    async cerrarExpandido() { await p.keyboard.press('Escape'); await p.waitForTimeout(600); },
    async menuFila() {
      await p.locator(LIB).first().click({ button: 'right' });
      await p.waitForSelector('.ctx-menu [role="menuitem"]', { timeout: 3000 });
      await p.waitForTimeout(300);
      const t = await p.locator('.ctx-menu [role="menuitem"]').filter({ hasText: /favoritos/i }).first().textContent().catch(() => null);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      return t?.trim() ?? null;
    },
    async volverAlFrente() {
      await p.bringToFront();
      return p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); return document.visibilityState; });
    },
  };
  return u;
}

async function abrirFavoritos(u) {
  await u.p.locator('.sidebar, aside, nav').getByText('Playlists', { exact: true }).first().click();
  await u.p.locator('.playlist-item', { hasText: FAV }).first().click();
  await u.p.waitForSelector('.detail-meta'); await u.p.waitForTimeout(600);
}
const tituloSonando = async (u) => (await u.p.locator('.player-bar .player-title').first().textContent()).trim();

// Demora (o falla) el POST/DELETE de pistas de playlists de una página.
async function demorar(p, { metodo, ms = 0, status = null }) {
  await p.route((url) => RE_TRACKS.test(url.pathname) || /\/api\/playlists\/\d+\/tracks\/\d+$/.test(url.pathname), async (r) => {
    if (r.request().method() !== metodo) return r.fallback();
    if (status) { await new Promise((s) => setTimeout(s, ms)); return r.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ error: 'Internal error' }) }); }
    const resp = await r.fetch(); await new Promise((s) => setTimeout(s, ms)); return r.fulfill({ response: resp });
  });
}

await wipe();

// ── A1: «+» de la barra, con el POST demorado 800 ms ──
await bloque(['A1_mas_barra_enciende', 'A1_no_antes_del_servidor', 'A1_junto_con_añadida', 'A1_expandido_y_menu_fila'], async () => {
  await crear(FAV);
  const ctx = await contexto(); const u = await pagina(ctx);
  const N = u.id();
  await demorar(u.p, { metodo: 'POST', ms: 800 });
  const t0 = await u.ahora();
  await u.masDeLaBarra(FAV);
  await u.wait(400);
  const aMitad = await u.corazon();   // el POST todavía viaja
  const toast = await u.esperarToast(/Añadida a «Mis favoritos»/);
  await u.hasta('true', 2000);
  const hist = await u.historial();
  const on = hist.find((h) => h.v === 'true');
  await shot(u.p, 'A1-mas-barra');
  ok('A1_mas_barra_enciende', (await u.corazon()) === 'true' && (await idsDe(FAV)).includes(N), { N, corazon: await u.corazon() });
  ok('A1_no_antes_del_servidor', aMitad === 'false' && on && on.t - t0 >= 700, { a_los_400ms: aMitad, encendio_ms: on ? Math.round(on.t - t0) : null });
  ok('A1_junto_con_añadida', !!toast && on && Math.abs(on.t - toast.t) < 300, { toast_ms: toast ? Math.round(toast.t - t0) : null, corazon_ms: on ? Math.round(on.t - t0) : null });
  await u.p.unrouteAll({ behavior: 'ignoreErrors' });
  await u.abrirExpandido(); const ex = await u.corazonExpandido(); await u.cerrarExpandido();
  const m = await u.menuFila();
  ok('A1_expandido_y_menu_fila', ex === 'true' && m === 'Quitar de favoritos', { expandido: ex, menu: m });

  // ── C: quitarla desde el detalle de «Mis favoritos» (misma página) ──
  const T = await tituloSonando(u);
  await abrirFavoritos(u);
  await u.p.locator('.main-content .track-row').filter({ hasText: T }).first().click({ button: 'right' });
  await u.p.waitForSelector('.ctx-menu [role="menuitem"]');
  const tq = await u.ahora();
  await u.p.locator('.ctx-menu [role="menuitem"]', { hasText: 'Quitar de esta playlist' }).first().click();
  await u.hasta('false', 2000);
  const off = (await u.historial()).filter((h) => h.v === 'false' && h.t >= tq)[0];
  await u.wait(800);
  const fila = await u.p.locator('.main-content .track-row').filter({ hasText: T }).count();
  await shot(u.p, 'C-quitar-del-detalle');
  ok('C_quitar_del_detalle_apaga', !!off && off.t - tq < 500 && fila === 0 && !(await idsDe(FAV)).includes(N), { apago_ms: off ? Math.round(off.t - tq) : null, fila, servidor: await idsDe(FAV) });
  ok('A_sin_errores', u.errores.length === 0, { errores: u.errores });
  await ctx.close();
});
await wipe();

// ── A2: «+» del expandido (escritorio) ──
await bloque(['A2_mas_expandido_enciende'], async () => {
  await crear(FAV);
  const ctx = await contexto(); const u = await pagina(ctx); const N = u.id();
  await u.abrirExpandido();
  await u.masDelExpandido(FAV);
  const toast = await u.esperarToast(/Añadida a «Mis favoritos»/);
  await u.wait(300);
  const ex = await u.corazonExpandido();
  await shot(u.p, 'A2-mas-expandido');
  await u.cerrarExpandido();
  ok('A2_mas_expandido_enciende', !!toast && ex === 'true' && (await u.corazon()) === 'true' && (await idsDe(FAV)).includes(N), { toast: !!toast, expandido: ex, barra: await u.corazon() });
  await ctx.close();
});
await wipe();

// ── A3: 375 px — «+» del expandido → corazón de la barra mini ──
await bloque(['A3_375_barra_mini_enciende'], async () => {
  await crear(FAV);
  const ctx = await contexto({ movil: true }); const u = await pagina(ctx, { movil: true }); const N = u.id();
  const antes = await u.corazon();
  await u.abrirExpandido();
  await u.masDelExpandido(FAV);
  const toast = await u.esperarToast(/Añadida a «Mis favoritos»/);
  await u.wait(300);
  const ex = await u.corazonExpandido();
  await u.cerrarExpandido();
  const mini = await u.corazon();
  await shot(u.p, 'A3-375-barra-mini');
  ok('A3_375_barra_mini_enciende', antes === 'false' && !!toast && mini === 'true' && (await idsDe(FAV)).includes(N), { antes, toast: !!toast, expandido: ex, mini });
  await ctx.close();
});
await wipe();

// ── B: menú contextual → «Agregar a playlist» → «Mis favoritos» ──
await bloque(['B_menu_contextual_enciende'], async () => {
  await crear(FAV);
  const ctx = await contexto(); const u = await pagina(ctx); const N = u.id();
  await u.p.locator(LIB).first().click({ button: 'right' });
  await u.p.waitForSelector('.ctx-menu [role="menuitem"]');
  await u.p.locator('.ctx-menu [role="menuitem"]', { hasText: 'Agregar a playlist' }).first().click();
  await u.p.waitForSelector('.ctx-menu .ptp-item-main');
  await u.p.locator('.ctx-menu .ptp-item-main', { hasText: FAV }).first().click();
  const toast = await u.esperarToast(/Añadida a «Mis favoritos»/);
  const enc = await u.hasta('true', 1000);
  await shot(u.p, 'B-menu-contextual');
  const m = await u.menuFila();
  ok('B_menu_contextual_enciende', !!toast && enc && m === 'Quitar de favoritos' && (await idsDe(FAV)).includes(N), { toast: !!toast, barra: await u.corazon(), menu: m });
  await ctx.close();
});
await wipe();

// ── D: sin «Mis favoritos», crearla desde el «+» (Nueva playlist…) ──
// La API ya no la deja borrar (409): para que la cuenta quede SIN ella se quita directo en la COPIA.
await bloque(['D_crear_desde_el_mas_enciende'], async () => {
  await sinFavoritos(API);
  const antes = (await listas(FAV)).length;
  const ctx = await contexto(); const u = await pagina(ctx); const N = u.id();
  await u.wait(500);   // la carga de favoritos (sin playlist) ya terminó
  await u.p.locator('.player-bar .ptp-player .ptp-btn').click();
  await u.p.waitForSelector('.ptp-player .ptp-new input');
  await u.p.locator('.ptp-player .ptp-new input').fill(FAV);
  await u.p.locator('.ptp-player .ptp-new-btn').click();
  const toast = await u.esperarToast(/Añadida a «Mis favoritos»/);
  const enc = await u.hasta('true', 3000);
  await shot(u.p, 'D-crear-desde-el-mas');
  const despues = await listas(FAV);
  ok('D_crear_desde_el_mas_enciende', antes === 0 && !!toast && enc && (await idsDe(FAV)).includes(N) && despues.length === 1,
    { antes, toast: !!toast, barra: await u.corazon(), listas: despues.length, marcada: despues[0]?.es_favoritos ?? null });
  await ctx.close();
});
await wipe();

// ── F: «+» con el servidor en 500 ──
await bloque(['F_fallo_no_enciende'], async () => {
  await crear(FAV);
  const ctx = await contexto(); const u = await pagina(ctx); const N = u.id();
  await demorar(u.p, { metodo: 'POST', ms: 300, status: 500 });
  await u.masDeLaBarra(FAV);
  const aviso = await u.esperarToast(/No se pudo agregar a la playlist/);
  await u.wait(800);
  const hist = await u.historial();
  await shot(u.p, 'F-fallo-500');
  ok('F_fallo_no_enciende', !!aviso && !hist.some((h) => h.v === 'true') && !(await idsDe(FAV)).includes(N), { aviso: aviso?.tx ?? null, historial: hist.map((h) => h.v) });
  await ctx.close();
});
await wipe();

// ── H: agregar a OTRA playlist no enciende el corazón ──
await bloque(['H_otra_playlist_no_enciende'], async () => {
  await crear(FAV); await crear(OTRA);
  const ctx = await contexto(); const u = await pagina(ctx); const N = u.id();
  await u.masDeLaBarra(OTRA);
  const toast = await u.esperarToast(/Añadida a «Caminos otra»/);
  await u.wait(800);
  const hist = await u.historial();
  ok('H_otra_playlist_no_enciende', !!toast && !hist.some((h) => h.v === 'true') && (await idsDe(OTRA)).includes(N) && !(await idsDe(FAV)).includes(N), { toast: !!toast, historial: hist.map((h) => h.v) });
  await ctx.close();
});
await wipe();

// ── I: sí/no rápido con el servidor lento (POST y DELETE demorados 1 s) ──
await bloque(['I_si_no_rapido_no_vuelve'], async () => {
  await crear(FAV);
  const ctx = await contexto(); const u = await pagina(ctx); const N = u.id();
  await u.wait(500);
  await demorar(u.p, { metodo: 'POST', ms: 1000 });
  await demorar(u.p, { metodo: 'DELETE', ms: 1000 });
  const corazon = u.p.locator('.player-bar .fav-player');
  await corazon.click(); await u.wait(150);
  const tNo = await u.ahora();
  await corazon.click();
  await u.wait(3500);   // salen el POST y después el DELETE, con sus avisos
  const hist = await u.historial();
  const despues = hist.filter((h) => h.t > tNo).map((h) => h.v);
  ok('I_si_no_rapido_no_vuelve', !despues.includes('true') && (await u.corazon()) === 'false' && !(await idsDe(FAV)).includes(N), { tras_el_no: despues, final: await u.corazon() });
  await ctx.close();
});
await wipe();

// ── E y G: otra pestaña y el freno de 30 s ──
await bloque(['G_dentro_del_freno_no_pide', 'E_otra_pestana_se_entera', 'G_dos_seguidas_una_sola_vez'], async () => {
  await crear(FAV);
  const ctx = await contexto();
  const u1 = await pagina(ctx); const N = u1.id();
  const u2 = await pagina(ctx);
  await u1.p.bringToFront();
  await u1.p.locator('.player-bar .fav-player').click();
  await u1.hasta('true'); await u1.wait(800);
  // Dentro del freno (la carga de la pestaña 2 fue hace segundos): volver al frente no pide nada.
  const n0 = u2.pedidosTracks.length;
  const vis0 = await u2.volverAlFrente(); await u2.wait(1200);
  ok('G_dentro_del_freno_no_pide', u2.pedidosTracks.length === n0 && (await u2.corazon()) === 'false', { visibilityState: vis0, pedidos: u2.pedidosTracks.length - n0, corazon: await u2.corazon() });
  await u2.wait(31000);   // pasa el freno (FRENO_VISIBLE_MS = 30 s)
  const n1 = u2.pedidosTracks.length;
  await u2.volverAlFrente();
  const enc = await u2.hasta('true', 3000);
  await shot(u2.p, 'E-otra-pestana');
  ok('E_otra_pestana_se_entera', enc && u2.pedidosTracks.length === n1 + 1, { corazon: await u2.corazon(), pedidos: u2.pedidosTracks.length - n1, N });
  const n2 = u2.pedidosTracks.length;
  await u2.volverAlFrente(); await u2.volverAlFrente(); await u2.wait(1500);
  ok('G_dos_seguidas_una_sola_vez', u2.pedidosTracks.length === n2, { pedidos: u2.pedidosTracks.length - n2 });
  await ctx.close();
});
await wipe();

// ── C_modulo: los avisos de playlistActions.js, sin navegador ──
await bloque(['C_modulo_quitar_avisa_tras_el_exito', 'C_modulo_agregar_avisa_tras_el_exito', 'C_modulo_fallo_no_avisa'], async () => {
  const mem = new Map([['token', 'x.' + Buffer.from(JSON.stringify({ id: 1 })).toString('base64url') + '.y']]);
  globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  let suelta = null; let status = 204;
  const fetchOriginal = globalThis.fetch;
  globalThis.fetch = (url, opts) => new Promise((res) => {
    suelta = () => res(new Response(status === 204 ? null : JSON.stringify(status < 300 ? { ok: true } : { error: 'x' }), { status, headers: { 'Content-Type': 'application/json' } }));
  });
  try {
    const mod = await import(pathToFileURL(join(HERE, '..', '..', '..', '..', 'music-client', 'src', 'utils', 'playlistActions.js')).href);
    const avisos = []; mod.alCambiarPlaylist((a) => avisos.push(a));
    // quitarPista: nada mientras viaja; {7,[42],false} al contestar 204.
    status = 204;
    const q = mod.quitarPista(7, 42); await new Promise((r) => setTimeout(r, 30));
    const enVuelo = avisos.length; suelta(); await q;
    ok('C_modulo_quitar_avisa_tras_el_exito', enVuelo === 0 && avisos.length === 1 && avisos[0].playlistId === 7 && avisos[0].on === false && avisos[0].trackIds[0] === 42, { enVuelo, avisos: [...avisos] });
    avisos.length = 0; status = 200;
    const a = mod.agregarPista(7, 43); await new Promise((r) => setTimeout(r, 30));
    const enVuelo2 = avisos.length; suelta(); await a;
    ok('C_modulo_agregar_avisa_tras_el_exito', enVuelo2 === 0 && avisos.length === 1 && avisos[0].on === true && avisos[0].trackIds[0] === 43, { enVuelo: enVuelo2, avisos: [...avisos] });
    avisos.length = 0; status = 404;
    const f1 = mod.quitarPista(7, 44).catch(() => 'lanzó'); await new Promise((r) => setTimeout(r, 30)); suelta();
    const f2p = mod.agregarPista(7, 45).catch(() => 'lanzó'); await new Promise((r) => setTimeout(r, 30)); suelta();
    ok('C_modulo_fallo_no_avisa', (await f1) === 'lanzó' && (await f2p) === 'lanzó' && avisos.length === 0, { avisos: [...avisos] });
  } finally { globalThis.fetch = fetchOriginal; }
});

await wipe().catch(() => {});
const fails = Object.entries(R).filter(([, v]) => !v.ok);
console.log(JSON.stringify(R, null, 1));
if (process.env.FAV_SALIDA) writeFileSync(process.env.FAV_SALIDA, JSON.stringify(R, null, 1));
console.log(`\nfav-caminos-func: ${Object.keys(R).length - fails.length}/${Object.keys(R).length}`);
await browser.close();
process.exit(fails.length ? 1 : 0);
