// papelera-web-func.mjs — funcional de la PAPELERA DE PLAYLISTS en la web (PAPELERA-P2).
// Borrar (tarjeta y detalle) pregunta con «Se guarda 30 días en Ajustes → Playlists borradas», manda a
// la papelera y avisa «Playlist borrada» con «Deshacer» (que la restaura en su lugar). Ajustes tiene la
// tarjeta «Playlists borradas»: filas con emoji, nombre, canciones y las dos fechas, «Restaurar» (vuelve
// a Playlists sin recargar y en su lugar) y «Borrar para siempre» (pregunta, nombrándola, y se puede
// cancelar); estado vacío. Ningún fallo es silencioso: 500 / base ocupada / sin red → aviso y nada
// cambia; 409 «favoritos» → su aviso; restaurar con 404 → la lista se relee. «Mis favoritos» se
// reconoce por la marca del servidor (es_favoritos) aunque el navegador tenga guardada otra o se llame
// distinto; sin el campo (servidor viejo), la regla de siempre. Capturas a 1280 y 375 en
// C:\Dev\herramientas\papelera\ (SIEMPRE, rutas absolutas).
// ⚠️ ESCRIBE en la base del backend (crea, borra y purga playlists de la cuenta de prueba; el caso del
// estado vacío PURGA toda la papelera de la cuenta): correrlo SÓLO con regresion.mjs, sobre su COPIA.
// Uso: SNAP_BASE=http://localhost:4173 node papelera-web-func.mjs
import { getToken, preflight, loadPlaywright, BASE } from '../session.mjs';
import { clienteApi, favoritaVacia, FAV } from './fav-limpieza.mjs';
import { mkdirSync } from 'node:fs';

await preflight();
const token = await getToken();
const { chromium } = await loadPlaywright();
const browser = await chromium.launch();
const SHOTS = 'C:\\Dev\\herramientas\\papelera';
mkdirSync(SHOTS, { recursive: true });
const shot = (p, nombre) => p.screenshot({ path: `${SHOTS}\\${nombre}.png`, fullPage: true });

const API = clienteApi(BASE, token);
const j = (path, opts) => API.j(path, opts);
const owner = (() => { const p = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()); return p.id != null ? `id:${p.id}` : `u:${p.username}`; })();

const R = {};
const ok = (k, v, extra) => { R[k] = extra === undefined ? v : { ok: v, ...extra }; };
const P = 'PWeb';
const NOMBRES = { A: `${P} Alba`, B: `${P} Bruma`, C: `${P} Cierzo` };
const RESTAURADA = 'Mis favoritos (restaurada)';
const AVISO_30 = 'Se guarda 30 días en Ajustes → Playlists borradas.';
const AVISO_FAV = '"Mis favoritos" no se puede borrar ni renombrar';

// ── API directa ──
const vivas = async () => (await j('/api/playlists')).body;
const papelera = async () => (await j('/api/playlists/papelera')).body;
async function purgar(id) {
  const d = await j(`/api/playlists/${id}`, { method: 'DELETE' });
  const p = await j(`/api/playlists/papelera/${id}`, { method: 'DELETE' });
  return [d.status, p.status];
}
async function limpiarPropias() {
  for (const pl of await vivas()) if (pl.name.startsWith(P) || pl.name === RESTAURADA) await purgar(pl.id);
  for (const pl of (await papelera()).playlists) if (pl.name.startsWith(P) || pl.name === RESTAURADA) await j(`/api/playlists/papelera/${pl.id}`, { method: 'DELETE' });
}
async function crear(name, emoji) {
  const r = await j('/api/playlists', { method: 'POST', body: JSON.stringify({ name, emoji }) });
  if (r.status !== 201) throw new Error(`crear ${name}: ${r.status}`);
  return r.body.id;
}
// La fecha como la escribe la web: UTC del servidor → fecha larga local.
const fecha = (s) => new Date(`${s.slice(0, 10)}T${s.slice(11, 19)}Z`).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' });

await limpiarPropias();
const favId = await favoritaVacia(API);   // una «Mis favoritos» marcada y vacía (la más vieja de la cuenta)
const ids = {};
for (const [k, e] of [['A', '🎸'], ['B', '🎹'], ['C', '🎺']]) ids[k] = await crear(NOMBRES[k], e);
const pista = (await j('/api/tracks?limit=1')).body[0];
await j(`/api/playlists/${ids.B}/tracks`, { method: 'POST', body: JSON.stringify({ track_id: pista.id }) });

// ── Navegador: fallos inyectados y respuestas reescritas por caso ──
let falla = null;        // { metodo, re, status?, body?, abort? }
let reescribir = null;   // (lista) => lista, sobre GET /api/playlists
const pedidas = [];
async function nuevo(width, height, extra = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, ...extra });
  await ctx.route('**/api/playlists**', async (r) => {
    const req = r.request(); const u = new URL(req.url());
    pedidas.push(`${req.method()} ${u.pathname}`);
    if (falla && req.method() === falla.metodo && falla.re.test(u.pathname)) {
      if (falla.abort) return r.abort('failed');
      return r.fulfill({ status: falla.status, contentType: 'application/json', body: JSON.stringify(falla.body ?? { error: 'x' }) });
    }
    if (reescribir && req.method() === 'GET' && u.pathname === '/api/playlists') {
      const res = await r.fetch();
      return r.fulfill({ response: res, body: JSON.stringify(reescribir(await res.json())) });
    }
    return r.continue();
  });
  await ctx.addInitScript((t) => { localStorage.setItem('token', t); }, token);
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);   // un caso roto falla rápido (bloque() lo anota) en vez de esperar 30 s
  return { ctx, p };
}
const espera = (p, ms) => p.waitForTimeout(ms);
const toasts = (p) => p.locator('.toast').allTextContents();
const tarjetas = (p) => p.locator('.playlist-item .playlist-name').allTextContents();
const tarjeta = (p, name) => p.locator('.playlist-item').filter({ has: p.locator('.playlist-name', { hasText: new RegExp(`^${name.replace(/[()]/g, '\\$&')}$`) }) });
const fila = (p, id) => p.locator(`.papelera-fila[data-id="${id}"]`);
async function irA(p, vista) {   // navegación de la app (sin recargar): el menú del costado
  await p.locator('.sidebar-nav button', { hasText: vista }).click();
  await espera(p, 700);
}
const marca = (p) => p.evaluate(() => { window.__sinRecarga = window.__sinRecarga ?? Math.random(); return window.__sinRecarga; });
const enPapelera = async (id) => (await papelera()).playlists.some((x) => x.id === id);
const viva = async (id) => (await vivas()).some((x) => x.id === id);
const ordenABC = (lista) => { const i = ['A', 'B', 'C'].map((k) => lista.indexOf(NOMBRES[k])); return i.every((x) => x >= 0) && i[0] < i[1] && i[1] < i[2]; };

// Cada bloque anota sus casos; si algo LANZA (un elemento que no aparece porque la regla se rompió), los casos
// que no llegó a anotar quedan en falso con el error, y la suite sigue con el bloque siguiente.
async function bloque(nombres, fn) {
  try { await fn(); } catch (e) {
    const error = String(e?.message ?? e).split(/\r?\n/)[0].slice(0, 200);
    for (const n of nombres) if (!(n in R)) ok(n, false, { error });
    falla = null; reescribir = null;
  }
}
// Antes de un bloque que las necesita VIVAS: si un bloque anterior falló y dejó alguna en la papelera (o
// purgada), se repone por la API y se recarga la lista. Con todo en orden no hace nada (ni recarga).
const EMOJI = { A: '🎸', B: '🎹', C: '🎺' };
async function asegurar(ks, recargar = true) {
  let arreglo = false;
  for (const k of ks) {
    if (await viva(ids[k])) continue;
    arreglo = true;
    if (await enPapelera(ids[k])) await j(`/api/playlists/papelera/${ids[k]}/restaurar`, { method: 'POST' });
    else {
      ids[k] = await crear(NOMBRES[k], EMOJI[k]);
      if (k === 'B') await j(`/api/playlists/${ids.B}/tracks`, { method: 'POST', body: JSON.stringify({ track_id: pista.id }) });
    }
  }
  if (arreglo && recargar) { await p.goto(BASE + '/playlists'); await p.waitForSelector('.playlist-item'); m0 = await marca(p); }
}

// ═══ Escritorio 1280 ═══
let { ctx, p } = await nuevo(1280, 800);
await p.goto(BASE + '/playlists'); await p.waitForSelector('.playlist-item');
let m0 = await marca(p);

// 1-3) Tarjeta: la pregunta dice los 30 días; borrar → aviso con Deshacer, fuera de la lista y en la papelera;
//      Deshacer → vuelve a la lista entre A y C, sin recargar.
await bloque(['tarjeta_pregunta_con_30_dias', 'borrar_avisa_con_deshacer_y_sale_de_la_lista', 'deshacer_restaura_en_su_lugar'], async () => {
  await tarjeta(p, NOMBRES.B).hover();
  await tarjeta(p, NOMBRES.B).locator('.playlist-del').click();
  const pregunta = await p.locator('.pl-del-confirm--card').textContent();
  ok('tarjeta_pregunta_con_30_dias', pregunta.includes(`«${NOMBRES.B}»`) && pregunta.includes(AVISO_30), { pregunta });
  await p.locator('.pl-del-confirm--card .pl-del-confirm-btn').click(); await espera(p, 500);
  const tr1 = await toasts(p);
  const conDeshacer = await p.locator('.toast .toast-action', { hasText: 'Deshacer' }).count();
  await shot(p, 'deshacer-1280');
  const lista1 = await tarjetas(p);
  ok('borrar_avisa_con_deshacer_y_sale_de_la_lista', tr1.some((t) => t.includes('Playlist borrada')) && conDeshacer === 1
    && !lista1.includes(NOMBRES.B) && await enPapelera(ids.B) && !(await viva(ids.B)), { toasts: tr1, deshacer: conDeshacer });
  await p.locator('.toast .toast-action', { hasText: 'Deshacer' }).click(); await espera(p, 800);
  const lista2 = await tarjetas(p);
  const tr2 = await toasts(p);
  ok('deshacer_restaura_en_su_lugar', ordenABC(lista2) && await viva(ids.B) && !(await enPapelera(ids.B)) && (await marca(p)) === m0
    && tr2.some((t) => t.includes(`«${NOMBRES.B}» volvió a Playlists`)), { lista: lista2.filter((n) => n.startsWith(P)), toasts: tr2 });
});

// 4) Detalle: la pregunta dice los 30 días; borrar → a la lista; en Ajustes con sus fechas y su conteo.
await asegurar(['A', 'B', 'C']);
await bloque(['detalle_borra_y_aparece_en_ajustes_con_fechas'], async () => {
  await tarjeta(p, NOMBRES.B).click(); await p.waitForSelector('.pl-del-action');
  await p.locator('.pl-del-action').click();
  const preguntaDet = await p.locator('.pl-del-confirm').first().textContent();
  await p.locator('.pl-del-confirm .pl-del-confirm-btn').click(); await espera(p, 800);
  const enLista = await p.locator('.playlist-item').count();
  await irA(p, 'Ajustes'); await p.waitForSelector(`.papelera-fila[data-id="${ids.B}"]`);
  const datoB = (await papelera()).playlists.find((x) => x.id === ids.B);
  const textoB = await fila(p, ids.B).textContent();
  await shot(p, 'ajustes-1280');
  ok('detalle_borra_y_aparece_en_ajustes_con_fechas', preguntaDet.includes(AVISO_30) && enLista > 0 && !!datoB
    && textoB.includes('🎹') && textoB.includes(NOMBRES.B) && textoB.includes('1 canción')
    && textoB.includes(`Borrada el ${fecha(datoB.deleted_at)}`) && textoB.includes(`Se borra para siempre el ${fecha(datoB.purga_at)}`)
    && (await marca(p)) === m0, { textoB, deleted_at: datoB?.deleted_at, purga_at: datoB?.purga_at });
});

// 5) Restaurar → la fila se va de Ajustes y la playlist vuelve a Playlists en su lugar, sin recargar.
await bloque(['restaurar_vuelve_a_la_lista_en_su_lugar'], async () => {
  await fila(p, ids.B).locator('.papelera-btn', { hasText: 'Restaurar' }).click(); await espera(p, 700);
  const filasTras = await fila(p, ids.B).count();
  const tr5 = await toasts(p);
  await irA(p, 'Playlists'); await p.waitForSelector('.playlist-item');
  const lista5 = await tarjetas(p);
  ok('restaurar_vuelve_a_la_lista_en_su_lugar', filasTras === 0 && ordenABC(lista5) && await viva(ids.B) && (await marca(p)) === m0
    && tr5.some((t) => t.includes(NOMBRES.B)), { filasTras, lista: lista5.filter((n) => n.startsWith(P)), toasts: tr5 });
});

// 6-7) Borrar para siempre: pregunta nombrándola y diciendo que no se puede deshacer; Cancelar no borra;
//      confirmar la borra de la papelera y del servidor.
await asegurar(['C']);
await bloque(['borrar_para_siempre_pregunta_y_cancelar_no_borra', 'borrar_para_siempre_confirmado'], async () => {
  await j(`/api/playlists/${ids.C}`, { method: 'DELETE' });
  await irA(p, 'Ajustes'); await p.waitForSelector(`.papelera-fila[data-id="${ids.C}"]`);
  await fila(p, ids.C).locator('.papelera-btn--peligro').click();
  const preguntaPurga = await fila(p, ids.C).locator('.papelera-confirm').textContent();
  await fila(p, ids.C).locator('.pl-del-cancel').click(); await espera(p, 300);
  ok('borrar_para_siempre_pregunta_y_cancelar_no_borra', preguntaPurga.includes(`«${NOMBRES.C}»`) && preguntaPurga.includes('No se puede deshacer')
    && (await fila(p, ids.C).count()) === 1 && (await fila(p, ids.C).locator('.papelera-confirm').count()) === 0 && await enPapelera(ids.C),
    { preguntaPurga });
  await fila(p, ids.C).locator('.papelera-btn--peligro').click();
  await fila(p, ids.C).locator('.pl-del-confirm-btn').click(); await espera(p, 700);
  ok('borrar_para_siempre_confirmado', (await fila(p, ids.C).count()) === 0 && !(await enPapelera(ids.C)) && !(await viva(ids.C)), { toasts: await toasts(p) });
});

// 8) Errores de Ajustes: 500 al restaurar, base ocupada al borrar para siempre, sin red al restaurar →
//    aviso y la fila sigue (y el servidor igual). 404 al restaurar → la lista se relee.
await asegurar(['A']);
await bloque(['restaurar_500_avisa_y_nada_cambia', 'borrar_para_siempre_ocupada_avisa_y_nada_cambia', 'restaurar_sin_red_avisa_y_nada_cambia', 'restaurar_404_relee_la_lista'], async () => {
  await j(`/api/playlists/${ids.A}`, { method: 'DELETE' });
  await p.goto(BASE + '/settings'); await p.waitForSelector(`.papelera-fila[data-id="${ids.A}"]`);
  falla = { metodo: 'POST', re: /\/restaurar$/, status: 500 };
  await fila(p, ids.A).locator('.papelera-btn', { hasText: 'Restaurar' }).click(); await espera(p, 600);
  const t8a = await toasts(p);
  ok('restaurar_500_avisa_y_nada_cambia', t8a.some((t) => t.includes(`No se pudo restaurar «${NOMBRES.A}»`)) && (await fila(p, ids.A).count()) === 1
    && await enPapelera(ids.A), { toasts: t8a });
  await espera(p, 3600);
  falla = { metodo: 'DELETE', re: /^\/api\/playlists\/papelera\/\d+$/, status: 503, body: { error: 'Database busy' } };
  await fila(p, ids.A).locator('.papelera-btn--peligro').click();
  await fila(p, ids.A).locator('.pl-del-confirm-btn').click(); await espera(p, 600);
  const t8b = await toasts(p);
  ok('borrar_para_siempre_ocupada_avisa_y_nada_cambia', t8b.some((t) => t.includes(`No se pudo borrar para siempre «${NOMBRES.A}»`) && t.includes('ocupado'))
    && (await fila(p, ids.A).count()) === 1 && await enPapelera(ids.A), { toasts: t8b });
  await espera(p, 3600);
  falla = { metodo: 'POST', re: /\/restaurar$/, abort: true };
  await fila(p, ids.A).locator('.papelera-btn', { hasText: 'Restaurar' }).click(); await espera(p, 600);
  const t8c = await toasts(p);
  ok('restaurar_sin_red_avisa_y_nada_cambia', t8c.some((t) => t.includes('no hubo respuesta')) && (await fila(p, ids.A).count()) === 1 && await enPapelera(ids.A), { toasts: t8c });
  falla = null;
  await espera(p, 3600);
  await j(`/api/playlists/papelera/${ids.A}`, { method: 'DELETE' });   // otra pestaña la purga
  const lecturas = () => pedidas.filter((x) => x === 'GET /api/playlists/papelera').length;
  const lecturasAntes = lecturas();
  await fila(p, ids.A).locator('.papelera-btn', { hasText: 'Restaurar' }).click(); await espera(p, 900);
  ok('restaurar_404_relee_la_lista', (await fila(p, ids.A).count()) === 0 && lecturas() === lecturasAntes + 1
    && (await toasts(p)).some((t) => t.includes(`«${NOMBRES.A}» ya no está en la papelera`)),
    { toasts: await toasts(p) });
  ids.A = await crear(NOMBRES.A, '🎸');   // vuelve (al final, con otra fecha: los casos de orden ya pasaron)
});

// 9) Errores de Playlists: 500 al borrar y 409 «favoritos» → aviso y la tarjeta sigue.
await asegurar(['B']);
await bloque(['borrar_500_avisa_y_nada_cambia', 'favoritos_409_avisa_y_nada_cambia'], async () => {
  await p.goto(BASE + '/playlists'); await p.waitForSelector('.playlist-item');
  await espera(p, 3600);
  falla = { metodo: 'DELETE', re: new RegExp(`^/api/playlists/${ids.B}$`), status: 500 };
  await tarjeta(p, NOMBRES.B).hover(); await tarjeta(p, NOMBRES.B).locator('.playlist-del').click();
  await p.locator('.pl-del-confirm--card .pl-del-confirm-btn').click(); await espera(p, 600);
  const t9a = await toasts(p);
  ok('borrar_500_avisa_y_nada_cambia', t9a.some((t) => t.includes(`No se pudo borrar «${NOMBRES.B}»`)) && !t9a.some((t) => t.includes('Playlist borrada'))
    && (await tarjetas(p)).includes(NOMBRES.B) && await viva(ids.B), { toasts: t9a });
  await espera(p, 3600);
  falla = { metodo: 'DELETE', re: new RegExp(`^/api/playlists/${ids.B}$`), status: 409, body: { error: '«Mis favoritos» no se puede borrar.', motivo: 'favoritos' } };
  await tarjeta(p, NOMBRES.B).hover(); await tarjeta(p, NOMBRES.B).locator('.playlist-del').click();
  await p.locator('.pl-del-confirm--card .pl-del-confirm-btn').click(); await espera(p, 600);
  const t9b = await toasts(p);
  ok('favoritos_409_avisa_y_nada_cambia', t9b.some((t) => t.includes(AVISO_FAV)) && (await tarjetas(p)).includes(NOMBRES.B) && await viva(ids.B), { toasts: t9b });
  falla = null;
});

// 10) Restaurar una «Mis favoritos» vieja con la marcada viva → vuelve renombrada, con su aviso.
await bloque(['restaurar_favoritos_vieja_avisa_renombrada'], async () => {
  await espera(p, 3600);
  const vieja = await crear(FAV, null);
  const aLaPapelera = (await j(`/api/playlists/${vieja}`, { method: 'DELETE' })).status;
  await p.goto(BASE + '/settings'); await p.waitForSelector(`.papelera-fila[data-id="${vieja}"]`);
  await fila(p, vieja).locator('.papelera-btn', { hasText: 'Restaurar' }).click(); await espera(p, 700);
  const t10 = await toasts(p);
  const vuelta = (await vivas()).find((x) => x.id === vieja);
  ok('restaurar_favoritos_vieja_avisa_renombrada', aLaPapelera === 204 && t10.some((t) => t.includes(`Se restauró como "${RESTAURADA}"`))
    && vuelta?.name === RESTAURADA && vuelta?.es_favoritos === 0 && (await vivas()).find((x) => x.id === favId)?.es_favoritos === 1, { toasts: t10, vuelta });
  await purgar(vieja);
});

// 10b) El «+» de la barra (MERGE-1470): borrar desde ahí pregunta con los 30 días, avisa con «Deshacer» (que
//      la restaura) y un 500 avisa sin tocar la lista. Es el mismo flujo que la tarjeta (borrarConDeshacer).
await asegurar(['C'], false);
await bloque(['mas_borra_con_30_dias_y_deshacer', 'mas_500_avisa_y_nada_cambia'], async () => {
  await espera(p, 3600);   // que se vayan los avisos del bloque anterior
  await p.goto(BASE + '/'); await p.waitForSelector('.library-tracks .track-row');
  await p.locator('.library-tracks .track-row').first().click(); await espera(p, 900);   // el «+» de la barra pide una pista
  const menu = '.player-bar .ptp-menu';
  const abrirMas = async () => { await p.locator('.player-bar .ptp-btn').click(); await p.locator(`${menu} .ptp-item-name`, { hasText: NOMBRES.C }).waitFor(); };
  const itemMas = (name) => p.locator(`${menu} .ptp-item`).filter({ has: p.locator('.ptp-item-name', { hasText: new RegExp(`^${name}$`) }) });
  const nombresMas = () => p.locator(`${menu} .ptp-item-name`).allTextContents();
  const borrarDesdeMas = async (foto) => {
    await itemMas(NOMBRES.C).hover(); await itemMas(NOMBRES.C).locator('[title="Borrar"]').click();
    const pregunta = await p.locator(`${menu} .ptp-item-confirm`).textContent();
    if (foto) await shot(p, foto);
    await p.locator(`${menu} .ptp-item-confirm [title="Sí, borrar"]`).click(); await espera(p, 600);
    return pregunta;
  };
  await abrirMas();
  const preguntaMas = await borrarDesdeMas('mas-pregunta-1280');
  const enMenu = await nombresMas();
  const t1 = await toasts(p);
  const borrada = await enPapelera(ids.C) && !(await viva(ids.C));
  await shot(p, 'mas-deshacer-1280');
  await p.locator('.toast .toast-action', { hasText: 'Deshacer' }).click(); await espera(p, 800);
  const t2 = await toasts(p);
  ok('mas_borra_con_30_dias_y_deshacer', preguntaMas.includes(`«${NOMBRES.C}»`) && preguntaMas.includes(AVISO_30) && !enMenu.includes(NOMBRES.C)
    && t1.some((t) => t.includes('Playlist borrada')) && borrada && await viva(ids.C) && !(await enPapelera(ids.C))
    && t2.some((t) => t.includes(`«${NOMBRES.C}» volvió a Playlists`)),
  { preguntaMas, enMenu: enMenu.filter((n) => n.startsWith(P)), toasts1: t1, toasts2: t2, borrada });
  await espera(p, 3600);
  if (!(await p.locator(menu).count())) await abrirMas();   // tocar el aviso cerró el menú (clic afuera)
  falla = { metodo: 'DELETE', re: new RegExp(`^/api/playlists/${ids.C}$`), status: 500 };
  await borrarDesdeMas();
  const t3 = await toasts(p);
  const enMenu3 = await nombresMas();
  ok('mas_500_avisa_y_nada_cambia', t3.some((t) => t.includes(`No se pudo borrar «${NOMBRES.C}»`)) && !t3.some((t) => t.includes('Playlist borrada'))
    && enMenu3.includes(NOMBRES.C) && await viva(ids.C), { toasts: t3, enMenu: enMenu3.filter((n) => n.startsWith(P)) });
  falla = null;
  await p.keyboard.press('Escape');
});

// 11) Estado vacío (purga TODA la papelera de la cuenta: es la copia del runner).
await bloque(['estado_vacio'], async () => {
  for (const x of (await papelera()).playlists) await j(`/api/playlists/papelera/${x.id}`, { method: 'DELETE' });
  await p.goto(BASE + '/settings'); await p.waitForSelector('.papelera .papelera-vacia');
  const vacio = await p.locator('.papelera .papelera-vacia').textContent();
  ok('estado_vacio', vacio.includes('No hay playlists borradas') && vacio.includes('30 días') && (await p.locator('.papelera-fila').count()) === 0, { vacio });
});
await ctx.close();

// 12) «Mis favoritos» por la marca del servidor. D = otra «Mis favoritos» SIN marca (más nueva que la marcada).
await bloque(['favoritos_por_marca_aunque_guarde_otra', 'favoritos_por_marca_con_otro_nombre', 'servidor_viejo_regla_de_hoy'], async () => {
  const D = await crear(FAV, null);
  const sinBote = async (pp, idx, name) => (await pp.locator('.playlist-item').filter({ has: pp.locator('.playlist-name', { hasText: new RegExp(`^${name}$`) }) }).nth(idx).locator('.playlist-del').count()) === 0;
  async function favoritaVista({ guardado, re }) {
    reescribir = re ?? null;
    const o = await nuevo(1280, 800);
    if (guardado != null) await o.ctx.addInitScript(([own, id]) => localStorage.setItem('sonorarev.favoritos', JSON.stringify({ owner: own, id })), [owner, guardado]);
    await o.p.goto(BASE + '/playlists'); await o.p.waitForSelector('.playlist-item'); await espera(o.p, 400);
    return o;
  }
  { // a) el navegador tiene guardado el id de D: manda la marca → la marcada (1ª «Mis favoritos») sin bote, D con bote.
    const o = await favoritaVista({ guardado: D });
    ok('favoritos_por_marca_aunque_guarde_otra', await sinBote(o.p, 0, FAV) && !(await sinBote(o.p, 1, FAV)));
    await o.ctx.close();
  }
  { // b) la marcada llega con otro nombre: igual es la favorita; D (que sí se llama «Mis favoritos») lleva bote.
    const o = await favoritaVista({ re: (l) => l.map((x) => (x.id === favId ? { ...x, name: 'Favoritas de siempre' } : x)) });
    ok('favoritos_por_marca_con_otro_nombre', await sinBote(o.p, 0, 'Favoritas de siempre') && !(await sinBote(o.p, 0, FAV)));
    await o.ctx.close();
  }
  { // c) servidor viejo (sin es_favoritos): la regla de siempre → manda el id guardado (D).
    const o = await favoritaVista({ guardado: D, re: (l) => l.map(({ es_favoritos, ...x }) => x) });
    ok('servidor_viejo_regla_de_hoy', !(await sinBote(o.p, 0, FAV)) && await sinBote(o.p, 1, FAV));
    await o.ctx.close();
  }
  reescribir = null;
  await purgar(D);
});

// 13) Teléfono 375: Ajustes con una fila, su pregunta y el estado del aviso; sin desborde horizontal.
await asegurar(['A', 'B'], false);
await bloque(['movil_375_sin_desborde_y_botones_44'], async () => {
  await j(`/api/playlists/${ids.B}`, { method: 'DELETE' });
  ({ ctx, p } = await nuevo(375, 812, { isMobile: true, hasTouch: true }));
  await p.goto(BASE + '/settings'); await p.waitForSelector(`.papelera-fila[data-id="${ids.B}"]`);
  await shot(p, 'ajustes-375');
  const desborde = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const botones = await fila(p, ids.B).locator('button').evaluateAll((bs) => bs.map((b) => Math.round(b.getBoundingClientRect().height)));
  await fila(p, ids.B).locator('.papelera-btn--peligro').click();
  await fila(p, ids.B).locator('.pl-del-confirm-btn').evaluate((b) => b.scrollIntoView({ block: 'center' })); await espera(p, 400);   // centrado: pegado al borde queda tras el mini-reproductor
  await shot(p, 'confirmar-375');
  await fila(p, ids.B).locator('.pl-del-cancel').click();
  ok('movil_375_sin_desborde_y_botones_44', desborde <= 0 && botones.length === 2 && botones.every((h) => h >= 44), { desborde, botones });
  await j(`/api/playlists/papelera/${ids.B}`, { method: 'DELETE' });
  await p.goto(BASE + '/settings'); await p.waitForSelector('.papelera .papelera-vacia');
  await shot(p, 'vacio-375');
  await p.goto(BASE + '/playlists'); await p.waitForSelector('.playlist-item');
  await espera(p, 900);   // la entrada escalonada de las tarjetas
  await tarjeta(p, NOMBRES.A).locator('.playlist-del').click(); await espera(p, 400);
  await shot(p, 'pregunta-tarjeta-375');
});
await ctx.close();

await limpiarPropias();
const fails = Object.entries(R).filter(([, v]) => (typeof v === 'object' ? !v.ok : !v));
console.log(JSON.stringify(R, null, 1));
console.log(`capturas: ${SHOTS}`);
console.log(`\npapelera-web-func: ${Object.keys(R).length - fails.length}/${Object.keys(R).length}`);
await browser.close();
process.exit(fails.length ? 1 : 0);
