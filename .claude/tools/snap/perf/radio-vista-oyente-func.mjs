// radio-vista-oyente-func.mjs — la vista de quien ESCUCHA y de quien MODERA (1.46.0, R3: RadioOyente.jsx) y el chip
// de la radio en la barra (RadioChip.jsx), contra el BUILD DE PRODUCCIÓN (preview :4173) y el backend REAL del runner
// (:3100). El montaje es el de radio-oyente-comun.mjs (la cuenta del oyente y su SALA FALSA FK…): quién escucha, quién
// modera y los eventos los pone la prueba. Para «Tu radio» (el chip de quien transmite) se abre una radio REAL de la
// cuenta del oyente, una sola, y se termina desde la vista.
//
// Casos (1440 px salvo los VO_390_*):
//   VO_1440_cabecera_y_dos_columnas   «La radio de Anfitriona», «En vivo», «3 escuchando, contigo» (te cuenta: antes
//        «1 oyente» eras tú) y «Salir de la radio»; dos columnas más anchas que los 640 px de antes, sin scroll horizontal.
//   VO_suena_ahora_con_portada_y_la_pidio   portada, título y artista de lo que suena, «La pidió Sonia» (por su evento),
//        el avance que corre y «Pausar para mí»; sin botones de quien modera.
//   VO_despues_suena                  la siguiente que publica la radio (nextTrackId), con su artista.
//   VO_quien_escucha_con_tu_marcado   Anfitriona (Transmite), Sonia (Modera), Beto y «Tú» al final.
//   VO_lo_que_paso                    el evento, en «Lo que pasó».
//   VO_sin_tarjetas_apagadas_ni_fila_ni_chat   sin «Tu radio» ni «Iniciar radio» mientras escuchas; sin fila ni chat.
//   VO_pausar_para_mi_y_volver_al_vivo   te silencia a ti («En pausa para ti…», el botón dice «Volver al vivo») y vuelve.
//   VO_chip_oyente_en_la_barra_abre_radio   «Radio de Anfitriona» en la barra (R4: el texto corto; el largo lo cubre
//        radio-unirse-func); desde Álbumes, tocarlo abre /radio.
//   VO_390_pestanas_radio_y_gente     pestañas Radio / Gente (sin Fila ni Chat), una a la vez, teclado ← →, sin scroll.
//   VO_suena_ahora_grande             (1.46.1, V3) portada de ≥210 px y título de ≥26 px a 1440; a 390, portada de ≥230 px,
//        título de ≥22 px, «Suena ahora» lo primero de la pestaña Radio, «La pidió Sonia» como píldora y los botones en
//        una línea.
//   VO_390_aviso_en_cualquier_pestana   (FIX-146) en la pestaña Gente, «En pausa para ti…» se ve y está en su región viva.
//   VO_390_chip_en_la_barra_pequena_sin_tapar   el chip va en la barra pequeña, dentro de ella y sin pisar sus botones.
//   VO_moderador_siguiente_manda_la_orden   quien modera: «Modera» en la cabecera y en «Tú», «Siguiente» (nombre
//        «Siguiente canción de la radio») y «Pausar la radio»; «Siguiente» manda la orden 'siguiente'.
//   VO_chip_anfitrion_tu_radio        con tu radio abierta: «Tu radio» en la barra (1440 y 390) y tocarlo abre /radio.
//   VO_sin_unirse_mientras_escuchas   (1.46.1, V1) sin la tarjeta «Unirse con código» ni su campo: escuchando a
//        1440 y a 390, y moderando.
//   VO_390_gente_y_cabecera_cuentan_lo_mismo_con_1   (1.46.1, V1) solo tú: «Solo tú escuchando» y «Gente · 1».
//   VO_390_gente_y_cabecera_cuentan_lo_mismo_con_6   con 6: «6 escuchando, contigo» y «Gente · 6» (antes · 7: sumaba
//        a quien transmite). Los dos cuentan sin quien transmite, como «N oyentes» en su vista.
//   VO_cabecera_en_una_fila           (1.46.1, V4) escuchando y moderando, a 1440 y a 390: «Salir» en la MISMA fila que
//        «La radio de …» (a su derecha y dentro de la cabecera), de ≥44 px, con ícono, que dice «Salir» y se llama
//        «Salir de la radio»; a 390 sin scroll horizontal y con «Modera» en la cabecera de quien modera.
//   VO_moderador_grupo_para_todos     (V4) quien modera: el grupo «Para todos» (role=group con ese rótulo) dentro de los
//        controles, con «Siguiente» y «Pausar la radio» adentro y «Pausar para mí» afuera; todos en una línea y de ≥44 px
//        (1440 y 390), también con la radio pausada («Reanudar la radio», a 390).
//   VO_lo_que_paso_agrupado           (1.46.1, V6) con 3 peticiones y 5 × «Sonia pasó…»: una línea con «5 veces» (píldora
//        gris) y «hace 2 min» a la derecha, y las peticiones aparte, cada una con su cuándo.
//   VO_390_una_linea_de_avisos        (V6) a 390, con esos 8 eventos, la línea muestra solo lo último («5 veces») en un renglón,
//        en Radio y en Gente; la región viva sigue con las 8 frases, para el lector. El aviso de rol («Puedes moderar…»)
//        también sale en la línea.
//   VO_oyente_sin_grupo               (V4) quien solo escucha ve únicamente «Pausar para mí», sin grupo (1440 y 390).
//   VO_sin_errores_de_pagina
//
// CONTROL NEGATIVO (a mano): sin pasar quién modera al oyente (RadioContext) cae VO_quien_escucha (Sonia sin «Modera»);
// volviendo la tarjeta «Tu radio» apagada cae VO_sin_tarjetas; con el chip mini en la fila de botones cae VO_390_chip.
// Uso: SNAP_BASE=http://localhost:4173 SNAP_USER=… SNAP_PASS=… SNAP2_USER=… SNAP2_PASS=… node radio-vista-oyente-func.mjs
// OYENTE_VISTA_DUMP=<archivo>: deja ahí los resultados. OYENTE_CAPTURAS=<carpeta>: saca las capturas (no cambia el conteo).
import {
  R, ok, sleep, tokOye, api, A, B, p, errores, esperar, foto, HOST_FK, YO_FK, FK, salaFalsa, estadoFk, escuchar,
  sonandoEn, irA, salirFk, TXT_SILENCIADA, salas, BASE, browser, ctx,
} from './radio-oyente-comun.mjs';

const T0 = Date.now();
const CAPTURAS = process.env.OYENTE_CAPTURAS || null;
const SONIA = { id: 990101, name: 'Sonia', avatar: null };
const BETO = { id: 990102, name: 'Beto', avatar: null };
let idEv = 0;
const ev = (type, by, byName, extra = {}) => ({ id: ++idEv, type, by, byName, target: null, targetName: null, trackId: null, title: null, at: Date.now(), ...extra });

const leer = () => p.evaluate(() => {
  const txt = (sel, r = document) => r?.querySelector(sel)?.textContent ?? null;
  const vis = (el) => !!el && el.offsetParent !== null && getComputedStyle(el).display !== 'none';
  const caja = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom) }; };
  const w = document.querySelector('.radio-escucha');
  const cols = w?.querySelector('.radio-transmite-cols');
  const barra = w?.querySelector('.radio-avance-barra');
  const chipB = document.querySelector('.radio-chip--barra'); const chipM = document.querySelector('.radio-chip--mini');
  const titulos = [...document.querySelectorAll('.main-content .radio-card-title')].map((h) => h.textContent.trim());
  return {
    path: location.pathname, hay: !!w, ancho: document.documentElement.scrollWidth, vw: innerWidth,
    anchoVista: Math.round(w?.getBoundingClientRect().width ?? 0), columnas: cols ? getComputedStyle(cols).gridTemplateColumns.split(' ').length : 0,
    titulo: txt('.radio-anfitrion-nombre', w), enVivo: txt('.radio-en-vivo', w), cuantos: txt('.radio-escucha-cuantos', w),
    insigniaCab: txt('.radio-escucha-cabecera .radio-insignia', w), salir: !!w?.querySelector('.radio-escucha-cabecera .radio-terminar .radio-btn'),
    pestanas: [...document.querySelectorAll('[role="tab"]')].map((b) => ({ texto: b.textContent, sel: b.getAttribute('aria-selected') })),
    paneles: document.querySelectorAll('[role="tabpanel"]').length,
    cancion: txt('.radio-ahora-cancion', w), artista: txt('.radio-ahora-artista', w), pidio: txt('.radio-ahora-pidio', w),
    portada: !!w?.querySelector('.radio-ahora .radio-portada'), avance: barra ? Number(barra.getAttribute('aria-valuenow')) : null,
    controles: [...(w?.querySelectorAll('.radio-ahora-controles .radio-btn') ?? [])].map((b) => ({ texto: b.textContent.trim(), label: b.getAttribute('aria-label') })),
    despues: txt('.radio-despues .radio-cola-titulo', w), despuesSub: txt('.radio-despues .radio-cola-pidio', w),
    personas: [...(w?.querySelectorAll('.radio-escucha-personas .radio-persona') ?? [])].map((li) => ({ nombre: txt('.radio-persona-nombre', li), insignia: txt('.radio-insignia', li) })),
    eventos: [...(w?.querySelectorAll('.radio-eventos .radio-suceso') ?? [])].map((x) => x.textContent),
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
    aviso: txt('.radio-aviso-vivo', w),
    iniciar: [...document.querySelectorAll('.main-content button')].some((b) => /Iniciar radio/.test(b.textContent)),
    tuRadio: titulos.includes('Tu radio'), fila: titulos.some((t) => /fila/i.test(t)),
    chat: /chat|próximamente/i.test(document.querySelector('.main-content')?.textContent ?? ''),
    chipBarra: vis(chipB) ? chipB.textContent : null, chipMini: vis(chipM) ? chipM.textContent : null,
    cajaChip: caja(chipM), cajaBotones: caja(document.querySelector('.player-mini-controls')), cajaBarra: caja(document.querySelector('.player-bar')),
    anfitrionTu: !!document.querySelector('.radio-transmite:not(.radio-escucha) .radio-codigo'),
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
    unirse: !!document.querySelector('.radio-unirse') || !!document.getElementById('radio-codigo-campo'),
    // V4: la cabecera en una fila y el grupo «Para todos».
    cabecera: (() => {
      const c = w?.querySelector('.radio-escucha-cabecera'); if (!c) return null;
      const s = c.querySelector('.radio-terminar .radio-btn');
      return { caja: caja(c), titulo: caja(c.querySelector('.radio-anfitrion-nombre')), salir: caja(s), salirAlto: s ? Math.round(s.getBoundingClientRect().height) : 0,
        salirVisible: s ? [...s.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim() : null,
        salirTexto: s?.textContent.trim() ?? null, salirIcono: !!s?.querySelector('svg') };
    })(),
    grupo: (() => {
      const g = w?.querySelector('.radio-ahora-controles .radio-para-todos'); if (!g) return null;
      const id = g.getAttribute('aria-labelledby');
      return { rol: g.getAttribute('role'), rotulo: id ? document.getElementById(id)?.textContent ?? null : null,
        botones: [...g.querySelectorAll('.radio-btn')].map((b) => b.textContent.trim()),
        fuera: [...w.querySelectorAll('.radio-ahora-controles .radio-btn')].filter((b) => !g.contains(b)).map((b) => b.textContent.trim()) };
    })(),
    foco: document.activeElement?.textContent?.trim().slice(0, 40) ?? null, focoRol: document.activeElement?.getAttribute('role') ?? null,
  };
});

// ── Capturas (opcionales): página entera (a 390 se alarga la ventana a lo que mide el contenido, que scrollea dentro
//    de .main-content) o solo la barra; los toasts se esconden SOLO durante la foto. ──
const fotos = { hechas: [], fallas: [] };
const sacar = async (nombre, anchos, soloBarra = false) => {
  if (!CAPTURAS) return;
  const { mkdirSync } = await import('node:fs'); const { join } = await import('node:path');
  mkdirSync(CAPTURAS, { recursive: true });
  const antes = p.viewportSize();
  for (const w of anchos) {
    try {
      await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 }); await sleep(500);
      if (w === 390 && !soloBarra) {
        const alto = await p.evaluate(() => { const m = document.querySelector('.main-content'); return m ? m.scrollHeight - m.clientHeight : 0; });
        if (alto > 0) { await p.setViewportSize({ width: w, height: 844 + alto }); await sleep(400); }
      }
      const estilo = await p.addStyleTag({ content: '.toast-layer { visibility: hidden !important; }' });
      const f = join(CAPTURAS, `${nombre}-${w}.png`);
      if (soloBarra) await p.locator('.player-bar').screenshot({ path: f }); else await p.screenshot({ path: f, fullPage: true });
      fotos.hechas.push(f);
      await estilo.evaluate((n) => n.remove());
    } catch (e) { fotos.fallas.push(`${nombre}-${w}: ${String(e.message).split('\n')[0]}`); }
  }
  await p.setViewportSize(antes); await sleep(400);
};

try {
  await p.goto(BASE + '/');
  await p.waitForSelector('.player-bar', { timeout: 15000 });
  await p.waitForFunction(() => !!window.__player?.() && !!window.__radio?.());

  // ── 1440: quien escucha ──
  const code = salaFalsa({ listeners: [HOST_FK, YO_FK, SONIA, BETO], mod: { moderators: [SONIA], events: [], until: 0, lost: false } });
  const s = FK[code];
  estadoFk(code, { trackId: A.id, positionMs: 40_000, playing: true, nextTrackId: B.id });
  await escuchar(code);
  const sono = await sonandoEn(A.id);
  if (!sono.v) throw new Error('la radio falsa no sonó');
  await irA('/radio'); await sleep(600);
  // El pedido de Sonia: un evento DESPUÉS de entrar (los de antes del cursor no se leen).
  s.mod.events.push(ev('a-continuacion', SONIA.id, 'Sonia', { trackId: A.id, title: A.title ?? null })); s.mod.until = idEv;
  const conTodo = await esperar(async () => { const x = await leer(); return x.pidio && x.personas.some((y) => y.nombre === 'Sonia' && y.insignia === 'Modera') ? x : null; }, 9000, 150);
  let v = conTodo.v ?? await leer();
  const nombreSalir = await p.getByRole('button', { name: 'Salir de la radio', exact: true }).count();
  ok('VO_1440_cabecera_y_dos_columnas', v.titulo === 'La radio de Anfitriona' && v.enVivo === 'En vivo' && v.cuantos === '3 escuchando, contigo' && v.salir
    && v.columnas === 2 && v.anchoVista > 900 && v.pestanas.length === 0 && v.ancho <= v.vw && v.insigniaCab === null,
    { titulo: v.titulo, enVivo: v.enVivo, cuantos: v.cuantos, salir: v.salir, columnas: v.columnas, anchoVista: v.anchoVista, ancho: v.ancho });
  const a0 = v.avance; await sleep(1600); const v1 = await leer();
  ok('VO_suena_ahora_con_portada_y_la_pidio', v.cancion === (A.title ?? 'Sin título') && (A.artist ? v.artista === A.artist : true) && v.portada && v.pidio === 'La pidió Sonia'
    && v1.avance > a0 && v.controles.length === 1 && v.controles[0].texto === 'Pausar para mí',
    { cancion: v.cancion, artista: v.artista, pidio: v.pidio, avance: [a0, v1.avance], controles: v.controles });
  ok('VO_despues_suena', v.despues === (B.title ?? 'Sin título') && (B.artist ? v.despuesSub?.startsWith(B.artist) : true), { despues: v.despues, sub: v.despuesSub });
  ok('VO_quien_escucha_con_tu_marcado', JSON.stringify(v.personas) === JSON.stringify([
    { nombre: 'Anfitriona', insignia: 'Transmite' }, { nombre: 'Sonia', insignia: 'Modera' }, { nombre: 'Beto', insignia: null }, { nombre: 'Tú', insignia: null }]), { personas: v.personas });
  ok('VO_lo_que_paso', v.eventos[0] === `Sonia puso «${A.title}» a continuación`, { eventos: v.eventos });
  ok('VO_sin_tarjetas_apagadas_ni_fila_ni_chat', !v.iniciar && !v.tuRadio && !v.fila && !v.chat, { iniciar: v.iniciar, tuRadio: v.tuRadio, fila: v.fila, chat: v.chat });
  await sacar('1-oyente', [1440, 390]);

  await p.getByRole('button', { name: 'Pausar para mí' }).click();
  const callada = await esperar(async () => { const f = await foto(); const x = await leer(); return f.silenciada && x.aviso === TXT_SILENCIADA && x.controles[0]?.texto === 'Volver al vivo' ? x : null; }, 6000, 150);
  await p.getByRole('button', { name: 'Volver al vivo' }).click();
  const vivo = await esperar(async () => { const f = await foto(); return !f.silenciada && f.isPlaying && !f.paused && f.actual === A.id ? f : null; }, 8000, 150);
  ok('VO_pausar_para_mi_y_volver_al_vivo', !!callada.v && !!vivo.v, { callada: !!callada.v, vivo: !!vivo.v });

  // El chip en la barra: desde otra vista, tocarlo abre Radio.
  await irA('/albums'); await sleep(600);
  const vAlb = await leer();
  await p.locator('.radio-chip--barra').click(); await sleep(700);
  const vChip = await leer();
  ok('VO_chip_oyente_en_la_barra_abre_radio', vAlb.chipBarra === 'Radio de Anfitriona' && vAlb.chipMini === null && vChip.path === '/radio' && vChip.hay,
    { chip: vAlb.chipBarra, mini: vAlb.chipMini, path: vChip.path, vista: vChip.hay });
  await sacar('5-chip-oyente-barra', [1440, 390], true);

  // ── 390: pestañas Radio / Gente y el chip en la barra pequeña ──
  await p.setViewportSize({ width: 390, height: 844 }); await sleep(800);
  const t0 = await leer();
  await sacar('3-telefono-pestana-radio', [390]);
  await p.getByRole('tab', { name: /^Gente/ }).click(); await sleep(400);
  const t1 = await leer();
  await sacar('4-telefono-pestana-gente', [390]);
  // FIX-146: el aviso de la radio sigue a la vista (y montado) en la pestaña Gente.
  await p.evaluate(() => window.__player().pause());
  const avisoGente = await esperar(() => p.evaluate(() => {
    const r = document.querySelector('.radio-aviso-vivo'); const tab = document.querySelector('[role="tab"][aria-selected="true"]')?.textContent ?? '';
    return r && r.offsetParent !== null && r.textContent && /^Gente/.test(tab) ? { texto: r.textContent, vivo: r.getAttribute('aria-live'), rol: r.getAttribute('role') } : null;
  }), 6000, 150);
  ok('VO_390_aviso_en_cualquier_pestana', avisoGente.v?.texto === TXT_SILENCIADA && avisoGente.v.vivo === 'polite' && avisoGente.v.rol === 'status', { aviso: avisoGente.v });
  await p.evaluate(() => window.__player().togglePlay());
  await esperar(async () => { const f = await foto(); return !f.silenciada && f.isPlaying ? f : null; }, 8000, 150);
  await p.keyboard.press('ArrowLeft'); await sleep(400);
  const t2 = await leer();
  ok('VO_390_pestanas_radio_y_gente', t0.pestanas.map((x) => x.texto.split(' · ')[0]).join('|') === 'Radio|Gente' && t0.pestanas[0].sel === 'true' && t0.paneles === 1
    && t0.cancion != null && t0.personas.length === 0 && t1.pestanas[1].sel === 'true' && t1.cancion === null && t1.personas.length === 4 && t1.eventos.length > 0
    && t2.pestanas[0].sel === 'true' && t2.focoRol === 'tab' && t2.cancion != null && [t0, t1, t2].every((x) => x.ancho <= 390 && !x.chat && !x.fila),
    { pestanas: t0.pestanas, paneles: t0.paneles, gente: t1.personas.length, foco: t2.focoRol, anchos: [t0.ancho, t1.ancho, t2.ancho] });
  const a14 = v.ahora; const a39 = t0.ahora;
  ok('VO_suena_ahora_grande', !!a14 && a14.portada >= 210 && a14.portadaAlto >= 210 && a14.titulo >= 26 && a14.pidioPildora === true
    && !!a39 && a39.portada >= 230 && a39.portadaAlto >= 230 && a39.titulo >= 22 && a39.primero === true
    && a39.controles.length >= 1 && a39.controles.every((b) => b.lineas === 1 && !b.desborda && b.alto >= 44),
    { a1440: a14 && { portada: a14.portada, titulo: a14.titulo, pildora: a14.pidioPildora }, a390: a39 && { portada: a39.portada, titulo: a39.titulo, primero: a39.primero, controles: a39.controles } });
  ok('VO_oyente_sin_grupo', v.grupo === null && t0.grupo === null && v.controles.map((x) => x.texto).join('|') === 'Pausar para mí'
    && t0.controles.map((x) => x.texto).join('|') === 'Pausar para mí',
    { g1440: v.grupo, g390: t0.grupo, c1440: v.controles, c390: t0.controles });
  const solapa = (a, b) => !!a && !!b && a.x < b.r && b.x < a.r && a.y < b.b && b.y < a.b;
  ok('VO_390_chip_en_la_barra_pequena_sin_tapar', t0.chipMini === 'Radio de Anfitriona' && t0.chipBarra === null && !!t0.cajaChip && !solapa(t0.cajaChip, t0.cajaBotones)
    && t0.cajaChip.y >= t0.cajaBarra.y && t0.cajaChip.b <= t0.cajaBarra.b,
    { chip: t0.chipMini, cajaChip: t0.cajaChip, botones: t0.cajaBotones, barra: t0.cajaBarra });
  await p.setViewportSize({ width: 1440, height: 900 }); await sleep(500);
  await salirFk();

  // ── 390 (1.46.1, V1): la pestaña Gente y la cabecera cuentan lo mismo, con 1 y con 6 ──
  const cuenta = async (listeners) => {
    const c = salaFalsa({ listeners, mod: { moderators: [], events: [], until: 0, lost: false } });
    estadoFk(c, { trackId: A.id, positionMs: 40_000, playing: true, nextTrackId: B.id });
    await escuchar(c);
    if (!(await sonandoEn(A.id)).v) throw new Error('la radio falsa de la cuenta no sonó');
    await p.setViewportSize({ width: 390, height: 844 }); await irA('/radio');
    const x = await esperar(async () => { const y = await leer(); return y.cuantos && y.pestanas.length === 2 ? y : null; }, 6000, 150);
    const y = x.v ?? await leer();
    await p.setViewportSize({ width: 1440, height: 900 }); await sleep(300);
    await salirFk();
    return { cuantos: y.cuantos, gente: y.pestanas[1]?.texto ?? null };
  };
  const OTROS = [SONIA, BETO, { id: 990103, name: 'Caro', avatar: null }, { id: 990104, name: 'Dani', avatar: null }, { id: 990105, name: 'Eli', avatar: null }];
  const c1 = await cuenta([HOST_FK, YO_FK]);
  ok('VO_390_gente_y_cabecera_cuentan_lo_mismo_con_1', c1.cuantos === 'Solo tú escuchando' && c1.gente === 'Gente · 1', c1);
  const c6 = await cuenta([HOST_FK, YO_FK, ...OTROS]);
  ok('VO_390_gente_y_cabecera_cuentan_lo_mismo_con_6', c6.cuantos === '6 escuchando, contigo' && c6.gente === 'Gente · 6', c6);

  // ── V6: «Lo que pasó» agrupado (1440) y la línea del teléfono (390): 3 peticiones y 5 × siguiente en la MISMA lectura ──
  const codeA = salaFalsa({ listeners: [HOST_FK, YO_FK, ...OTROS], mod: { moderators: [SONIA], events: [], until: 0, lost: false }, queries: [] });
  const sA = FK[codeA];
  estadoFk(codeA, { trackId: A.id, positionMs: 40_000, playing: true, nextTrackId: B.id });
  await escuchar(codeA);
  if (!(await sonandoEn(A.id)).v) throw new Error('la radio falsa de los eventos no sonó');
  await irA('/radio');
  await esperar(async () => (sA.queries.length >= 2 ? true : null), 8000, 100);
  for (const [x, k] of [[SONIA, 360_000], [BETO, 300_000], [OTROS[2], 240_000]]) sA.mod.events.push(ev('a-continuacion', x.id, x.name, { trackId: B.id, title: 'Una canción', at: Date.now() - k - 5000 }));
  for (let i = 0; i < 5; i++) sA.mod.events.push(ev('siguiente', SONIA.id, 'Sonia', { at: Date.now() - 125_000 + i }));
  sA.mod.until = idEv;
  const agr = await esperar(async () => { const x = await leer(); return x.sucesos[0]?.veces === '5 veces' ? x : null; }, 8000, 100);
  const S6 = agr.v?.sucesos ?? (await leer()).sucesos;
  ok('VO_lo_que_paso_agrupado', JSON.stringify(S6.map((x) => [x.texto, x.veces, x.cuando])) === JSON.stringify([
    ['Sonia pasó a la siguiente canción', '5 veces', 'hace 2 min'], ['Caro puso «Una canción» a continuación', null, 'hace 4 min'],
    ['Beto puso «Una canción» a continuación', null, 'hace 5 min'], ['Sonia puso «Una canción» a continuación', null, 'hace 6 min']])
    && S6[0].pildoraGris && S6.every((x) => x.derecha >= 0 && x.derecha <= 1), { sucesos: S6 });
  await p.setViewportSize({ width: 390, height: 844 }); await sleep(700);
  const l1 = await leer();
  await sacar('7-telefono-una-linea', [390]);
  await p.getByRole('tab', { name: /^Gente/ }).click(); await sleep(300);
  const l2 = await leer();
  sA.mod.moderators = [SONIA, YO_FK]; sA.mod.events.push(ev('moderador', HOST_FK.id, 'Anfitriona', { target: YO_FK.id, targetName: 'Yo' })); sA.mod.until = idEv;
  const l3 = await esperar(async () => { const x = await leer(); return x.linea?.texto === 'Puedes moderar esta radio' ? x : null; }, 8000, 100);
  const unRenglon = (l) => !!l && l.alto <= l.renglon + 1 && l.oculta === 'true' && l.r <= 390;
  const lector = (r) => !!r && r.rol === 'status' && r.w <= 1 && r.h <= 1 && r.display !== 'none' && !r.oculta;
  ok('VO_390_una_linea_de_avisos', [l1, l2].every((x) => unRenglon(x.linea) && x.linea.texto === 'Sonia pasó a la siguiente canción' && x.linea.veces === '5 veces'
      && lector(x.regionViva) && x.regionViva.texto.split('. ').length === 8 && x.regionViva.texto.startsWith('Sonia puso «Una canción» a continuación. Beto puso') && x.ancho <= 390)
    && unRenglon(l3.v?.linea) && l3.v.linea.veces === null && lector(l3.v.regionViva),
    { radio: { linea: l1.linea, region: l1.regionViva }, gente: l2.linea, rol: l3.v && { linea: l3.v.linea, region: l3.v.regionViva } });
  await p.setViewportSize({ width: 1440, height: 900 }); await sleep(400);
  await salirFk();

  // ── 1440: quien modera ──
  const codeM = salaFalsa({ listeners: [HOST_FK, YO_FK, SONIA, BETO], mod: { moderators: [YO_FK, SONIA], events: [], until: 0, lost: false } });
  const sM = FK[codeM];
  estadoFk(codeM, { trackId: A.id, positionMs: 40_000, playing: true, nextTrackId: B.id });
  await escuchar(codeM);
  if (!(await sonandoEn(A.id)).v) throw new Error('la radio falsa del moderador no sonó');
  await irA('/radio');
  const conBotones = await esperar(async () => { const x = await leer(); return x.controles.length === 3 ? x : null; }, 9000, 150);
  const m = conBotones.v ?? await leer();
  await sacar('2-moderador', [1440, 390]);
  // V4: quien modera a 390 (la cabecera con «Modera» y el grupo «Para todos»).
  await p.setViewportSize({ width: 390, height: 844 }); await sleep(700);
  const m390 = await leer();
  await p.setViewportSize({ width: 1440, height: 900 }); await sleep(400);
  await p.getByRole('button', { name: 'Siguiente canción de la radio' }).click();
  const orden = await esperar(async () => (sM.ordenes ?? []).find((o) => o.type === 'siguiente') ?? null, 5000, 100);
  ok('VO_moderador_siguiente_manda_la_orden', m.insigniaCab === 'Modera' && m.personas.find((x) => x.nombre === 'Tú')?.insignia === 'Modera'
    && JSON.stringify(m.controles.map((x) => x.texto)) === JSON.stringify(['Pausar para mí', 'Siguiente', 'Pausar la radio'])
    && m.controles[1].label === 'Siguiente canción de la radio' && !!orden.v,
    { insignia: m.insigniaCab, controles: m.controles, orden: orden.v ?? null });
  ok('VO_sin_unirse_mientras_escuchas', v.hay && !v.unirse && t0.hay && !t0.unirse && m.hay && !m.unirse,
    { escuchando1440: v.unirse, escuchando390: t0.unirse, moderando: m.unirse });
  // V4: con la radio pausada: «Reanudar la radio», también en una línea a 390.
  estadoFk(codeM, { trackId: A.id, positionMs: 60_000, playing: false, nextTrackId: B.id });
  await p.setViewportSize({ width: 390, height: 844 });
  const enPausa = await esperar(async () => { const x = await leer(); return x.grupo?.botones[1] === 'Reanudar la radio' ? x : null; }, 8000, 150);
  await p.setViewportSize({ width: 1440, height: 900 }); await sleep(300);
  const unaFila = (x) => { const c = x?.cabecera; return !!c && !!c.titulo && !!c.salir && c.salir.y < c.titulo.b && c.titulo.y < c.salir.b
    && c.salir.x >= c.titulo.r - 1 && c.salir.r <= c.caja.r && c.salirAlto >= 44 && c.salirVisible === 'Salir' && c.salirIcono && c.salirTexto === 'Salir de la radio'; };
  ok('VO_cabecera_en_una_fila', [v, t0, m, m390].every(unaFila) && t0.cabecera.salir.r <= 390 && m390.cabecera.salir.r <= 390
    && t0.ancho <= 390 && m390.ancho <= 390 && m390.insigniaCab === 'Modera' && nombreSalir === 1,
    { oyente1440: v.cabecera, oyente390: t0.cabecera, mod1440: m.cabecera, mod390: m390.cabecera, anchos: [t0.ancho, m390.ancho], nombreSalir });
  const enUna = (cs) => Array.isArray(cs) && cs.length > 0 && cs.every((b) => b.lineas === 1 && !b.desborda && b.alto >= 44);
  const grupoOk = (x, pausa) => x?.grupo?.rol === 'group' && x.grupo.rotulo === 'Para todos' && x.grupo.botones.join('|') === `Siguiente|${pausa}`;
  ok('VO_moderador_grupo_para_todos', grupoOk(m, 'Pausar la radio') && grupoOk(m390, 'Pausar la radio')
    && [m, m390].every((x) => x.grupo.fuera.join('|') === 'Pausar para mí') && enUna(m.ahora?.controles) && enUna(m390.ahora?.controles)
    && !!enPausa.v && grupoOk(enPausa.v, 'Reanudar la radio') && enUna(enPausa.v.ahora?.controles),
    { g1440: m.grupo, g390: m390.grupo, c1440: m.ahora?.controles, c390: m390.ahora?.controles, enPausa: enPausa.v ? { grupo: enPausa.v.grupo, controles: enPausa.v.ahora?.controles } : null });
  await salirFk();

  // ── Tu radio: una radio REAL de esta cuenta, para el chip de quien transmite ──
  await irA('/radio'); await sleep(800);
  await p.locator('.radio-inicio .radio-btn--iniciar').click();
  const abierta = await esperar(async () => { const r = await p.evaluate(() => ({ fase: window.__radio().fase, codigo: window.__radio().codigo })); return r.fase === 'anfitrion' ? r : null; }, 8000, 150);
  if (abierta.v?.codigo) salas.push([tokOye, abierta.v.codigo]);
  await irA('/albums'); await sleep(600);
  const h0 = await leer();
  await sacar('6-chip-anfitrion-barra', [1440, 390], true);
  await p.locator('.radio-chip--barra').click(); await sleep(700);
  const h1 = await leer();
  await p.setViewportSize({ width: 390, height: 844 }); await sleep(700);
  const h2 = await leer();
  await p.setViewportSize({ width: 1440, height: 900 }); await sleep(400);
  ok('VO_chip_anfitrion_tu_radio', !!abierta.v && h0.chipBarra === 'Tu radio' && h1.path === '/radio' && h1.anfitrionTu && h2.chipMini === 'Tu radio' && h2.chipBarra === null,
    { abierta: abierta.v, chip: h0.chipBarra, path: h1.path, vista: h1.anfitrionTu, mini: h2.chipMini });
  await p.getByRole('button', { name: 'Terminar radio' }).click(); await sleep(250);
  await p.getByRole('button', { name: 'Sí, terminar' }).click();
  await esperar(async () => ((await p.evaluate(() => window.__radio().fase)) === 'sin-radio' ? true : null), 6000, 150);
} catch (e) {
  ok('VO_excepcion', false, { error: String(e?.message ?? e).split('\n')[0].slice(0, 300) });
} finally {
  for (const [tok, c] of salas) if (c) await api(tok, 'DELETE', `/api/radio/${c}`).catch(() => {});
}
ok('VO_sin_errores_de_pagina', errores.length === 0, { errores });
await ctx.close();

const fails = Object.entries(R).filter(([, x]) => (typeof x === 'object' ? !x.ok : !x));
console.log(JSON.stringify(R, null, 1));
if (CAPTURAS) console.log('[radio-vista-oyente-func] capturas:', JSON.stringify({ hechas: fotos.hechas.length, fallas: fotos.fallas }));
if (process.env.OYENTE_VISTA_DUMP) (await import('node:fs')).writeFileSync(process.env.OYENTE_VISTA_DUMP, JSON.stringify({ R, segundos: Math.round((Date.now() - T0) / 1000), fotos }, null, 1));
console.log(`\n[radio-vista-oyente-func] ${Math.round((Date.now() - T0) / 1000)} s`);
console.log(`\nradio-vista-oyente-func: ${Object.keys(R).length - fails.length}/${Object.keys(R).length}`);
await browser.close();
process.exit(fails.length ? 1 : 0);
