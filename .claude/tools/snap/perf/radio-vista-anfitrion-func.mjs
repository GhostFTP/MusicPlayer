// radio-vista-anfitrion-func.mjs — la vista de QUIEN TRANSMITE (1.46.0, R2: RadioAnfitrion.jsx), contra el BUILD DE
// PRODUCCIÓN (preview :4173) y el backend REAL del runner (:3100) para la biblioteca. La RADIO es un SERVIDOR FALSO
// (page.route sobre /api/radio, como radio-anfitrion-mod-func 19-20): quién escucha, quién modera, los eventos y las
// órdenes los pone la prueba. Así no se gasta el tope de radios por minuto que radio-func ya usa en la misma corrida.
//
// Casos (primero a 1440 px, después a 390 px en la MISMA radio):
//   VA_1440_dos_columnas_que_usan_el_ancho   dos columnas, más ancha que los 640 px de antes, sin pestañas ni «ver fila»
//        y sin scroll horizontal.
//   VA_codigo_grande_y_copiar        (1.46.1, V2: el nombre se conserva) el código va CHICO en el encabezado vivo: dos
//        bloques monoespaciados de 17 a 20 px, que el lector oye letra por letra; ya no hay tarjeta del código. «Copiar
//        código» y «Copiar enlace» son botones de ícono (sin texto, con ese nombre) y copian; al crear la radio, el foco
//        queda en «Copiar código».
//   VA_terminar_en_el_encabezado     (V2) «Terminar radio» arriba a la derecha del encabezado (no al pie), con «Tu radio»,
//        «En vivo» y cuántos escuchan; sin el subtítulo «Tu radio está en vivo» bajo «Radio» (C12).
//   VA_suena_ahora                   título y artista de lo que suena, la portada, el avance que corre y sin «la pidió».
//   VA_suena_ahora_grande            (1.46.1, V3) la portada de ≥210 px y el título de ≥26 px a 1440; a 390, portada de
//        ≥230 px, título de ≥22 px y «Suena ahora» es lo primero de la pestaña Radio.
//   VA_390_botones_en_una_linea      (V3) a 390, «Pausar para todos» / «Reanudar para todos» y «Siguiente», cada uno
//        en UNA línea (sin desbordar) y de ≥44 px; si no entran con ícono, el ícono se esconde.
//   VA_sin_oyentes_no_te_cuenta      «Nadie escuchando todavía» y ninguna fila (ni «Tú»).
//   VA_pausar_y_reanudar_para_todos  pausa el reproductor, el botón dice «Reanudar para todos» y se publica pausado; y vuelve.
//   VA_siguiente                     pasa a la siguiente de la cola.
//   VA_con_oyentes_sin_contarte      con 3 oyentes: «3 oyentes» y 3 filas, sin «Tú».
//   VA_quien_escucha_compacto        (1.46.1, V5) a 1440 y a 390: «Quién escucha · 3 oyentes» (el mismo número que el
//        encabezado) sin línea aparte; «Hacer moderador» y «Quitar rol» como botones de texto (sin caja), con sus nombres,
//        en una línea, de ≥44 × 44 px y sin pisarse; «Modera» en lila. Con 3 moderando (7 oyentes, 390), «Ya hay 3
//        personas moderando…» en gris y ningún «Hacer moderador».
//   VA_hacer_moderador_y_quitar_rol  nombrar marca «Modera» y el botón dice «Quitar rol»; quitar vuelve a «Hacer moderador».
//   VA_solo_escucha                  quien no lo admite (409 sin-soporte) queda «Solo escucha…» y sin botón.
//   VA_fila_en_orden_con_quien_la_pidio   la petición de quien modera (una orden real del motor) y una tuya: en el
//        orden de la cola, «La pidió Sonia» / «La pusiste tú», y «Luego, tu música.» al final.
//   VA_quitar_de_la_fila             «Quitar» la saca de la cola (removeFromQueue) y de la fila.
//   VA_suena_ahora_la_pidio          al pasar a la pedida, «Suena ahora» dice «La pidió Sonia».
//   VA_lo_que_paso                   los eventos, el más nuevo primero.
//   VA_lo_que_paso_agrupado          (1.46.1, V6) 5 × «Kister pasó…» seguidos = una línea con «5 veces» (píldora gris) y
//        su cuándo a la derecha («hace 3 min»); lo no seguido, aparte. El reloj es UNO, de 60 s: al latir solo se
//        re-renderiza la lista (la vista, 0) y «ahora» pasa a «hace 1 min».
//   VA_390_una_linea_de_avisos       (V6) a 390, con 8 eventos, la línea muestra solo lo último («5 veces»), en un renglón;
//        con un título larguísimo se corta con puntos suspensivos. La región viva sigue montada, con su texto, para el lector.
//   VA_terminar_dice_a_cuantas_y_es_neutro   la confirmación dice «Se les cierra a 3 personas.», el foco va a «No», «No»
//        vuelve; el botón no es ámbar (mismo color que los neutros).
//   VA_sin_chat                      ni tarjeta ni pestaña de chat («próximamente» tampoco).
//   VA_390_pestanas_y_ver_fila       pestañas Radio / Fila / Gente (sin Chat), sólo el panel de Radio montado, «Siguen N ·
//        ver fila» y sin scroll horizontal.
//   VA_390_ver_fila_y_teclado        «ver fila» abre Fila con el foco en su pestaña; ← / → mueven entre pestañas; Gente
//        muestra quién escucha y lo que pasó; cada pestaña, una a la vez y sin scroll horizontal.
//   VA_390_encabezado_arriba_de_las_pestanas   (V2) el encabezado va ARRIBA de las pestañas y se ve en las tres, con
//        «Terminar radio» adentro y arriba a la derecha (en la fila del título), botones de ícono de ≥44 px, el código de 17 a 20 px y sin scroll horizontal; las caras
//        son hasta 5 y «+N» (con 7: cinco caras y «+2», «7 escuchando»).
//   VA_390_terminar                  desde la pestaña Radio, terminar cierra la radio (DELETE) y vuelve a «Inicia tu radio».
//   VA_layout_no_se_redibuja_con_la_radio   (Modo DJ, m2) a 1440 y con Sonia moderando (lecturas cada 2 s): tres
//        cambios de oyentes (4, 6 y 3) con la canción sonando NO redibujan el Layout (contador de radio-anfitrion-comun),
//        y la vista de la radio SÍ (≥ 3: el control de que los cambios llegaron a React; se ESPERA con tope de 4 s, ver
//        abajo); el avance corre. Y al terminar
//        la radio (la fase cambia; contado desde «Sí, terminar», sin navegar) el Layout SÍ se redibuja.
//   VA_sin_errores_de_pagina
//
// CONTROL NEGATIVO (a mano): volviendo a poner la fila «Tú · Anfitrión» cae VA_sin_oyentes / VA_con_oyentes; con la
// confirmación de antes («¿Seguro?») cae VA_terminar; quitando el filtro de upNext la fila muestra la cola entera y cae
// VA_fila (Luego, tu música queda debajo de canciones que nadie pidió).
// Uso: SNAP_BASE=http://localhost:4173 SNAP_USER=… SNAP_PASS=… SNAP2_USER=… SNAP2_PASS=… node radio-vista-anfitrion-func.mjs
// VISTA_DUMP=<archivo>: deja ahí los resultados con sus valores. VISTA_CAPTURAS=<carpeta>: saca las capturas de cada
// estado a 1440 y 390 (no cambia el conteo).
import { R, ok, sleep, abrir, vista, esperar, sonar, irA, iniciar, terminarUI, BASE, browser } from './radio-anfitrion-comun.mjs';

const T0 = Date.now();
const CAPTURAS = process.env.VISTA_CAPTURAS || null;

// ── El servidor de radio falso ──
const PERS = { 9002: 'Sonia', 9003: 'Beto', 9005: 'Dani', 9006: 'Eva', 9007: 'Kister', 9008: 'Lu', 9009: 'Memo' };
const persona = (id) => ({ id, name: PERS[id], avatar: null });
const F = { host: null, oyentes: [], mods: [], sinSoporte: new Set([9005]), eventos: [], evId: 0, ordenes: [], ordId: 0, log: [], ultimoPut: null };
const evento = (type, by, byName, extra = {}) => {
  const e = { id: ++F.evId, type, by, byName, target: null, targetName: null, trackId: null, title: null, at: Date.now(), ...extra };
  F.eventos.push(e); return e;
};
const CODIGO = 'K7M2QX';
async function falso(route) {
  const q = route.request(); const m = q.method(); const t = Date.now(); const u = new URL(q.url());
  let body = null; try { body = q.postData() ? JSON.parse(q.postData()) : null; } catch {}
  F.log.push({ t, m, ruta: u.pathname + u.search, body });
  const json = (status, b) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });
  const mod = u.pathname.match(/\/moderadores\/(\d+)$/);
  if (mod) {
    const id = +mod[1];
    if (m === 'PUT') {
      if (F.sinSoporte.has(id)) return json(409, { error: 'x', reason: 'sin-soporte' });
      if (!F.mods.includes(id)) { F.mods.push(id); evento('moderador', F.host, 'Yo', { target: id, targetName: PERS[id] }); }
    } else if (F.mods.includes(id)) { F.mods = F.mods.filter((x) => x !== id); evento('sin-moderador', F.host, 'Yo', { target: id, targetName: PERS[id] }); }
    return json(200, { serverNow: t, moderators: F.mods.map(persona), name: PERS[id] });
  }
  const salen = () => F.ordenes.slice(0, 10);
  if (m === 'POST') return json(201, { code: CODIGO, serverNow: t, status: 'live' });
  if (m === 'PUT') {
    const b = body ?? {};
    F.ultimoPut = b;
    const conf = b.ordenHasta !== undefined;
    if (conf) F.ordenes = F.ordenes.filter((o) => o.id > b.ordenHasta);
    const state = { seq: F.log.length, trackId: b.trackId ?? null, positionMs: b.positionMs ?? 0, playing: !!b.playing, nextTrackId: b.nextTrackId ?? null, enPausaPorVideo: false, publishedAtServerMs: t };
    return json(200, { serverNow: t, status: 'live', state, ...(conf ? { orders: salen() } : {}) });
  }
  if (m === 'GET') {
    const desde = Number(u.searchParams.get('desde') ?? 0);
    return json(200, { serverNow: t, code: CODIGO, status: 'live', state: null, host: { id: F.host, name: 'Yo' }, listeners: F.oyentes.map(persona),
      moderators: F.mods.map(persona), capabilities: { orders: true }, events: F.eventos.filter((e) => e.id > desde), eventsUntil: F.evId, eventsLost: false, orders: salen() });
  }
  if (m === 'DELETE') return json(200, { serverNow: t, status: 'ended', endedReason: 'anfitrion' });
  return route.continue();
}
// El valor de PlayerContext y de la sesión, ubicados por la fibra (como radio-anfitrion-mod-func): la app no expone nada.
const INIT_VA = () => {
  const valor = (cumple) => {
    const root = document.getElementById('root');
    const key = Object.keys(root).find((k) => k.startsWith('__reactContainer$'));
    const pila = [root[key]?.stateNode?.current ?? root[key]];
    while (pila.length) {
      const f = pila.pop(); if (!f) continue;
      const v = f.memoizedProps?.value;
      if (v && cumple(v)) return v;
      if (f.sibling) pila.push(f.sibling);
      if (f.child) pila.push(f.child);
    }
    return null;
  };
  window.__player = () => valor((v) => typeof v.play === 'function' && typeof v.addToQueue === 'function');
  window.__sesion = () => valor((v) => typeof v.signOut === 'function');
  // V6: el latido del reloj de «Lo que pasó» (60 s) a mano, y qué componentes se renderizan en cada commit. Un componente
  // rindió si, bajando solo por lo que cambió, su fibra lleva la marca PerformedWork (1), como hace DevTools.
  const si = window.setInterval;
  window.setInterval = (fn, ms, ...a) => { if (ms === 60000) window.__tic60 = fn; return si(fn, ms, ...a); };
  const fibra = (el) => { const k = el && Object.keys(el).find((x) => x.startsWith('__reactFiber$')); return k ? el[k] : null; };
  const duena = (sel) => { let x = fibra(document.querySelector(sel)); while (x && typeof x.type !== 'function') x = x.return; return x; };
  window.__rinde = { lista: 0, vista: 0, avance: 0 };
  const gancho = window.__REACT_DEVTOOLS_GLOBAL_HOOK__; const antes = gancho.onCommitFiberRoot;
  gancho.onCommitFiberRoot = (id, raiz, ...a) => {
    antes?.call(gancho, id, raiz, ...a);
    try {
      const rindieron = new Set();
      const bajar = (f, p) => {
        if (f === p) return;
        if (typeof f.type === 'function' && p && (f.flags & 1)) { rindieron.add(f); if (f.alternate) rindieron.add(f.alternate); }
        if (!p || f.child !== p.child) for (let c = f.child; c; c = c.sibling) if (c.alternate) bajar(c, c.alternate);
      };
      if (raiz.current.alternate) bajar(raiz.current, raiz.current.alternate);
      for (const [n, sel] of [['lista', '.radio-eventos'], ['vista', '.radio-transmite'], ['avance', '.radio-avance']]) if (rindieron.has(duena(sel))) window.__rinde[n]++;
    } catch { /* sin vista todavía */ }
  };
  window.__toasts = [];
  new MutationObserver(() => {
    for (const n of document.querySelectorAll('.toast-text')) if (!n.dataset.visto) { n.dataset.visto = '1'; window.__toasts.push(n.textContent); }
  }).observe(document, { subtree: true, childList: true, characterData: true });
};

// Lo que muestra la vista del anfitrión, en una sola lectura.
const leer = (p) => p.evaluate(() => {
  const txt = (sel, r = document) => r.querySelector(sel)?.textContent ?? null;
  const cols = document.querySelector('.radio-transmite-cols');
  const pista = window.__player()?.currentTrack;
  const barra = document.querySelector('.radio-avance-barra');
  return {
    ancho: document.documentElement.scrollWidth, vw: window.innerWidth,
    anchoVista: Math.round(document.querySelector('.radio-transmite')?.getBoundingClientRect().width ?? 0),
    columnas: cols ? getComputedStyle(cols).gridTemplateColumns.split(' ').length : 0,
    pestanas: [...document.querySelectorAll('[role="tab"]')].map((b) => ({ texto: b.textContent, sel: b.getAttribute('aria-selected') })),
    paneles: [...document.querySelectorAll('[role="tabpanel"]')].length,
    verFila: txt('.radio-ver-fila'),
    codigo: txt('.radio-codigo'), bloques: [...document.querySelectorAll('.radio-codigo > span')].map((s) => s.textContent),
    tamCodigo: parseFloat(getComputedStyle(document.querySelector('.radio-codigo') ?? document.body).fontSize),
    cancion: txt('.radio-ahora-cancion'), artista: txt('.radio-ahora-artista'), pidio: txt('.radio-ahora-pidio'),
    portada: !!document.querySelector('.radio-ahora .radio-portada'), portadaImg: !!document.querySelector('.radio-ahora .radio-portada img'),
    avance: barra ? Number(barra.getAttribute('aria-valuenow')) : null,
    pista: pista ? { id: pista.id, qid: pista._qid, title: pista.title ?? null, artist: pista.artist ?? null, cover: !!pista.cover_path } : null,
    sonando: !!window.__player()?.isPlaying,
    oyentes: txt('.radio-oyentes'),
    personas: [...document.querySelectorAll('.radio-persona')].map((li) => {
      const b = li.querySelector('.radio-btn--persona');
      return { nombre: txt('.radio-persona-nombre', li), insignia: txt('.radio-insignia', li), boton: b ? b.textContent : null, nota: txt('.radio-persona-nota', li) };
    }),
    fila: [...document.querySelectorAll('.radio-cola-item')].map((li) => ({ titulo: txt('.radio-cola-titulo', li), pidio: txt('.radio-cola-pidio', li), quitar: li.querySelector('.radio-btn--cola')?.getAttribute('aria-label') ?? null })),
    luego: txt('.radio-cola-luego'), colaVacia: !!document.querySelector('.radio-cola-vacia'),
    eventos: [...document.querySelectorAll('.radio-eventos .radio-suceso')].map((x) => x.textContent),
    region: txt('.radio-evento'),
    // V6: «Lo que pasó» agrupado, la línea del teléfono y la región (que sigue montada, solo para el lector).
    sucesos: [...document.querySelectorAll('.radio-eventos li')].map((li) => {
      const c = li.querySelector('.radio-cuando'); const b = li.querySelector('.radio-veces');
      return { texto: li.querySelector('.radio-suceso')?.textContent ?? null, veces: b?.textContent ?? null, cuando: c?.textContent ?? null,
        derecha: c ? Math.round(li.getBoundingClientRect().right - c.getBoundingClientRect().right) : null,
        pildoraGris: b ? getComputedStyle(b).color === 'rgb(168, 168, 168)' : null };
    }),
    linea: (() => {
      const l = document.querySelector('.radio-linea'); if (!l) return null; const t = l.querySelector('.radio-linea-texto');
      return { texto: t.textContent, veces: l.querySelector('.radio-veces')?.textContent ?? null, alto: Math.round(l.getBoundingClientRect().height * 10) / 10,
        renglon: parseFloat(getComputedStyle(l).lineHeight), oculta: l.getAttribute('aria-hidden'), cortada: t.scrollWidth > t.clientWidth, puntos: getComputedStyle(t).textOverflow, r: Math.round(l.getBoundingClientRect().right) };
    })(),
    regionViva: (() => { const r = document.querySelector('.radio-evento'); if (!r) return null; const q = r.getBoundingClientRect();
      return { texto: r.textContent, rol: r.getAttribute('role'), w: Math.round(q.width), h: Math.round(q.height), display: getComputedStyle(r).display, oculta: r.closest('[aria-hidden="true"]') !== null }; })(),
    pregunta: txt('.radio-confirmar-pregunta'),
    foco: document.activeElement?.textContent?.trim().slice(0, 40) ?? null,
    focoRol: document.activeElement?.getAttribute('role') ?? null,
    chat: /chat|próximamente/i.test(document.querySelector('.radio-transmite')?.textContent ?? ''),
    terminarColor: (() => { const b = document.querySelector('.radio-terminar .radio-btn--terminar'); return b ? getComputedStyle(b).color : null; })(),
    // V2: ya no hay tarjeta del código; el neutro de referencia es «Pausar para todos».
    neutroColor: (() => { const b = document.querySelector('.radio-ahora-controles .radio-btn'); return b ? getComputedStyle(b).color : null; })(),
    // V2: el encabezado vivo.
    hero: (() => {
      const h = document.querySelector('.radio-hero'); if (!h) return null;
      const caja = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom) }; };
      const term = h.querySelector('.radio-terminar .radio-btn--terminar'); const cod = h.querySelector('.radio-codigo');
      return {
        caja: caja(h), titulo: h.querySelector('.radio-hero-titulo')?.textContent ?? null, vivo: h.querySelector('.radio-en-vivo')?.textContent ?? null,
        cuantos: h.querySelector('.radio-hero-cuantos')?.textContent ?? null,
        caras: [...h.querySelectorAll('.radio-hero-caras .radio-avatar')].map((a) => a.textContent),
        codigo: cod?.textContent ?? null, mono: cod ? /mono/i.test(getComputedStyle(cod).fontFamily) : false,
        lector: h.querySelector('.radio-solo-lector')?.textContent ?? null,
        terminar: term ? { texto: term.textContent.trim(), caja: caja(term) } : null, sub: caja(h.querySelector('.radio-hero-sub')),
        iconos: [...h.querySelectorAll('.radio-btn--icono')].map((b) => { const r = b.getBoundingClientRect(); return { nombre: b.getAttribute('aria-label'), texto: b.textContent.trim(), svg: !!b.querySelector('svg'), w: Math.round(r.width), alto: Math.round(r.height) }; }),
      };
    })(),
    tablist: (() => { const t = document.querySelector('[role="tablist"]'); return t ? Math.round(t.getBoundingClientRect().top) : null; })(),
    terminarEnPie: !!document.querySelector('.radio-transmite-cols .radio-terminar'),
    tarjetaCodigo: !!document.querySelector('.radio-card--codigo'),
    subtitulo: document.querySelector('.radio-subtitle')?.textContent ?? null,
    // V5: «Quién escucha» compacto.
    gente: (() => {
      const ul = document.querySelector('.radio-personas'); const s = ul?.closest('section'); if (!s) return null;
      const invisible = (c) => c === 'transparent' || /, 0\)$/.test(c);
      const color = (nombre) => { const d = document.createElement('i'); d.style.color = `var(${nombre})`; s.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; };
      const cajas = [...s.querySelectorAll('.radio-btn--persona')].map((b) => b.getBoundingClientRect());
      const tope = s.querySelector('.radio-tope');
      return {
        titulo: s.querySelector('h2')?.textContent ?? null, contadorEnTitulo: !!s.querySelector('h2 .radio-oyentes'),
        contadores: document.querySelectorAll('.radio-oyentes').length, altoLista: Math.round(ul.getBoundingClientRect().height),
        botones: [...s.querySelectorAll('.radio-btn--persona')].map((b) => { const r = b.getBoundingClientRect(); const e = getComputedStyle(b);
          const g = document.createRange(); g.selectNodeContents(b);
          return { texto: b.textContent, label: b.getAttribute('aria-label'), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right),
            sinCaja: invisible(e.backgroundColor) && invisible(e.borderTopColor), lineas: new Set([...g.getClientRects()].map((q) => Math.round(q.top))).size }; }),
        sePisan: cajas.some((a, i) => cajas.some((b, j) => j > i && a.left < b.right - .5 && b.left < a.right - .5 && a.top < b.bottom - .5 && b.top < a.bottom - .5)),
        insigniasLila: [...s.querySelectorAll('.radio-insignia')].every((i) => getComputedStyle(i).color === color('--accent')),
        tope: tope?.textContent ?? null, topeGris: tope ? getComputedStyle(tope).color === color('--text-muted') : null,
      };
    })(),
    focoNombre: document.activeElement?.getAttribute('aria-label') ?? null,
    ahora: (() => {
      const s = document.querySelector('.radio-ahora'); if (!s) return null;
      const por = s.querySelector('.radio-portada'); const tit = s.querySelector('.radio-ahora-cancion');
      const lineas = (b) => { const tops = new Set(); for (const n of b.childNodes) { if (n.nodeType !== 3 || !n.textContent.trim()) continue;
        const r = document.createRange(); r.selectNodeContents(n); for (const q of r.getClientRects()) tops.add(Math.round(q.top)); } return tops.size; };
      const panel = s.closest('.radio-panel');
      return {
        portada: por ? Math.round(por.getBoundingClientRect().width) : 0, portadaAlto: por ? Math.round(por.getBoundingClientRect().height) : 0,
        titulo: tit ? parseFloat(getComputedStyle(tit).fontSize) : 0,
        primero: panel ? panel.firstElementChild === s : null,
        pidioPildora: (() => { const x = s.querySelector('.radio-ahora-pidio'); return x ? parseFloat(getComputedStyle(x).borderRadius) >= 99 : null; })(),
        controles: [...s.querySelectorAll('.radio-ahora-controles .radio-btn')].map((b) => ({ texto: b.textContent.trim(), alto: Math.round(b.getBoundingClientRect().height),
          desborda: b.scrollWidth > b.clientWidth + 1, lineas: lineas(b), icono: (() => { const i = b.querySelector('.radio-icono'); return !!i && getComputedStyle(i).display !== 'none'; })() })),
      };
    })(),
    upNext: (() => { const v = window.__player(); if (!v) return []; const i = v.queueIndex; return v.queue.filter((t, k) => k > i && v.upNext.has(t._qid)).map((t) => t.title ?? 'Sin título'); })(),
  };
});
const fotos = { hechas: [], fallas: [] };
const foto = async (p, nombre, anchos = [1440, 390]) => {
  if (!CAPTURAS) return;
  const { mkdirSync } = await import('node:fs'); const { join } = await import('node:path');
  mkdirSync(CAPTURAS, { recursive: true });
  const antes = p.viewportSize();
  for (const w of anchos) {
    try {
      // El scroll vive en .main-content (no en la página): a 390 se alarga la ventana a lo que mide el contenido para que
      // la captura lo muestre entero. Los toasts se esconden SOLO durante la foto (taparían los botones).
      await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 }); await sleep(500);
      if (w === 390) {
        const alto = await p.evaluate(() => { const m = document.querySelector('.main-content'); return m ? m.scrollHeight - m.clientHeight : 0; });
        if (alto > 0) { await p.setViewportSize({ width: w, height: 844 + alto }); await sleep(400); }
      }
      const estilo = await p.addStyleTag({ content: '.toast-layer { visibility: hidden !important; }' });
      const f = join(CAPTURAS, `${nombre}-${w}.png`); await p.screenshot({ path: f, fullPage: true }); fotos.hechas.push(f);
      await estilo.evaluate((n) => n.remove());
    } catch (e) { fotos.fallas.push(`${nombre}-${w}: ${String(e.message).split('\n')[0]}`); }
  }
  await p.setViewportSize(antes); await sleep(400);
};

const { ctx, p, errores } = await abrir({ falso, init: INIT_VA });
await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(BASE).origin });
try {
  await sonar(p);
  await irA(p, 'Radio');
  F.host = await p.evaluate(() => window.__sesion()?.user?.id ?? null);
  const inicio = await iniciar(p);
  if (!inicio.v) throw new Error('no abrió la cara del anfitrión');
  await sleep(1200);

  // ── 1440 sin oyentes ──
  let v = await leer(p);
  const ahora1440 = v.ahora;
  ok('VA_1440_dos_columnas_que_usan_el_ancho', v.columnas === 2 && v.anchoVista > 900 && v.pestanas.length === 0 && v.paneles === 0 && v.verFila === null && v.ancho <= v.vw,
    { columnas: v.columnas, anchoVista: v.anchoVista, pestanas: v.pestanas.length, verFila: v.verFila, ancho: v.ancho, vw: v.vw });

  await p.getByRole('button', { name: 'Copiar código' }).click(); await sleep(300);
  const portaCodigo = await p.evaluate(() => navigator.clipboard.readText());
  await p.getByRole('button', { name: 'Copiar enlace' }).click(); await sleep(300);
  const portaEnlace = await p.evaluate(() => navigator.clipboard.readText());
  const toasts = await p.evaluate(() => window.__toasts.slice());
  const iconosOk = (h) => !!h && h.iconos.map((b) => b.nombre).join('|') === 'Copiar código|Copiar enlace' && h.iconos.every((b) => b.svg && b.texto === '');
  ok('VA_codigo_grande_y_copiar', !!v.hero && v.hero.codigo === CODIGO && v.codigo === CODIGO && v.bloques.join('|') === 'K7M|2QX'
    && v.tamCodigo >= 17 && v.tamCodigo <= 20 && v.hero.mono && v.hero.lector === 'Código K 7 M 2 Q X' && !v.tarjetaCodigo
    && iconosOk(v.hero) && v.focoNombre === 'Copiar código' && portaCodigo === CODIGO
    && portaEnlace === `${new URL(BASE).origin}/radio/${CODIGO}` && toasts.includes('Código copiado') && toasts.includes('Enlace copiado'),
    { codigo: v.hero?.codigo ?? null, bloques: v.bloques, tam: v.tamCodigo, mono: v.hero?.mono ?? null, lector: v.hero?.lector ?? null,
      tarjeta: v.tarjetaCodigo, iconos: v.hero?.iconos ?? null, focoAlCrear: v.focoNombre, portaCodigo, portaEnlace, toasts });
  // Terminar arriba a la derecha: su borde derecho cerca del del encabezado y por encima de la línea de abajo.
  const hT = v.hero?.terminar;
  ok('VA_terminar_en_el_encabezado', !!hT && hT.texto === 'Terminar radio' && hT.caja.r >= v.hero.caja.r - 40 && hT.caja.b <= v.hero.sub.y + 2
    && !v.terminarEnPie && v.hero.titulo?.startsWith('Tu radio') && v.hero.vivo === 'En vivo' && v.hero.cuantos === 'Nadie escuchando todavía'
    && v.subtitulo === null,
    { terminar: hT ?? null, hero: v.hero?.caja ?? null, sub: v.hero?.sub ?? null, enElPie: v.terminarEnPie, titulo: v.hero?.titulo ?? null,
      vivo: v.hero?.vivo ?? null, cuantos: v.hero?.cuantos ?? null, subtitulo: v.subtitulo });

  const a0 = v.avance; await sleep(1600); const v1 = await leer(p);
  ok('VA_suena_ahora', !!v.pista && v.cancion === (v.pista.title ?? 'Sin título') && (v.pista.artist ? v.artista === v.pista.artist : true) && v.portada
    && (v.pista.cover ? v.portadaImg : true) && v.pidio === null && v1.avance > a0,
    { cancion: v.cancion, artista: v.artista, pista: v.pista, portadaImg: v.portadaImg, avance: [a0, v1.avance], pidio: v.pidio });
  ok('VA_sin_oyentes_no_te_cuenta', v.oyentes === 'Nadie escuchando todavía' && v.personas.length === 0, { oyentes: v.oyentes, personas: v.personas });
  await foto(p, '1-sin-oyentes');

  // Pausar / reanudar para todos: el reproductor y lo que se publica
  const nPut = F.log.length;
  await p.getByRole('button', { name: 'Pausar para todos' }).click();
  const pausa = await esperar(async () => { const x = await leer(p); return !x.sonando && F.log.slice(nPut).some((r) => r.m === 'PUT' && r.body?.playing === false) ? x : null; }, 5000, 100);
  const textoPausado = pausa.v ? await p.locator('.radio-ahora-controles .radio-btn').first().textContent() : null;
  await p.getByRole('button', { name: 'Reanudar para todos' }).click();
  const sigue = await esperar(async () => ((await leer(p)).sonando ? true : null), 5000, 100);
  ok('VA_pausar_y_reanudar_para_todos', !!pausa.v && textoPausado === 'Reanudar para todos' && !!sigue.v, { pausado: !!pausa.v, texto: textoPausado, reanudo: !!sigue.v });

  const antesSig = (await leer(p)).pista;
  const esperadaSig = await p.evaluate(() => { const v = window.__player(); return v.queue[v.queueIndex + 1]?.id ?? null; });
  await p.locator('.radio-ahora-controles').getByRole('button', { name: 'Siguiente' }).click();
  const sig = await esperar(async () => { const x = await leer(p); return x.pista?.id === esperadaSig && x.cancion === (x.pista.title ?? 'Sin título') ? x : null; }, 5000, 100);
  ok('VA_siguiente', !!sig.v && antesSig?.qid !== sig.v?.pista?.qid, { antes: antesSig?.id, esperada: esperadaSig, despues: sig.v?.pista?.id ?? null });

  // ── Con oyentes ──
  F.oyentes = [9002, 9003, 9005];
  const con = await esperar(async () => { const x = await leer(p); return x.personas.length === 3 ? x : null; }, 8000, 100);
  v = con.v ?? await leer(p);
  ok('VA_con_oyentes_sin_contarte', !!con.v && v.oyentes === '3 oyentes' && !v.personas.some((x) => x.nombre === 'Tú') && v.personas.every((x) => x.boton === 'Hacer moderador'),
    { oyentes: v.oyentes, personas: v.personas });

  await p.getByRole('button', { name: 'Hacer moderador a Beto' }).click();
  const beto = await esperar(async () => { const x = (await leer(p)).personas.find((y) => y.nombre === 'Beto'); return x?.insignia === 'Modera' ? x : null; }, 5000, 100);
  await p.getByRole('button', { name: 'Quitar a Beto de moderar' }).click();
  const betoFuera = await esperar(async () => { const x = (await leer(p)).personas.find((y) => y.nombre === 'Beto'); return x && x.insignia === null && x.boton === 'Hacer moderador' ? x : null; }, 5000, 100);
  await p.getByRole('button', { name: 'Hacer moderador a Sonia' }).click();
  const sonia = await esperar(async () => { const x = (await leer(p)).personas.find((y) => y.nombre === 'Sonia'); return x?.insignia === 'Modera' ? x : null; }, 5000, 100);
  ok('VA_hacer_moderador_y_quitar_rol', beto.v?.boton === 'Quitar rol' && !!betoFuera.v && sonia.v?.boton === 'Quitar rol', { beto: beto.v, betoFuera: betoFuera.v, sonia: sonia.v });

  await p.getByRole('button', { name: 'Hacer moderador a Dani' }).click();
  const dani = await esperar(async () => { const x = (await leer(p)).personas.find((y) => y.nombre === 'Dani'); return x?.nota ? x : null; }, 5000, 100);
  ok('VA_solo_escucha', dani.v?.nota === 'Solo escucha: desde la app todavía no se puede moderar.' && dani.v.boton === null, { dani: dani.v });
  await p.mouse.move(5, 5); await sleep(400);   // sin el ratón encima: el hover pinta el fondo
  const g1440 = { ...(await leer(p)).gente, cuantos: (await leer(p)).hero?.cuantos };
  await foto(p, '2-con-oyentes-y-moderador');

  // ── m2 (Modo DJ): oyentes y avance no redibujan el Layout; la vista de la radio sí. La fase, al terminar (abajo). ──
  await p.evaluate(() => { window.__renders = { layout: 0, vista: 0 }; window.__contar = true; });
  const m2Avance0 = (await leer(p)).avance;
  const m2Pasos = [];
  for (const lista of [[9002, 9003, 9005, 9006], [9002, 9003, 9005, 9006, 9007, 9008], [9002, 9003, 9005]]) {
    F.oyentes = lista;
    const x = await esperar(async () => { const y = await leer(p); return y.oyentes === `${lista.length} oyentes` ? y : null; }, 8000, 100);
    m2Pasos.push(x.v?.oyentes ?? null);
  }
  const m2Avance1 = (await leer(p)).avance;
  // El contador de la vista NO cuenta al instante: lee la fibra de <main> que guarda el DOM, y desde m2 (Layout ya no se
  // redibuja) ésa puede ser la alterna vieja, así que un render de la vista se ve recién en un commit posterior (de ahí el
  // 2 en vez de 3, a veces). El control positivo espera, con tope, a que llegue a 3; Layout se lee DESPUÉS de esa espera,
  // así que un render suyo contado tarde también entra (lo que protege no se afloja).
  const m2Espera = await esperar(() => p.evaluate(() => window.__renders.vista >= 3), 4000, 100);
  const m2Oyentes = await p.evaluate(() => { window.__contar = false; return { ...window.__renders }; });

  // ── La fila: una petición de Sonia (orden REAL del motor, como el servidor) y una tuya (el menú local) ──
  const cola = await p.evaluate(() => { const v = window.__player(); return { idx: v.queueIndex, q: v.queue.map(({ _qid, ...t }) => t) }; });
  // Dos canciones DISTINTAS de la que suena (por id): la que pide Sonia y la tuya. De las últimas, que no sean la siguiente.
  const actual = cola.q[cola.idx]?.id;
  const otras = [...new Map(cola.q.filter((t) => t.id !== actual).map((t) => [t.id, t])).values()];
  if (otras.length < 2) throw new Error(`el álbum de prueba tiene ${otras.length + 1} canciones distintas (hacen falta 3)`);
  const X = otras[otras.length - 1];   // la que pide Sonia
  const Y = otras[otras.length - 2];   // la tuya
  const o = { id: ++F.ordId, type: 'a-continuacion', trackId: X.id, seqBase: 1, trackBase: null, by: 9002, title: X.title ?? null };
  F.ordenes.push(o);
  evento('a-continuacion', 9002, 'Sonia', { trackId: X.id, title: X.title ?? null });
  const llegó = await esperar(async () => ((await leer(p)).fila.length === 1 ? true : null), 8000, 100);
  await p.evaluate((t) => window.__player().playAfterCurrent([t]), Y);
  const dos = await esperar(async () => { const x = await leer(p); return x.fila.length === 2 ? x : null; }, 4000, 100);
  v = dos.v ?? await leer(p);
  const tY = Y.title ?? 'Sin título', tX = X.title ?? 'Sin título';
  const pidioDe = (t) => v.fila.find((x) => x.titulo === t)?.pidio ?? null;
  ok('VA_fila_en_orden_con_quien_la_pidio', !!llegó.v && !!dos.v && JSON.stringify(v.fila.map((x) => x.titulo)) === JSON.stringify(v.upNext)
    && pidioDe(tX) === 'La pidió Sonia' && pidioDe(tY) === 'La pusiste tú' && v.luego === 'Luego, tu música.' && !v.colaVacia,
    { fila: v.fila, upNext: v.upNext, luego: v.luego });
  await foto(p, '3-con-fila');

  await p.getByRole('button', { name: `Quitar «${tY}» de la fila` }).click();
  const quitada = await esperar(async () => { const x = await leer(p); return x.fila.length === 1 ? x : null; }, 4000, 100);
  const enCola = await p.evaluate((id) => { const v = window.__player(); const i = v.queueIndex; return v.queue.some((t, k) => k > i && t.id === id && v.upNext.has(t._qid)); }, Y.id);
  ok('VA_quitar_de_la_fila', !!quitada.v && quitada.v.fila[0]?.titulo === tX && !enCola, { fila: quitada.v?.fila ?? null, sigueMarcada: enCola });

  await p.locator('.radio-ahora-controles').getByRole('button', { name: 'Siguiente' }).click();
  const pedida = await esperar(async () => { const x = await leer(p); return x.pista?.id === X.id ? x : null; }, 6000, 100);
  ok('VA_suena_ahora_la_pidio', pedida.v?.pidio === 'La pidió Sonia' && pedida.v.fila.length === 0 && pedida.v.colaVacia && pedida.v.luego === 'Luego, tu música.',
    { pista: pedida.v?.pista ?? null, pidio: pedida.v?.pidio ?? null, fila: pedida.v?.fila ?? null });

  v = await leer(p);
  ok('VA_lo_que_paso', v.eventos[0] === `Sonia pidió «${tX}»` && v.eventos.includes('Tú nombraste a Sonia para moderar')
    && v.eventos.includes('Tú le quitaste el control a Beto') && v.eventos.length <= 8, { eventos: v.eventos });

  // V6: 5 × siguiente de Beto hace 3 min, y antes una pausa suya y un siguiente suelto (A B A: no se juntan).
  evento('siguiente', 9003, 'Beto', { at: Date.now() - 400_000 }); evento('pausa', 9003, 'Beto', { at: Date.now() - 300_000 });
  for (let i = 0; i < 5; i++) evento('siguiente', 9003, 'Beto', { at: Date.now() - 190_000 + i });
  const agr = await esperar(async () => { const x = await leer(p); return x.sucesos[0]?.veces === '5 veces' ? x : null; }, 8000, 100);
  const S6 = agr.v?.sucesos ?? (await leer(p)).sucesos;
  // El reloj: uno de 60 s. En pausa (sin el avance corriendo), su latido rinde la lista y nada más.
  await p.getByRole('button', { name: 'Pausar para todos' }).click(); await sleep(600);
  evento('reanudar', 9003, 'Beto', { at: Date.now() - 55_000 });
  const nuevo = await esperar(async () => { const x = await leer(p); return x.sucesos[0]?.texto === 'Beto reanudó' ? x : null; }, 8000, 50);
  const cuandoAntes = nuevo.v?.sucesos[0]?.cuando ?? null;
  await sleep(6000);
  const latido = await p.evaluate(async () => {
    const relojes = [...window.__intervalos.values()].filter((m) => m === 60000).length;
    window.__rinde = { lista: 0, vista: 0, avance: 0 }; window.__tic60(); await new Promise((r) => setTimeout(r, 60));
    return { relojes, ...window.__rinde, cuando: document.querySelector('.radio-cuando')?.textContent ?? null };
  });
  // Control del contador: al reanudar, la vista SÍ se re-renderiza y se cuenta.
  await p.evaluate(() => { window.__rinde = { lista: 0, vista: 0, avance: 0 }; });
  await p.getByRole('button', { name: 'Reanudar para todos' }).click();
  await esperar(async () => ((await leer(p)).sonando ? true : null), 5000, 100);
  const control = await p.evaluate(() => ({ ...window.__rinde }));
  ok('VA_lo_que_paso_agrupado', S6[0]?.texto === 'Beto pasó a la siguiente canción' && S6[0].veces === '5 veces' && S6[0].cuando === 'hace 3 min' && S6[0].pildoraGris
    && S6[1]?.texto === 'Beto pausó' && S6[1].veces === null && S6[1].cuando === 'hace 5 min' && S6[2]?.texto === 'Beto pasó a la siguiente canción' && S6[2].veces === null && S6[2].cuando === 'hace 6 min'
    && S6.length <= 8 && S6.every((x) => x.derecha != null && x.derecha >= 0 && x.derecha <= 1) && cuandoAntes === 'ahora' && latido.relojes === 1
    && latido.lista === 1 && latido.vista === 0 && latido.avance === 0 && latido.cuando === 'hace 1 min'
    && control.vista >= 1, { sucesos: S6, cuandoAntes, latido, control });

  // ── Terminar: la confirmación ──
  await p.getByRole('button', { name: 'Terminar radio' }).click(); await sleep(300);
  const conf = await leer(p);
  await foto(p, '4-confirmar-terminar');
  await p.getByRole('button', { name: 'No', exact: true }).click(); await sleep(300);
  const tras = await leer(p);
  ok('VA_terminar_dice_a_cuantas_y_es_neutro', conf.pregunta === '¿Terminar la radio? Se les cierra a 3 personas.' && conf.foco === 'No' && tras.pregunta === null
    && tras.foco === 'Terminar radio' && !!tras.terminarColor && tras.terminarColor === tras.neutroColor,
    { pregunta: conf.pregunta, foco: conf.foco, focoTras: tras.foco, color: tras.terminarColor, neutro: tras.neutroColor });
  ok('VA_sin_chat', !v.chat && !conf.chat, { chat: v.chat });

  // ── 390 px ──
  await p.setViewportSize({ width: 390, height: 844 }); await sleep(700);
  F.ordenes.push({ id: ++F.ordId, type: 'a-continuacion', trackId: Y.id, seqBase: 1, trackBase: null, by: 9002, title: Y.title ?? null });
  evento('a-continuacion', 9002, 'Sonia', { trackId: Y.id, title: Y.title ?? null });
  const conFila = await esperar(async () => { const x = await leer(p); return x.verFila === 'Siguen 1 · ver fila' ? x : null; }, 8000, 100);
  v = conFila.v ?? await leer(p);
  ok('VA_390_pestanas_y_ver_fila', v.pestanas.map((x) => x.texto.split(' · ')[0]).join('|') === 'Radio|Fila|Gente' && v.pestanas[0].sel === 'true' && v.paneles === 1
    && v.personas.length === 0 && v.luego === null && v.cancion != null && !!conFila.v && v.ancho <= 390 && !v.chat,
    { pestanas: v.pestanas, paneles: v.paneles, verFila: v.verFila, personas: v.personas.length, ancho: v.ancho });
  await foto(p, '5-telefono-pestana-radio', [390]);
  // V3: «Suena ahora» grande (1440 y 390) y los botones en una línea; también con «Reanudar para todos», el más largo.
  const ahora390 = v.ahora;
  await p.getByRole('button', { name: 'Pausar para todos' }).click();
  const enPausa = await esperar(async () => { const x = await leer(p); return x.ahora?.controles[0]?.texto === 'Reanudar para todos' ? x : null; }, 5000, 100);
  await p.getByRole('button', { name: 'Reanudar para todos' }).click();
  await esperar(async () => ((await leer(p)).sonando ? true : null), 5000, 100);
  ok('VA_suena_ahora_grande', !!ahora1440 && ahora1440.portada >= 210 && ahora1440.portadaAlto >= 210 && ahora1440.titulo >= 26
    && !!ahora390 && ahora390.portada >= 230 && ahora390.portadaAlto >= 230 && ahora390.titulo >= 22 && ahora390.primero === true,
    { a1440: ahora1440 && { portada: ahora1440.portada, titulo: ahora1440.titulo }, a390: ahora390 && { portada: ahora390.portada, titulo: ahora390.titulo, primero: ahora390.primero } });
  const enUna = (c) => Array.isArray(c) && c.length === 2 && c.every((b) => b.lineas === 1 && !b.desborda && b.alto >= 44);
  const cP = enPausa.v?.ahora?.controles ?? null;
  ok('VA_390_botones_en_una_linea', enUna(ahora390?.controles) && ahora390.controles.map((b) => b.texto).join('|') === 'Pausar para todos|Siguiente'
    && enUna(cP) && cP[0].texto === 'Reanudar para todos',
    { sonando: ahora390?.controles ?? null, enPausa: cP });

  await p.locator('.radio-ver-fila').click(); await sleep(400);
  const enFila = await leer(p);
  await foto(p, '6-telefono-pestana-fila', [390]);
  await p.keyboard.press('ArrowRight'); await sleep(400);
  const enGente = await leer(p);
  await foto(p, '7-telefono-pestana-gente', [390]);
  await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); await sleep(400);
  const enRadio = await leer(p);
  ok('VA_390_ver_fila_y_teclado', enFila.pestanas[1]?.sel === 'true' && enFila.focoRol === 'tab' && enFila.foco?.startsWith('Fila') && enFila.fila.length === 1 && enFila.fila[0].pidio === 'La pidió Sonia'
    && enFila.cancion === null && enFila.personas.length === 0
    && enGente.pestanas[2]?.sel === 'true' && enGente.personas.length === 3 && enGente.eventos.length > 0 && enGente.fila.length === 0 && enGente.cancion === null
    && enRadio.pestanas[0]?.sel === 'true' && enRadio.cancion != null
    && [enFila, enGente, enRadio].every((x) => x.ancho <= 390 && x.paneles === 1),
    { fila: { pest: enFila.pestanas, foco: enFila.foco, rol: enFila.focoRol, fila: enFila.fila }, gente: { pest: enGente.pestanas, personas: enGente.personas.length, eventos: enGente.eventos.length },
      radio: enRadio.pestanas, anchos: [enFila.ancho, enGente.ancho, enRadio.ancho] });

  // V2: el encabezado arriba de las pestañas (se ve en las tres) y las caras: hasta 5 y «+N».
  F.oyentes = [9002, 9003, 9005, 9006, 9007, 9008, 9009];
  const siete = await esperar(async () => { const x = await leer(p); return x.hero?.cuantos === '7 escuchando' ? x : null; }, 8000, 100);
  const h7 = siete.v?.hero ?? null;
  await foto(p, '8-telefono-encabezado-con-7', [390]);
  const hR = v.hero;
  ok('VA_390_encabezado_arriba_de_las_pestanas', !!hR && v.tablist != null && hR.caja.b <= v.tablist && hR.caja.r <= 390 && !!hR.terminar
    && hR.terminar.caja.r <= hR.caja.r && hR.terminar.caja.r >= hR.caja.r - 30 && hR.terminar.caja.b <= hR.sub.y + 2 && hR.iconos.length === 2 && hR.iconos.every((b) => b.alto >= 44 && b.w >= 44) && iconosOk(hR)
    && v.tamCodigo >= 17 && v.tamCodigo <= 20 && !v.terminarEnPie && hR.cuantos === '3 escuchando' && hR.caras.length === 3
    && !!enFila.hero && !!enGente.hero && enFila.hero.caja.b <= enFila.tablist && [v, enFila, enGente].every((x) => x.ancho <= 390)
    && !!h7 && h7.caras.length === 6 && h7.caras.slice(0, 5).every((c) => c && !c.startsWith('+')) && h7.caras[5] === '+2',
    { hero: hR?.caja ?? null, pestanas: v.tablist, terminar: hR?.terminar ?? null, iconos: hR?.iconos ?? null, tam: v.tamCodigo,
      cuantos: hR?.cuantos ?? null, caras3: hR?.caras ?? null, enFila: !!enFila.hero, enGente: !!enGente.hero,
      anchos: [v.ancho, enFila.ancho, enGente.ancho], con7: h7 ? { cuantos: h7.cuantos, caras: h7.caras } : null });

  // V5: «Quién escucha» compacto, a 1440 y 390 (3 oyentes, Sonia modera, Dani solo escucha), y el tope con 3 moderando.
  const g390 = { ...enGente.gente, cuantos: enGente.hero?.cuantos };
  F.mods = [9002, 9003, 9006];
  await p.getByRole('tab', { name: /^Gente/ }).click();
  const conTope = await esperar(async () => { const x = await leer(p); return x.gente?.tope ? x : null; }, 8000, 100);
  const gT = conTope.v?.gente ?? null;
  const compacto = (g) => !!g && g.titulo === 'Quién escucha · 3 oyentes' && g.contadorEnTitulo && g.contadores === 1 && g.cuantos === '3 escuchando'
    && g.botones.map((b) => b.label).join('|') === 'Quitar a Sonia de moderar|Hacer moderador a Beto' && g.botones.map((b) => b.texto).join('|') === 'Quitar rol|Hacer moderador'
    && g.botones.every((b) => b.sinCaja && b.w >= 44 && b.h >= 44 && b.lineas === 1) && !g.sePisan && g.insigniasLila && g.tope === null;
  ok('VA_quien_escucha_compacto', compacto(g1440) && compacto(g390) && g390.botones.every((b) => b.r <= 390)
    && !!gT && gT.titulo === 'Quién escucha · 7 oyentes' && gT.tope === 'Ya hay 3 personas moderando. Quita a alguien primero.' && gT.topeGris
    && gT.botones.length === 3 && gT.botones.every((b) => b.texto === 'Quitar rol' && b.sinCaja && b.h >= 44 && b.w >= 44) && !gT.sePisan && conTope.v.ancho <= 390,
    { a1440: g1440, a390: g390, conTope: gT });

  // V6: 8 eventos (3 peticiones y 5 × siguiente) y la línea del teléfono; después, un título que no cabe.
  for (const [id, n] of [[9002, 'Sonia'], [9003, 'Beto'], [9006, 'Eva']]) evento('a-continuacion', id, n, { trackId: X.id, title: 'Una canción' });
  for (let i = 0; i < 5; i++) evento('siguiente', 9007, 'Kister');
  const cL = await esperar(async () => { const x = await leer(p); return x.linea?.veces === '5 veces' ? x : null; }, 8000, 100);
  await foto(p, '9-telefono-una-linea', [390]);
  evento('a-continuacion', 9002, 'Sonia', { trackId: X.id, title: 'Un título larguísimo que de ninguna manera entra en una sola línea de un teléfono' });
  const cT = await esperar(async () => { const x = await leer(p); return x.linea?.texto.startsWith('Sonia pidió') ? x : null; }, 8000, 100);
  const unRenglon = (l) => !!l && l.alto <= l.renglon + 1 && l.oculta === 'true' && l.r <= 390;
  const lector = (r) => !!r && r.rol === 'status' && r.w <= 1 && r.h <= 1 && r.display !== 'none' && !r.oculta;
  ok('VA_390_una_linea_de_avisos', unRenglon(cL.v?.linea) && cL.v.linea.texto === 'Kister pasó a la siguiente canción' && lector(cL.v.regionViva) && cL.v.regionViva.texto === 'Kister pasó a la siguiente canción'
    && unRenglon(cT.v?.linea) && cT.v.linea.cortada && cT.v.linea.puntos === 'ellipsis' && cT.v.linea.veces === null && cT.v.regionViva.texto === cT.v.linea.texto && cT.v.ancho <= 390,
    { conOcho: cL.v && { linea: cL.v.linea, region: cL.v.regionViva }, largo: cT.v && { linea: cT.v.linea, region: cT.v.regionViva, ancho: cT.v.ancho } });

  // terminarUI paso por paso: el contador de m2 arranca en «Sí, terminar», así lo único que cambia es la fase.
  await p.getByRole('button', { name: 'Terminar radio' }).click(); await sleep(250);
  await p.evaluate(() => { window.__renders = { layout: 0, vista: 0 }; window.__contar = true; });
  await p.getByRole('button', { name: 'Sí, terminar' }).click();
  const fin = await esperar(async () => !(await vista(p)).anfitrion, 5000);
  const del = F.log.some((r) => r.m === 'DELETE');
  const sinRadio = await esperar(async () => ((await p.locator('.radio-inicio').count()) === 1 ? true : null), 4000, 100);
  const m2Fase = await p.evaluate(() => { window.__contar = false; return { ...window.__renders }; });
  ok('VA_390_terminar', !!fin.v && del && !!sinRadio.v && !(await vista(p)).anfitrion, { cerro: !!fin.v, delete: del, inicio: !!sinRadio.v });
  ok('VA_layout_no_se_redibuja_con_la_radio', m2Pasos.join('|') === '4 oyentes|6 oyentes|3 oyentes' && m2Oyentes.layout === 0 && m2Oyentes.vista >= 3
    && m2Avance1 > m2Avance0 && !!fin.v && m2Fase.layout >= 1,
    { pasos: m2Pasos, oyentes: m2Oyentes, esperaVistaMs: m2Espera.ms, avance: [m2Avance0, m2Avance1], fase: m2Fase });
} catch (e) {
  ok('VA_excepcion', false, { error: String(e?.message ?? e).split('\n')[0].slice(0, 300) });
}
ok('VA_sin_errores_de_pagina', errores.length === 0, { errores });
await ctx.close();

const fails = Object.entries(R).filter(([, x]) => (typeof x === 'object' ? !x.ok : !x));
console.log(JSON.stringify(R, null, 1));
if (CAPTURAS) console.log('[radio-vista-anfitrion-func] capturas:', JSON.stringify({ hechas: fotos.hechas.length, fallas: fotos.fallas }));
if (process.env.VISTA_DUMP) (await import('node:fs')).writeFileSync(process.env.VISTA_DUMP, JSON.stringify({ R, segundos: Math.round((Date.now() - T0) / 1000), fotos }, null, 1));
console.log(`\n[radio-vista-anfitrion-func] ${Math.round((Date.now() - T0) / 1000)} s`);
console.log(`\nradio-vista-anfitrion-func: ${Object.keys(R).length - fails.length}/${Object.keys(R).length}`);
await browser.close();
process.exit(fails.length ? 1 : 0);
