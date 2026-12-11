// playlists-p0-func.mjs — funcional de PLAYLIST-P0 (fix/playlists-p0): el bote de cada TARJETA de la
// lista ya no borra de un clic, pregunta antes (el mismo patrón que el detalle, nombrando la playlist), y
// "Mis favoritos" no muestra bote ni renombrar: ni en la tarjeta, ni en el detalle, ni en el menú "+".
//
// Origen: el bote de la tarjeta llamaba a DELETE /api/playlists/:id directo, sin confirmación, y el
// DELETE del servidor es real (con CASCADE). Así se perdió una playlist.
//
// "Mis favoritos" se reconoce con la regla de utils/favorites.js (favoritesIdIn): el id guardado o, si
// no hay, la MÁS VIEJA con el nombre exacto. Por eso la suite crea además una SEGUNDA "Mis favoritos"
// (más nueva): ésa es una playlist normal y SÍ lleva bote y renombrar. Su emoji se sigue pudiendo
// cambiar (antes vivía dentro del formulario de renombrar): el detalle deja el picker solo.
//
// ⚠️ ESCRIBE en la base del backend al que apunta (crea, cambia y borra playlists de la cuenta de prueba):
// correrlo SÓLO contra un backend con una COPIA de la base (el runner ya lo hace así).
// Uso: SNAP_BASE=http://localhost:4173 node playlists-p0-func.mjs
// Capturas (opcional, fuera del runner): P0_SHOTS=<carpeta absoluta> → confirmación y favoritos sin bote.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { getToken, preflight, loadPlaywright, BASE } from '../session.mjs';

await preflight();
const token = await getToken();
const { chromium } = await loadPlaywright();
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const SHOTS = process.env.P0_SHOTS || null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const FAV = 'Mis favoritos';
const A = 'P0 prueba';
const B = 'P0 otra';

function wav(sec = 60, sr = 8000) {
  const n = sec * sr, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  return b;
}
const WAV = wav();

const H = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
const apiJ = async (path, opts = {}) => {
  const r = await fetch(BASE + path, { ...opts, headers: H });
  return { status: r.status, body: r.status === 204 ? null : await r.json().catch(() => null) };
};
const lists = async () => (await apiJ('/api/playlists')).body;
const crear = async (name, emoji) => (await apiJ('/api/playlists', { method: 'POST', body: JSON.stringify({ name, emoji }) })).body;
const borrar = (id) => apiJ(`/api/playlists/${id}`, { method: 'DELETE' });
// La misma regla que utils/favorites.js sin id guardado (contexto nuevo): la más vieja con el nombre exacto.
const favDe = (ls) => ls.filter((p) => p.name.trim() === FAV)
  .sort((a, b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')) || a.id - b.id)[0] ?? null;

// ── Preparación ──
for (const p of await lists()) if ([A, B].includes(p.name.trim())) await borrar(p.id);
let fav = favDe(await lists());
const favCreada = !fav;
if (!fav) { await crear(FAV, '💜'); fav = favDe(await lists()); }
const favEmojiAntes = fav.emoji;
await new Promise((r) => setTimeout(r, 1100));   // created_at va en segundos: la copia queda MÁS nueva
const dup = await crear(FAV, '🎵');                 // una segunda "Mis favoritos": playlist normal
let plA = await crear(A, '🔥');
let plB = await crear(B, '🌊');
const preparado = favDe(await lists())?.id === fav.id && dup?.id && plA?.id && plB?.id;

const R = {};
const ok = (k, v, extra) => { R[k] = extra === undefined ? v : { ok: v, ...extra }; };
ok('preparado', !!preparado, { fav: fav.id, dup: dup?.id, a: plA?.id, b: plB?.id });
// Cada tramo atrapa su error: si algo no aparece (p. ej. con una mutación que borra sin preguntar), sus
// casos quedan en FALLA con el motivo y la suite sigue. Así el total no cambia y nada cae por arrastre.
async function tramo(claves, fn) {
  try { await fn(); } catch (e) {
    const error = String(e?.message ?? e).split('\n')[0];
    for (const k of claves) if (!(k in R)) ok(k, false, { error });
  }
}

const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.route('**/stream/**', (r) => {
  const h = r.request().headers().range; const total = WAV.length;
  if (!h) return r.fulfill({ status: 200, contentType: 'audio/wav', headers: { 'Accept-Ranges': 'bytes' }, body: WAV });
  const [, a, b] = h.match(/bytes=(\d*)-(\d*)/); const start = a ? +a : 0; const end = b ? +b : total - 1;
  r.fulfill({ status: 206, contentType: 'audio/wav', headers: { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${total}` }, body: WAV.subarray(start, end + 1) });
});
await ctx.addInitScript((t) => { localStorage.setItem('token', t); }, token);
const page = await ctx.newPage();
page.setDefaultTimeout(4000);
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(e.message));
// Cada DELETE y PATCH de una playlist que sale del navegador.
const deletes = []; const patches = [];
page.on('request', (req) => {
  const m = new URL(req.url()).pathname.match(/^\/api\/playlists\/(\d+)$/);
  if (!m) return;
  if (req.method() === 'DELETE') deletes.push(Number(m[1]));
  if (req.method() === 'PATCH') patches.push({ id: Number(m[1]), body: JSON.parse(req.postData() || '{}') });
});
const wait = (ms) => page.waitForTimeout(ms);
const existe = async (id) => (await lists()).some((p) => p.id === id);
const path = () => new URL(page.url()).pathname;

// Tarjetas por nombre exacto (la confirmación reemplaza el contenido: ahí no hay .playlist-name).
const tarjetas = (name) => page.locator('.playlist-item').filter({ has: page.locator('.playlist-name', { hasText: new RegExp(`^${name}$`) }) });
const dialogo = () => page.locator('.playlist-item [role="alertdialog"]');
async function aLaLista() {
  await page.goto(BASE + '/playlists');
  await tarjetas(B).first().waitFor({ timeout: 8000 });
}
// Si un tramo anterior borró A o B (sólo pasa con una mutación), se vuelve a crear: cada tramo arranca
// con lo que necesita y prueba SU regla, no la consecuencia de la anterior.
async function asegurar() {
  let cambio = false;
  if (!(await existe(plA.id))) { plA = await crear(A, '🔥'); cambio = true; }
  if (!(await existe(plB.id))) { plB = await crear(B, '🌊'); cambio = true; }
  if (cambio) await aLaLista();
}

await aLaLista();

// ── (e) Una playlist normal SÍ tiene bote en la tarjeta ──
await tramo(['normal_tarjeta_con_bote'], async () => {
  ok('normal_tarjeta_con_bote', (await tarjetas(A).locator('.playlist-del').count()) === 1 && (await tarjetas(B).locator('.playlist-del').count()) === 1);
});

// ── (d) "Mis favoritos" (la de la regla) NO tiene bote en la tarjeta; la copia más nueva sí ──
await tramo(['fav_tarjeta_sin_bote', 'fav_copia_tarjeta_con_bote'], async () => {
  const favs = tarjetas(FAV);
  const n = await favs.count();
  const botes = [];
  for (let i = 0; i < n; i++) botes.push(await favs.nth(i).locator('.playlist-del').count());
  // En la lista van por created_at, id: la primera es la de la regla, la segunda la copia.
  ok('fav_tarjeta_sin_bote', n === 2 && botes[0] === 0, { n, botes });
  ok('fav_copia_tarjeta_con_bote', n === 2 && botes[1] === 1, { n, botes });
  if (SHOTS) {
    // El bote sólo aparece con hover: una captura con el puntero sobre cada una (tras la entrada escalonada).
    await wait(1200);
    await favs.nth(0).hover(); await wait(300);
    await page.screenshot({ path: join(SHOTS, 'favoritos-sin-bote.png') });
    await favs.nth(1).hover(); await wait(300);
    await page.screenshot({ path: join(SHOTS, 'favoritos-copia-con-bote.png') });
  }
});

// ── (a) Un clic en el bote NO borra y abre la confirmación ──
await tramo(['un_clic_no_borra', 'un_clic_abre_confirmacion', 'confirmacion_nombra_playlist', 'un_clic_no_abre_detalle', 'clic_en_confirmacion_no_abre'], async () => {
  deletes.length = 0;
  await tarjetas(A).locator('.playlist-del').click();
  await wait(500);
  const d = dialogo();
  const texto = (await d.count()) ? await d.locator('.pl-del-confirm-text').textContent() : null;
  ok('un_clic_no_borra', deletes.length === 0 && (await existe(plA.id)), { deletes });
  ok('un_clic_abre_confirmacion', (await d.count()) === 1
    && (await d.locator('.pl-del-cancel').count()) === 1 && (await d.locator('.pl-del-confirm-btn').count()) === 1, { n: await d.count() });
  ok('confirmacion_nombra_playlist', texto?.includes(`«${A}»`) === true, { texto });
  ok('un_clic_no_abre_detalle', path() === '/playlists', { path: path() });
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'confirmacion-tarjeta.png') });
  if (SHOTS) await d.screenshot({ path: join(SHOTS, 'confirmacion-tarjeta-detalle.png') });
  // Tocar dentro de la confirmación (fuera de los botones) no abre la playlist.
  await d.locator('.pl-del-confirm-text').click(); await wait(400);
  ok('clic_en_confirmacion_no_abre', path() === '/playlists' && (await dialogo().count()) === 1, { path: path() });
});

// Una sola confirmación a la vez: abrir la de B cierra la de A.
await asegurar();
await tramo(['una_confirmacion_a_la_vez'], async () => {
  await tarjetas(B).locator('.playlist-del').click(); await wait(400);
  const t = await dialogo().locator('.pl-del-confirm-text').allTextContents();
  ok('una_confirmacion_a_la_vez', t.length === 1 && t[0].includes(`«${B}»`) && (await tarjetas(A).count()) === 1, { t });
});
// Se cierra recargando (no con Cancelar: Cancelar es lo que prueba el tramo siguiente).
await aLaLista().catch(() => {});

// ── (b) Cancelar NO borra ──
await asegurar();
await tramo(['cancelar_no_borra', 'cancelar_vuelve_la_tarjeta'], async () => {
  await tarjetas(A).locator('.playlist-del').click(); await wait(400);
  deletes.length = 0;
  await dialogo().locator('.pl-del-cancel').click(); await wait(800);
  ok('cancelar_no_borra', deletes.length === 0 && (await existe(plA.id)), { deletes });
  ok('cancelar_vuelve_la_tarjeta', (await dialogo().count()) === 0 && (await tarjetas(A).locator('.playlist-del').count()) === 1 && path() === '/playlists', { path: path() });
});

// ── (c) Confirmar SÍ borra (esa y sólo esa) ──
await asegurar();
await tramo(['confirmar_borra', 'confirmar_quita_la_tarjeta', 'confirmar_no_toca_otras'], async () => {
  await tarjetas(A).locator('.playlist-del').click(); await wait(400);
  deletes.length = 0;
  await dialogo().locator('.pl-del-confirm-btn').click(); await wait(1000);
  ok('confirmar_borra', deletes.length === 1 && deletes[0] === plA.id && !(await existe(plA.id)), { deletes });
  ok('confirmar_quita_la_tarjeta', (await tarjetas(A).count()) === 0 && (await dialogo().count()) === 0 && path() === '/playlists', { path: path() });
  ok('confirmar_no_toca_otras', (await existe(plB.id)) && (await existe(fav.id)) && (await existe(dup.id)));
});

// ── (d) Detalle de "Mis favoritos": sin renombrar y sin bote; el emoji se sigue pudiendo cambiar ──
await tramo(['fav_detalle_sin_renombrar', 'fav_detalle_sin_bote', 'fav_emoji_se_puede_cambiar', 'fav_emoji_no_toca_nombre'], async () => {
  await page.goto(BASE + `/playlists/${fav.id}`);
  await page.locator('.pl-detail-title').waitFor({ timeout: 8000 });
  await wait(400);
  ok('fav_detalle_sin_renombrar', (await page.locator('.detail-hero .pl-edit').count()) === 0
    && (await page.locator('.detail-hero [title="Renombrar"]').count()) === 0);
  ok('fav_detalle_sin_bote', (await page.locator('.detail-hero .pl-del-action').count()) === 0
    && (await page.locator('.detail-hero [title="Eliminar playlist"]').count()) === 0);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'favoritos-detalle.png') });
  patches.length = 0;
  const btn = page.locator('.detail-hero .emoji-picker-btn');
  const hay = (await btn.count()) === 1;
  let despues = null;
  if (hay) {
    await btn.click();
    await page.locator('.emoji-grid .emoji-cell', { hasText: '🚀' }).click();
    await wait(900);
    despues = (await btn.textContent())?.trim();
  }
  const enServidor = (await lists()).find((p) => p.id === fav.id);
  ok('fav_emoji_se_puede_cambiar', hay && despues === '🚀' && enServidor?.emoji === '🚀', { hay, despues, servidor: enServidor?.emoji });
  ok('fav_emoji_no_toca_nombre', patches.length === 1 && patches[0].id === fav.id
    && JSON.stringify(Object.keys(patches[0].body)) === '["emoji"]' && enServidor?.name === fav.name, { patches });
});

// ── (e) Detalle de una playlist normal (y de la copia de "Mis favoritos"): renombrar y bote ──
await asegurar();
for (const [k, pl] of [['normal', plB], ['fav_copia', dup]]) {
  await tramo([`${k}_detalle_con_renombrar`, `${k}_detalle_con_bote`], async () => {
    await page.goto(BASE + `/playlists/${pl.id}`);
    await page.locator('.pl-detail-title').waitFor({ timeout: 8000 });
    await wait(300);
    ok(`${k}_detalle_con_renombrar`, (await page.locator('.detail-hero .pl-edit').count()) === 1);
    ok(`${k}_detalle_con_bote`, (await page.locator('.detail-hero .pl-del-action').count()) === 1);
  });
}

// ── (d)/(e) El menú "+" (AddToPlaylistMenu) del reproductor ──
await tramo(['fav_menu_sin_renombrar_ni_bote', 'fav_copia_menu_con_renombrar_y_bote', 'normal_menu_con_renombrar_y_bote'], async () => {
  await page.goto(BASE + '/');
  await page.waitForSelector('.library-tracks .track-row', { timeout: 10000 });
  await page.locator('.library-tracks .track-row').nth(0).click(); await wait(900);
  await page.locator('.player-bar .ptp-btn').click();
  await page.locator('.player-bar .ptp-menu .ptp-item-name', { hasText: B }).waitFor({ timeout: 5000 });
  const items = await page.locator('.player-bar .ptp-menu .ptp-item').evaluateAll((lis) => lis.map((li) => ({
    name: li.querySelector('.ptp-item-name')?.textContent ?? null,
    renombrar: li.querySelectorAll('[title="Renombrar"]').length,
    borrar: li.querySelectorAll('[title="Borrar"]').length,
  })));
  if (SHOTS) { await wait(800); await page.screenshot({ path: join(SHOTS, 'favoritos-menu-mas.png') }); }
  const favs = items.filter((x) => x.name === FAV);
  const normal = items.find((x) => x.name === B);
  // El menú lista en el orden del servidor (created_at, id): la primera "Mis favoritos" es la de la regla.
  ok('fav_menu_sin_renombrar_ni_bote', favs.length === 2 && favs[0].renombrar === 0 && favs[0].borrar === 0, { favs });
  ok('fav_copia_menu_con_renombrar_y_bote', favs.length === 2 && favs[1].renombrar === 1 && favs[1].borrar === 1, { favs });
  ok('normal_menu_con_renombrar_y_bote', normal?.renombrar === 1 && normal?.borrar === 1, { normal });
  await page.keyboard.press('Escape'); await wait(300);
});

// ── Teléfono: la pregunta sale COMPLETA con nombres largos (con y sin espacios) ──
// A 375 y a 344 (el ancho de ventana que da la tarjeta más angosta, 150px). Completa = el texto termina en
// «»?», sus últimos caracteres se pintan DENTRO de la caja visible (con un límite de líneas quedan abajo,
// recortados detrás del «…») y ningún pedazo del texto, ni la confirmación, se sale de la tarjeta.
const LARGO = 'P0 una playlist con un nombre largo ok';                 // 38 caracteres, con espacios
const PEGADO = 'P0NombreLargoSinEspaciosParaPartirloYa';                  // 38 caracteres, sin espacios
const largos = [];
await tramo(['largo_completo_375', 'largo_completo_344', 'sin_espacios_completo_375', 'sin_espacios_completo_344'], async () => {
  for (const [n, e] of [[LARGO, '🎸'], [PEGADO, '🎹']]) largos.push(await crear(n, e));
  const mctx = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await mctx.addInitScript((t) => { localStorage.setItem('token', t); }, token);
  const mp = await mctx.newPage();
  mp.setDefaultTimeout(4000);
  mp.on('pageerror', (e) => pageErrors.push(e.message));
  const tarjetaM = (name) => mp.locator('.playlist-item').filter({ has: mp.locator('.playlist-name', { hasText: name }) });
  const dialogoM = () => mp.locator('.playlist-item [role="alertdialog"]');
  const geometria = () => mp.evaluate(() => {
    const d = document.querySelector('.playlist-item [role="alertdialog"]');
    const card = d.closest('.playlist-item').getBoundingClientRect();
    const span = d.querySelector('.pl-del-confirm-text');
    const caja = span.getBoundingClientRect();
    const nodo = span.lastChild;                      // el text node que cierra con «»?»
    const rango = document.createRange();
    rango.selectNodeContents(span);
    const rects = [...rango.getClientRects()];
    const fin = document.createRange();
    fin.setStart(nodo, Math.max(0, nodo.length - 2)); fin.setEnd(nodo, nodo.length);
    const f = fin.getBoundingClientRect();
    const dentro = (r) => r.left >= card.left - 0.5 && r.right <= card.right + 0.5 && r.top >= card.top - 0.5 && r.bottom <= card.bottom + 0.5;
    return {
      texto: span.textContent,
      finVisible: f.bottom <= caja.bottom + 0.5 && f.right <= caja.right + 0.5 && f.width > 0,
      sinRecorte: span.scrollHeight <= span.clientHeight + 1 && span.scrollWidth <= span.clientWidth + 1,
      textoDentro: rects.length > 0 && rects.every(dentro),
      dialogoDentro: dentro(d.getBoundingClientRect()),
      botonesDentro: [...d.querySelectorAll('button')].every((b) => dentro(b.getBoundingClientRect())),
      lineas: new Set(rects.map((r) => Math.round(r.top))).size,
      ancho: Math.round(card.width),
    };
  });
  for (const w of [375, 344]) {
    await mp.setViewportSize({ width: w, height: 812 });
    await mp.goto(BASE + '/playlists');
    await tarjetaM(PEGADO).waitFor({ timeout: 8000 });
    await mp.waitForTimeout(1300);   // entrada escalonada
    if (SHOTS) await mp.screenshot({ path: join(SHOTS, `movil-${w}-lista-v2.png`) });
    for (const [k, n] of [['largo', LARGO], ['sin_espacios', PEGADO]]) {
      const clave = `${k}_completo_${w}`;
      try {
        await tarjetaM(n).locator('.playlist-del').tap(); await mp.waitForTimeout(400);
        const g = await geometria();
        ok(clave, g.texto === `¿Seguro que quieres borrar «${n}»?` && g.finVisible && g.sinRecorte && g.textoDentro && g.dialogoDentro && g.botonesDentro, g);
        if (SHOTS) {
          await dialogoM().scrollIntoViewIfNeeded();
          await mp.screenshot({ path: join(SHOTS, `movil-${w}-confirmacion-${k.replace('_', '-')}-v2.png`) });
          await dialogoM().screenshot({ path: join(SHOTS, `movil-${w}-confirmacion-${k.replace('_', '-')}-zoom-v2.png`) });
        }
        await dialogoM().locator('.pl-del-cancel').tap(); await mp.waitForTimeout(400);
      } catch (e) {
        ok(clave, false, { error: String(e?.message ?? e).split('\n')[0] });
        await mp.goto(BASE + '/playlists').catch(() => {});
      }
    }
  }
  await mctx.close();
});

ok('sin_errores_de_pagina', pageErrors.length === 0, { pageErrors });

// ── Limpieza: todo como estaba ──
await ctx.close();
for (const p of await lists()) if ([A, B].includes(p.name.trim())) await borrar(p.id);
if (await existe(dup.id)) await borrar(dup.id);
for (const p of await lists()) if ([LARGO, PEGADO].includes(p.name)) await borrar(p.id);
if (favCreada) await borrar(fav.id);
else await apiJ(`/api/playlists/${fav.id}`, { method: 'PATCH', body: JSON.stringify({ emoji: favEmojiAntes }) });

const fails = Object.entries(R).filter(([, v]) => (typeof v === 'object' ? !v.ok : !v));
console.log(JSON.stringify(R, null, 1));
console.log(`\nplaylists-p0-func: ${Object.keys(R).length - fails.length}/${Object.keys(R).length}`);
await browser.close();
process.exit(fails.length ? 1 : 0);
