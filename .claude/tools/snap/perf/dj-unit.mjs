// dj-unit.mjs — unitaria del Modo DJ (sub-paso b), con node y sin navegador, como routes-unit.mjs.
// Prueba lo PURO del motor: music-client/src/djrev/motor/mezcla.js (crossfader de igual potencia y filtro
// bipolar) y music-client/src/djrev/motor/carga.js (antesDeBajar y cargarPista con el bajar del proveedor de SonoraRev
// —music-client/src/dj/proveedorSonoraRev.js, 0c2: clasificarRespuesta y el fetch— con un fetch y un decodeAudioData
// falsos: que nunca lance, que use Bearer y no ?token=, los mismos avisos y el registro), el contrato del proveedor
// (djrev/proveedor.js: validarProveedor, almacenSeguro, ganchos; PistaDj y la traduccion de claves de SonoraRev) y
// motor.js con un AudioContext falso: la tasa del contexto (TASA_DJ = 44 100) y la mezcla del sub-paso c
// (grafo, valores iniciales, rampas con TAU sin escribir .value, crossfader, filtro sin cambiar .type), y
// midi.js (sub-paso d): interpretar, 14 bits, solo MSB / solo LSB, duplicados, el mapa del DDJ-400, el
// colector del retraso y la conexión con un navigator.requestMIDIAccess falso, y cue.js (sub-paso e1, lo
// puro del cue a audífonos): desfase, volumen, relojes master/cue, plan de una fuente de cue, lista de
// salidas (con las 8 salidas reales de la máquina de Oscar), salida recordada y avisos.
// Uso: node dj-unit.mjs
import { pathToFileURL, fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const desde = (p) => import(pathToFileURL(join(ROOT, p)).href);
const { potenciaIgual, filtroBipolar, ZONA_MUERTA, PASO_BAJO, PASO_ALTO, gananciaVolumen, filtroFrecuencias, LP_NEUTRA, HP_NEUTRA } = await desde('music-client/src/djrev/motor/mezcla.js');
const { antesDeBajar, cargarPista, MAX_SEG, MEMORIA_AVISO_B, TASA_PEOR_CASO } = await desde('music-client/src/djrev/motor/carga.js');
const { clasificarRespuesta, crearBajarSonoraRev, aPistaDj, aPistasDj, crearAlmacenSonoraRev, claveReal, crearProveedorSonoraRev, CLAVES_GUARDADAS, PREFIJO_CLAVES, crearAlmacenLocal } = await desde('music-client/src/dj/proveedorSonoraRev.js');
const { validarProveedor, almacenSeguro, llamarGancho } = await desde('music-client/src/djrev/proveedor.js');
const { crearMotor, TASA_DJ, TAU, Q_FILTRO, GUARDA_CUE, MEZCLA_INICIAL } = await desde('music-client/src/djrev/motor/motor.js');
const { interpretar, crearCombinador, crearDeduplicador, valorParaMotor, aplicar, crearColector, crearConexionMidi, MAPA_DDJ400, controlesActivos, PERILLAS_MIDI, SENTIDO_TEMPO, MODELOS, modeloDe } = await desde('music-client/src/djrev/motor/midi.js');
// DJ-V2 1a T5: el texto accesible con la marca «sin sincronizar» (y textoPerilla, con otro nombre: el bloque de perilla.js
// de más abajo tiene el suyo).
const { textoPerilla: textoPerillaT5, textoAccesible, TEXTO_SIN_SYNC } = await desde('music-client/src/djrev/perilla.js');
const { recortarDesfase, volumenCue, offsetRelojes, planCue, filtrarSalidas, hayNombres, elegirGuardada, textoAviso, validarCanales, DESFASE_MAX_MS, VOLUMEN_CUE_INICIAL,
  nombresVisibles, decidirEleccion, textoListaSalidas, textoEstadoCue,
  textoCuesActivos, estadoBotonCue, textoNotaCue, textoDesfase, crearDiferido, buscarVuelta, pistaMezcladora,
  CLAVE_CUE, TOPE_SALIDAS, crearAlmacen, leerCueGuardado, serializarCue, cueVacio, recordarActual, olvidarActual, recordarDesfase, migrarId,
  desfaseGuardado, decidirRestauracion, decidirVuelta,
  MOTIVO_CUE_SIN_SALIDA, MOTIVO_CUE_ERROR, motivoCueAusente, desfaseAlUsar } = await desde('music-client/src/djrev/motor/cue.js');
const { crearListaSalidas } = await desde('music-client/src/djrev/motor/salidas.js');

const R = {};
// `ok` va DESPUÉS del detalle: varios detalles son resultados { ok: false, error } y no deben pisar el veredicto.
const ok = (k, v, extra) => { R[k] = extra === undefined ? !!v : { ...extra, ok: !!v }; };
console.info = () => {};   // cargarPista registra cada carga con console.info: acá no hace falta verlo

// ── Crossfader de igual potencia ──
{
  let peor = 0;
  let monotona = true;
  let prev = null;
  for (let i = 0; i <= 100; i++) {
    const g = potenciaIgual(i / 100);
    peor = Math.max(peor, Math.abs(g.a * g.a + g.b * g.b - 1));
    if (prev && !(g.a <= prev.a && g.b >= prev.b)) monotona = false;
    prev = g;
  }
  ok('potencia_101_puntos_a2_mas_b2_es_1', peor <= 1e-6, { peor });
  ok('potencia_monotona', monotona);
  const g0 = potenciaIgual(0), g1 = potenciaIgual(1);
  ok('potencia_extremos_exactos', g0.a === 1 && g0.b === 0 && g1.a === 0 && g1.b === 1, { g0, g1 });
  const gm = potenciaIgual(0.5);
  ok('potencia_centro_raiz_de_un_medio', Math.abs(gm.a - Math.SQRT1_2) < 1e-12 && Math.abs(gm.b - Math.SQRT1_2) < 1e-12, gm);
  const gn = potenciaIgual(-3), gx = potenciaIgual(7), gnan = potenciaIgual(NaN);
  ok('potencia_fuera_de_rango_se_recorta', gn.a === 1 && gn.b === 0 && gx.a === 0 && gx.b === 1 && gnan.a === gm.a && gnan.b === gm.b);
}

// ── Filtro bipolar ──
{
  const c = filtroBipolar(0.5);
  ok('filtro_centro_plano', c.tipo === 'plano' && c.frecuencia === null, c);
  const zm = [0.5 - ZONA_MUERTA, 0.5 + ZONA_MUERTA, 0.49, 0.51].map(filtroBipolar);
  ok('filtro_zona_muerta_plano', zm.every((f) => f.tipo === 'plano'), { zm });
  const bajo = filtroBipolar(0.3), alto = filtroBipolar(0.7);
  ok('filtro_debajo_paso_bajo', bajo.tipo === 'lowpass' && bajo.frecuencia > PASO_BAJO.hasta && bajo.frecuencia < PASO_BAJO.desde, bajo);
  ok('filtro_encima_paso_alto', alto.tipo === 'highpass' && alto.frecuencia > PASO_ALTO.desde && alto.frecuencia < PASO_ALTO.hasta, alto);
  const f0 = filtroBipolar(0), f1 = filtroBipolar(1);
  ok('filtro_extremos', f0.tipo === 'lowpass' && f0.frecuencia === 60 && f1.tipo === 'highpass' && f1.frecuencia === 12000, { f0, f1 });
  // Al salir de la zona muerta el filtro arranca TRANSPARENTE (sin salto audible).
  const eps = 1e-9;
  const bordeB = filtroBipolar(0.5 - ZONA_MUERTA - eps), bordeA = filtroBipolar(0.5 + ZONA_MUERTA + eps);
  ok('filtro_borde_de_zona_muerta_transparente', bordeB.tipo === 'lowpass' && bordeB.frecuencia > 19990 && bordeA.tipo === 'highpass' && bordeA.frecuencia < 20.01, { bordeB, bordeA });
  // Más perilla = más filtro: el paso bajo CIERRA al ir a la izquierda y el paso alto al ir a la derecha.
  let monoB = true, monoA = true;
  for (let v = 0.01; v < 0.48; v += 0.01) if (!(filtroBipolar(v).frecuencia > filtroBipolar(v - 0.01).frecuencia)) monoB = false;
  for (let v = 0.53; v <= 1; v += 0.01) if (!(filtroBipolar(v).frecuencia > filtroBipolar(v - 0.01).frecuencia)) monoA = false;
  ok('filtro_monotono_a_cada_lado', monoB && monoA, { monoB, monoA });
  // Exponencial: el centro de cada mitad cae en la media GEOMÉTRICA (√(20000·60) ≈ 1095 Hz).
  const medioB = filtroBipolar(0.5 - ZONA_MUERTA - (0.5 - ZONA_MUERTA) / 2);
  ok('filtro_curva_exponencial', Math.abs(medioB.frecuencia - Math.sqrt(20000 * 60)) < 0.5, medioB);
  const basura = filtroBipolar(undefined);
  ok('filtro_entrada_no_numerica_plano', basura.tipo === 'plano');
}

// ── antesDeBajar ──
{
  const p = (duracionSeg, tasaHz = 44100) => ({ id: 1, duracionSeg, tasaHz });   // PistaDj (0c2)
  const r901 = antesDeBajar(p(901));
  ok('antes_rechaza_901', r901.ok === false && r901.error.tipo === 'larga', r901);
  ok('antes_acepta_899', antesDeBajar(p(899)).ok === true);
  ok('antes_acepta_900_justo', antesDeBajar(p(MAX_SEG)).ok === true);
  const r2731 = antesDeBajar(p(2731.07));
  ok('antes_rechaza_2731_con_mensaje_claro', r2731.ok === false && /45:31/.test(r2731.error.mensaje) && /15 minutos/.test(r2731.error.mensaje) && /no se baj/i.test(r2731.error.mensaje), { mensaje: r2731.error?.mensaje });
  const sin = [antesDeBajar(p(null)), antesDeBajar(p(undefined)), antesDeBajar(p('x')), antesDeBajar(p(0)), antesDeBajar(null)];
  ok('antes_sin_duracion_rechaza', sin.every((r) => r.ok === false && r.error.tipo === 'sin-duracion'));
  const a96 = antesDeBajar(p(300, 96000)), a48 = antesDeBajar(p(300, 48000)), a44 = antesDeBajar(p(300, 44100));
  ok('antes_avisa_96k_y_no_a_44_ni_48', a96.ok && /96 kHz/.test(a96.aviso ?? '') && a48.ok && a48.aviso === null && a44.aviso === null, { a96: a96.aviso });

  // Memoria estimada = duración × tasa del CONTEXTO × 2 canales × 4 B; aviso por encima de 400 MB.
  const m900 = antesDeBajar(p(900), { tasa: 96000 });
  ok('memoria_900s_a_96k_691_MB_avisa', m900.ok === true && m900.memoriaEstimadaBytes === 691_200_000 && m900.tasaUsada === 96000 && m900.tasaEsPeorCaso === false
    && /≈ 691 MB en memoria/.test(m900.aviso ?? '') && !/peor caso/.test(m900.aviso), { aviso: m900.aviso });
  const mSin = antesDeBajar(p(900));
  ok('memoria_sin_contexto_usa_96000_peor_caso', mSin.tasaUsada === TASA_PEOR_CASO && TASA_PEOR_CASO === 96000 && mSin.tasaEsPeorCaso === true && /peor caso/.test(mSin.aviso ?? ''), { aviso: mSin.aviso });
  const m48 = antesDeBajar(p(900, 44100), { tasa: 48000 });
  ok('memoria_900s_a_48k_345_MB_sin_aviso', m48.ok && m48.memoriaEstimadaBytes === 345_600_000 && m48.aviso === null && m48.avisos.length === 0, { memoria: m48.memoriaEstimadaBytes });
  const b520 = antesDeBajar(p(520), { tasa: 96000 }), b521 = antesDeBajar(p(521), { tasa: 96000 });
  ok('memoria_borde_400_MB', MEMORIA_AVISO_B === 400_000_000 && b520.memoriaEstimadaBytes === 399_360_000 && b520.aviso === null
    && b521.memoriaEstimadaBytes === 400_128_000 && /≈ 400 MB en memoria/.test(b521.aviso ?? ''), { b520: b520.aviso, b521: b521.aviso });
  const e520 = antesDeBajar(p(677), { tasa: 96000 });
  ok('memoria_texto_como_el_ejemplo_520_MB', /≈ 520 MB en memoria \(11:17 a 96 kHz, 2 canales\)/.test(e520.aviso ?? ''), { aviso: e520.aviso });
  const t901 = antesDeBajar(p(901), { tasa: 44100 }), t899 = antesDeBajar(p(899), { tasa: 192000 });
  ok('memoria_no_rechaza_y_el_tope_duro_sigue', t899.ok === true && /≈ 1381 MB/.test(t899.aviso ?? '') && t901.ok === false && t901.error.tipo === 'larga', { t899: t899.aviso });
  const ambos = antesDeBajar(p(600, 96000), { tasa: 96000 });
  ok('memoria_y_96k_juntos', ambos.avisos.length === 2 && /96 kHz: el archivo/.test(ambos.aviso) && /≈ 461 MB en memoria/.test(ambos.aviso), { aviso: ambos.aviso });
  // A la tasa del Modo DJ (44 100) el tope de 900 s da ≈ 318 MB: el aviso de memoria no puede salir.
  const m44 = antesDeBajar(p(900), { tasa: TASA_DJ });
  ok('memoria_900s_a_44100_318_MB_sin_aviso', TASA_DJ === 44100 && m44.ok && m44.memoriaEstimadaBytes === 317_520_000 && m44.memoriaEstimadaBytes < MEMORIA_AVISO_B
    && m44.aviso === null && m44.tasaUsada === 44100 && m44.tasaEsPeorCaso === false, { memoria: m44.memoriaEstimadaBytes, aviso: m44.aviso });
  const raras = [0, -1, NaN, '48000', null].map((t) => antesDeBajar(p(300), { tasa: t }).tasaUsada);
  ok('memoria_tasa_invalida_usa_peor_caso', raras.every((t) => t === 96000), { raras });
}

// ── clasificarRespuesta ──
{
  const c = (status, contentType) => clasificarRespuesta({ status, contentType });
  ok('resp_audio_200_ok', c(200, 'audio/flac').ok && c(200, 'audio/wav').ok && c(200, 'Audio/FLAC; x=1').ok);
  const h = c(200, 'text/html; charset=utf-8');
  ok('resp_html_200_es_html', h.ok === false && h.error.tipo === 'html' && h.error.status === 200 && /página/.test(h.error.mensaje), h);
  const s = c(401, 'application/json');
  ok('resp_401_es_sesion', s.ok === false && s.error.tipo === 'sesion' && s.error.status === 401, s);
  const n = c(404, 'application/json');
  ok('resp_404_no_existe', n.ok === false && n.error.tipo === 'no-existe');
  const otros = [500, 502, 403, 206].map((st) => c(st, 'audio/flac'));
  ok('resp_otros_codigos_http', otros.every((r, i) => r.ok === false && r.error.tipo === 'http' && r.error.status === [500, 502, 403, 206][i] && /\d{3}/.test(r.error.mensaje)));
  const j = c(200, 'application/json'), v = c(200, null);
  ok('resp_200_sin_audio_es_formato', j.ok === false && j.error.tipo === 'formato' && v.ok === false && v.error.tipo === 'formato');
}

// ── cargarPista con fetch y decodeAudioData falsos (0c2: por el bajar del proveedor de SonoraRev) ──
{
  const pista = aPistaDj({ id: 42, duration: 120, sample_rate: 44100 });
  const conProveedor = (token) => ({ bajar: crearBajarSonoraRev({ obtenerToken: () => token }) });
  const pedidos = [];
  const respuesta = (status, ct, bytes = 1000) => ({
    status,
    headers: { get: (k) => (k.toLowerCase() === 'content-type' ? ct : k.toLowerCase() === 'content-length' ? String(bytes) : null) },
    body: { cancel: async () => {} },
    arrayBuffer: async () => new ArrayBuffer(bytes),
  });
  let siguiente = null;
  globalThis.fetch = async (url, init) => { pedidos.push({ url, init }); if (siguiente instanceof Error) throw siguiente; return siguiente; };
  const contexto = {
    decodeAudioData: async (ab) => {
      if (ab.byteLength === 13) throw new Error('EncodingError');
      // Como el real: el buffer sale a la tasa del CONTEXTO (la del Modo DJ), no a la del archivo.
      return { duration: 120, sampleRate: TASA_DJ, numberOfChannels: 2, length: 120 * TASA_DJ };
    },
  };
  const intentar = async (opts) => { try { return await cargarPista(pista, { contexto, ...conProveedor('T0K'), ...opts }); } catch (e) { return { lanzo: String(e) }; } };

  siguiente = respuesta(200, 'audio/flac', 5000);
  const bien = await intentar();
  const p0 = pedidos.at(-1);
  ok('carga_bearer_sin_token_en_url', p0.url === '/stream/42' && !/token/i.test(p0.url) && p0.init?.headers?.Authorization === 'Bearer T0K', { url: p0.url });
  ok('carga_registro_completo', bien.ok === true && bien.registro.bytes === 5000 && bien.registro.duracion === 120 && bien.registro.sampleRate === 44100
    && bien.registro.canales === 2 && bien.registro.memoriaBytes === 120 * 44100 * 2 * 4 && bien.registro.msBajada >= 0 && bien.registro.msDecodificacion >= 0, bien.registro ?? bien);

  siguiente = respuesta(401, 'application/json');
  const r401 = await intentar();
  ok('carga_401_error_tipado_sin_lanzar', r401.ok === false && r401.error?.tipo === 'sesion', r401);
  siguiente = respuesta(200, 'text/html');
  const rHtml = await intentar();
  ok('carga_html_200_error_tipado_sin_lanzar', rHtml.ok === false && rHtml.error?.tipo === 'html', rHtml);
  siguiente = new TypeError('Failed to fetch');
  const rRed = await intentar();
  ok('carga_red_caida_error_tipado_sin_lanzar', rRed.ok === false && rRed.error?.tipo === 'red', rRed);
  siguiente = respuesta(200, 'audio/flac', 13);
  const rDec = await intentar();
  ok('carga_no_decodifica_error_tipado_sin_lanzar', rDec.ok === false && rDec.error?.tipo === 'decodificar', rDec);
  const ac = new AbortController(); ac.abort();
  siguiente = respuesta(200, 'audio/flac');
  const rAb = await intentar({ signal: ac.signal });
  ok('carga_cancelada_sin_lanzar', rAb.ok === false && rAb.error?.tipo === 'cancelada', rAb);

  const antes = pedidos.length;
  const larga = await cargarPista(aPistaDj({ id: 7, duration: 901 }), { contexto, ...conProveedor('T0K') });
  ok('carga_larga_no_llama_a_fetch', larga.ok === false && larga.error.tipo === 'larga' && pedidos.length === antes, { pedidos: pedidos.length - antes });
  const sinToken = await cargarPista(pista, { contexto, ...conProveedor(null) });
  ok('carga_sin_token_no_pide', sinToken.ok === false && sinToken.error.tipo === 'sesion' && pedidos.length === antes);

  // Lectura por TROZOS (res.body.getReader). Los trozos son VISTAS con desplazamiento dentro de un
  // buffer más grande, como los de un stream real. Se compara byte a byte lo que llega a decodeAudioData.
  const fondo = new Uint8Array(64).map((_, i) => (i * 7 + 3) & 0xff);
  const vistas = [fondo.subarray(5, 9), fondo.subarray(20, 21), fondo.subarray(30, 37), fondo.subarray(40, 43)];   // 4 + 1 + 7 + 3 = 15
  const esperado = vistas.flatMap((v) => [...v]);
  const enTrozos = (cl) => ({
    status: 200,
    headers: { get: (k) => (k.toLowerCase() === 'content-type' ? 'audio/flac' : k.toLowerCase() === 'content-length' ? (cl == null ? null : String(cl)) : null) },
    body: {
      getReader() { let i = 0; return { read: async () => (i < vistas.length ? { done: false, value: vistas[i++] } : { done: true, value: undefined }) }; },
      cancel: async () => {},
    },
    arrayBuffer: async () => { throw new Error('no debería usarse con getReader'); },
  });
  const captura = { recibido: null };
  const ctxCaptura = { decodeAudioData: async (ab) => { captura.recibido = { largo: ab.byteLength, bytes: [...new Uint8Array(ab)] }; return { duration: 1, sampleRate: 48000, numberOfChannels: 2, length: 48000 }; } };
  const leer = async (cl) => {
    captura.recibido = null;
    const prog = [];
    siguiente = enTrozos(cl);
    const r = await cargarPista(pista, { contexto: ctxCaptura, ...conProveedor('T0K'), onProgreso: (x) => prog.push(x) });
    return { r, prog, rec: captura.recibido };
  };
  const igual = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  const conCl = await leer(15);
  ok('carga_trozos_con_content_length_contenido_y_bytes', conCl.r.ok && conCl.r.registro.bytes === 15 && conCl.rec.largo === 15 && igual(conCl.rec.bytes, esperado)
    && conCl.prog.length === 4 && conCl.prog.at(-1).recibidos === 15 && conCl.prog.every((x) => x.total === 15), { bytes: conCl.r.registro?.bytes, largo: conCl.rec?.largo, progreso: conCl.prog.map((x) => x.recibidos) });
  const sinCl = await leer(null);
  ok('carga_trozos_sin_content_length', sinCl.r.ok && sinCl.r.registro.bytes === 15 && sinCl.rec.largo === 15 && igual(sinCl.rec.bytes, esperado) && sinCl.prog.every((x) => x.total === null), { bytes: sinCl.r.registro?.bytes });
  // Sin dos copias: con Content-Length el Uint8Array del tamaño total se reserva ANTES del primer read()
  // y UNA sola vez (la versión anterior juntaba los trozos y reservaba al final, con todo ya leído).
  const U8 = globalThis.Uint8Array;
  const eventos = [];
  const vistasOrig = vistas.slice();
  globalThis.Uint8Array = class extends U8 { constructor(...a) { super(...a); if (typeof a[0] === 'number' && a[0] >= 15) eventos.push(`reserva ${a[0]}`); } };
  const leerConEventos = async () => {
    captura.recibido = null;
    siguiente = enTrozos(15);
    const lector0 = siguiente.body.getReader;
    siguiente.body.getReader = () => { const l = lector0(); return { read: async () => { eventos.push('read'); return l.read(); } }; };
    return cargarPista(pista, { contexto: ctxCaptura, ...conProveedor('T0K') });
  };
  let rEv;
  try { rEv = await leerConEventos(); } finally { globalThis.Uint8Array = U8; }
  ok('carga_con_content_length_reserva_antes_de_leer_y_una_vez', rEv.ok && eventos[0] === 'reserva 15' && eventos.filter((e) => e.startsWith('reserva')).length === 1
    && eventos.filter((e) => e === 'read').length === vistasOrig.length + 1 && igual(captura.recibido.bytes, esperado), { eventos });
  const clMenor = await leer(10), clMayor = await leer(20);
  ok('carga_content_length_que_miente', clMenor.r.ok && clMenor.r.registro.bytes === 15 && igual(clMenor.rec.bytes, esperado)
    && clMayor.r.ok && clMayor.r.registro.bytes === 15 && clMayor.rec.largo === 15 && igual(clMayor.rec.bytes, esperado),
  { menor: clMenor.r.registro?.bytes, mayor: clMayor.r.registro?.bytes, largoMayor: clMayor.rec?.largo });
}

// ── Volumen (sub-paso c): ganancia = v² ──
{
  let monotona = true, salto = 0, prev = gananciaVolumen(0);
  for (let i = 1; i <= 1000; i++) {
    const g = gananciaVolumen(i / 1000);
    if (g < prev) monotona = false;
    salto = Math.max(salto, g - prev);
    prev = g;
  }
  // Continua: entre vecinos a 0,001 la ganancia no cambia más que la derivada máxima (2v ≤ 2) × 0,001.
  ok('volumen_curva_cuadratica', gananciaVolumen(0) === 0 && gananciaVolumen(1) === 1 && gananciaVolumen(0.5) === 0.25 && monotona && salto <= 0.002 + 1e-12
    && gananciaVolumen(-1) === 0 && gananciaVolumen(2) === 1 && gananciaVolumen(NaN) === 1, { salto, monotona });
}

// ── filtroFrecuencias (sub-paso c): dos biquad fijos, sólo se mueven sus frecuencias ──
{
  const cen = filtroFrecuencias(0);
  const borde = [filtroFrecuencias(-0.04), filtroFrecuencias(0.04)];
  const fuera = [filtroFrecuencias(-0.041), filtroFrecuencias(0.041)];
  ok('filtro_frecuencias_centro_y_zona_muerta_neutros', LP_NEUTRA === 20000 && HP_NEUTRA === 20 && cen.lp === 20000 && cen.hp === 20
    && borde.every((r) => r.lp === 20000 && r.hp === 20) && fuera[0].lp < 20000 && fuera[0].hp === 20 && fuera[1].lp === 20000 && fuera[1].hp > 20
    && filtroFrecuencias(undefined).lp === 20000 && filtroFrecuencias('0.5').hp === 20, { cen, borde, fuera });
  const e0 = filtroFrecuencias(-1), e1 = filtroFrecuencias(1);
  ok('filtro_frecuencias_extremos', e0.lp === 60 && e0.hp === 20 && e1.lp === 20000 && e1.hp === 12000
    && filtroFrecuencias(-5).lp === 60 && filtroFrecuencias(5).hp === 12000, { e0, e1 });
  // Nunca «cambia de tipo»: siempre devuelve SÓLO lp y hp, y a lo sumo uno de los dos se aparta de su neutro
  // (el negativo mueve el lowpass, el positivo el highpass).
  let unLado = true, saltoLp = 0, saltoHp = 0, prev = null;
  for (let i = -1000; i <= 1000; i++) {
    const pos = i / 1000;
    const r = filtroFrecuencias(pos);
    const claves = Object.keys(r).sort().join(',');
    const mueveLp = r.lp !== LP_NEUTRA, mueveHp = r.hp !== HP_NEUTRA;
    if (claves !== 'hp,lp' || (mueveLp && mueveHp) || (mueveLp && pos >= 0) || (mueveHp && pos <= 0) || r.lp > 20000 || r.lp < 60 || r.hp < 20 || r.hp > 12000) unLado = false;
    if (prev) { saltoLp = Math.max(saltoLp, Math.abs(Math.log2(r.lp / prev.lp))); saltoHp = Math.max(saltoHp, Math.abs(Math.log2(r.hp / prev.hp))); }
    prev = r;
  }
  ok('filtro_frecuencias_un_solo_biquad_se_mueve', unLado);
  // Sin saltos: entre posiciones vecinas (0,001) el corte se mueve < 0,02 octavas, también al salir de la
  // zona muerta (8,4 octavas del lowpass y 9,2 del highpass repartidas en 0,96 de recorrido: ~0,01 por paso).
  ok('filtro_frecuencias_sin_saltos', saltoLp < 0.02 && saltoHp < 0.02, { saltoLp, saltoHp });
}

// ── motor.js con un AudioContext falso: anota opciones, nodos, conexiones, escrituras de .value, rampas
// y cambios de .type ──
{
  const creados = [];
  const param = (ini) => {
    const p = { _v: ini, escrituras: 0, rampas: [] };
    Object.defineProperty(p, 'value', { get() { return p._v; }, set(v) { p._v = v; p.escrituras++; } });
    p.setTargetAtTime = (v, t, tau) => { p.rampas.push({ v, t, tau }); };
    p.objetivo = () => (p.rampas.length ? p.rampas.at(-1).v : p._v);
    return p;
  };
  class Nodo {
    constructor(ctx, clase) { this.context = ctx; this.clase = clase; this.salidas = []; ctx.nodos.push(this); }
    connect(d) { this.salidas.push(d); return d; }
    disconnect() {}
  }
  class ACFalso {
    constructor(opciones) {
      this.opciones = opciones; this.sampleRate = opciones?.sampleRate ?? 96000; this.state = 'running'; this.currentTime = 1.25;
      this.nodos = []; this.destination = new Nodo(this, 'destination'); creados.push(this);
    }
    createGain() { const n = new Nodo(this, 'gain'); n.gain = param(1); return n; }
    createChannelSplitter() { return new Nodo(this, 'splitter'); }
    createAnalyser() { const n = new Nodo(this, 'analyser'); n.nivel = 0; n.lecturas = 0; n.getFloatTimeDomainData = (b) => { n.lecturas++; b.fill(0); b[7] = -n.nivel; }; return n; }
    createBiquadFilter() {
      const n = new Nodo(this, 'biquad'); let tipo = 'lowpass'; n.tiposEscritos = 0;
      Object.defineProperty(n, 'type', { get: () => tipo, set: (v) => { tipo = v; n.tiposEscritos++; } });
      n.frequency = param(350); n.Q = param(1); return n;
    }
    createBufferSource() { const n = new Nodo(this, 'fuente'); n.start = () => {}; n.stop = () => {}; return n; }
    resume() { return Promise.resolve(); }
    close() { this.state = 'closed'; return Promise.resolve(); }
  }
  const AC0 = globalThis.AudioContext;
  globalThis.AudioContext = ACFalso;
  const cerca = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
  // El grafo por TOPOLOGÍA (no por orden de creación). 1a T2: bus ← xf ← vol ← cfxHP ← cfxLP ← suma ← 3 bandas ← … ← trim;
  // el canal de A es el que tiene como trim el nodo al que se conecta la fuente de A.
  const { gananciaTrim, gananciaBanda, frecuenciasCfx, Q_LR4 } = await desde('music-client/src/djrev/motor/canal.js');
  const grafo = (c) => {
    const entra = (n) => c.nodos.filter((x) => x.salidas.includes(n) && x.clase !== 'fuente');
    const master = entra(c.destination)[0] ?? null, bus = master && (entra(master)[0] ?? null);
    const canal = (xf) => {
      // Cada eslabón se valida por CLASE y TIPO: con otra topología queda null y los casos fallan por nombre (no lanzan).
      const es = (n, clase, tipo) => (n && n.clase === clase && (!tipo || n.type === tipo) ? n : null);
      const vol = es(entra(xf)[0], 'gain'), hp = vol && es(entra(vol)[0], 'biquad', 'highpass'), lp = hp && es(entra(hp)[0], 'biquad', 'lowpass'), suma = lp && es(entra(lp)[0], 'gain');
      const bandas = suma ? entra(suma) : [];
      let trim = bandas[0] ?? null;
      for (let i = 0; trim && entra(trim).length && i < 12; i++) trim = entra(trim)[0];
      const porEntrada = (tipo, hz) => bandas.find((b) => entra(b)[0]?.type === tipo && entra(b)[0]?.frequency.value === hz) ?? null;
      return { xf, vol, hp, lp, suma, trim, graves: porEntrada('allpass', 2500), medios: porEntrada('lowpass', 2500), agudos: porEntrada('highpass', 2500) };
    };
    const canales = bus ? entra(bus).map(canal) : [];
    const trimA = c.nodos.find((n) => n.clase === 'fuente' && n.deck === 'A')?.salidas[0] ?? null;
    const A = canales.find((k) => k.trim === trimA) ?? null, B = canales.find((k) => k !== A) ?? null;
    return { master, bus, canales, A, B, volA: A?.vol, volB: B?.vol, xfA: A?.xf, xfB: B?.xf };
  };
  // La firma de un canal: cada rama del trim hasta la suma, y de la suma hasta el bus.
  const desc = (n) => (!n ? '∅' : n.clase === 'biquad' ? `${n.type}@${n.frequency.value}/${Number(n.Q.value.toFixed(4))}` : n.clase);
  const tramo = (n, hasta) => { const out = []; for (let x = n, i = 0; x && x !== hasta && i < 8; x = x.salidas[0], i++) out.push(desc(x)); return out.join(' → '); };
  const firma = (k) => {
    if (!k?.trim || !k.suma) return null;
    const [bajo, alto] = k.trim.salidas;
    const alto2 = alto?.salidas[0];
    return [`trim(${k.trim.salidas.length})`, tramo(bajo, k.suma), `${tramo(alto, null).split(' → ').slice(0, 2).join(' → ')} (${alto2?.salidas.length})`,
      tramo(alto2?.salidas[0], k.suma), tramo(alto2?.salidas[1], k.suma), tramo(k.suma, null)].join(' | ');
  };
  const FIRMA = 'trim(2) | lowpass@250/-3.0103 → lowpass@250/-3.0103 → allpass@2500/0.7071 → gain | highpass@250/-3.0103 → highpass@250/-3.0103 (2)'
    + ' | lowpass@2500/-3.0103 → lowpass@2500/-3.0103 → gain | highpass@2500/-3.0103 → highpass@2500/-3.0103 → gain'
    + ' | gain → lowpass@22050/0.707 → highpass@2/0.707 → gain → gain → gain → gain → destination';
  const tocarA = (m, c) => { m.decks.A.cargarBuffer({ duration: 10 }); m.decks.A.play(); const f = c.nodos.filter((n) => n.clase === 'fuente').at(-1); if (f) f.deck = 'A'; };
  try {
    // Tasa del contexto (sub-paso b).
    const m0 = crearMotor();
    const sinGesto = creados.length;
    const c0 = m0.asegurarContexto();
    ok('motor_por_defecto_44100_interactive', sinGesto === 0 && creados.length === 1 && c0.sampleRate === 44100
      && JSON.stringify(c0.opciones) === JSON.stringify({ sampleRate: 44100, latencyHint: 'interactive' }), { opciones: c0.opciones, sinGesto });
    // DJ-TREN-3, bloque 1: los medidores. Cada uno cuelga de la salida de SU canal (lo que entra al volumen) o del master, un oido
    // por lado con el mono copiado a los dos, y de ahi nada sigue: el destination solo recibe al master.
    {
      const g = grafo(c0), deQuien = (n) => c0.nodos.filter((x) => x.salidas.includes(n));
      const oidos = c0.nodos.filter((n) => n.clase === 'analyser');
      const ramas = c0.nodos.filter((n) => n.clase === 'splitter').map((s) => { const e = deQuien(s)[0]; return { s, e, origen: deQuien(e)[0], suma: `${e?.channelCount} ${e?.channelCountMode} ${e?.channelInterpretation}` }; });
      const de = (n) => ramas.find((r) => r.origen === n);
      const salCanal = (vol) => deQuien(vol)[0];
      ok('medidores_ramas_laterales_en_su_punto', oidos.length === 6 && oidos.every((n) => n.salidas.length === 0 && n.fftSize === 2048) && ramas.length === 3 && ramas.every((r) => r.suma === '2 explicit speakers' && r.s.salidas.length === 2)
        && g.canales.length === 2 && g.canales.every((k) => k.hp && de(k.hp) && k.hp.salidas[0] === k.vol && salCanal(k.vol) === k.hp) && !!de(g.master) && deQuien(c0.destination).length === 1 && deQuien(c0.destination)[0] === g.master,
      { oidos: oidos.length, ramas: ramas.map((r) => r.suma) });
      // Se leen por separado; con todo en silencio y nada sonando se dejan de leer; al sonar vuelven.
      const leer = () => { const n = m0.niveles(); return n && JSON.stringify([n.A, n.B, n.master].map((x) => x.map((v) => Math.round(v * 100) / 100))); };
      const poner = (nodo, a, b) => { const [x, y] = de(nodo).s.salidas; x.nivel = a; y.nivel = b; };
      const [k1, k2] = g.canales;
      poner(k1.hp, 0.5, 0.25); poner(g.master, 1, 0.75);
      const l1 = leer(); poner(k1.hp, 0, 0); poner(k2.hp, 0, 0); poner(g.master, 0, 0);
      const l2 = leer(), antes = oidos[0].lecturas, l3 = leer(), sinLeer = oidos[0].lecturas === antes;
      m0.decks.B.cargarBuffer({ duration: 10 }); m0.decks.B.play(); const l4 = leer(); m0.decks.B.descargar(); c0.state = 'suspended'; const l5 = leer(); c0.state = 'running';
      ok('medidores_por_canal_y_por_lado_y_se_duermen', ['[[0.5,0.25],[0,0],[1,0.75]]', '[[0,0],[0.5,0.25],[1,0.75]]'].includes(l1) && l2 === '[[0,0],[0,0],[0,0]]' && l3 === null && sinLeer && l4 === l2 && l5 === null, { l1, l2, l3, sinLeer, l4, l5 });
    }
    const m48 = crearMotor({ sampleRate: 48000 });
    const c48 = m48.asegurarContexto();
    const mNat = crearMotor({ sampleRate: null });
    const cNat = mNat.asegurarContexto();
    ok('motor_sampleRate_se_puede_cambiar', c48.opciones.sampleRate === 48000 && c48.opciones.latencyHint === 'interactive'
      && JSON.stringify(cNat.opciones) === JSON.stringify({ latencyHint: 'interactive' }) && cNat.sampleRate === 96000, { c48: c48.opciones, nativo: cNat.opciones });
    // 1a T2: el CFX de cada canal nace en su centro con la tasa DEL CONTEXTO (44 100, 48 000 y la nativa falsa, 96 000):
    // lowpass en Nyquist (bypass) y highpass en reposo a 2 Hz, y vuelve a ese objetivo EXACTO (===) al regresar al centro.
    const bypass = [[m0, c0], [m48, c48], [mNat, cNat]].map(([mm, cc]) => {
      const g = grafo(cc);
      const nq = cc.sampleRate / 2;
      const ini = g.canales.map((k) => [k.lp?.frequency.value, k.hp?.frequency.value]);
      mm.fijarFiltroCanal('A', 0.1); mm.fijarFiltroCanal('B', 0.9); mm.fijarFiltroCanal('A', 0.5); mm.fijarFiltroCanal('A', 0.515); mm.fijarFiltroCanal('B', 0.515);
      const vuelta = g.canales.map((k) => [k.lp?.frequency.objetivo(), k.hp?.frequency.objetivo()]);
      return { tasa: cc.sampleRate, n: g.canales.length, ok: g.canales.length === 2 && [...ini, ...vuelta].every(([lp, hp]) => lp === nq && hp === 2), ini, vuelta };
    });
    ok('motor_cfx_centro_exacto_con_la_tasa_del_contexto', bypass.every((b) => b.ok), { bypass });
    m0.cerrar(); m48.cerrar(); mNat.cerrar();

    ok('tau_es_0_01', TAU === 0.01 && Q_FILTRO === 0.707, { TAU, Q_FILTRO });

    // Antes del contexto: los setters sólo guardan.
    const m = crearMotor();
    const antes = creados.length;
    const r0 = [m.fijarVolumen('A', 0.8), m.fijarVolumen('B', 0.3), m.fijarCrossfader(0.25), m.fijarFiltroCanal('A', 0.25), m.fijarFiltroCanal('B', 0.25), m.fijarTrim('A', 0), m.fijarEq('B', 'graves', 0)];
    const mz0 = m.mezcla();
    ok('motor_mezcla_sin_contexto_solo_guarda', r0.every(Boolean) && creados.length === antes && m.contexto() === null
      && mz0.volumen.A === 0.8 && mz0.volumen.B === 0.3 && mz0.crossfader === 0.25 && !('filtro' in mz0) && cerca(mz0.ganancias.volA, 0.64)
      && mz0.tasa === 44100 && mz0.canal.A.cfx === 0.25 && mz0.canal.B.cfx === 0.25 && mz0.canal.A.trim === 0 && mz0.canal.B.graves === 0
      && mz0.frecuencias.A.lp === frecuenciasCfx(0.25, 44100).lp && mz0.frecuencias.B.hp === 2 && mz0.ganancias.B.graves === 0, mz0);
    // 1a T6: la perilla única de V1 (fijarFiltro) y su valor (mezcla.filtro) ya no existen; el CFX se mueve canal por canal.
    ok('motor_sin_perilla_unica_de_v1', typeof m.fijarFiltro === 'undefined' && !('filtro' in mz0) && !('filtro' in MEZCLA_INICIAL) && Object.isFrozen(MEZCLA_INICIAL),
      { fijarFiltro: typeof m.fijarFiltro, mezcla: Object.keys(mz0), inicial: Object.keys(MEZCLA_INICIAL) });

    // Al crear el contexto, esos valores son los INICIALES de cada nodo.
    const c = m.asegurarContexto();
    tocarA(m, c);
    const g = grafo(c);
    const pi = potenciaIgual(0.25), fr = frecuenciasCfx(0.25, 44100);
    ok('motor_valores_guardados_son_iniciales_al_crear', !!g.volA && !!g.volB && cerca(g.volA.gain.value, 0.64) && cerca(g.volB.gain.value, 0.09)
      && cerca(g.xfA.gain.value, pi.a) && cerca(g.xfB.gain.value, pi.b) && [g.A, g.B].every((k) => k?.lp?.frequency.value === fr.lp && k?.hp?.frequency.value === 2)
      && g.A?.trim?.gain.value === gananciaTrim(0) && g.B?.trim?.gain.value === 1 && g.B?.graves?.gain.value === 0 && g.A?.graves?.gain.value === 1
      && g.bus?.gain.value === 1 && g.master?.gain.value === 1,
    { volA: g.volA?.gain.value, volB: g.volB?.gain.value, lpA: g.A?.lp.frequency.value, trimA: g.A?.trim.gain.value });
    // 1a T2: la tira de canal por deck (cadena.js) va entre la fuente y el vol; el filtro de V1 ya no está sobre el bus.
    const firmas = [firma(g.A), firma(g.B)].map((f) => f?.replace(`lowpass@${fr.lp}/`, 'lowpass@22050/'));
    ok('motor_grafo_canal_por_deck_vol_xf_bus_master', firmas[0] === FIRMA && firmas[1] === FIRMA && !!g.A?.trim && g.A !== g.B && g.A.trim !== g.B?.trim
      && c.nodos.filter((n) => n.clase === 'biquad').length === 22 && g.canales.length === 2 && c.nodos.filter((n) => n.clase === 'fuente').at(-1)?.salidas[0] === g.A?.trim,
    { A: firmas[0], B: firmas[1], biquads: c.nodos.filter((n) => n.clase === 'biquad').length });

    // Con contexto: rampas con TAU y currentTime, ninguna escritura de .value.
    const delCanal = (k) => [k.trim.gain, k.graves.gain, k.medios.gain, k.agudos.gain, k.suma.gain, k.lp.frequency, k.hp.frequency, k.lp.Q, k.hp.Q];
    const params = [g.volA.gain, g.volB.gain, g.xfA.gain, g.xfB.gain, ...delCanal(g.A), ...delCanal(g.B), g.bus.gain, g.master.gain];
    const escr0 = params.map((p) => p.escrituras);
    const biq = c.nodos.filter((n) => n.clase === 'biquad');
    const tipos0 = biq.reduce((s, n) => s + n.tiposEscritos, 0);
    c.currentTime = 3.5;
    m.fijarVolumen('A', 0.5); m.fijarVolumen('B', 1); m.fijarCrossfader(0.75); m.fijarFiltroCanal('A', 0.8); m.fijarFiltroCanal('B', 0.8);
    const ult = (p) => p.rampas.at(-1);
    const pi75 = potenciaIgual(0.75), fr6 = frecuenciasCfx(0.8, 44100);
    const rampasOk = [[g.volA.gain, 0.25], [g.volB.gain, 1], [g.xfA.gain, pi75.a], [g.xfB.gain, pi75.b], [g.A.lp.frequency, 22050], [g.A.hp.frequency, fr6.hp], [g.B.lp.frequency, 22050], [g.B.hp.frequency, fr6.hp]]
      .every(([p, v]) => ult(p) && cerca(ult(p).v, v) && ult(p).t === 3.5 && ult(p).tau === TAU);
    ok('motor_setters_rampa_con_tau_sin_escribir_value', rampasOk && params.every((p, i) => p.escrituras === escr0[i]), { rampasOk, escrituras: params.map((p, i) => p.escrituras - escr0[i]) });

    // Crossfader: igual potencia en 5 posiciones (a² + b² = 1), sobre xfA / xfB.
    const xs = [0, 0.25, 0.5, 0.75, 1].map((x) => { m.fijarCrossfader(x); const a = g.xfA.gain.objetivo(), b = g.xfB.gain.objetivo(); return { x, a, b, p: a * a + b * b }; });
    ok('motor_crossfader_potencia_igual', xs.every((r) => cerca(r.p, 1, 1e-12) && cerca(r.a, potenciaIgual(r.x).a) && cerca(r.b, potenciaIgual(r.x).b)) && xs[0].b === 0 && xs[4].a === 0, { xs });

    // El CFX de cada canal (1a T6: el único setter del filtro) en 5 posiciones por canal: sólo frecuencias, nunca .type.
    const fs = [0, 0.25, 0.5, 0.75, 1].map((v) => { m.fijarFiltroCanal('A', v); m.fijarFiltroCanal('B', v); return { v, A: [g.A.lp.frequency.objetivo(), g.A.hp.frequency.objetivo()], B: [g.B.lp.frequency.objetivo(), g.B.hp.frequency.objetivo()] }; });
    const esp = (v) => { const e = frecuenciasCfx(v, 44100); return [e.lp, e.hp]; };
    ok('motor_cfx_canal_solo_frecuencias_sin_cambiar_tipo', biq.reduce((s, n) => s + n.tiposEscritos, 0) === tipos0
      && fs.every((r) => JSON.stringify(r.A) === JSON.stringify(esp(r.v)) && JSON.stringify(r.B) === JSON.stringify(esp(r.v)))
      && fs[0].A[0] === 60 && fs[4].B[1] === 12000 && fs[2].A[0] === 22050 && fs[2].A[1] === 2 && fs[2].B[0] === 22050 && fs[2].B[1] === 2,
    { fs, tipos: biq.reduce((s, n) => s + n.tiposEscritos, 0) - tipos0 });

    // Tira de canal: cada setter lleva SU AudioParam (y sólo ése) con TAU; kill = 0 exacto; el CFX de un canal no toca el otro.
    const cuenta = () => params.map((p) => p.rampas.length);
    const n0 = cuenta();
    c.currentTime = 4.25;
    const rc = [m.fijarTrim('A', 0), m.fijarEq('B', 'medios', 0), m.fijarEq('A', 'agudos', 1), m.fijarFiltroCanal('B', 0)];
    const nuevas = cuenta().map((n, i) => n - n0[i]);
    const tocados = params.map((p, i) => (nuevas[i] ? i : -1)).filter((i) => i >= 0);
    const idx = (p) => params.indexOf(p);
    const sinFiltro = !('filtro' in m.mezcla());
    ok('motor_canal_cada_setter_su_param', rc.every(Boolean)
      && JSON.stringify(tocados) === JSON.stringify([idx(g.A.trim.gain), idx(g.A.agudos.gain), idx(g.B.medios.gain), idx(g.B.lp.frequency), idx(g.B.hp.frequency)].sort((a, b) => a - b))
      && ult(g.A.trim.gain).v === gananciaTrim(0) && ult(g.B.medios.gain).v === 0 && ult(g.A.agudos.gain).v === gananciaBanda(1) && ult(g.B.lp.frequency).v === 60 && ult(g.B.hp.frequency).v === 2
      && [g.A.trim.gain, g.B.medios.gain, g.A.agudos.gain, g.B.lp.frequency].every((p) => ult(p).t === 4.25 && ult(p).tau === TAU)
      && params.every((p, i) => p.escrituras === escr0[i]) && sinFiltro && m.mezcla().canal.A.cfx === 1,
    { tocados, rc, sinFiltro });
    const mzC = m.mezcla();
    ok('motor_mezcla_expone_canal_y_frecuencias', mzC.tasa === 44100 && mzC.canal.A.trim === 0 && mzC.canal.B.medios === 0 && mzC.canal.B.cfx === 0
      && mzC.ganancias.A.trim === gananciaTrim(0) && mzC.ganancias.B.medios === 0 && mzC.frecuencias.B.lp === 60 && mzC.frecuencias.B.hp === 2
      && mzC.frecuencias.A.lp === 22050 && mzC.frecuencias.A.hp === 12000 && Q_LR4 < 0, mzC);

    // Sobreviven a play, seek y cargar otra pista: no se recrean nodos y la fuente nueva va al mismo trim.
    m.fijarVolumen('A', 0.4); m.fijarVolumen('B', 0.7); m.fijarCrossfader(0.3); m.fijarFiltroCanal('A', 0.375); m.fijarFiltroCanal('B', 0.375); m.fijarEq('A', 'graves', 0.2);
    const antesMz = JSON.stringify(m.mezcla());
    const nodosMezcla = c.nodos.filter((n) => n.clase !== 'fuente').length;
    m.decks.A.pausa(); m.decks.A.play(); m.decks.A.seek(4); m.decks.A.cargarBuffer({ duration: 20 }); m.decks.A.play();
    m.decks.B.cargarBuffer({ duration: 30 });
    const fuenteNueva = c.nodos.filter((n) => n.clase === 'fuente').at(-1);
    ok('motor_valores_sobreviven_play_seek_cargar', JSON.stringify(m.mezcla()) === antesMz && c.nodos.filter((n) => n.clase !== 'fuente').length === nodosMezcla
      && fuenteNueva.salidas[0] === g.A.trim && cerca(g.volA.gain.objetivo(), 0.16), { mezcla: m.mezcla() });

    // Valores fuera de rango se recortan; los que no son números (o un lado / una banda que no existen) se descartan.
    const rInv = [m.fijarVolumen('A', NaN), m.fijarVolumen('C', 1), m.fijarCrossfader('0.3'), m.fijarVolumen('B', undefined),
      m.fijarTrim('C', 1), m.fijarTrim('A', NaN), m.fijarEq('A', 'bajos', 0), m.fijarEq('A', 'graves', '0'), m.fijarEq('Z', 'medios', 0), m.fijarFiltroCanal('B', null), m.fijarFiltroCanal('A', -Infinity)];
    const mInv = JSON.stringify(m.mezcla());
    m.fijarVolumen('A', 2); m.fijarCrossfader(-1); m.fijarTrim('A', 2); m.fijarEq('B', 'agudos', -1); m.fijarFiltroCanal('B', 5);
    const mRec = m.mezcla();
    ok('motor_valores_invalidos_se_descartan_y_se_recortan', rInv.every((r) => r === false) && mInv === antesMz
      && mRec.volumen.A === 1 && mRec.crossfader === 0 && mRec.canal.A.trim === 1 && mRec.canal.B.agudos === 0 && mRec.canal.B.cfx === 1, { rInv, mRec });

    // Contexto cerrado (por fuera) y motor cerrado: los setters no lanzan y sólo guardan.
    try {
      c.state = 'closed';
      const n0c = g.volA.gain.rampas.length, t0c = g.A.trim.gain.rampas.length;
      m.fijarVolumen('A', 0.2); m.fijarCrossfader(0.6); m.fijarTrim('A', 0.3); m.fijarEq('A', 'medios', 0.1); m.fijarFiltroCanal('B', 0.2);
      const sinRampa = g.volA.gain.rampas.length === n0c && g.A.trim.gain.rampas.length === t0c;
      m.cerrar();
      m.fijarVolumen('B', 0.1); m.fijarCrossfader(0.9); m.fijarTrim('B', 0.7); m.fijarEq('B', 'graves', 0.6); m.fijarFiltroCanal('A', 0.4);
      ok('motor_setters_no_lanzan_con_contexto_cerrado', sinRampa && m.mezcla().volumen.A === 0.2 && m.mezcla().volumen.B === 0.1
        && m.mezcla().canal.A.trim === 0.3 && m.mezcla().canal.B.trim === 0.7 && m.mezcla().canal.A.cfx === 0.4, { sinRampa });
    } catch (e) { ok('motor_setters_no_lanzan_con_contexto_cerrado', false, { lanzo: String(e) }); }
  } catch (e) {
    // Un grafo que los lectores no reconocen (otra topología) no tumba la suite: los casos que alcanzaron a correr
    // fallan por nombre y éste registra dónde se cortó el bloque. En una corrida sana no aparece.
    ok('motor_bloque_sin_excepcion', false, { lanzo: String(e).split('\n')[0] });
  } finally {
    globalThis.AudioContext = AC0;
  }
}

// ── motor.js · cue a audífonos (sub-paso e2), con AudioContext falsos ──
// ACCue: como ACFalso, más sinkId en el constructor, setSinkId configurable (ACCue.modo: resuelve |
// rechaza con un name | pendiente; vuelve: false = se queda en 'suspended'), getOutputTimestamp (ots),
// start(when, offset) y stop(t) registrados, estados con statechange y oyentes contados. Como Chromium,
// al resolver setSinkId el contexto pasa por 'suspended' y vuelve a 'running' en la tarea siguiente.
{
  const creados = [];
  const err = (name) => Object.assign(new Error(name), { name });
  const espera = (ms = 0) => new Promise((r) => setTimeout(r, ms));
  const listo = async () => { await espera(); await espera(); };
  let sinAtrapar = 0;
  const alRechazo = () => { sinAtrapar++; };
  process.on('unhandledRejection', alRechazo);
  const param = (ini) => {
    const p = { _v: ini, escrituras: 0, rampas: [] };
    Object.defineProperty(p, 'value', { get() { return p._v; }, set(v) { p._v = v; p.escrituras++; } });
    p.setTargetAtTime = (v, t, tau) => { p.rampas.push({ v, t, tau }); };
    return p;
  };
  // e2c: connect(d, salida, entrada) también queda en ctx.conexiones (con los índices); `salidas` sigue igual.
  class Nodo {
    constructor(ctx, clase) { this.context = ctx; this.clase = clase; this.salidas = []; this.desconexiones = 0; ctx.nodos.push(this); }
    connect(d, o = 0, i = 0) {
      this.salidas.push(d);
      (this.context.conexiones ??= []).push({ de: this, a: d, o, i });
      if (d === this.context.destination) this.context.eventos?.push(['conectar-destino', this.clase]);
      return d;
    }
    disconnect() { this.desconexiones++; }
  }
  // e2c: el destination tiene channelCount (2), maxChannelCount (ACCue.maxPorId[sinkId] al aplicar
  // setSinkId; 2 sin dato) y channelInterpretation ('speakers'). Sus escrituras y los setSinkId quedan en
  // ctx.eventos, con el estado del contexto. ACCue.setter: 'lanza' (como el navegador: IndexSizeError si
  // pasa del máximo) | 'recorta' (lo deja en el máximo sin lanzar) | 'lanza-siempre' (lanza con cualquier valor > 2).
  class ACCue {
    constructor(op) {
      this.opciones = op === undefined ? null : JSON.parse(JSON.stringify(op));
      this.sampleRate = op?.sampleRate ?? 96000; this.state = 'running'; this.currentTime = 1.25;
      this.sinkId = op && 'sinkId' in op ? op.sinkId : '';
      this.nodos = []; this.destination = new Nodo(this, 'destination');
      this.sinks = []; this.pendientes = []; this.oy = {}; this.ots = { contextTime: 0, performanceTime: 0 }; this.cierres = 0;
      this.modo = ACCue.modo;
      this.eventos = []; this.conexiones = []; this.maxCanales = 2;
      const yo = this;
      let cuenta = 2, interp = 'speakers';
      Object.defineProperties(this.destination, {
        maxChannelCount: { get: () => yo.maxCanales },
        channelCount: {
          get: () => cuenta,
          set: (v) => {
            yo.eventos.push(['channelCount', v, yo.state]);
            if (ACCue.setter === 'lanza-siempre' && v > 2) throw err('IndexSizeError');
            if (v > yo.maxCanales) { if (ACCue.setter === 'recorta') { cuenta = yo.maxCanales; return; } throw err('IndexSizeError'); }
            cuenta = v;
          },
        },
        channelInterpretation: { get: () => interp, set: (v) => { yo.eventos.push(['channelInterpretation', v, yo.state]); interp = v; } },
      });
      creados.push(this);
    }
    createChannelSplitter(n) { const x = new Nodo(this, 'splitter'); x.n = n; return x; }
    createAnalyser() { const n = new Nodo(this, 'analyser'); n.getFloatTimeDomainData = (b) => b.fill(0); return n; }
    createChannelMerger(n) { const x = new Nodo(this, 'merger'); x.n = n; return x; }
    addEventListener(t, fn) { (this.oy[t] ??= new Set()).add(fn); }
    removeEventListener(t, fn) { this.oy[t]?.delete(fn); }
    emitir(t) { for (const fn of [...(this.oy[t] ?? [])]) fn({ type: t }); }
    ponerEstado(s) { this.state = s; this.emitir('statechange'); }
    oyentes() { return Object.values(this.oy).reduce((s, x) => s + x.size, 0); }
    setSinkId(id) {
      this.sinks.push(id);
      this.eventos.push(['setSinkId', id, this.state]);
      const m = this.modo;
      if (this.state === 'closed') return Promise.reject(err('InvalidStateError'));
      if (m.tipo === 'rechaza') return Promise.reject(err(m.name));
      const aplicar = () => {
        this.sinkId = id;
        this.maxCanales = ACCue.maxPorId[id] ?? 2;
        this.ponerEstado('suspended');
        if (m.vuelve !== false) setTimeout(() => { if (this.state === 'suspended') this.ponerEstado('running'); }, 0);
      };
      if (m.tipo === 'pendiente') return new Promise((res, rej) => this.pendientes.push({ id, resolver: () => { aplicar(); res(); }, rechazar: (n) => rej(err(n)) }));
      aplicar();
      return Promise.resolve();
    }
    getOutputTimestamp() { return { ...this.ots }; }
    createGain() { const n = new Nodo(this, 'gain'); n.gain = param(1); return n; }
    createBiquadFilter() { const n = new Nodo(this, 'biquad'); n.type = 'lowpass'; n.frequency = param(350); n.Q = param(1); return n; }
    createBufferSource() {
      const n = new Nodo(this, 'fuente'); n.inicios = []; n.paradas = [];
      n.start = (when, offset) => { n.inicios.push([when, offset]); };
      n.stop = (t) => { n.paradas.push(t); };
      return n;
    }
    resume() { this.resumes = (this.resumes ?? 0) + 1; return Promise.resolve(); }
    close() { this.cierres++; for (const p of this.pendientes.splice(0)) p.rechazar('InvalidStateError'); this.ponerEstado('closed'); return Promise.resolve(); }
  }
  ACCue.modo = { tipo: 'resuelve' };
  ACCue.setter = 'lanza';
  const AC0 = globalThis.AudioContext;
  globalThis.AudioContext = ACCue;
  const cerca = (a, b, tol = 1e-9) => typeof a === 'number' && Math.abs(a - b) <= tol;
  const ID = 'e21c0e98', NOMBRE = 'Headphones (Elgato Wave:XLR)', ID2 = '9d69141a', NOMBRE2 = 'Altavoces (Sound Blaster AE-7)';
  // e2c: la DDJ-400 con 4 canales (como la midió Oscar en Edge) y la Sound Blaster con 8; los demás, 2.
  const ID_DDJ = 'ddj40001', NOMBRE_DDJ = 'Línea (2- DDJ-400)';
  ACCue.maxPorId = { [ID_DDJ]: 4, [ID2]: 8 };
  const fuentes = (c) => c.nodos.filter((n) => n.clase === 'fuente');
  const gains = (c) => c.nodos.filter((n) => n.clase === 'gain');
  // 1a T3: el contexto de cue arma una tira de canal por deck (cadena.js): 5 Gain (trim, 3 bandas, suma) y 11 biquad cada
  // una. Gains del cue = cueA + cueB + cueVol + 2 × 5.
  const GAINS_CUE = 3 + 2 * 5;
  const { objetivosCanal } = await desde('music-client/src/djrev/motor/cadena.js');
  const { frecuenciasCfx: frCfx } = await desde('music-client/src/djrev/motor/canal.js');
  // El canal del cue que alimenta a cueX, por TOPOLOGÍA y validando clase y tipo (con otra topología, null y el caso
  // falla por nombre): cueX ← hp ← lp ← suma ← 3 bandas ← … ← trim.
  const canalCue = (c, cueX) => {
    const entra = (n) => c.nodos.filter((x) => x.salidas.includes(n) && x.clase !== 'fuente');
    const es = (n, clase, tipo) => (n && n.clase === clase && (!tipo || n.type === tipo) ? n : null);
    const hp = cueX && es(entra(cueX)[0], 'biquad', 'highpass'), lp = hp && es(entra(hp)[0], 'biquad', 'lowpass'), suma = lp && es(entra(lp)[0], 'gain');
    const bandas = suma ? entra(suma) : [];
    let trim = bandas[0] ?? null;
    for (let i = 0; trim && entra(trim).length && i < 12; i++) trim = entra(trim)[0];
    const porEntrada = (tipo, hz) => bandas.find((b) => entra(b)[0]?.type === tipo && entra(b)[0]?.frequency.value === hz) ?? null;
    if (!hp || !lp || !suma || bandas.length !== 3 || trim?.clase !== 'gain') return null;
    return { hp, lp, suma, trim, graves: porEntrada('allpass', 2500), medios: porEntrada('lowpass', 2500), agudos: porEntrada('highpass', 2500) };
  };
  // cueVol = el Gain que va al destination (1-2); cueA/cueB = los Gain que entran a cueVol. cueA es el que se encendió.
  const cuesDe = (c) => { const vol = gains(c).find((x) => x.salidas.includes(c.destination)) ?? null; const ab = vol ? gains(c).filter((x) => x.salidas.includes(vol)) : []; return { vol, ab }; };
  const descC = (n) => (!n ? '∅' : n.clase === 'biquad' ? `${n.type}@${n.frequency.value}/${Number(n.Q.value.toFixed(4))}` : n.clase);
  const tramoC = (n, hasta) => { const out = []; for (let x = n, i = 0; x && x !== hasta && i < 8; x = x.salidas[0], i++) out.push(descC(x)); return out.join(' → '); };
  const firmaCue = (k) => {
    if (!k?.trim || !k.suma) return null;
    const [bajo, alto] = k.trim.salidas;
    const alto2 = alto?.salidas[0];
    return [`trim(${k.trim.salidas.length})`, tramoC(bajo, k.suma), `${tramoC(alto, null).split(' → ').slice(0, 2).join(' → ')} (${alto2?.salidas.length})`,
      tramoC(alto2?.salidas[0], k.suma), tramoC(alto2?.salidas[1], k.suma), tramoC(k.suma, null)].join(' | ');
  };
  const FIRMA_CUE = (nq) => 'trim(2) | lowpass@250/-3.0103 → lowpass@250/-3.0103 → allpass@2500/0.7071 → gain | highpass@250/-3.0103 → highpass@250/-3.0103 (2)'
    + ' | lowpass@2500/-3.0103 → lowpass@2500/-3.0103 → gain | highpass@2500/-3.0103 → highpass@2500/-3.0103 → gain'
    + ` | gain → lowpass@${nq}/0.707 → highpass@2/0.707 → gain → gain → destination`;
  const paramsCanal = (k) => ({ trim: k.trim.gain, graves: k.graves.gain, medios: k.medios.gain, agudos: k.agudos.gain, lp: k.lp.frequency, hp: k.hp.frequency });
  // Los dos canales del cue (cueA = el que recibió la rampa a 1: el cue encendido es siempre el de A en estos casos).
  const canalesCue = (c) => { const { ab } = cuesDe(c); const cA = ab.find((n) => n.gain.rampas.at(-1)?.v === 1) ?? null; const cB = ab.find((n) => n !== cA) ?? null; return { ab, A: canalCue(c, cA), B: canalCue(c, cB) }; };
  // Cada AudioParam del canal en su valor INICIAL = el objetivo del estado con la tasa de ese contexto, sin rampas.
  const nacioDelEstado = (k, est, tasa) => !!k && Object.entries(paramsCanal(k)).every(([n, p]) => p.value === objetivosCanal(est, tasa)[n] && p.rampas.length === 0 && p.escrituras === 1);
  // Un motor con el master creado, una pista en A sonando desde el master t = 10 (cero = 10) y la salida
  // elegida. Relojes: master en 50 (posición 40), cue en 3.
  // (e2c: `salida` = [id, nombre, opciones] de fijarSalidaCue; por defecto los auriculares, sin opciones.)
  const armar = async ({ modo = { tipo: 'resuelve' }, opciones = {}, activar = true, salida = [ID, NOMBRE] } = {}) => {
    ACCue.modo = modo;
    const m = crearMotor(opciones);
    const cm = m.asegurarContexto();
    const buf = { duration: 240 };
    m.decks.A.cargarBuffer(buf);
    cm.currentTime = 10;
    m.decks.A.play();
    cm.currentTime = 50; cm.ots = { contextTime: 49.958, performanceTime: 120000 };
    await m.fijarSalidaCue(...salida);
    let cc = null;
    if (activar) {
      m.fijarCue('A', true);
      cc = m.contextoCue();
      if (cc) { cc.currentTime = 3; cc.ots = { contextTime: 2.95, performanceTime: 120010 }; }
      await listo();
    }
    return { m, cm, cc, buf };
  };
  // Lo que tiene que dar planCue con esos relojes (cue.js, probado en e1).
  const esperado = (desfaseMs, cc, cm, cero = 10, duracion = 240) => {
    const k = offsetRelojes({ salidaMaster: cm.getOutputTimestamp(), salidaCue: cc.getOutputTimestamp(), tiempoMaster: cm.currentTime, tiempoCue: cc.currentTime });
    return planCue({ cero, K: k.K, desfaseMs, cuandoCue: cc.currentTime + GUARDA_CUE, duracion });
  };
  try {
    // Antes de activar un cue no hay contexto de cue: 0 al crear el motor, 1 (el master) al cargar,
    // y elegir la salida sólo la guarda.
    {
      ACCue.modo = { tipo: 'resuelve' };
      const n0 = creados.length;
      const m = crearMotor();
      const alCrear = creados.length - n0;
      m.asegurarContexto();
      const alCargar = creados.length - n0;
      const r = await m.fijarSalidaCue(ID, NOMBRE);
      const e = m.cue();
      ok('motor_cue_sin_contexto_antes_de_activar', alCrear === 0 && alCargar === 1 && creados.length - n0 === 1 && r.ok === true && m.contextoCue() === null
        && e.estado === 'lista' && e.salida === ID && e.nombre === NOMBRE && e.activo.A === false && e.volumen === 0.5 && e.desfaseMs === 0 && e.aviso === null, { alCrear, alCargar, r, e });
      m.cerrar();
    }
    // e4a: abrirSalidaCue() abre la salida elegida SIN contexto (la restaurada) con UN setSinkId; sin salida, ya
    // abierta o en 'error' no hace nada. Cuenta contextos de cue (los creados con sinkId en las opciones).
    const contextosCue = (n0) => creados.slice(n0).filter((c) => c.opciones && 'sinkId' in c.opciones);
    {
      ACCue.modo = { tipo: 'resuelve' };
      const n0 = creados.length;
      const m = crearMotor();
      m.asegurarContexto();
      const sinSalida = await m.abrirSalidaCue();
      const ctxSinSalida = contextosCue(n0).length;
      await m.fijarSalidaCue(ID, NOMBRE, { canales: '1-2' });
      const antes = { ctx: contextosCue(n0).length, estado: m.cue().estado };
      const r = await m.abrirSalidaCue(); await listo();
      const cc = contextosCue(n0);
      const e = m.cue();
      const otra = await m.abrirSalidaCue();
      const tras = contextosCue(n0);
      ok('motor_cue_abrir_salida_pendiente', sinSalida.ok === false && sinSalida.error === 'nada' && ctxSinSalida === 0 && antes.ctx === 0 && antes.estado === 'lista'
        && r.ok === true && cc.length === 1 && JSON.stringify(cc[0].sinks) === JSON.stringify([ID]) && e.estado === 'lista' && m.contextoCue() === cc[0]
        && e.activo.A === false && e.activo.B === false && otra.ok === false && otra.error === 'nada' && tras.length === 1 && tras[0].sinks.length === 1,
      { sinSalida, ctxSinSalida, antes, r, e, sinks: cc.map((c) => c.sinks), otra });
      m.cerrar();
    }
    // abrirSalidaCue y fijarCue en el MISMO gesto, en los dos órdenes: UN contexto y UN setSinkId; el cue queda activo.
    // Y en 'error' (la salida falló) abrirSalidaCue no reintenta.
    {
      const orden = async (primeroCargar) => {
        ACCue.modo = { tipo: 'resuelve' };
        const n0 = creados.length;
        const m = crearMotor();
        m.asegurarContexto();
        await m.fijarSalidaCue(ID, NOMBRE);
        if (primeroCargar) { m.abrirSalidaCue(); m.fijarCue('A', true); } else { m.fijarCue('A', true); m.abrirSalidaCue(); }
        await listo(); await listo();
        const cc = contextosCue(n0);
        const res = { ctx: cc.length, sinks: cc.reduce((s, c) => s + c.sinks.length, 0), estado: m.cue().estado, A: m.cue().activo.A };
        m.cerrar();
        return res;
      };
      const a = await orden(true), b = await orden(false);
      ACCue.modo = { tipo: 'rechaza', name: 'NotFoundError' };
      const n0 = creados.length;
      const m = crearMotor();
      m.asegurarContexto();
      await m.fijarSalidaCue(ID, NOMBRE, { abrir: true });
      const enError = m.cue().estado;
      const ctx0 = contextosCue(n0).length;
      const r = await m.abrirSalidaCue();
      const ctx1 = contextosCue(n0).length;
      m.cerrar();
      ACCue.modo = { tipo: 'resuelve' };
      ok('motor_cue_abrir_salida_y_fijarcue_no_se_pisan', [a, b].every((x) => x.ctx === 1 && x.sinks === 1 && x.estado === 'lista' && x.A === true)
        && enError === 'error' && r.ok === false && r.error === 'nada' && ctx1 === ctx0, { a, b, enError, r, ctx0, ctx1 });
    }
    // fijarSalidaCue sólo acepta un string no vacío (o null); fijarCue sin salida o con otro lado → false.
    {
      const n0 = creados.length;
      const m = crearMotor();
      m.asegurarContexto();
      const sinSalida = m.fijarCue('A', true);
      const malas = await Promise.all(['', 42, undefined, {}, ['x']].map((v) => m.fijarSalidaCue(v)));
      const tras = m.cue();
      await m.fijarSalidaCue(ID, NOMBRE);
      const otroLado = m.fijarCue('C', true);
      const rNull = await m.fijarSalidaCue(null);
      const e = m.cue();
      ok('motor_cue_fijar_salida_valida', sinSalida === false && malas.every((r) => r.ok === false && r.error === 'valor-invalido') && tras.estado === 'sin-salida' && tras.salida === null
        && otroLado === false && rNull.ok === true && e.estado === 'sin-salida' && e.salida === null && e.nombre === '' && creados.length - n0 === 1 && m.contextoCue() === null, { malas, e });
      m.cerrar();
    }
    // Al activar: el 2.º contexto se crea EN EL MISMO clic con sinkId { type: 'none' }, 44 100 e
    // 'interactive'; setSinkId con el id elegido; NO crea nodos hasta que vuelve a 'running'.
    {
      const { m, cm } = await armar({ modo: { tipo: 'resuelve', vuelve: false }, activar: false });
      const n0 = creados.length;
      const act = m.fijarCue('A', true);
      const cc = m.contextoCue();
      const enElClic = { creados: creados.length - n0, estado: m.cue().estado };
      await listo();
      const antesDeRunning = { estado: m.cue().estado, state: cc?.state, gains: cc ? gains(cc).length : null, fuentes: cc ? fuentes(cc).length : null };
      cc?.ponerEstado('running');
      await listo();
      ok('motor_cue_none_y_setSinkId', act === true && enElClic.creados === 1 && enElClic.estado === 'abriendo' && !!cc && cc !== cm
        && JSON.stringify(cc.opciones) === JSON.stringify({ sampleRate: 44100, latencyHint: 'interactive', sinkId: { type: 'none' } })
        && JSON.stringify(cc.sinks) === JSON.stringify([ID]) && antesDeRunning.estado === 'abriendo' && antesDeRunning.state === 'suspended' && antesDeRunning.gains === 0
        && antesDeRunning.fuentes === 0 && m.cue().estado === 'lista' && gains(cc).length === GAINS_CUE && fuentes(cc).length === 1, { opciones: cc?.opciones, sinks: cc?.sinks, enElClic, antesDeRunning, estado: m.cue().estado });
      m.cerrar();
    }
    // Grafo del cue (1a T3): fuente ─ [canal A del cue] ─ cueA ─ cueVol ─ destination, todo en el contexto de cue, sin
    // ninguna conexión con el master (PRE-fader: ni vol, ni xf, ni bus); la fuente usa el MISMO AudioBuffer del deck.
    // El camino por la primera salida de cada nodo: trim → rama de graves (LR4 + allpass) → banda → suma → lp → hp.
    const { m, cm, cc, buf } = await armar();
    {
      const f = fuentes(cc).at(-1);
      const cadena = []; for (let x = f, i = 0; x && i < 14; x = x.salidas[0], i++) cadena.push(x);
      const cruzadas = [...cc.nodos.flatMap((n) => n.salidas.filter((d) => d.context !== cc)), ...cm.nodos.flatMap((n) => n.salidas.filter((d) => d.context !== cm))];
      const { vol: cv, ab } = cuesDe(cc);
      ok('motor_cue_pre_fader', !!f && cadena.map((x) => x.clase).join(' → ') === 'fuente → gain → biquad → biquad → biquad → gain → gain → biquad → biquad → gain → gain → destination'
        && cadena.every((x) => x.context === cc) && cadena[11] === cc.destination && cadena[10] === cv && ab.includes(cadena[9])
        && cadena[7]?.type === 'lowpass' && cadena[8]?.type === 'highpass' && cc.nodos.filter((n) => n.clase === 'biquad').length === 22
        && cruzadas.length === 0 && gains(cc).length === GAINS_CUE,
      { cadena: cadena.map((x) => `${x.clase}@${x.context === cc ? 'cue' : 'master'}`), cruzadas: cruzadas.length });
      ok('motor_cue_mismo_buffer', !!f && f.buffer === buf && fuentes(cm).at(-1).buffer === buf, {});
      // start(when, offset) = planCue con los relojes falsos: K por getOutputTimestamp.
      const e0 = esperado(0, cc, cm);
      ok('motor_cue_start_segun_planCue', !!f && f.inicios.length === 1 && e0.crear && cerca(f.inicios[0][0], e0.cuando) && cerca(f.inicios[0][1], e0.offset)
        && cerca(e0.offset, 40.043, 1e-9) && cerca(e0.cuando, 3.025), { inicio: f?.inicios, e0 });
    }
    // Desfase: + atrasa (offset menor), − adelanta; mismo instante; se resincroniza YA.
    {
      const base = esperado(0, cc, cm);
      const n0 = fuentes(cc).length;
      const r1 = m.fijarDesfaseCue(100);
      const f1 = fuentes(cc).at(-1).inicios[0];
      const r2 = m.fijarDesfaseCue(-100);
      const f2 = fuentes(cc).at(-1).inicios[0];
      ok('motor_cue_desfase_mas_atrasa_menos_adelanta', r1 && r2 && fuentes(cc).length === n0 + 2 && cerca(f1[0], base.cuando) && cerca(f2[0], base.cuando)
        && cerca(base.offset - f1[1], 0.1) && cerca(f2[1] - base.offset, 0.1) && m.cue().desfaseMs === -100, { base, f1, f2 });
      const rec = [m.fijarDesfaseCue(400), m.cue().desfaseMs, m.fijarDesfaseCue(-999), m.cue().desfaseMs, m.fijarDesfaseCue(12.6), m.cue().desfaseMs];
      const n1 = fuentes(cc).length;
      const malas = [m.fijarDesfaseCue(NaN), m.fijarDesfaseCue('12'), m.fijarDesfaseCue(undefined), m.fijarDesfaseCue(Infinity)];
      ok('motor_cue_desfase_recorte_y_basura', JSON.stringify(rec) === JSON.stringify([true, 250, true, -250, true, 13]) && malas.every((x) => x === false)
        && m.cue().desfaseMs === 13 && fuentes(cc).length === n1 && cerca(fuentes(cc).at(-1).inicios[0][1], base.offset - 0.013), { rec, malas });
      m.fijarDesfaseCue(0);
    }
    // Volumen de cue: v², 0,25 inicial (la única escritura de .value), rampas con TAU; basura → false.
    const [cueA, , cueVol] = (() => { const g = gains(cc); const vol = g.find((x) => x.salidas[0] === cc.destination); const ab = g.filter((x) => x !== vol); return [ab[0], ab[1], vol]; })();
    {
      const ini = { v: cueVol.gain.value, escr: cueVol.gain.escrituras };
      cc.currentTime = 4;
      const r = [m.fijarVolumenCue(0.8), m.fijarVolumenCue(NaN), m.fijarVolumenCue('1'), m.fijarVolumenCue(2)];
      const rampas = cueVol.gain.rampas.slice(-2);
      ok('motor_cue_volumen_v2', ini.v === 0.25 && ini.escr === 1 && JSON.stringify(r) === JSON.stringify([true, false, false, true]) && cerca(rampas[0]?.v, 0.64) && rampas[0]?.t === 4
        && rampas[0]?.tau === TAU && rampas[1]?.v === 1 && m.cue().volumen === 1, { ini, r, rampas });
      m.fijarVolumenCue(0.5);
    }
    // Apagar: rampa a 0 con TAU y stop(currentTime + 6·TAU); volver a activar: rampa a 1 y fuente nueva
    // (la vieja se para de golpe).
    {
      cc.currentTime = 7;
      const fAntes = fuentes(cc).at(-1);
      const n0 = fuentes(cc).length;
      const r = m.fijarCue('A', false);
      const rOff = cueA.gain.rampas.at(-1);
      const tras = { n: fuentes(cc).length, paradas: [...fAntes.paradas] };
      const r2 = m.fijarCue('A', true);
      const rOn = cueA.gain.rampas.at(-1);
      ok('motor_cue_apagar_rampa_y_stop', r && rOff?.v === 0 && rOff.t === 7 && rOff.tau === TAU && tras.n === n0 && tras.paradas.length === 1 && cerca(tras.paradas[0], 7 + 6 * TAU)
        && m.cue().activo.A === true && r2 && rOn?.v === 1 && rOn.tau === TAU && fuentes(cc).length === n0 + 1 && fAntes.paradas.length === 2 && fAntes.paradas[1] === undefined && fAntes.desconexiones >= 1,
      { rOff, tras, rOn, paradas: fAntes.paradas });
    }
    // Resincroniza (una fuente nueva por evento) en play, seek, «Al inicio», activar, desfase, cambio de
    // salida y vuelta a 'running'; pausa no crea.
    {
      const n = () => fuentes(cc).length;
      const pasos = {};
      let k = n();
      const paso = (nombre) => { pasos[nombre] = n() - k; k = n(); };
      m.decks.A.pausa(); paso('pausa');
      m.decks.A.play(); paso('play');
      m.decks.A.seek(30); paso('seek');
      m.decks.A.alInicio(); paso('alInicio');
      m.fijarCue('A', false); m.fijarCue('A', true); paso('activar');
      m.fijarDesfaseCue(5); paso('desfase');
      const rs = await m.fijarSalidaCue(ID2, NOMBRE2); await listo(); paso('salida');
      cc.ponerEstado('suspended'); paso('suspended');
      cc.ponerEstado('running'); paso('running');
      ok('motor_cue_resincroniza_en_eventos', JSON.stringify(pasos) === JSON.stringify({ pausa: 0, play: 1, seek: 1, alInicio: 1, activar: 1, desfase: 1, salida: 1, suspended: 0, running: 1 })
        && rs.ok === true && JSON.stringify(cc.sinks) === JSON.stringify([ID, ID2]) && m.contextoCue() === cc && m.cue().salida === ID2 && m.cue().nombre === NOMBRE2, { pasos, rs, sinks: cc.sinks });
      m.fijarDesfaseCue(0);
    }
    // NUNCA en continuo: pasa el tiempo, se mueven los relojes y la mezcla, y no aparece ninguna fuente.
    {
      const n0 = fuentes(cc).length;
      await espera(40);
      cm.currentTime = 80; cc.currentTime = 33;
      m.fijarVolumen('A', 0.3); m.fijarCrossfader(0.9); m.fijarFiltroCanal('A', 0.7); m.fijarVolumen('B', 0.2);
      await espera(40);
      ok('motor_cue_sin_resincronizacion_continua', fuentes(cc).length === n0, { n0, n: fuentes(cc).length });
    }
    // Pausa y fin del deck: la fuente de cue se para de golpe y no se crea otra; con el deck en pausa,
    // activar el cue no crea fuente.
    {
      const f0 = fuentes(cc).at(-1);
      m.decks.A.pausa();
      const n0 = fuentes(cc).length;
      m.fijarCue('A', false); m.fijarCue('A', true);
      const enPausa = fuentes(cc).length - n0;
      m.decks.A.play();
      const f1 = fuentes(cc).at(-1);
      fuentes(cm).at(-1).onended();   // la fuente del master llega al final
      ok('motor_cue_pausa_y_fin_quitan_la_fuente', f0.paradas.includes(undefined) && f0.desconexiones >= 1 && enPausa === 0 && f1 !== f0 && f1.paradas.includes(undefined)
        && f1.desconexiones >= 1 && fuentes(cc).length === n0 + 1 && m.decks.A.estado().sonando === false, { enPausa, p0: f0.paradas, p1: f1.paradas });
      cm.currentTime = 50; m.decks.A.seek(40); m.decks.A.play();
    }
    // Los nodos del cue no reciben escrituras de .value después de crearlos.
    {
      const ps = gains(cc).map((g) => g.gain.escrituras);
      const bq = cc.nodos.filter((n) => n.clase === 'biquad').flatMap((n) => [n.frequency.escrituras, n.Q.escrituras]);
      ok('motor_cue_sin_escrituras_value_tras_crear', ps.length === GAINS_CUE && ps.every((x) => x === 1) && bq.length === 44 && bq.every((x) => x === 1), { ps, bq });
    }
    // Cerrar: los DOS contextos cerrados, sin oyentes en el de cue.
    {
      m.cerrar();
      ok('motor_cue_cerrar_cierra_los_dos', cm.state === 'closed' && cc.state === 'closed' && cc.cierres === 1 && m.contextoCue() === null && cc.oyentes() === 0, { cm: cm.state, cc: cc.state, oy: cc.oyentes() });
    }
    // Con el volumen elegido ANTES de abrir el cue, ése es el inicial del nodo. (Cada motor nuevo que crea
    // su contexto cierra al anterior —duenoActual—, así que estos van después de cerrar el principal.)
    {
      const otro = await armar({ activar: false });
      otro.m.fijarVolumenCue(0.6);
      otro.m.fijarCue('A', true); await listo();
      const occ = otro.m.contextoCue();
      const ovol = gains(occ).find((x) => x.salidas[0] === occ.destination);
      ok('motor_cue_volumen_guardado_es_el_inicial', cerca(ovol.gain.value, 0.36, 1e-12) && ovol.gain.escrituras === 1 && ovol.gain.rampas.length === 0, { v: ovol.gain.value });
      otro.m.cerrar();
    }
    // ── 1a T3: la tira de canal replicada en el cue ──
    // Topología: por lado, la misma firma del master (con el Nyquist del contexto de CUE) entre la fuente y cueX; la fuente
    // de A entra al trim del canal que alimenta a cueA; el de B es otro canal.
    {
      const x = await armar();
      const k = canalesCue(x.cc), nq = x.cc.sampleRate / 2, f = fuentes(x.cc).at(-1);
      ok('motor_cue_canal_topologia', k.ab.length === 2 && !!k.A && !!k.B && k.A.trim !== k.B.trim && firmaCue(k.A) === FIRMA_CUE(nq) && firmaCue(k.B) === FIRMA_CUE(nq)
        && f?.salidas.length === 1 && f.salidas[0] === k.A.trim, { A: firmaCue(k.A), B: firmaCue(k.B), nq });
      x.m.cerrar();
    }
    // Un solo estado: cada setter de la tira lleva SU AudioParam del cue con rampaCue (reloj del CUE, TAU, objetivo con la tasa
    // del cue) y ninguno más; con el cue de A APAGADO sigue llevándolo; el CFX de los dos canales llega al cue. Cero .value.
    {
      const x = await armar();
      const k = canalesCue(x.cc);
      const todos = k.A && k.B ? ['A', 'B'].flatMap((l) => Object.entries(paramsCanal(k[l])).map(([n, p]) => [`${l}.${n}`, p])) : [];
      const escr0 = todos.map(([, p]) => p.escrituras), r0 = todos.map(([, p]) => p.rampas.length);
      const ult = (p) => p.rampas.at(-1);
      const tc = x.cc.sampleRate;
      x.cc.currentTime = 5.5; x.cm.currentTime = 60;
      const rs = [x.m.fijarTrim('A', 0), x.m.fijarEq('B', 'medios', 0), x.m.fijarFiltroCanal('B', 0.1)];
      const tocados = todos.filter(([, p], i) => p.rampas.length > r0[i]).map(([n]) => n).sort();
      const est1 = x.m.mezcla().canal;
      const conReloj = tocados.length > 0 && tocados.every((n) => { const [l, q] = n.split('.'); const r = ult(paramsCanal(k[l])[q]); return r?.t === 5.5 && r.tau === TAU && r.v === objetivosCanal(est1[l], tc)[q]; });
      x.m.fijarCue('A', false);
      const g0 = k.A ? k.A.graves.gain.rampas.length : -1;
      x.cc.currentTime = 6;
      x.m.fijarEq('A', 'graves', 0); x.m.fijarFiltroCanal('A', 0.8); x.m.fijarFiltroCanal('B', 0.8);
      const est2 = x.m.mezcla().canal;
      const apagado = !!k.A && k.A.graves.gain.rampas.length === g0 + 1 && ult(k.A.graves.gain)?.v === 0 && ult(k.A.graves.gain)?.t === 6
        && ['A', 'B'].every((l) => ['lp', 'hp'].every((q) => ult(paramsCanal(k[l])[q])?.v === objetivosCanal(est2[l], tc)[q] && ult(paramsCanal(k[l])[q])?.t === 6));
      ok('motor_cue_canal_sigue_setters', rs.every(Boolean) && JSON.stringify(tocados) === JSON.stringify(['A.trim', 'B.hp', 'B.lp', 'B.medios']) && conReloj && apagado
        && todos.every(([, p], i) => p.escrituras === escr0[i]), { tocados, conReloj, apagado });
      x.m.cerrar();
    }
    // Creado TARDE: con trim, EQ y filtro movidos antes de abrir el cue, su canal nace con esos valores (los del estado, con la
    // tasa del cue): sin rampas desde el centro, una sola escritura de .value por AudioParam.
    {
      const x = await armar({ activar: false });
      x.m.fijarTrim('A', 0.2); x.m.fijarEq('B', 'agudos', 0); x.m.fijarFiltroCanal('A', 0.1); x.m.fijarEq('A', 'medios', 0.8);
      x.m.fijarCue('A', true); await listo();
      const yc = x.m.contextoCue();
      const k = yc ? canalesCue(yc) : {};
      const est = x.m.mezcla().canal;
      ok('motor_cue_canal_creado_tarde', !!yc && nacioDelEstado(k.A, est.A, yc.sampleRate) && nacioDelEstado(k.B, est.B, yc.sampleRate)
        && k.A.trim.gain.value !== 1 && k.B.agudos.gain.value === 0 && k.A.lp.frequency.value < yc.sampleRate / 2,
      { trimA: k.A?.trim.gain.value, lpA: k.A?.lp.frequency.value, agudosB: k.B?.agudos.gain.value });
      x.m.cerrar();
    }
    // Tasa PROPIA: master a 48 000 y cue a 44 100. Al centro, el lowpass de cada uno en SU Nyquist (24 000 y 22 050, exactos);
    // movido, cada objetivo con su tasa; de vuelta al centro, exactos otra vez.
    {
      const x = await armar({ opciones: { sampleRate: 48000 } });
      const k = canalesCue(x.cc);
      const lpM = x.cm.nodos.filter((n) => n.clase === 'biquad' && n.type === 'lowpass' && n.Q.value === 0.707);
      const ini = { master: lpM.map((n) => n.frequency.value), cue: [k.A?.lp.frequency.value, k.B?.lp.frequency.value] };
      x.m.fijarFiltroCanal('A', 0.2);
      const movido = { master: lpM.map((n) => n.frequency.rampas.at(-1)?.v ?? null), cue: k.A?.lp.frequency.rampas.at(-1)?.v };
      x.m.fijarFiltroCanal('A', 0.5);
      const vuelta = { master: lpM.map((n) => n.frequency.rampas.at(-1)?.v ?? n.frequency.value), cue: k.A?.lp.frequency.rampas.at(-1)?.v };
      ok('motor_cue_tasa_propia', x.cm.sampleRate === 48000 && x.cc.sampleRate === 44100 && lpM.length === 2 && ini.master.every((v) => v === 24000) && ini.cue.every((v) => v === 22050)
        && movido.master.includes(frCfx(0.2, 48000).lp) && movido.cue === frCfx(0.2, 44100).lp && movido.cue !== frCfx(0.2, 48000).lp
        && vuelta.master.every((v) => v === 24000) && vuelta.cue === 22050, { ini, movido, vuelta });
      x.m.cerrar();
    }
    // Destruir y reabrir: con el cue cerrado los setters sólo guardan (el contexto viejo no recibe nada); al reabrir, el canal
    // nuevo nace del estado.
    {
      const x = await armar();
      const viejo = x.cc;
      const rampasDe = (c) => c.nodos.reduce((t, n) => t + (n.gain?.rampas.length ?? 0) + (n.frequency?.rampas.length ?? 0), 0);
      await x.m.fijarSalidaCue(null);
      const c0 = rampasDe(viejo);
      let lanzo = null, rs = [];
      try { rs = [x.m.fijarTrim('B', 0.9), x.m.fijarEq('A', 'graves', 0), x.m.fijarFiltroCanal('A', 0.8)]; } catch (e) { lanzo = String(e); }
      const quieto = rampasDe(viejo) === c0;
      await x.m.fijarSalidaCue(ID, NOMBRE); x.m.fijarCue('A', true); await listo();
      const yc = x.m.contextoCue();
      const k = yc ? canalesCue(yc) : {};
      const est = x.m.mezcla().canal;
      ok('motor_cue_reabrir_arma_desde_el_estado', lanzo === null && rs.every(Boolean) && quieto && viejo.state === 'closed' && !!yc && yc !== viejo
        && nacioDelEstado(k.A, est.A, yc.sampleRate) && nacioDelEstado(k.B, est.B, yc.sampleRate) && k.A.graves.gain.value === 0, { lanzo, quieto });
      x.m.cerrar();
    }
    // Setters mientras el cue está 'abriendo' (setSinkId pendiente, sin nodos): no lanzan, no crean nada; al quedar 'lista'
    // el canal nace con lo último del estado.
    {
      const x = await armar({ modo: { tipo: 'pendiente' }, activar: false });
      x.m.fijarCue('A', true);
      const xc = x.m.contextoCue();
      let lanzo = null, rs = [];
      try { rs = [x.m.fijarTrim('A', 0.3), x.m.fijarEq('B', 'graves', 0), x.m.fijarFiltroCanal('B', 0.7), x.m.fijarFiltroCanal('A', 0.3), x.m.fijarFiltroCanal('B', 0.3)]; } catch (e) { lanzo = String(e); }
      const enAbriendo = { estado: x.m.cue().estado, gains: xc ? gains(xc).length : null };
      xc?.pendientes[0]?.resolver(); await listo();
      const k = xc ? canalesCue(xc) : {};
      const est = x.m.mezcla().canal;
      ok('motor_cue_setters_en_abriendo', lanzo === null && rs.every(Boolean) && enAbriendo.estado === 'abriendo' && enAbriendo.gains === 0 && x.m.cue().estado === 'lista'
        && nacioDelEstado(k.A, est.A, xc.sampleRate) && nacioDelEstado(k.B, est.B, xc.sampleRate) && est.A.cfx === 0.3 && est.B.cfx === 0.3, { lanzo, enAbriendo });
      x.m.cerrar();
    }
    // setSinkId que rechaza (NotFoundError): estado 'error', aviso exacto, contexto de cue cerrado, y el
    // master igual (estado, nodos, mezcla, deck sonando).
    {
      const x = await armar({ modo: { tipo: 'rechaza', name: 'NotFoundError' }, activar: false });
      const antes = { state: x.cm.state, nodos: x.cm.nodos.length, mezcla: JSON.stringify(x.m.mezcla()), sonando: x.m.decks.A.estado().sonando, rampas: x.cm.nodos.filter((n) => n.gain).reduce((s, n) => s + n.gain.rampas.length, 0) };
      const act = x.m.fijarCue('A', true);
      const xc = x.m.contextoCue();
      await listo();
      const e = x.m.cue();
      const despues = { state: x.cm.state, nodos: x.cm.nodos.length, mezcla: JSON.stringify(x.m.mezcla()), sonando: x.m.decks.A.estado().sonando, rampas: x.cm.nodos.filter((n) => n.gain).reduce((s, n) => s + n.gain.rampas.length, 0) };
      ok('motor_cue_rechazo_apaga_y_no_toca_master', act === true && !!xc && JSON.stringify(xc.opciones?.sinkId) === JSON.stringify({ type: 'none' }) && e.estado === 'error'
        && e.aviso === 'No se encontró la salida «Headphones (Elgato Wave:XLR)». Audífonos apagados; el master sigue igual.' && xc.state === 'closed' && x.m.contextoCue() === null
        && e.activo.A === false && e.activo.B === false && xc.oyentes() === 0 && gains(xc).length === 0 && JSON.stringify(antes) === JSON.stringify(despues) && x.cm.sinks.length === 0,
      { e, xc: xc?.state, antes, despues });
      // Volver a activar con la salida aún elegida: otro intento (contexto nuevo).
      ACCue.modo = { tipo: 'resuelve' };
      const n0 = creados.length;
      x.m.fijarCue('A', true); await listo();
      ok('motor_cue_tras_error_se_puede_reintentar', creados.length - n0 === 1 && x.m.cue().estado === 'lista' && x.m.cue().aviso === null && x.m.contextoCue() !== xc, { e: x.m.cue() });
      x.m.cerrar();
    }
    // No vuelve a 'running' dentro del tope → error genérico (TimeoutError), contexto cerrado.
    {
      const x = await armar({ modo: { tipo: 'resuelve', vuelve: false }, opciones: { esperaCueMs: 30 }, activar: false });
      x.m.fijarCue('A', true);
      const xc = x.m.contextoCue();
      await espera(80);
      const e = x.m.cue();
      ok('motor_cue_no_llega_a_running', e.estado === 'error' && e.aviso === 'No se pudo abrir la salida de audífonos (TimeoutError). Audífonos apagados; el master sigue igual.'
        && xc.state === 'closed' && x.m.contextoCue() === null && gains(xc).length === 0 && x.cm.state === 'running', { e, xc: xc.state });
      x.m.cerrar();
    }
    // Dos setSinkId seguidos: gana el ÚLTIMO aunque el primero conteste después de pedido el segundo.
    {
      const x = await armar({ modo: { tipo: 'pendiente' }, activar: false });
      const n0 = creados.length;
      x.m.fijarCue('A', true);
      const xc = x.m.contextoCue();
      const p2 = x.m.fijarSalidaCue(ID2, NOMBRE2);
      const sinks = [...xc.sinks];
      xc.pendientes[0].resolver();
      await listo();
      const trasPrimero = { estado: x.m.cue().estado, gains: gains(xc).length };
      xc.pendientes[1].resolver();
      await listo();
      const r2 = await p2;
      ok('motor_cue_dos_setSinkId_gana_el_ultimo', creados.length - n0 === 1 && JSON.stringify(sinks) === JSON.stringify([ID, ID2]) && trasPrimero.estado === 'abriendo' && trasPrimero.gains === 0
        && r2.ok === true && x.m.cue().estado === 'lista' && x.m.cue().salida === ID2 && gains(xc).length === GAINS_CUE && fuentes(xc).length === 1, { sinks, trasPrimero, r2, e: x.m.cue() });
      x.m.cerrar();
    }
    // cerrar() con un setSinkId pendiente: el contexto de cue se cierra y no queda ningún rechazo sin atrapar.
    {
      const x = await armar({ modo: { tipo: 'pendiente' }, activar: false });
      const s0 = sinAtrapar;
      x.m.fijarCue('A', true);
      const xc = x.m.contextoCue();
      let lanzo = null;
      try { x.m.cerrar(); } catch (e) { lanzo = String(e); }
      await espera(20);
      ok('motor_cue_cerrar_con_setSinkId_pendiente', lanzo === null && xc.state === 'closed' && x.cm.state === 'closed' && sinAtrapar === s0 && xc.pendientes.length === 0 && xc.oyentes() === 0,
        { lanzo, xc: xc.state, sinAtrapar: sinAtrapar - s0 });
    }
    // Un motor nuevo que crea su contexto cierra los DOS del anterior (duenoActual).
    {
      const x = await armar();
      const xc = x.m.contextoCue();
      const m2 = crearMotor();
      m2.asegurarContexto();
      ok('motor_cue_dueno_nuevo_cierra_los_dos', x.cm.state === 'closed' && xc.state === 'closed' && x.m.contextoCue() === null && m2.contexto().state === 'running', { cm: x.cm.state, cc: xc.state });
      m2.cerrar();
    }
    // sinkchange que no se pidió → cue apagado ('desconectada'); el de nuestro setSinkId se ignora.
    {
      const x = await armar();
      const xc = x.m.contextoCue();
      xc.emitir('sinkchange');   // sinkId === el pedido: es el nuestro
      const sigue = x.m.cue().estado;
      xc.sinkId = 'otro-id';
      xc.emitir('sinkchange');
      const e = x.m.cue();
      ok('motor_cue_sinkchange_no_pedido_apaga', sigue === 'lista' && e.estado === 'error' && e.aviso === 'Se desconectó «Headphones (Elgato Wave:XLR)». Audífonos apagados; el master sigue igual.'
        && xc.state === 'closed' && e.activo.A === false && x.cm.state === 'running' && x.m.decks.A.estado().sonando, { sigue, e });
      x.m.cerrar();
    }
    // 'error' y 'closed' inesperados → cue apagado con el mismo aviso; el master sigue.
    {
      const x = await armar();
      const xc = x.m.contextoCue();
      xc.emitir('error');
      const e1 = x.m.cue();
      ACCue.modo = { tipo: 'resuelve' };
      x.m.fijarCue('A', true); await listo();
      const yc = x.m.contextoCue();
      yc.ponerEstado('closed');
      const e2 = x.m.cue();
      const txt = 'Se desconectó «Headphones (Elgato Wave:XLR)». Audífonos apagados; el master sigue igual.';
      ok('motor_cue_error_y_closed_inesperados', e1.estado === 'error' && e1.aviso === txt && xc.state === 'closed' && yc !== xc && e2.estado === 'error' && e2.aviso === txt
        && x.m.contextoCue() === null && x.cm.state === 'running', { e1, e2 });
      x.m.cerrar();
    }
    // Los cambios de estado del cue avisan por suscribir(): abriendo → lista, activar, volumen, desfase.
    {
      const x = await armar({ activar: false });
      const vistos = [];
      x.m.suscribir(() => vistos.push(x.m.cue().estado));
      x.m.fijarCue('A', true);
      await listo();
      const n1 = vistos.length;
      x.m.fijarVolumenCue(0.3); x.m.fijarDesfaseCue(10);
      ok('motor_cue_notifica_por_suscribir', vistos.includes('abriendo') && vistos.includes('lista') && vistos.indexOf('abriendo') < vistos.lastIndexOf('lista') && vistos.length === n1 + 2, { vistos });
      x.m.cerrar();
    }
    // ── diagCue (sub-paso e2b) ──
    // Sin contexto de cue → null: motor recién creado, con el master y con la salida elegida (sólo guardada).
    {
      const m = crearMotor();
      const d0 = m.diagCue();
      m.asegurarContexto();
      const d1 = m.diagCue();
      await m.fijarSalidaCue(ID, NOMBRE);
      const d2 = m.diagCue();
      ok('motor_cue_diag_sin_contexto_null', d0 === null && d1 === null && d2 === null && m.contextoCue() === null, { d0, d1, d2 });
      m.cerrar();
    }
    // Con el cue lista: K = la de offsetRelojes con los relojes falsos (por getOutputTimestamp), deriva 0
    // justo tras sincronizar; si el timestamp falso del cue avanza 4 ms más que el del master, deriva −4 ms.
    // Y lo que dice cada contexto.
    {
      const x = await armar();
      const kEsp = offsetRelojes({ salidaMaster: x.cm.getOutputTimestamp(), salidaCue: x.cc.getOutputTimestamp(), tiempoMaster: x.cm.currentTime, tiempoCue: x.cc.currentTime });
      const d0 = x.m.diagCue();
      x.cc.ots = { contextTime: 2.95 + 0.004, performanceTime: 120010 };
      const d1 = x.m.diagCue();
      const fuentesAntes = fuentes(x.cc).length;
      ok('motor_cue_diag_K_y_deriva', !!d0 && d0.fuente === 'salida' && kEsp.fuente === 'salida' && cerca(d0.K, kEsp.K, 1e-12) && cerca(d0.K, 47.018, 1e-9)
        && cerca(d0.derivaMs, 0, 1e-9) && d0.desdeS >= 0 && d0.desdeS < 1
        && !!d1 && cerca(d1.K, kEsp.K - 0.004, 1e-9) && cerca(d1.derivaMs, -4, 1e-6) && d1.derivaMs !== 0
        && d0.contextos.master.state === 'running' && d0.contextos.master.sampleRate === 44100 && d0.contextos.master.sinkId === ''
        && d0.contextos.cue.state === 'running' && d0.contextos.cue.sampleRate === 44100 && d0.contextos.cue.sinkId === ID
        && fuentes(x.cc).length === fuentesAntes && x.m.cue().estado === 'lista', { kEsp, d0, d1 });
      // Después de cerrar() → null.
      x.m.cerrar();
      ok('motor_cue_diag_tras_cerrar_null', x.m.diagCue() === null && x.cc.state === 'closed', { cc: x.cc.state });
    }
    // Sin ninguna sincronización en ESTE contexto de cue (la del contexto anterior no cuenta): deriva y
    // desdeS null, K igual.
    {
      const x = await armar();
      const conSync = x.m.diagCue();
      await x.m.fijarSalidaCue(null);
      x.m.decks.A.pausa();
      await x.m.fijarSalidaCue(ID, NOMBRE);
      x.m.fijarCue('A', true);
      const yc = x.m.contextoCue();
      yc.currentTime = 3; yc.ots = { contextTime: 2.95, performanceTime: 120010 };
      await listo();
      const d = x.m.diagCue();
      ok('motor_cue_diag_sin_sincronizar_deriva_null', conSync?.derivaMs === 0 && yc !== x.cc && x.m.cue().estado === 'lista' && fuentes(yc).length === 0
        && !!d && d.derivaMs === null && d.desdeS === null && cerca(d.K, 47.018, 1e-9) && d.fuente === 'salida', { conSync, d });
      x.m.cerrar();
    }
    // Nunca lanza: con baseLatency/outputLatency/sinkId que lanzan al leerse y getOutputTimestamp roto, el
    // campo queda en null y K cae al respaldo currentTime (50 − 3).
    {
      const x = await armar();
      const boom = () => { throw new Error('leer en un contexto cerrado'); };
      for (const c of [x.cm, x.cc]) {
        Object.defineProperty(c, 'baseLatency', { configurable: true, get: boom });
        Object.defineProperty(c, 'outputLatency', { configurable: true, get: boom });
        c.getOutputTimestamp = boom;
      }
      Object.defineProperty(x.cc, 'sinkId', { configurable: true, get: boom });
      let lanzo = null, d = null;
      try { d = x.m.diagCue(); } catch (e) { lanzo = String(e); }
      ok('motor_cue_diag_no_lanza', lanzo === null && !!d && d.contextos.cue.baseLatency === null && d.contextos.master.baseLatency === null
        && d.contextos.cue.outputLatency === null && d.contextos.cue.sinkId === null && d.contextos.cue.state === 'running'
        && d.fuente === 'currentTime' && cerca(d.K, 47, 1e-12) && cerca(d.derivaMs, (47 - 47.018) * 1000, 1e-6), { lanzo, d });
      x.m.cerrar();
    }
    // ── Canales 3-4 (sub-paso e2c) ──
    const x34 = (extra = {}) => armar({ salida: [ID_DDJ, NOMBRE_DDJ, { canales: '3-4' }], ...extra });
    const escrituras = (c) => c.eventos.filter((e) => e[0] === 'channelCount' || e[0] === 'channelInterpretation');
    // cueVol = el Gain al que se conectan cueA y cueB (dos conexiones desde un Gain).
    const volDe = (c) => gains(c).find((g) => c.conexiones.filter((k) => k.a === g && k.de.clase === 'gain').length === 2) ?? null;
    // Sin opciones, o con '1-2' (también null), el cue es el de siempre: cueVol ─ destination, sin
    // splitter ni merger y SIN una sola escritura en el destination, aunque la salida tenga 4 canales.
    {
      const res = [];
      for (const salida of [[ID, NOMBRE], [ID_DDJ, NOMBRE_DDJ], [ID_DDJ, NOMBRE_DDJ, { canales: '1-2' }], [ID_DDJ, NOMBRE_DDJ, null]]) {
        const x = await armar({ salida });
        const v = volDe(x.cc);
        res.push({
          canales: x.m.cue().canales, estado: x.m.cue().estado, escr: escrituras(x.cc).length, cuenta: x.cc.destination.channelCount, interp: x.cc.destination.channelInterpretation,
          volA: v ? v.salidas.map((n) => n.clase).join() : null, aDestino: x.cc.conexiones.filter((k) => k.a === x.cc.destination).map((k) => k.de.clase).join(),
          clases: [...new Set(x.cc.nodos.map((n) => n.clase))].sort().join(),
        });
        x.m.cerrar();
      }
      ok('motor_cue_canales_por_defecto_igual', res.every((r) => r.canales === '1-2' && r.estado === 'lista' && r.escr === 0 && r.cuenta === 2 && r.interp === 'speakers'
        && r.volA === 'destination' && r.aDestino === 'gain' && r.clases === 'biquad,destination,fuente,gain'), { res });
    }
    // `opciones` inválidas → 'valor-invalido' y no cambia nada (ni canales, ni setSinkId, ni el destination).
    {
      const x = await armar({ salida: [ID_DDJ, NOMBRE_DDJ] });
      const s0 = x.cc.sinks.length;
      const malas = await Promise.all([{ canales: '5-6' }, { canales: 34 }, { canales: '3-4 ' }, { canales: null }, '3-4', ['3-4'], 7].map((o) => x.m.fijarSalidaCue(ID_DDJ, NOMBRE_DDJ, o)));
      const e = x.m.cue();
      ok('motor_cue_canales_valor_invalido', malas.every((r) => r.ok === false && r.error === 'valor-invalido') && e.canales === '1-2' && e.estado === 'lista'
        && x.cc.sinks.length === s0 && escrituras(x.cc).length === 0 && x.m.contextoCue() === x.cc, { malas, e });
      x.m.cerrar();
    }
    // '3-4' en la DDJ (4 canales): cueVol → adaptador → splitter(2) → merger(4) en las entradas 2 y 3 (0 y 1
    // vacías) → destination con 4 canales 'discrete'; el orden; el adaptador; y diagCue.
    {
      const x = await x34();
      const c = x.cc, d = c.destination;
      const vol = volDe(c);
      const de = (n) => c.conexiones.filter((k) => k.de === n);
      const ad = vol ? de(vol)[0]?.a : null;
      const sp = ad ? de(ad)[0]?.a : null;
      const mg = sp ? de(sp)[0]?.a : null;
      const spSal = sp ? de(sp).map((k) => [k.a.clase, k.o, k.i]) : [];
      const alMerger = c.conexiones.filter((k) => k.a === mg).map((k) => k.i).sort();
      const alDestino = c.conexiones.filter((k) => k.a === d).map((k) => k.de.clase);
      ok('motor_cue_canales_34_grafo', x.m.cue().estado === 'lista' && x.m.cue().canales === '3-4' && !!vol && de(vol).length === 1 && ad?.clase === 'gain' && sp?.clase === 'splitter' && sp.n === 2
        && mg?.clase === 'merger' && mg.n === 4 && JSON.stringify(spSal) === JSON.stringify([['merger', 0, 2], ['merger', 1, 3]]) && JSON.stringify(alMerger) === '[2,3]'
        && JSON.stringify(de(mg).map((k) => [k.a.clase, k.o, k.i])) === JSON.stringify([['destination', 0, 0]]) && JSON.stringify(alDestino) === '["merger"]'
        && d.channelCount === 4 && d.channelInterpretation === 'discrete' && fuentes(c).length === 1,
      { spSal, alMerger, alDestino, cuenta: d.channelCount, interp: d.channelInterpretation });
      // Orden: setSinkId → (running) channelCount 4 y 'discrete' → recién entonces la 1.ª conexión al destination.
      const ev = c.eventos.map((e) => e.join(':'));
      const iCuenta = ev.indexOf('channelCount:4:running'), iInterp = ev.indexOf('channelInterpretation:discrete:running');
      const iCon = ev.findIndex((e) => e.startsWith('conectar-destino'));
      ok('motor_cue_canales_34_orden', ev[0] === `setSinkId:${ID_DDJ}:running` && iCuenta > 0 && iInterp > 0 && iCon > iCuenta && iCon > iInterp
        && ev.filter((e) => e.startsWith('conectar-destino')).length === 1, { ev });
      // El adaptador: 2 canales 'explicit' 'speakers' (una pista mono suena en los dos oídos), sin escribir .value.
      ok('motor_cue_canales_34_mono_a_los_dos', ad?.clase === 'gain' && !!ad.gain && ad.channelCount === 2 && ad.channelCountMode === 'explicit' && ad.channelInterpretation === 'speakers'
        && ad.gain.escrituras === 0 && ad.gain.value === 1 && ad.gain.rampas.length === 0, { ad: ad ? { clase: ad.clase, cuenta: ad.channelCount, modo: ad.channelCountMode, interp: ad.channelInterpretation, escr: ad.gain?.escrituras ?? null } : null });
      const dg = x.m.diagCue();
      ok('motor_cue_diag_canales', !!dg && dg.canales === '3-4' && dg.contextos.cue.channelCount === 4 && dg.contextos.cue.maxChannelCount === 4 && dg.contextos.cue.channelInterpretation === 'discrete'
        && dg.contextos.master.channelCount === 2 && dg.contextos.master.maxChannelCount === 2 && dg.contextos.master.channelInterpretation === 'speakers', { dg });
      x.m.cerrar();
    }
    // '3-4' en una salida de 2 canales: fallo controlado ANTES de escribir el destination (con un setter que
    // recorta sin lanzar, sin el chequeo el cue quedaría «andando» en canales que no existen).
    {
      ACCue.setter = 'recorta';
      const s0 = sinAtrapar;
      const x = await armar({ salida: [ID, NOMBRE, { canales: '3-4' }], activar: false });
      const foto = () => JSON.stringify({ mezcla: x.m.mezcla(), nodos: x.cm.nodos.length, state: x.cm.state, sinks: x.cm.sinks.length, escr: escrituras(x.cm).length });
      const antes = foto();
      let lanzo = null, act = null;
      try { act = x.m.fijarCue('A', true); } catch (e) { lanzo = String(e); }
      const xc = x.m.contextoCue();
      await listo(); await espera(5);
      const e = x.m.cue();
      ACCue.setter = 'lanza';
      ok('motor_cue_canales_34_sin_4_falla', lanzo === null && act === true && !!xc && e.estado === 'error'
        && e.aviso === 'La salida «Headphones (Elgato Wave:XLR)» no tiene canales 3-4. Audífonos apagados; el master sigue igual.' && e.activo.A === false
        && xc.state === 'closed' && x.m.contextoCue() === null && escrituras(xc).length === 0 && !xc.nodos.some((n) => n.clase === 'merger')
        && foto() === antes && x.m.decks.A.estado().sonando && sinAtrapar === s0, { e, xc: xc?.state, ev: xc?.eventos.map((v) => v.join(':')), antes, despues: foto() });
      x.m.cerrar();
    }
    // Si el setter lanza aunque maxChannelCount diga 4: aviso genérico con el name (IndexSizeError), cerrado.
    {
      ACCue.setter = 'lanza-siempre';
      const x = await x34();
      const e = x.m.cue();
      ACCue.setter = 'lanza';
      ok('motor_cue_canales_34_setter_lanza', e.estado === 'error' && e.aviso === 'No se pudo abrir la salida de audífonos (IndexSizeError). Audífonos apagados; el master sigue igual.'
        && x.cc.state === 'closed' && x.m.contextoCue() === null && x.cm.state === 'running' && escrituras(x.cm).length === 0, { e });
      x.m.cerrar();
    }
    // En caliente sobre la misma salida: '1-2' → '3-4' y vuelta. Sólo se rearma la etapa: sin setSinkId, sin
    // contexto nuevo, sin fuentes nuevas (no resincroniza) y sin tocar el master.
    {
      const x = await armar({ salida: [ID_DDJ, NOMBRE_DDJ] });
      const c = x.cc, vol = volDe(c);
      const foto = () => ({ sinks: c.sinks.length, creados: creados.length, fuentes: fuentes(c).length, inicios: JSON.stringify(fuentes(c).map((f) => f.inicios)), cm: x.cm.eventos.length + ':' + x.cm.nodos.length, mezcla: JSON.stringify(x.m.mezcla()) });
      const antes = foto();
      const dVol = vol.desconexiones, n0 = c.conexiones.length;
      const r = await x.m.fijarSalidaCue(ID_DDJ, NOMBRE_DDJ, { canales: '3-4' });
      const nuevas = c.conexiones.slice(n0).map((k) => [k.de.clase, k.a.clase, k.o, k.i]);
      ok('motor_cue_canales_caliente_12_a_34', r.ok === true && x.m.cue().canales === '3-4' && x.m.cue().estado === 'lista' && x.m.contextoCue() === c
        && JSON.stringify(foto()) === JSON.stringify(antes) && vol.desconexiones === dVol + 1
        && JSON.stringify(nuevas) === JSON.stringify([['gain', 'gain', 0, 0], ['gain', 'splitter', 0, 0], ['splitter', 'merger', 0, 2], ['splitter', 'merger', 1, 3], ['merger', 'destination', 0, 0]])
        && c.destination.channelCount === 4 && c.destination.channelInterpretation === 'discrete', { r, nuevas, antes, despues: foto() });
      const ad = c.conexiones[n0 + 1]?.de, sp = c.conexiones[n0 + 2]?.de, mg = c.conexiones[n0 + 4]?.de;
      const d1 = [ad, sp, mg, vol].map((n) => n?.desconexiones ?? -1);
      const n1 = c.conexiones.length;
      const r2 = await x.m.fijarSalidaCue(ID_DDJ, NOMBRE_DDJ);   // sin opciones = '1-2'
      const nuevas2 = c.conexiones.slice(n1).map((k) => [k.de.clase, k.a.clase]);
      ok('motor_cue_canales_caliente_34_a_12', r2.ok === true && x.m.cue().canales === '1-2' && x.m.cue().estado === 'lista'
        && JSON.stringify([ad, sp, mg, vol].map((n) => n?.desconexiones ?? -1)) === JSON.stringify(d1.map((v) => v + 1))
        && JSON.stringify(nuevas2) === JSON.stringify([['gain', 'destination']]) && c.destination.channelCount === 2 && c.destination.channelInterpretation === 'speakers'
        && JSON.stringify(foto()) === JSON.stringify(antes), { r2, nuevas2, d1 });
      x.m.cerrar();
    }
    // Con '3-4', cambiar a OTRA salida: el destination vuelve a 2 canales 'speakers' ANTES del setSinkId y se
    // vuelve a mirar maxChannelCount: unos auriculares de 2 canales fallan; la Sound Blaster (8) arma.
    {
      const x = await x34();
      const c = x.cc;
      ACCue.setter = 'recorta';
      const ev0 = c.eventos.length;
      const r = await x.m.fijarSalidaCue(ID, NOMBRE, { canales: '3-4' });
      await listo();
      const ev = c.eventos.slice(ev0).map((e) => e.slice(0, 2).join(':'));
      const e = x.m.cue();
      ACCue.setter = 'lanza';
      x.m.cerrar();
      const y = await x34();
      const r2 = await y.m.fijarSalidaCue(ID2, NOMBRE2, { canales: '3-4' });
      await listo();
      const e2 = y.m.cue();
      ok('motor_cue_canales_otra_salida_rechequea', r.ok === false && r.error === 'sin-canales-3-4' && e.estado === 'error'
        && e.aviso === 'La salida «Headphones (Elgato Wave:XLR)» no tiene canales 3-4. Audífonos apagados; el master sigue igual.'
        && JSON.stringify(ev) === JSON.stringify(['channelCount:2', 'channelInterpretation:speakers', `setSinkId:${ID}`]) && c.state === 'closed'
        && r2.ok === true && e2.estado === 'lista' && e2.salida === ID2 && y.cc.destination.channelCount === 4 && y.cc.destination.channelInterpretation === 'discrete' && y.m.contextoCue() === y.cc,
      { r, ev, e, r2, e2 });
      y.m.cerrar();
    }
    // K, planCue y la resincronización no cambian con '3-4': mismo start(when, offset) que con '1-2' y que planCue.
    {
      const a = await armar({ salida: [ID_DDJ, NOMBRE_DDJ] });
      const ia = fuentes(a.cc).map((f) => f.inicios);
      a.m.cerrar();
      const b = await x34();
      const ib = fuentes(b.cc).map((f) => f.inicios);
      const e0 = esperado(0, b.cc, b.cm);
      ok('motor_cue_canales_planCue_igual', ia.length === 1 && JSON.stringify(ia) === JSON.stringify(ib) && e0.crear && cerca(ib[0][0][0], e0.cuando) && cerca(ib[0][0][1], e0.offset), { ia, ib, e0 });
      b.m.cerrar();
    }
    // fijarSalidaCue(null) vuelve los canales a '1-2'; una salida nueva sin opciones también es '1-2'.
    {
      const x = await x34();
      await x.m.fijarSalidaCue(null);
      const e1 = x.m.cue();
      await x.m.fijarSalidaCue(ID_DDJ, NOMBRE_DDJ);
      const e2 = x.m.cue();
      ok('motor_cue_canales_null_resetea', e1.canales === '1-2' && e1.estado === 'sin-salida' && e2.canales === '1-2' && e2.estado === 'lista' && x.cc.state === 'closed' && x.m.contextoCue() === null, { e1, e2 });
      x.m.cerrar();
    }
    // ── e3a: fijarSalidaCue(id, nombre, { abrir: true }) abre el contexto de cue al ELEGIR la salida ──
    // Un motor con el master creado y A sonando (como armar, sin elegir salida todavía).
    const conMaster = () => {
      const m = crearMotor();
      const cm = m.asegurarContexto();
      m.decks.A.cargarBuffer({ duration: 240 });
      cm.currentTime = 10;
      m.decks.A.play();
      cm.currentTime = 50;
      return { m, cm };
    };
    // Lo que el cue NO debe tocar del master: sus setSinkId, estado y cada AudioParam (valor, escrituras y rampas).
    const fotoMaster = (cm) => JSON.stringify({ sinks: cm.sinks, state: cm.state, params: cm.nodos.map((n) => [n.clase, ...['gain', 'frequency', 'Q'].map((k) => (n[k] ? [n[k].value, n[k].escrituras, n[k].rampas.length] : null))]) });
    // abrir: el contexto de cue se crea EN LA LLAMADA (dentro del clic) con sinkId { type: 'none' }, UN setSinkId
    // con el id, y la promesa resuelve con 'lista' y el contexto abierto; ningún cue activo, sin fuentes de cue,
    // cueA/cueB en 0 (sin rampas) y cueVol al destination.
    {
      ACCue.modo = { tipo: 'resuelve' };
      const n0 = creados.length;
      const { m, cm } = conMaster();
      const p = m.fijarSalidaCue(ID, NOMBRE, { abrir: true });
      const cc = m.contextoCue();
      const enLaLlamada = { creados: creados.length - n0, estado: m.cue().estado };
      const r = await p;
      const e = m.cue();
      const g = cc ? gains(cc) : [];
      const vol = g.find((n) => n.salidas.includes(cc?.destination));
      const AB = g.filter((n) => vol && n.salidas.includes(vol));
      ok('motor_cue_abrir_crea_contexto', r.ok === true && enLaLlamada.creados === 2 && enLaLlamada.estado === 'abriendo' && !!cc && cc !== cm
        && JSON.stringify(cc.opciones) === JSON.stringify({ sampleRate: 44100, latencyHint: 'interactive', sinkId: { type: 'none' } })
        && JSON.stringify(cc.sinks) === JSON.stringify([ID]) && cc.state === 'running' && m.contextoCue() === cc && e.estado === 'lista' && e.salida === ID && e.nombre === NOMBRE
        && e.canales === '1-2' && e.activo.A === false && e.activo.B === false && e.aviso === null && fuentes(cc).length === 0 && g.length === GAINS_CUE && !!vol
        && AB.length === 2 && AB.every((n) => n.gain.value === 0 && n.gain.rampas.length === 0) && cm.sinks.length === 0,
      { r, enLaLlamada, sinks: cc?.sinks, e, fuentes: cc ? fuentes(cc).length : null, gains: g.length, AB: AB.map((n) => [n.gain.value, n.gain.rampas.length]) });
      m.cerrar();
    }
    // abrir con '3-4' en la DDJ-400: la etapa se arma ya (destination a 4 canales 'discrete'), con un solo setSinkId.
    {
      ACCue.modo = { tipo: 'resuelve' };
      const { m } = conMaster();
      const r = await m.fijarSalidaCue(ID_DDJ, NOMBRE_DDJ, { canales: '3-4', abrir: true });
      const cc = m.contextoCue();
      ok('motor_cue_abrir_34_arma_la_etapa', r.ok === true && !!cc && m.cue().estado === 'lista' && m.cue().canales === '3-4' && JSON.stringify(cc.sinks) === JSON.stringify([ID_DDJ])
        && cc.destination.channelCount === 4 && cc.destination.channelInterpretation === 'discrete' && fuentes(cc).length === 0,
      { r, sinks: cc?.sinks, cuenta: cc?.destination.channelCount, interp: cc?.destination.channelInterpretation });
      m.cerrar();
    }
    // abrir con una salida que falla (NotFoundError): 'error' con el aviso de textoAviso, contexto de cue cerrado
    // y el master intacto (sin setSinkId, mismo estado, mismos AudioParam, A sigue sonando). Nunca rechaza.
    {
      const { m, cm } = conMaster();
      const antes = fotoMaster(cm);
      ACCue.modo = { tipo: 'rechaza', name: 'NotFoundError' };
      let lanzo = null, r = null;
      try { r = await m.fijarSalidaCue(ID, NOMBRE, { abrir: true }); } catch (x) { lanzo = String(x); }
      ACCue.modo = { tipo: 'resuelve' };
      const cc = creados.at(-1);
      const e = m.cue();
      ok('motor_cue_abrir_falla_error_y_master_intacto', lanzo === null && r?.ok === false && r.error === 'NotFoundError' && e.estado === 'error'
        && e.aviso === 'No se encontró la salida «Headphones (Elgato Wave:XLR)». Audífonos apagados; el master sigue igual.' && e.salida === ID
        && m.contextoCue() === null && cc !== cm && cc.state === 'closed' && JSON.stringify(cc.sinks) === JSON.stringify([ID])
        && fotoMaster(cm) === antes && cm.state === 'running' && m.decks.A.estado().sonando === true,
      { lanzo, r, e, cc: cc?.state, master: fotoMaster(cm) === antes });
      m.cerrar();
    }
    // Sin `abrir` (o con false), perezoso como hasta e2c: elegir sólo guarda, ningún contexto de cue.
    {
      ACCue.modo = { tipo: 'resuelve' };
      const n0 = creados.length;
      const { m } = conMaster();
      const rs = [await m.fijarSalidaCue(ID, NOMBRE), await m.fijarSalidaCue(ID2, NOMBRE2, { abrir: false }), await m.fijarSalidaCue(ID_DDJ, NOMBRE_DDJ, { canales: '3-4' })];
      const e = m.cue();
      ok('motor_cue_sin_abrir_igual_que_antes', rs.every((r) => r.ok === true) && creados.length - n0 === 1 && m.contextoCue() === null && e.estado === 'lista'
        && e.salida === ID_DDJ && e.canales === '3-4', { rs, creados: creados.length - n0, e });
      m.cerrar();
    }
    // `abrir` que no es booleano → 'valor-invalido' y NADA cambia (ni la salida, ni los canales, ni el estado),
    // sin contexto de cue.
    {
      ACCue.modo = { tipo: 'resuelve' };
      const n0 = creados.length;
      const { m } = conMaster();
      await m.fijarSalidaCue(ID, NOMBRE);
      const antes = JSON.stringify(m.cue());
      const malos = ['si', 'true', 1, 0, null, {}, []];
      const rs = [];
      for (const v of malos) rs.push(await m.fijarSalidaCue(ID2, NOMBRE2, { canales: '3-4', abrir: v }));
      ok('motor_cue_abrir_no_booleano_valor_invalido', rs.every((r) => r.ok === false && r.error === 'valor-invalido') && JSON.stringify(m.cue()) === antes
        && creados.length - n0 === 1 && m.contextoCue() === null, { rs, antes, despues: m.cue() });
      m.cerrar();
    }
    // e3b · cargar OTRA pista en un deck con su cue activo: el cue SIGUE activo, la fuente de cue vieja se para
    // (de golpe, con la del master: cargarBuffer → 'solto') y no se crea otra hasta el play; al dar play, la
    // fuente de cue nueva usa el buffer NUEVO (el mismo objeto que el master).
    {
      const { m, cc } = await armar();
      const f0 = fuentes(cc).at(-1);
      const n0 = fuentes(cc).length;
      const buf2 = { duration: 180 };
      m.decks.A.cargarBuffer(buf2);
      const tras = { activo: m.cue().activo.A, nuevas: fuentes(cc).length - n0, paradaVieja: f0.paradas.includes(undefined), sonando: m.decks.A.estado().sonando };
      m.decks.A.play();
      const f1 = fuentes(cc).at(-1);
      ok('motor_cue_cargar_otra_pista_conserva_activo', tras.activo === true && tras.nuevas === 0 && tras.paradaVieja && tras.sonando === false
        && fuentes(cc).length === n0 + 1 && f1 !== f0 && f1.buffer === buf2 && m.cue().activo.A === true && m.cue().estado === 'lista',
      { tras, nuevaConBuf2: f1?.buffer === buf2 });
      m.cerrar();
    }
    // e3b · cambiar de salida («Usar» otra) con cues activos: el motor los CONSERVA (la UI deja los botones
    // activos); mismo contexto, un setSinkId más, 'lista'.
    {
      const { m, cc } = await armar();
      m.fijarCue('B', true);
      const r = await m.fijarSalidaCue(ID2, NOMBRE2, { abrir: true }); await listo();
      const e = m.cue();
      ok('motor_cue_activo_se_conserva_al_cambiar_salida', r.ok === true && e.activo.A === true && e.activo.B === true && e.estado === 'lista' && e.salida === ID2
        && m.contextoCue() === cc && JSON.stringify(cc.sinks) === JSON.stringify([ID, ID2]), { r, e, sinks: cc.sinks });
      m.cerrar();
    }
    // El master NUNCA recibió setSinkId (todos los contextos sin sinkId en el constructor son masters).
    {
      const masters = creados.filter((c) => !(c.opciones && 'sinkId' in c.opciones));
      const cues = creados.filter((c) => c.opciones && 'sinkId' in c.opciones);
      ok('motor_cue_master_nunca_recibe_setSinkId', masters.length >= 10 && masters.every((c) => c.sinks.length === 0) && cues.length >= 8 && cues.every((c) => c.opciones.sinkId?.type === 'none'),
        { masters: masters.length, cues: cues.length, conSink: masters.filter((c) => c.sinks.length).length });
    }
  } catch (e) {
    ok('motor_cue_sin_excepciones', false, { lanzo: String(e?.stack ?? e) });
  } finally {
    globalThis.AudioContext = AC0;
    await espera(5);
    process.off('unhandledRejection', alRechazo);
  }
}

// ── midi.js (sub-paso d): lo puro ──
{
  const cc = [interpretar([0xb0, 19, 64]), interpretar(new Uint8Array([0xb6, 31, 0])), interpretar([0xbf, 63, 127]), interpretar([0xb1, 51, 5, 99])];
  ok('midi_interpretar_cc_canal_desde_1', JSON.stringify(cc) === JSON.stringify([{ canal: 1, cc: 19, valor: 64 }, { canal: 7, cc: 31, valor: 0 }, { canal: 16, cc: 63, valor: 127 }, { canal: 2, cc: 51, valor: 5 }]), { cc });
  const otros = [[0x90, 60, 100], [0x80, 60, 0], [0x96, 11, 127], [0xe0, 0, 64], [0xc0, 5, 0], [0xa0, 1, 1], [0xd0, 3, 0], [0xf0, 0x7e, 0xf7], [0xf8, 0, 0], [0xfe],
    [0xb0, 19], [], null, undefined, [0xb0, 128, 0], [0xb0, 19, 200], [0xaf, 19, 64]];
  ok('midi_interpretar_ignora_lo_que_no_es_cc', otros.every((b) => interpretar(b) === null));
}
{
  const c = crearCombinador();
  const r = (b) => c.recibir(interpretar(b));
  // Volumen A (1:19): MSB cc 19, LSB cc 51.
  r([0xb0, 19, 0]); const cero = r([0xb0, 51, 0]);
  r([0xb0, 19, 64]); const centro = r([0xb0, 51, 0]);
  r([0xb0, 19, 127]); const max = r([0xb0, 51, 127]);
  r([0xb0, 19, 100]); const medio = r([0xb0, 51, 50]);
  ok('midi_14_bits', cero.pos === 0 && cero.clave === '1:19' && centro.pos === 8192 / 16383 && Math.abs(centro.pos - 0.50003) < 1e-5 && max.pos === 1
    && medio.pos === (100 * 128 + 50) / 16383 && medio.modo === '14 bits', { cero, centro, max, medio });
  // Con 14 bits ya vistos, un MSB solo pone el LSB en 0 (MIDI 1.0) y se aplica ya; el LSB lo completa.
  const soloMsbEn14 = r([0xb0, 19, 64]);
  const completa = r([0xb0, 51, 10]);
  ok('midi_msb_pone_el_lsb_en_0', soloMsbEn14.pos === 8192 / 16383 && completa.pos === 8202 / 16383, { soloMsbEn14, completa });
  // «Solo MSB»: un control que nunca mandó LSB → MSB / 127.
  const c2 = crearCombinador();
  const sm = [c2.recibir(interpretar([0xb1, 19, 64])), c2.recibir(interpretar([0xb1, 19, 127]))];
  ok('midi_solo_msb_es_msb_entre_127', sm[0].pos === 64 / 127 && sm[1].pos === 1 && sm[0].modo === 'solo MSB' && sm[0].clave === '2:19', { sm });
  // «Solo LSB»: un control que nunca mandó MSB → LSB / 127, con la clave del MSB (cc − 32).
  const c3 = crearCombinador();
  const sl = [c3.recibir(interpretar([0xb6, 63, 64])), c3.recibir(interpretar([0xb6, 63, 127]))];
  // … y si después llega el MSB, pasa a 14 bits.
  c3.recibir(interpretar([0xb6, 31, 64])); const despues = c3.recibir(interpretar([0xb6, 63, 1]));
  ok('midi_solo_lsb_es_lsb_entre_127', sl[0].pos === 64 / 127 && sl[1].pos === 1 && sl[0].modo === 'solo LSB' && sl[0].clave === '7:31'
    && despues.pos === 8193 / 16383 && despues.modo === '14 bits', { sl, despues });
  const c4 = crearCombinador();
  const siete = c4.recibir(interpretar([0xb0, 80, 127]));
  ok('midi_cc_64_en_adelante_es_7_bits', siete.pos === 1 && siete.clave === '1:80' && siete.modo === '7 bits', siete);
}
{
  const d = crearDeduplicador();
  const seq = [d.nuevo('1:19', 0.5), d.nuevo('1:19', 0.5), d.nuevo('2:19', 0.5), d.nuevo('1:19', 0.6), d.nuevo('1:19', 0.5)];
  ok('midi_duplicados_mismo_valor_se_descarta', JSON.stringify(seq) === JSON.stringify([true, false, true, true, true]), { seq });
}
// El mapa del DDJ-400 → el setter correcto, con un motor falso que anota las llamadas.
const motorFalso = (log = []) => ({
  log,
  fijarVolumen: (lado, v) => { log.push(['fijarVolumen', lado, v]); return true; },
  fijarCrossfader: (v) => { log.push(['fijarCrossfader', v]); return true; },
  fijarFiltro: (v) => { log.push(['fijarFiltro', v]); return true; },
  fijarTempo: (lado, v) => { log.push(['fijarTempo', lado, v]); return true; },
  tempo: () => ({ pos: 0.5, rango: 10, tasa: 1 }),
  fijarTrim: (lado, v) => { log.push(['fijarTrim', lado, v]); return true; },
  fijarEq: (lado, banda, v) => { log.push(['fijarEq', lado, banda, v]); return true; },
  fijarFiltroCanal: (lado, v) => { log.push(['fijarFiltroCanal', lado, v]); return true; },
  contexto: () => ({ state: 'running', sampleRate: 44100, baseLatency: 0.01, outputLatency: 0.04 }),
  decks: { A: { estado: () => ({ sonando: true }) }, B: { estado: () => ({ sonando: false }) } },
  opciones: { latencyHint: 'interactive' },
  _cierre: null,
  alCerrar(fn) { this._cierre = fn; return () => {}; },
});
{
  // DJ-V2 1a T5: el mapa son DATOS. 13 controles (los números medidos por Oscar: TRIM 04, EQ HI 07, MID 0B, LOW 0F por deck;
  // CFX 17 y 18 en el canal 7); los 13 verificados (2026-12-16: Oscar probó Trim y EQ con la DDJ-400 real); invertir false en
  // todos; congelado. controlesActivos: sin diag los verificados (hoy los 13), con diag todos; con un mapa que tiene uno sin
  // verificar, ése sólo con diag.
  const CLAVES = ['1:19', '2:19', '7:31', '1:4', '1:7', '1:11', '1:15', '2:4', '2:7', '2:11', '2:15', '7:23', '7:24', '1:0', '2:0'];
  const VERIF = CLAVES;
  const mapaUno = { x: { funcion: 'trim', lado: 'A', verificado: false, invertir: false }, y: { funcion: 'trim', lado: 'B', verificado: true, invertir: false } };
  const ent = Object.entries(MAPA_DDJ400);
  const congelado = Object.isFrozen(MAPA_DDJ400) && ent.every(([, c]) => Object.isFrozen(c));
  ok('midi_mapa_ddj400_datos_verificado_e_invertir', JSON.stringify(Object.keys(MAPA_DDJ400).sort()) === JSON.stringify([...CLAVES].sort()) && congelado
    && ent.every(([k, c]) => c.verificado === VERIF.includes(k) && c.invertir === (c.funcion === 'tempo' && SENTIDO_TEMPO < 0))
    && JSON.stringify(Object.keys(controlesActivos(false)).sort()) === JSON.stringify([...VERIF].sort())
    && JSON.stringify(Object.keys(controlesActivos(true)).sort()) === JSON.stringify([...CLAVES].sort())
    && JSON.stringify(Object.keys(controlesActivos(false, mapaUno))) === '["y"]' && JSON.stringify(Object.keys(controlesActivos(true, mapaUno))) === '["x","y"]'
    && JSON.stringify(PERILLAS_MIDI) === JSON.stringify(['trim', 'agudos', 'medios', 'graves', 'filtro']), { mapa: MAPA_DDJ400 });
  // Cada control a SU setter y SU lado (el filtro de cada canal con la posición tal cual, de 0 a 1).
  const mf = motorFalso();
  for (const k of CLAVES) aplicar(mf, MAPA_DDJ400[k], 0.25);
  const sinMapa = aplicar(mf, MAPA_DDJ400['1:5'], 0.5);
  ok('midi_mapa_ddj400_al_setter_correcto', JSON.stringify(mf.log) === JSON.stringify([['fijarVolumen', 'A', 0.25], ['fijarVolumen', 'B', 0.25], ['fijarCrossfader', 0.25],
    ['fijarTrim', 'A', 0.25], ['fijarEq', 'A', 'agudos', 0.25], ['fijarEq', 'A', 'medios', 0.25], ['fijarEq', 'A', 'graves', 0.25],
    ['fijarTrim', 'B', 0.25], ['fijarEq', 'B', 'agudos', 0.25], ['fijarEq', 'B', 'medios', 0.25], ['fijarEq', 'B', 'graves', 0.25],
    ['fijarFiltroCanal', 'A', 0.25], ['fijarFiltroCanal', 'B', 0.25], ['fijarTempo', 'A', SENTIDO_TEMPO < 0 ? 0.75 : 0.25], ['fijarTempo', 'B', SENTIDO_TEMPO < 0 ? 0.75 : 0.25]]) && sinMapa === false && !mf.log.some((x) => x[0] === 'fijarFiltro'), { log: mf.log });
  // invertir: el setter recibe 1 − pos (y nada más cambia).
  const mi = motorFalso();
  aplicar(mi, { ...MAPA_DDJ400['1:4'], invertir: true }, 0.25); aplicar(mi, { ...MAPA_DDJ400['7:24'], invertir: true }, 1); aplicar(mi, MAPA_DDJ400['1:4'], 0.25);
  ok('midi_invertir_da_la_vuelta', JSON.stringify(mi.log) === JSON.stringify([['fijarTrim', 'A', 0.75], ['fijarFiltroCanal', 'B', 0], ['fijarTrim', 'A', 0.25]])
    && valorParaMotor({ invertir: true }, 0.3) === 0.7 && valorParaMotor({ invertir: false }, 0.3) === 0.3, { log: mi.log });
  // Los pares de 14 bits de la tira (LSB = MSB + 32): TRIM A 04/24, LOW B 0F/2F, CFX B 18/38.
  const cb = crearCombinador();
  const t = [[0xb0, 4, 100], [0xb0, 36, 50], [0xb1, 15, 1], [0xb1, 47, 127], [0xb6, 24, 64], [0xb6, 56, 0]].map((b) => cb.recibir(interpretar(b)));
  ok('midi_14_bits_de_la_tira', t[1].clave === '1:4' && t[1].pos === (100 * 128 + 50) / 16383 && t[3].clave === '2:15' && t[3].pos === (128 + 127) / 16383
    && t[5].clave === '7:24' && t[5].pos === 8192 / 16383 && t.every((x) => x.modo !== '7 bits'), { t });
  // El centro de la perilla (MSB 64, LSB 0 = 8192) y su vecino 8191 caen en la zona muerta del CFX del canal: plano.
  const centro = textoPerillaT5('filtro', 'A', valorParaMotor(MAPA_DDJ400['7:23'], 8192 / 16383), 44100);
  const vecino = textoPerillaT5('filtro', 'B', valorParaMotor(MAPA_DDJ400['7:24'], 8191 / 16383), 44100);
  ok('midi_centro_del_filtro_en_zona_muerta', centro === 'Filtro A: plano' && vecino === 'Filtro B: plano' && Math.abs(valorParaMotor(MAPA_DDJ400['7:23'], 8192 / 16383) - 0.50003) < 1e-5,
    { centro, vecino });
}
{
  const col = crearColector();
  for (let i = 1; i <= 100; i++) col.agregar(101 - i);   // desordenado a propósito
  const r100 = col.resumen();
  const circ = crearColector(5000);
  for (let i = 1; i <= 6000; i++) circ.agregar(i);         // se quedan los últimos 5000: 1001..6000
  const r6000 = circ.resumen();
  const impar = crearColector(); [5, 1, 3].forEach((x) => impar.agregar(x));
  circ.reiniciar();
  ok('midi_colector_mediana_p95_circular', r100.n === 100 && r100.mediana === 50.5 && r100.p95 === 95 && r100.max === 100
    && r6000.n === 5000 && r6000.mediana === 3500.5 && r6000.p95 === 5750 && r6000.max === 6000 && impar.resumen().mediana === 3
    && circ.resumen().n === 0 && circ.resumen().mediana === null, { r100, r6000 });
}

// ── midi.js: la conexión, con un navigator.requestMIDIAccess falso ──
{
  const fake = ({ permiso = 'prompt', nombres = ['Otro teclado', 'PIONEER ddj-400 MIDI 1'], rechazo = null } = {}) => {
    const n = { pedidos: [], query: [], permiso };
    class Puerto {
      constructor(nombre, i) { this.id = `in-${i}`; this.name = nombre; this.state = 'connected'; this.oy = new Set(); this.abiertos = 0; }
      addEventListener(t, fn) { if (t === 'midimessage') this.oy.add(fn); }
      removeEventListener(t, fn) { if (t === 'midimessage') this.oy.delete(fn); }
      open() { this.abiertos++; return Promise.resolve(this); }
      enviar(bytes, timeStamp = 100) { for (const fn of [...this.oy]) fn({ data: Uint8Array.from(bytes), timeStamp }); }
    }
    const entradas = new Map(nombres.map((x, i) => [`in-${i}`, new Puerto(x, i)]));
    const acc = { inputs: entradas, outputs: new Map(), oy: new Set(),
      addEventListener(t, fn) { if (t === 'statechange') this.oy.add(fn); }, removeEventListener(t, fn) { if (t === 'statechange') this.oy.delete(fn); },
      cambio(p) { for (const fn of [...this.oy]) fn({ port: p }); } };
    n.requestMIDIAccess = (op) => { n.pedidos.push(op); if (rechazo) return Promise.reject(Object.assign(new Error('no'), { name: rechazo })); n.permiso = 'granted'; return Promise.resolve(acc); };
    n.permissions = { query: async (d) => { n.query.push(d); return { state: n.permiso }; } };
    return { nav: n, acc, entradas, ddj: [...entradas.values()][1], otro: [...entradas.values()][0] };
  };
  const tic = () => new Promise((r) => setTimeout(r, 0));

  // Sin soporte: sin error y con el estado dicho.
  {
    let lanzo = null, est = null;
    try { const cx = crearConexionMidi({ motor: motorFalso(), nav: {} }); est = cx.estado().estado; await cx.conectar(); await cx.autoConectar(); cx.cerrar(); } catch (e) { lanzo = String(e); }
    ok('midi_conexion_sin_soporte_no_lanza', est === 'sin-soporte' && lanzo === null, { est, lanzo });
  }
  // Conectar: un solo requestMIDIAccess({ sysex: false }), la entrada «ddj-400» sin distinguir mayúsculas,
  // UN oyente en ella y ninguno en la otra; el mensaje llega al setter ANTES de medir.
  {
    const F = fake();
    const orden = [];
    const mf = motorFalso(orden);
    const cx = crearConexionMidi({ motor: mf, diag: true, nav: F.nav, ahora: () => { orden.push(['medir']); return 107.75; } });
    const antes = F.nav.pedidos.length;
    await cx.autoConectar();   // permiso 'prompt': NO pide nada
    const trasAuto = F.nav.pedidos.length;
    const p = cx.conectar(); cx.conectar(); await p; await tic();
    const est = cx.estado();
    F.ddj.enviar([0xb0, 19, 64]); F.ddj.enviar([0xb0, 51, 0]);
    ok('midi_conexion_pide_al_clic_y_elige_ddj400', antes === 0 && trasAuto === 0 && F.nav.pedidos.length === 1 && JSON.stringify(F.nav.pedidos[0]) === JSON.stringify({ sysex: false })
      && est.estado === 'conectado' && est.nombre === 'PIONEER ddj-400 MIDI 1' && F.ddj.oy.size === 1 && F.otro.oy.size === 0 && F.acc.oy.size === 1 && F.ddj.abiertos === 1,
    { est, pedidos: F.nav.pedidos, oyentes: [F.ddj.oy.size, F.otro.oy.size, F.acc.oy.size] });
    ok('midi_manejador_setter_antes_de_medir', JSON.stringify(orden) === JSON.stringify([['fijarVolumen', 'A', 64 / 127], ['medir'], ['fijarVolumen', 'A', 8192 / 16383], ['medir']])
      && cx.stats().n === 2 && cx.stats().mediana === 7.75 && cx.stats().sampleRate === 44100 && cx.stats().latencyHint === 'interactive'
      && cx.stats().baseLatency === 0.01 && cx.stats().outputLatency === 0.04, { orden, stats: cx.stats() });
    // Duplicados: el mismo mensaje dos veces → un solo setter.
    const n0 = orden.length;
    F.ddj.enviar([0xb0, 51, 0]); F.ddj.enviar([0xb0, 51, 1]); F.ddj.enviar([0xb0, 51, 1]);
    ok('midi_manejador_descarta_duplicados', orden.length - n0 === 2 && orden[n0 + 1][0] === 'medir', { nuevos: orden.slice(n0) });
    // Desconexión y reconexión por statechange.
    F.ddj.state = 'disconnected'; F.acc.cambio(F.ddj);
    const desc = { ...cx.estado(), oy: F.ddj.oy.size };
    const n1 = orden.length; F.ddj.enviar([0xb0, 51, 9]); const trasDesc = orden.length - n1;
    F.ddj.state = 'connected'; F.acc.cambio(F.ddj);
    const reco = { ...cx.estado(), oy: F.ddj.oy.size };
    F.ddj.enviar([0xb0, 51, 9]);
    ok('midi_conexion_desconecta_y_reconecta', desc.estado === 'desconectado' && desc.oy === 0 && trasDesc === 0 && reco.estado === 'conectado' && reco.oy === 1
      && orden.at(-2)[0] === 'fijarVolumen', { desc, reco });
    // Cerrar el MOTOR cierra la conexión (alCerrar): sin oyentes.
    mf._cierre?.();
    ok('midi_cerrar_el_motor_quita_los_oyentes', F.ddj.oy.size === 0 && F.acc.oy.size === 0 && typeof mf._cierre === 'function', { oy: [F.ddj.oy.size, F.acc.oy.size] });
  }
  // Doble montaje (StrictMode): crear → cerrar → crear, con el permiso ya concedido (autoConectar), y
  // también con el pedido en vuelo al cerrar: al final hay UN oyente de cada uno.
  {
    const F = fake({ permiso: 'granted' });
    const c0 = crearConexionMidi({ motor: motorFalso(), nav: F.nav });
    const pedido = c0.conectar();   // requestMIDIAccess en vuelo…
    c0.cerrar();                    // … y se desmonta antes de que conteste
    await pedido; await tic();
    const c1 = crearConexionMidi({ motor: motorFalso(), nav: F.nav });
    const vuelo = c1.autoConectar();
    c1.cerrar();
    await vuelo; await tic();
    const c2 = crearConexionMidi({ motor: motorFalso(), nav: F.nav });
    await c2.autoConectar(); await tic();
    ok('midi_doble_montaje_un_solo_oyente', F.ddj.oy.size === 1 && F.acc.oy.size === 1 && c2.estado().estado === 'conectado' && c1.estado().estado !== 'conectado'
      && c0.estado().estado !== 'conectado', { oy: [F.ddj.oy.size, F.acc.oy.size], c0: c0.estado(), c1: c1.estado(), c2: c2.estado() });
    c2.cerrar();
  }
  // DJ-V2 1a T5: la conexión con la tira. Sin diag se escuchan los verificados: con el mapa real, los 13 (Trim, EQ y 7:23 /
  // 7:24, cada uno a su canal); con un mapa donde Trim A NO está verificado, ése se ignora y Trim B no. Con diag, cada
  // perilla: UN setter, dentro de silencio(), y DESPUÉS alPerilla(lado, funcion).
  {
    const F = fake({ permiso: 'granted' });
    const log = [];
    const mf = motorFalso(log);
    let callado = false, enSilencio = 0, malSilencio = 0;
    const silencio = (fn) => { callado = true; enSilencio++; try { return fn(); } finally { callado = false; } };
    const mfs = new Proxy(mf, { get(o, k) { const v = o[k]; return typeof v === 'function' && String(k).startsWith('fijar') ? (...a) => { if (String(k) !== 'fijarVolumen' && String(k) !== 'fijarCrossfader' && !callado) malSilencio++; return v.apply(o, a); } : v; } });
    const pintadas = [];
    const cs = crearConexionMidi({ motor: mfs, nav: F.nav, silencio, alPerilla: (l, f) => pintadas.push([l, f, log.length]) });
    await cs.autoConectar(); await tic();
    const par = (st, n, v14) => [[st, n, v14 >> 7], [st, n + 32, v14 & 127]];
    for (const b of [...par(0xb0, 4, 3000), ...par(0xb1, 11, 3000), ...par(0xb6, 23, 4000), ...par(0xb6, 24, 12000)]) F.ddj.enviar(b);
    const sinDiag = log.map((x) => x.slice(0, 3).join(' '));
    cs.cerrar();
    const N = fake({ permiso: 'granted' });
    const logN = [];
    const mapaSinTrimA = { ...MAPA_DDJ400, '1:4': { ...MAPA_DDJ400['1:4'], verificado: false } };
    const cu = crearConexionMidi({ motor: motorFalso(logN), nav: N.nav, mapa: mapaSinTrimA });
    await cu.autoConectar(); await tic();
    for (const b of [...par(0xb0, 4, 3000), ...par(0xb1, 4, 5000)]) N.ddj.enviar(b);
    const sinVerif = logN.map((x) => x.slice(0, 2).join(' '));
    const marcasU = [cu.sinSincronizar('A', 'trim'), cu.sinSincronizar('B', 'trim')];
    cu.cerrar();
    ok('midi_sin_diag_solo_los_verificados', JSON.stringify(sinDiag) === JSON.stringify(['fijarTrim A ' + 23 / 127, 'fijarTrim A ' + 3000 / 16383, 'fijarEq B medios', 'fijarEq B medios',
      'fijarFiltroCanal A ' + 31 / 127, 'fijarFiltroCanal A ' + 4000 / 16383, 'fijarFiltroCanal B ' + 93 / 127, 'fijarFiltroCanal B ' + 12000 / 16383])
      && JSON.stringify(sinVerif) === JSON.stringify(['fijarTrim B', 'fijarTrim B']) && logN[1][2] === 5000 / 16383 && marcasU[0] === false && marcasU[1] === false,
    { sinDiag, sinVerif, marcasU });
    const G = fake({ permiso: 'granted' });
    log.length = 0; pintadas.length = 0; enSilencio = 0;
    const cd = crearConexionMidi({ motor: mfs, diag: true, nav: G.nav, silencio, alPerilla: (l, f) => pintadas.push([l, f, log.length]), ahora: () => 0 });
    await cd.autoConectar(); await tic();
    const PERS = [[0xb0, 4, 'A', 'trim'], [0xb0, 7, 'A', 'agudos'], [0xb0, 11, 'A', 'medios'], [0xb0, 15, 'A', 'graves'], [0xb6, 23, 'A', 'filtro'],
      [0xb1, 4, 'B', 'trim'], [0xb1, 7, 'B', 'agudos'], [0xb1, 11, 'B', 'medios'], [0xb1, 15, 'B', 'graves'], [0xb6, 24, 'B', 'filtro']];
    const cada = PERS.map(([st, cc, lado, funcion], i) => {
      const l0 = log.length, p0 = pintadas.length;
      G.ddj.enviar([st, cc, 10 + i]);   // sólo el MSB: «solo MSB» → (10 + i) / 127
      const nuevos = log.slice(l0), pin = pintadas.slice(p0);
      const esperado = funcion === 'trim' ? ['fijarTrim', lado, (10 + i) / 127] : funcion === 'filtro' ? ['fijarFiltroCanal', lado, (10 + i) / 127] : ['fijarEq', lado, funcion, (10 + i) / 127];
      return { funcion, lado, ok: nuevos.length === 1 && JSON.stringify(nuevos[0]) === JSON.stringify(esperado) && pin.length === 1 && pin[0][0] === lado && pin[0][1] === funcion && pin[0][2] === l0 + 1 };
    });
    const l1 = log.length, s1 = enSilencio;
    G.ddj.enviar([0xb0, 19, 30]); G.ddj.enviar([0xb6, 31, 30]);
    ok('midi_diag_cada_perilla_su_setter_en_silencio_y_luego_pinta', cada.every((x) => x.ok) && malSilencio === 0 && s1 === 10 && enSilencio === s1
      && log.length === l1 + 2 && pintadas.length === 10, { cada, malSilencio, enSilencio, pintadas });
    // La marca «sin sincronizar»: conectado + perilla activa + sin mensaje todavía. Sin diag sólo los dos Filtro.
    const marcas = (cx) => PERS.map(([, , l, f]) => (cx.sinSincronizar(l, f) ? 1 : 0)).join('');
    const H = fake({ permiso: 'granted' });
    let cambios = 0;
    const cm = crearConexionMidi({ motor: motorFalso(), diag: true, nav: H.nav, alCambiar: () => { cambios++; } });
    const antes = marcas(cm);
    await cm.autoConectar(); await tic();
    const alConectar = marcas(cm);
    H.ddj.enviar([0xb0, 4, 64]); H.ddj.enviar([0xb0, 19, 64]);
    const trasTrimA = marcas(cm);
    H.ddj.enviar([0xb1, 4, 64]);   // el mismo cc en el canal 2: Trim B
    const trasTrimB = marcas(cm);
    H.ddj.state = 'disconnected'; H.acc.cambio(H.ddj);
    const desconectado = marcas(cm);
    const c0 = cambios;
    H.ddj.state = 'connected'; H.acc.cambio(H.ddj);
    const reconectado = marcas(cm);
    const I = fake({ permiso: 'granted' });
    const cn = crearConexionMidi({ motor: motorFalso(), nav: I.nav });
    await cn.autoConectar(); await tic();
    const sinDiagMarcas = marcas(cn);
    I.ddj.enviar([0xb6, 24, 64]); I.ddj.enviar([0xb0, 7, 64]);
    const sinDiagTrasB = marcas(cn);
    ok('midi_marca_sin_sincronizar_hasta_el_primer_mensaje', antes === '0000000000' && alConectar === '1111111111' && trasTrimA === '0111111111' && trasTrimB === '0111101111'
      && desconectado === '0000000000' && reconectado === '1111111111' && cambios > c0 && sinDiagMarcas === '1111111111' && sinDiagTrasB === '1011111110',
    { antes, alConectar, trasTrimA, trasTrimB, desconectado, reconectado, sinDiagMarcas, sinDiagTrasB });
    cd.cerrar(); cm.cerrar(); cn.cerrar();
  }
  // Doble montaje (StrictMode) con un mensaje: crear → cerrar → crear, permiso concedido; UN mensaje llega UNA vez al setter
  // (al del motor vivo, ninguno al del motor cerrado).
  {
    const F = fake({ permiso: 'granted' });
    const log0 = [], log1 = [];
    const c0 = crearConexionMidi({ motor: motorFalso(log0), nav: F.nav, diag: true });
    const v0 = c0.autoConectar();
    c0.cerrar();
    await v0; await tic();
    const c1 = crearConexionMidi({ motor: motorFalso(log1), nav: F.nav, diag: true });
    await c1.autoConectar(); await tic();
    F.ddj.enviar([0xb0, 4, 70]);
    const ta = [textoAccesible('trim', 'A', 0.5, 44100, true), textoAccesible('trim', 'A', 0.5, 44100, false), textoAccesible('filtro', 'B', 0.5, 48000, true)];
    ok('midi_texto_accesible_con_la_marca', TEXTO_SIN_SYNC === 'sin sincronizar con la controladora' && ta[0] === 'Trim A 0,0 dB, sin sincronizar con la controladora'
      && ta[1] === 'Trim A 0,0 dB' && ta[1] === textoPerillaT5('trim', 'A', 0.5, 44100) && ta[2] === 'Filtro B: plano, sin sincronizar con la controladora', { ta });
    ok('midi_doble_montaje_un_mensaje_un_setter', log0.length === 0 && log1.length === 1 && log1[0][0] === 'fijarTrim' && F.ddj.oy.size === 1, { log0, log1, oy: F.ddj.oy.size });
    c1.cerrar();
  }
  // Permiso denegado y sin DDJ-400; sin diag no hay stats.
  {
    const F = fake({ rechazo: 'NotAllowedError' });
    const cx = crearConexionMidi({ motor: motorFalso(), nav: F.nav });
    let lanzo = null; try { await cx.conectar(); } catch (e) { lanzo = String(e); }
    const G = fake({ nombres: ['Otro teclado'] });
    const cy = crearConexionMidi({ motor: motorFalso(), nav: G.nav });
    await cy.conectar();
    ok('midi_denegado_y_sin_ddj400', cx.estado().estado === 'denegado' && lanzo === null && cy.estado().estado === 'esperando' && cx.stats === undefined && cx.reiniciar === undefined,
      { cx: cx.estado(), cy: cy.estado() });
  }
}

// ── cue.js (sub-paso e1): lo puro del cue a audífonos ──
{
  const cerca = (a, b, tol = 1e-12) => typeof a === 'number' && Math.abs(a - b) <= tol;
  ok('cue_constantes', DESFASE_MAX_MS === 250 && VOLUMEN_CUE_INICIAL === 0.5, { DESFASE_MAX_MS, VOLUMEN_CUE_INICIAL });

  // recortarDesfase: redondeo al ms, ±250, basura → null.
  const dentro = [0, 1, -1, 12, -120, 249, -249, 250, -250].map(recortarDesfase);
  ok('cue_desfase_dentro_del_rango', JSON.stringify(dentro) === JSON.stringify([0, 1, -1, 12, -120, 249, -249, 250, -250]), { dentro });
  const fuera = [251, 1000, -251, -1e9].map(recortarDesfase);
  ok('cue_desfase_recorta_a_250', JSON.stringify(fuera) === JSON.stringify([250, 250, -250, -250]), { fuera });
  const red = [12.4, 12.5, -12.4, -12.6, 0.4, -0.4, 249.6, -249.6].map(recortarDesfase);
  ok('cue_desfase_redondea_al_ms', JSON.stringify(red) === JSON.stringify([12, 13, -12, -13, 0, 0, 250, -250]) && Object.is(recortarDesfase(-0.4), 0), { red });
  const basura = [NaN, Infinity, -Infinity, undefined, null, '12', {}, []].map(recortarDesfase);
  ok('cue_desfase_no_finito_es_null', basura.every((x) => x === null), { basura });

  // volumenCue: v² con recorte a 0..1; basura → null.
  const vols = [0, 0.5, 1, 0.3, -0.2, 1.7].map(volumenCue);
  ok('cue_volumen_v2_y_recorte', vols[0] === 0 && vols[1] === 0.25 && vols[2] === 1 && cerca(vols[3], 0.09) && vols[4] === 0 && vols[5] === 1
    && volumenCue(VOLUMEN_CUE_INICIAL) === 0.25, { vols });
  const volsMal = [NaN, Infinity, undefined, null, '0.5'].map(volumenCue);
  ok('cue_volumen_no_finito_es_null', volsMal.every((x) => x === null), { volsMal });

  // offsetRelojes: master en 10,000 s cuando performance.now = 2000 ms; cue en 3,000 s cuando
  // performance.now = 2500 ms → master a perf 0 = 8,0; cue a perf 0 = 0,5 → K = 7,5.
  const oM = { contextTime: 10, performanceTime: 2000 }, oC = { contextTime: 3, performanceTime: 2500 };
  const r1 = offsetRelojes({ salidaMaster: oM, salidaCue: oC, tiempoMaster: 99, tiempoCue: 1 });
  ok('cue_relojes_por_salida', r1?.fuente === 'salida' && cerca(r1.K, 7.5), r1);
  const r2 = offsetRelojes({ salidaMaster: oM, salidaCue: { contextTime: 0, performanceTime: 0 }, tiempoMaster: 10.2, tiempoCue: 2.7 });
  ok('cue_relojes_fallback_performance_cero', r2?.fuente === 'currentTime' && cerca(r2.K, 7.5), r2);
  const r3 = [
    offsetRelojes({ salidaMaster: { contextTime: NaN, performanceTime: 5 }, salidaCue: oC, tiempoMaster: 4, tiempoCue: 1 }),
    offsetRelojes({ salidaMaster: oM, salidaCue: { contextTime: 3, performanceTime: Infinity }, tiempoMaster: 4, tiempoCue: 1 }),
    offsetRelojes({ salidaCue: oC, tiempoMaster: 4, tiempoCue: 1 }),
  ];
  ok('cue_relojes_fallback_dato_no_finito', r3.every((r) => r?.fuente === 'currentTime' && r.K === 3), { r3 });
  const r4 = [offsetRelojes({}), offsetRelojes(), offsetRelojes({ salidaMaster: oM, tiempoMaster: 4, tiempoCue: NaN }), offsetRelojes({ tiempoMaster: 4 })];
  ok('cue_relojes_sin_datos_null', r4.every((r) => r === null), { r4 });

  // planCue. Deck que empezó (posición 0) en t = 100 del master; K = 7,5; se quiere arrancar en el cue en
  // t = 93,025 → en el master es 100,525 → posición 0,525 s.
  const base = { cero: 100, K: 7.5, desfaseMs: 0, cuandoCue: 93.025, duracion: 240 };
  const p0 = planCue(base);
  ok('cue_plan_caso_base', p0.crear === true && p0.cuando === 93.025 && cerca(p0.offset, 0.525, 1e-9), p0);
  const pMas = planCue({ ...base, desfaseMs: 120 });
  ok('cue_plan_desfase_positivo_atrasa', pMas.crear && pMas.cuando === p0.cuando && cerca(p0.offset - pMas.offset, 0.12) && pMas.offset < p0.offset, { p0, pMas, dif: p0.offset - pMas.offset });
  const pMenos = planCue({ ...base, desfaseMs: -80 });
  ok('cue_plan_desfase_negativo_adelanta', pMenos.crear && pMenos.cuando === p0.cuando && cerca(pMenos.offset - p0.offset, 0.08) && pMenos.offset > p0.offset, { p0, pMenos, dif: pMenos.offset - p0.offset });
  // Borde: posición 0,525 y desfase +700 ms → offset −0,175: arranca 0,175 s más tarde, desde 0.
  const pBorde = planCue({ ...base, desfaseMs: 700 });
  ok('cue_plan_offset_negativo_retrasa_cuando', pBorde.crear && pBorde.offset === 0 && cerca(pBorde.cuando, 93.025 + 0.175, 1e-9), pBorde);
  // Exactamente en el final (offset = duración, sin error de coma flotante: 2 + 0 − 0 − 0 = 2) también es no crear.
  const pFin = [planCue({ cero: 0, K: 0, desfaseMs: 0, cuandoCue: 2, duracion: 2 }), planCue({ ...base, duracion: 0.4 }), planCue({ ...base, cuandoCue: 400 })];
  ok('cue_plan_pasado_el_final_no_crea', pFin.every((p) => p.crear === false && Object.keys(p).length === 1), { pFin });
  const pMal = ['cero', 'K', 'desfaseMs', 'cuandoCue', 'duracion'].flatMap((k) => [NaN, Infinity, undefined, '1'].map((v) => planCue({ ...base, [k]: v })));
  ok('cue_plan_datos_no_finitos_no_crea', pMal.length === 20 && pMal.every((p) => p.crear === false) && planCue().crear === false, { n: pMal.length });

  // filtrarSalidas con las 8 salidas REALES de la máquina de Oscar (Edge 157, ids recortados a 8; los
  // groupId son los medidos).
  const S = (deviceId, label, groupId) => ({ kind: 'audiooutput', deviceId, label, groupId });
  const OSCAR = [
    S('default', 'Predeterminado - Altavoces (Sound Blaster AE-7)', '34ddd597'),
    S('communications', 'Comunicaciones - Línea (2- DDJ-400) (2b73:0026)', '2c8d69b7'),
    S('dbc8637d', 'Línea (2- DDJ-400) (2b73:0026)', '2c8d69b7'),
    S('e21c0e98', 'Headphones (Elgato Wave:XLR)', '7ce09e67'),
    S('6d69ac2a', 'LG ULTRAWIDE (NVIDIA High Definition Audio)', '6d0c49ac'),
    S('9d69141a', 'Altavoces (Sound Blaster AE-7)', '34ddd597'),
    S('f01f9a0d', 'System (Elgato Virtual Audio)', '756a660f'),
    S('3f2f5763', 'Elgato Wave:XLR (Elgato Virtual Audio)', '494ffa45'),
  ];
  const fs8 = filtrarSalidas(OSCAR);
  ok('cue_salidas_fixture_real_6', fs8.length === 6 && !fs8.some((s) => s.id === 'default' || s.id === 'communications')
    && JSON.stringify(fs8.map((s) => s.id)) === JSON.stringify(['dbc8637d', 'e21c0e98', '6d69ac2a', '9d69141a', 'f01f9a0d', '3f2f5763'])
    && fs8.every((s) => Object.keys(s).join() === 'id,nombre,grupo,esMaster'), { ids: fs8.map((s) => s.id) });
  const masters = fs8.filter((s) => s.esMaster);
  ok('cue_salidas_esmaster_solo_la_ae7', masters.length === 1 && masters[0].id === '9d69141a' && masters[0].nombre === 'Altavoces (Sound Blaster AE-7)' && masters[0].grupo === '34ddd597'
    && fs8.find((s) => s.id === 'dbc8637d').esMaster === false, { masters });
  const sinDefault = filtrarSalidas(OSCAR.slice(1));
  ok('cue_salidas_sin_default_nadie_es_master', sinDefault.length === 6 && sinDefault.every((s) => s.esMaster === false), { n: sinDefault.length });
  // Sin permiso de micrófono: una salida sin id ni nombre (así la da el navegador).
  const sinNombres = [{ kind: 'audiooutput', deviceId: '', label: '', groupId: '' }];
  const conIdSinNombre = [S('9d69141a', '', '34ddd597'), S('e21c0e98', '   ', '7ce09e67')];
  ok('cue_salidas_sin_nombres', filtrarSalidas(sinNombres).length === 0 && hayNombres(sinNombres) === false && filtrarSalidas(conIdSinNombre).length === 0 && hayNombres(conIdSinNombre) === false
    && hayNombres(OSCAR) === true);
  const mixtos = [{ kind: 'audioinput', deviceId: 'mic1', label: 'Micrófono (Elgato Wave:XLR)', groupId: '7ce09e67' }, { kind: 'videoinput', deviceId: 'cam1', label: 'Cámara', groupId: 'x' },
    S('e21c0e98', 'Headphones (Elgato Wave:XLR)', '7ce09e67'), null, 42, { deviceId: 'sinkind', label: 'Sin kind' }];
  const fm = filtrarSalidas(mixtos);
  ok('cue_salidas_ignora_otros_kind', fm.length === 1 && fm[0].id === 'e21c0e98' && hayNombres([mixtos[0], mixtos[1]]) === false, { fm });
  const noArr = [undefined, null, 'x', {}, 42].map(filtrarSalidas);
  ok('cue_salidas_no_arreglo', noArr.every((l) => Array.isArray(l) && l.length === 0) && [undefined, null, {}].every((x) => hayNombres(x) === false));

  // elegirGuardada.
  const ae7 = fs8.find((s) => s.id === '9d69141a'), elg = fs8.find((s) => s.id === 'e21c0e98');
  const g1 = elegirGuardada({ id: 'e21c0e98', nombre: 'Headphones (Elgato Wave:XLR)' }, fs8);
  ok('cue_guardada_por_id', g1.motivo === 'id' && g1.salida === elg, g1);
  const g1b = elegirGuardada({ id: 'e21c0e98', nombre: 'Otro nombre' }, fs8);
  ok('cue_guardada_por_id_gana_al_nombre', g1b.motivo === 'id' && g1b.salida === elg, g1b);
  const g2 = elegirGuardada({ id: 'idviejo1', nombre: 'Altavoces (Sound Blaster AE-7)' }, fs8);
  ok('cue_guardada_por_nombre_si_cambio_el_id', g2.motivo === 'nombre' && g2.salida === ae7, g2);
  const dos = [...fs8, { id: 'zz000001', nombre: 'Headphones (Elgato Wave:XLR)', grupo: '11111111', esMaster: false }];
  const g3 = elegirGuardada({ id: 'idviejo2', nombre: 'Headphones (Elgato Wave:XLR)' }, dos);
  ok('cue_guardada_nombre_ambiguo', g3.motivo === 'ambigua' && g3.salida === null, g3);
  const g4 = [elegirGuardada({ id: 'idviejo3', nombre: 'Audífonos Bluetooth' }, fs8), elegirGuardada({ id: 'idviejo3' }, fs8),
    elegirGuardada({ nombre: 'Headphones (Elgato Wave:XLR)' }, []), elegirGuardada({ id: 'e21c0e98' }, 'no es lista')];
  ok('cue_guardada_ausente', g4.every((g) => g.motivo === 'ausente' && g.salida === null), { g4 });
  const g5 = [null, undefined, 'e21c0e98', 42, [], {}, { id: 5, nombre: null }, { id: '', nombre: '  ' }].map((x) => elegirGuardada(x, fs8));
  ok('cue_guardada_basura_y_sin_guardada', g5.every((g) => g.motivo === 'sin-guardada' && g.salida === null), { g5 });

  // ── e4a: recordar el cue (lo puro) ──
  {
    const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const J = (o) => JSON.stringify(o);
    // u1: leer y validar. Lo ilegible → null (sin borrar: la página lo ignora). activo, volumen y maxChannelCount no se leen.
    const ilegibles = [null, undefined, 42, '', '{roto', '[]', '"x"', 'null', J({ actual: { id: 'a' } }), J({ v: 2, actual: { id: 'a', canales: '1-2' } }), J({ v: '1', actual: { id: 'a' } })];
    const malLeidos = ilegibles.filter((x) => leerCueGuardado(x) !== null);
    const lv = leerCueGuardado(J({ v: 1, activo: { A: true }, volumen: 0.9,
      actual: { id: 'a1', nombre: '  Headphones  ', canales: '3-4', activo: { A: true, B: true }, volumen: 0.9, maxChannelCount: 4 },
      salidas: [{ id: 'a1', nombre: 'H', desfaseMs: 300, usada: 5, activo: true }, { id: 'b', nombre: 'B', desfaseMs: '12' }, { id: '', nombre: ' ' , desfaseMs: 3 }, null, 7,
        { id: 'c', desfaseMs: 12.6 }, { nombre: 'Sólo nombre', desfaseMs: -4, usada: 'x' }] }));
    const sinCanales = leerCueGuardado(J({ v: 1, actual: { id: 'a1', nombre: 'H', maxChannelCount: 4 } }));
    const canalesMalos = ['x', '3-4 ', 34, null, ['3-4']].map((c) => leerCueGuardado(J({ v: 1, actual: { id: 'a1', nombre: 'H', canales: c } })));
    const sinIdNiNombre = leerCueGuardado(J({ v: 1, actual: { id: '', nombre: '  ', canales: '1-2' }, salidas: 'no' }));
    ok('cue_e4_leer_valida_y_descarta', malLeidos.length === 0
      && igual(lv, { actual: { id: 'a1', nombre: 'Headphones', canales: '3-4' }, salidas: [{ id: 'a1', nombre: 'H', desfaseMs: 250, usada: 5 }, { id: 'c', nombre: '', desfaseMs: 13, usada: 0 }, { id: '', nombre: 'Sólo nombre', desfaseMs: -4, usada: 0 }] })
      && igual(sinCanales.actual, { id: 'a1', nombre: 'H', canales: '1-2' }) && canalesMalos.every((g) => g && g.actual === null)
      && igual(sinIdNiNombre, { actual: null, salidas: [] }) && CLAVE_CUE === 'cue' && claveReal(CLAVE_CUE) === 'djCue', { malLeidos, lv, sinCanales, canalesMalos, sinIdNiNombre });
    const diez = Array.from({ length: 10 }, (_, i) => ({ id: `s${i + 1}`, nombre: `S${i + 1}`, desfaseMs: i, usada: i + 1 }));
    const l8 = leerCueGuardado(J({ v: 1, actual: null, salidas: diez }));
    ok('cue_e4_tope_de_salidas', TOPE_SALIDAS === 8 && l8.salidas.length === 8 && igual(l8.salidas.map((s) => s.id), ['s10', 's9', 's8', 's7', 's6', 's5', 's4', 's3']), { ids: l8.salidas.map((s) => s.id) });

    // La lista de Oscar (fs8) y una con DOS «Headphones» crudos iguales (sus visibles: «Headphones» y «Headphones (2)»).
    const D = (deviceId, label, groupId) => ({ kind: 'audiooutput', deviceId, label, groupId });
    const gem = filtrarSalidas([D('default', 'Predeterminado - Altavoces', 'gm'), D('h1', 'Headphones', 'g1'), D('h2', 'Headphones', 'g2'), D('sb', 'Altavoces', 'gm'),
      D('ddj', 'Línea (2- DDJ-400)', 'gm'), D('w', 'Wave', 'gw')]);
    const ACT = (actual, salidas = []) => ({ actual, salidas });
    const res = (g, salidas = gem, estadoLista = 'lista') => decidirRestauracion({ guardado: g, estadoLista, salidas });
    // u2: emparejar. Por id; por nombre CRUDO único (el id cambió → idNuevo); ambigua; ausente; y la trampa del visible.
    const r1 = res(ACT({ id: 'e21c0e98', nombre: 'Headphones (Elgato Wave:XLR)', canales: '1-2' }), fs8);
    const r2 = res(ACT({ id: 'viejo', nombre: 'Headphones (Elgato Wave:XLR)', canales: '1-2' }), fs8);
    const r3 = res(ACT({ id: 'hx', nombre: 'Headphones', canales: '1-2' }));
    const r4 = res(ACT({ id: 'nada', nombre: 'Audífonos Bluetooth', canales: '1-2' }));
    const r5 = res(ACT({ id: 'hx', nombre: 'Headphones (2)', canales: '1-2' }));   // el VISIBLE de h2: no es un nombre crudo
    const r6 = res(ACT({ id: 'h2', nombre: 'Headphones', canales: '1-2' }));        // por id, aunque el nombre esté repetido
    ok('cue_e4_restaurar_empareja', r1.accion === 'restaurar' && r1.salida === elg && r1.idNuevo === null && r1.canales === '1-2'
      && r2.accion === 'restaurar' && r2.salida === elg && r2.idNuevo === 'e21c0e98'
      && r3.accion === 'ambigua' && r3.nombre === 'Headphones' && !r3.salida && r4.accion === 'ausente' && r4.nombre === 'Audífonos Bluetooth' && !r4.salida
      && r5.accion === 'ausente' && !r5.salida && r6.accion === 'restaurar' && r6.salida?.id === 'h2' && r6.idNuevo === null,
    { r1: [r1.accion, r1.salida?.id, r1.idNuevo], r2: [r2.accion, r2.salida?.id, r2.idNuevo], r3: r3.accion, r4: r4.accion, r5: [r5.accion, r5.salida?.id], r6: [r6.accion, r6.salida?.id] });
    // decidirVuelta: mismo id → rearmar (o confirmar con '1-2' en la del master); sólo nombre → pedir «Usar»; ambigua o ausente → nada.
    const v = [decidirVuelta({ id: 'w', nombre: 'Wave', canales: '1-2' }, gem), decidirVuelta({ id: 'w-viejo', nombre: 'Wave', canales: '1-2' }, gem),
      decidirVuelta({ id: 'hx', nombre: 'Headphones', canales: '1-2' }, gem), decidirVuelta({ id: 'zz', nombre: 'Otra', canales: '1-2' }, gem),
      decidirVuelta({ id: 'sb', nombre: 'Altavoces', canales: '1-2' }, gem), decidirVuelta({ id: 'ddj', nombre: 'Línea (2- DDJ-400)', canales: '3-4' }, gem),
      decidirVuelta({ id: 'h2', nombre: 'Headphones', canales: '1-2' }, gem), decidirVuelta(null, gem), decidirVuelta({ id: 'w', nombre: 'Wave' }, 'no')];
    ok('cue_e4_vuelta_por_id_o_nombre', v[0].accion === 'rearmar' && v[0].salida.id === 'w' && v[0].canales === '1-2' && v[1].accion === 'pedir-usar' && v[1].salida.id === 'w'
      && v[2].accion === 'nada' && v[3].accion === 'nada' && v[4].accion === 'confirmar' && v[4].salida.id === 'sb' && v[5].accion === 'rearmar' && v[5].canales === '3-4'
      && v[6].accion === 'rearmar' && v[6].salida.id === 'h2' && v[7].accion === 'nada' && v[8].accion === 'nada', { v: v.map((x) => [x.accion, x.salida?.id, x.canales]) });
    // u3: permiso (sin la lista leída no se decide), master con '1-2' → confirmar, '3-4' sin preguntar, y los canales
    // NUNCA se deducen (ni del nombre «DDJ» ni de un maxChannelCount 4 en la salida o en lo guardado).
    const esperan = ['inactivo', 'pidiendo', 'denegado', 'sin-microfono', 'error', 'sin-nombres', 'sin-soporte', undefined]
      .map((e) => decidirRestauracion({ guardado: ACT({ id: 'w', nombre: 'Wave', canales: '1-2' }), estadoLista: e, salidas: gem }).accion);
    const vacia = res(ACT({ id: 'w', nombre: 'Wave', canales: '1-2' }), [], 'vacia');
    const nadas = [res(null), res(cueVacio()), res(ACT(null, [{ id: 'w', nombre: 'Wave', desfaseMs: 3, usada: 1 }])), decidirRestauracion()].map((x) => x.accion);
    const m12 = res(ACT({ id: 'sb', nombre: 'Altavoces', canales: '1-2' })), m34 = res(ACT({ id: 'ddj', nombre: 'Línea (2- DDJ-400)', canales: '3-4' }));
    const gemMax = gem.map((s) => ({ ...s, maxChannelCount: 4 }));
    const deducir = res(leerCueGuardado(J({ v: 1, actual: { id: 'ddj', nombre: 'Línea (2- DDJ-400)', maxChannelCount: 4 } })), gemMax);
    const deducirW = res(ACT({ id: 'w', nombre: 'Wave', canales: '1-2' }), gemMax);
    ok('cue_e4_restaurar_permiso_master_y_canales', esperan.every((a) => a === 'esperar') && vacia.accion === 'ausente' && nadas.every((a) => a === 'nada')
      && m12.accion === 'confirmar' && m12.salida.id === 'sb' && m12.canales === '1-2' && m34.accion === 'restaurar' && m34.canales === '3-4'
      && deducir.accion === 'confirmar' && deducir.canales === '1-2' && deducirW.accion === 'restaurar' && deducirW.canales === '1-2',
    { esperan, vacia: vacia.accion, nadas, m12: [m12.accion, m12.canales], m34: [m34.accion, m34.canales], deducir: [deducir.accion, deducir.canales], deducirW: deducirW.canales });

    // u4: el desfase por salida. Por id; si no, por nombre crudo único entre lo guardado; repetido o ninguno → null.
    const gd = ACT({ id: 'w', nombre: 'Wave', canales: '1-2' }, [{ id: 'w', nombre: 'Wave', desfaseMs: 12, usada: 2 }, { id: 'h1', nombre: 'Headphones', desfaseMs: 5, usada: 1 },
      { id: 'h2', nombre: 'Headphones', desfaseMs: -7, usada: 1 }, { id: 'x', nombre: 'Altavoces', desfaseMs: 30, usada: 1 }]);
    const sal = (id) => gem.find((s) => s.id === id);
    const dg = [desfaseGuardado(gd, sal('w')), desfaseGuardado(gd, { id: 'w-nuevo', nombre: 'Wave' }), desfaseGuardado(gd, sal('h2')), desfaseGuardado(gd, { id: 'h3', nombre: 'Headphones' }),
      desfaseGuardado(gd, sal('sb')), desfaseGuardado(gd, sal('ddj')), desfaseGuardado(null, sal('w')), desfaseGuardado(gd, null)];
    const conDes = res(gd), porNombre = res(ACT({ id: 'w-viejo', nombre: 'Wave', canales: '1-2' }, [{ id: 'w-viejo', nombre: 'Wave', desfaseMs: -9, usada: 1 }]));
    const rd1 = recordarDesfase(gd, { id: 'w', nombre: 'Wave' }, 999, 50);
    const rd2 = recordarDesfase(gd, { id: 'w', nombre: 'Wave' }, 'x', 50);
    const rd3 = recordarDesfase(null, { id: '', nombre: 'Sólo nombre' }, 4, 9);
    let lleno = cueVacio();
    for (let i = 1; i <= 9; i++) lleno = recordarDesfase(lleno, { id: `s${i}`, nombre: `S${i}` }, i, i);
    ok('cue_e4_desfase_por_salida', igual(dg, [12, 12, -7, null, 30, null, null, null]) && conDes.desfaseMs === 12 && porNombre.desfaseMs === -9 && porNombre.idNuevo === 'w'
      && rd1.salidas.length === 4 && igual(rd1.salidas[0], { id: 'w', nombre: 'Wave', desfaseMs: 250, usada: 50 }) && rd1.salidas.filter((s) => s.id === 'w').length === 1
      && rd2 === gd && igual(rd3.salidas, [{ id: '', nombre: 'Sólo nombre', desfaseMs: 4, usada: 9 }])
      && lleno.salidas.length === 8 && !lleno.salidas.some((s) => s.id === 's1') && lleno.salidas[0].id === 's9', { dg, rd1: rd1.salidas, lleno: lleno.salidas.map((s) => s.id) });
    // migrarId: actual y su entrada pasan al id nuevo; si ya había una entrada con el nuevo, gana ésa.
    const mg = migrarId(ACT({ id: 'w-viejo', nombre: 'Wave', canales: '3-4' }, [{ id: 'w-viejo', nombre: 'Wave', desfaseMs: -9, usada: 1 }, { id: 'o', nombre: 'O', desfaseMs: 1, usada: 1 }]), 'w-viejo', 'w');
    const mg2 = migrarId(ACT({ id: 'w-viejo', nombre: 'Wave', canales: '1-2' }, [{ id: 'w-viejo', nombre: 'Wave', desfaseMs: -9, usada: 1 }, { id: 'w', nombre: 'Wave', desfaseMs: 4, usada: 2 }]), 'w-viejo', 'w');
    const mgNada = [migrarId(gd, 'w', ''), migrarId(gd, 'w', 'w'), migrarId(gd, 'w', null)];
    ok('cue_e4_migrar_id', igual(mg, ACT({ id: 'w', nombre: 'Wave', canales: '3-4' }, [{ id: 'w', nombre: 'Wave', desfaseMs: -9, usada: 1 }, { id: 'o', nombre: 'O', desfaseMs: 1, usada: 1 }]))
      && mg2.actual.id === 'w' && igual(mg2.salidas, [{ id: 'w', nombre: 'Wave', desfaseMs: 4, usada: 2 }]) && mgNada.every((x) => x === gd), { mg, mg2 });

    // u5: el almacén nunca lanza: obtener el storage lanza (cookies bloqueadas), no hay storage, getItem lanza, setItem
    // lanza (lleno); y con uno que funciona, ida y vuelta.
    const lanza = (name) => () => { throw Object.assign(new Error(name), { name }); };
    const mapa = new Map();
    const bueno = { getItem: (k) => (mapa.has(k) ? mapa.get(k) : null), setItem: (k, v) => { mapa.set(k, String(v)); } };
    const casos = {
      getterLanza: crearAlmacen(lanza('SecurityError')),
      sinStorage: crearAlmacen(() => undefined),
      noEsStorage: crearAlmacen(() => ({ getItem: 1 })),
      getItemLanza: crearAlmacen(() => ({ getItem: lanza('SecurityError'), setItem: () => {} })),
      setItemLanza: crearAlmacen(() => ({ getItem: () => 'x', setItem: lanza('QuotaExceededError') })),
      noEsTexto: crearAlmacen(() => ({ getItem: () => 42, setItem: () => {} })),
      sinGetter: crearAlmacen(),   // 1a T6: sin getter por defecto, almacén vacío
    };
    let lanzo = null;
    const vistos = {};
    try { for (const [k, a] of Object.entries(casos)) vistos[k] = [a.leer(CLAVE_CUE), a.escribir(CLAVE_CUE, 'v')]; } catch (e) { lanzo = String(e?.name ?? e); }
    const ab = crearAlmacen(() => bueno);
    const escrito = ab.escribir(CLAVE_CUE, serializarCue(recordarActual(cueVacio(), { id: 'w', nombre: 'Wave', canales: '3-4' })));
    const vuelta = leerCueGuardado(ab.leer(CLAVE_CUE));
    ok('cue_e4_almacen_nunca_lanza', lanzo === null && igual(vistos, { getterLanza: [null, false], sinStorage: [null, false], noEsStorage: [null, false], getItemLanza: [null, true],
      setItemLanza: ['x', false], noEsTexto: [null, true], sinGetter: [null, false] }) && escrito === true && igual(vuelta, ACT({ id: 'w', nombre: 'Wave', canales: '3-4' })), { lanzo, vistos, vuelta });

    // u6: se serializa SÓLO el esquema: nunca activo, volumen ni maxChannelCount (ni arriba, ni en actual, ni en salidas).
    const sucio = { activo: { A: true }, volumen: 0.9, maxChannelCount: 4,
      actual: { id: 'w', nombre: 'Wave', canales: '3-4', activo: { A: true }, volumen: 0.9, maxChannelCount: 4 },
      salidas: [{ id: 'w', nombre: 'Wave', desfaseMs: 5, usada: 1, activo: true, volumen: 1, maxChannelCount: 4 }] };
    const txt = serializarCue(sucio);
    const o = JSON.parse(txt);
    const vacio = JSON.parse(serializarCue(undefined));
    const ra = [recordarActual(gd, { id: 'w', nombre: 'Wave', canales: 'x' }), recordarActual(gd, { id: '', nombre: '' , canales: '1-2' })];
    const olv = olvidarActual(gd);
    ok('cue_e4_serializa_solo_el_esquema', igual(Object.keys(o), ['v', 'actual', 'salidas']) && o.v === 1 && igual(Object.keys(o.actual), ['id', 'nombre', 'canales'])
      && igual(Object.keys(o.salidas[0]), ['id', 'nombre', 'desfaseMs', 'usada']) && !/activo|volumen|maxChannelCount/.test(txt)
      && igual(leerCueGuardado(txt), { actual: { id: 'w', nombre: 'Wave', canales: '3-4' }, salidas: [{ id: 'w', nombre: 'Wave', desfaseMs: 5, usada: 1 }] })
      && igual(vacio, { v: 1, actual: null, salidas: [] }) && ra.every((x) => x === gd) && olv.actual === null && igual(olv.salidas, gd.salidas),
    { txt, vacio });
    // Los avisos de e4a.
    const av4 = [textoAviso('guardada-ausente', 'Wave'), textoAviso('guardada-ausente', ''), textoAviso('guardada-ambigua', 'Headphones'), textoAviso('guardada-ambigua', null),
      textoAviso('volvio-lista', 'Wave'), textoAviso('volvio-lista', ' ')];
    ok('cue_e4_avisos', igual(av4, ['La salida de audífonos guardada «Wave» no está conectada. Conéctala o elige otra.', 'La salida de audífonos guardada no está conectada. Conéctala o elige otra.',
      'Hay más de una salida llamada «Headphones». Elige cuál y pulsa «Usar».', 'Hay más de una salida con ese nombre. Elige cuál y pulsa «Usar».',
      'Volvió «Wave». Audífonos listos (apagados).', 'Volvió la salida de audífonos. Audífonos listos (apagados).']), { av4 });
  }

  // textoAviso.
  const N = 'Headphones (Elgato Wave:XLR)';
  const avisos = {
    'no-conectada': 'La salida de audífonos «Headphones (Elgato Wave:XLR)» no está conectada. Audífonos apagados.',
    desconectada: 'Se desconectó «Headphones (Elgato Wave:XLR)». Audífonos apagados; el master sigue igual.',
    NotFoundError: 'No se encontró la salida «Headphones (Elgato Wave:XLR)». Audífonos apagados; el master sigue igual.',
    NotAllowedError: 'El navegador no dejó usar la salida «Headphones (Elgato Wave:XLR)». Audífonos apagados; el master sigue igual.',
    'misma-salida': 'Esa salida es la misma del master: la preescucha sonaría por los mismos altavoces.',
    AbortError: 'No se pudo abrir la salida de audífonos (AbortError). Audífonos apagados; el master sigue igual.',
  };
  const malos = Object.entries(avisos).filter(([m, t]) => textoAviso(m, N) !== t).map(([m]) => [m, textoAviso(m, N)]);
  ok('cue_aviso_textos', malos.length === 0, { malos });
  ok('cue_aviso_invalidstate_es_null', textoAviso('InvalidStateError', N) === null && textoAviso('InvalidStateError', '') === null);
  // Sin nombre: la frase habla de «la salida de audífonos», sin comillas ni «esa salida».
  const sinNombre = {
    'no-conectada': 'La salida de audífonos no está conectada. Audífonos apagados.',
    desconectada: 'Se desconectó la salida de audífonos. Audífonos apagados; el master sigue igual.',
    NotFoundError: 'No se encontró la salida de audífonos. Audífonos apagados; el master sigue igual.',
    NotAllowedError: 'El navegador no dejó usar la salida de audífonos. Audífonos apagados; el master sigue igual.',
    AbortError: 'No se pudo abrir la salida de audífonos (AbortError). Audífonos apagados; el master sigue igual.',
  };
  const malosVacio = Object.entries(sinNombre).flatMap(([m, t]) => ['', '   ', undefined, null].filter((n) => textoAviso(m, n) !== t).map((n) => [m, n, textoAviso(m, n)]));
  ok('cue_aviso_nombre_vacio', malosVacio.length === 0
    && textoAviso(undefined, N) === 'No se pudo abrir la salida de audífonos (error desconocido). Audífonos apagados; el master sigue igual.', { malosVacio });
  // e2c: los canales del cue y su aviso.
  const canalesMalos = [null, '', '3-4 ', '5-6', '1-2,3-4', 34, 3, {}, ['3-4']].filter((v) => validarCanales(v) !== null);
  ok('cue_validar_canales', validarCanales(undefined) === '1-2' && validarCanales('1-2') === '1-2' && validarCanales('3-4') === '3-4' && canalesMalos.length === 0, { canalesMalos });
  const sin34 = ['', '   ', undefined, null].map((n) => textoAviso('sin-canales-3-4', n));
  ok('cue_aviso_sin_canales_3_4', textoAviso('sin-canales-3-4', N) === `La salida «${N}» no tiene canales 3-4. Audífonos apagados; el master sigue igual.`
    && sin34.every((t) => t === 'La salida de audífonos no tiene canales 3-4. Audífonos apagados; el master sigue igual.'), { conNombre: textoAviso('sin-canales-3-4', N), sin34 });
}

// ── cue.js (sub-paso e3a): lo puro del selector de audífonos ──
{
  // Repetidos: la 1.ª conserva el nombre, las siguientes « (2)», « (3)» en el orden dado; un sufijo que choca
  // con otra salida salta al número siguiente; el nombre se recorta como en filtrarSalidas.
  const sal = (...ns) => ns.map((nombre, i) => ({ id: `id${i}`, nombre }));
  const v1 = nombresVisibles(sal('Altavoces', 'Headphones', 'Headphones', 'Línea (2- DDJ-400)', 'Headphones'));
  const v2 = nombresVisibles(sal('X', 'X (2)', 'X', 'X'));
  const v3 = nombresVisibles(sal(' Y ', 'Y'));
  ok('cue_nombres_visibles_repetidos', JSON.stringify(v1) === JSON.stringify(['Altavoces', 'Headphones', 'Headphones (2)', 'Línea (2- DDJ-400)', 'Headphones (3)'])
    && JSON.stringify(v2) === JSON.stringify(['X', 'X (2)', 'X (3)', 'X (4)']) && JSON.stringify(v3) === JSON.stringify(['Y', 'Y (2)'])
    && JSON.stringify(nombresVisibles(sal('A', 'B'))) === JSON.stringify(['A', 'B']) && nombresVisibles(null).length === 0 && nombresVisibles('x').length === 0, { v1, v2, v3 });
  // Misma salida que el master: con '1-2' se confirma; con '3-4' (la DDJ) no; una salida que no es la del master, no.
  const master = { id: 'sb', nombre: 'Altavoces', esMaster: true }, otra = { id: 'w', nombre: 'Headphones', esMaster: false };
  const dec = [decidirEleccion(master, '1-2'), decidirEleccion(master, undefined), decidirEleccion(master, '3-4'), decidirEleccion(otra, '1-2'), decidirEleccion(otra, '3-4'),
    decidirEleccion(null, '1-2'), decidirEleccion(master, '5-6'), decidirEleccion('sb', '1-2')];
  ok('cue_decidir_misma_salida', JSON.stringify(dec) === JSON.stringify(['confirmar-misma-salida', 'confirmar-misma-salida', 'ok', 'ok', 'ok', null, null, null]), { dec });
  // Los textos de la lista, exactos.
  const esperados = {
    inactivo: 'Para mostrar los nombres de las salidas de audio, el navegador pide permiso de micrófono. No se graba nada: el micrófono se cierra al instante.',
    pidiendo: 'Pidiendo permiso de micrófono…',
    denegado: 'Permiso de micrófono denegado. Sin él, el navegador no muestra los nombres de las salidas. Puedes permitirlo desde el candado de la barra de direcciones.',
    'sin-microfono': 'No hay ningún micrófono conectado, y sin micrófono el navegador no muestra los nombres de las salidas.',
    'sin-nombres': 'El navegador no dio los nombres de las salidas aunque hay permiso. Prueba a recargar la página.',
    vacia: 'No se encontró ninguna salida de audio.',
  };
  const malosLista = Object.entries(esperados).filter(([e, t]) => textoListaSalidas(e) !== t).map(([e]) => e);
  ok('cue_textos_lista_salidas', malosLista.length === 0 && textoListaSalidas('error', 'NotReadableError') === 'No se pudo pedir el permiso de micrófono (NotReadableError).'
    && textoListaSalidas('error') === 'No se pudo pedir el permiso de micrófono (error desconocido).' && textoListaSalidas('lista') === null && textoListaSalidas('otra') === null,
  { malosLista, error: textoListaSalidas('error', 'NotReadableError') });
  ok('cue_texto_sin_soporte', textoListaSalidas('sin-soporte') === 'Este navegador no puede mandar la preescucha a otra salida.', { t: textoListaSalidas('sin-soporte') });
  // La línea de estado del cue: 'lista' con o sin contexto; 'error' → null (el aviso del motor va aparte).
  const est = [textoEstadoCue('sin-salida', '', '1-2', false), textoEstadoCue('abriendo', 'Línea (2- DDJ-400)', '3-4', true), textoEstadoCue('lista', 'Línea (2- DDJ-400)', '3-4', true),
    textoEstadoCue('lista', 'Headphones', '1-2', false), textoEstadoCue('error', 'Headphones', '1-2', false), textoEstadoCue('otro', 'x', '1-2', true)];
  ok('cue_texto_estado_cue', JSON.stringify(est) === JSON.stringify(['Sin salida de audífonos.', 'Abriendo «Línea (2- DDJ-400)»…', 'Listo: «Línea (2- DDJ-400)» · canales 3-4.',
    '«Headphones» · canales 1-2. Se abre al cargar una pista o al activar la preescucha.', null, null]), { est });
}

// ── cue.js (sub-paso e3b): botones Cue, volumen y desfase; la vuelta de una salida y la pista DDJ ──
// Los textos esperados se escriben acá, no se importan.
{
  const act = [textoCuesActivos({ A: true, B: false }), textoCuesActivos({ A: false, B: true }), textoCuesActivos({ A: true, B: true }), textoCuesActivos({ A: false, B: false }),
    textoCuesActivos(null), textoCuesActivos({ A: 1, B: 'si' })];
  const est = [textoEstadoCue('lista', 'Línea (2- DDJ-400)', '3-4', true, { A: true, B: true }), textoEstadoCue('lista', 'Headphones', '1-2', false, { A: false, B: true }),
    textoEstadoCue('lista', 'Headphones', '1-2', true, { A: false, B: false }), textoEstadoCue('abriendo', 'Headphones', '1-2', true, { A: true, B: false })];
  ok('cue_texto_cues_activos_y_estado', JSON.stringify(act) === JSON.stringify(['audífonos A', 'audífonos B', 'audífonos A y B', '', '', ''])
    && JSON.stringify(est) === JSON.stringify(['Listo: «Línea (2- DDJ-400)» · canales 3-4 · audífonos A y B.', '«Headphones» · canales 1-2 · audífonos B. Se abre al cargar una pista o al activar la preescucha.',
      'Listo: «Headphones» · canales 1-2.', 'Abriendo «Headphones»…']), { act, est });
  const SIN = 'Elige la salida de audífonos en «Audífonos»', ERR = 'La salida falló: quítala o elige otra';
  // e4b: cada estado lleva además su `motivo` (el renglón visible); null con el botón habilitado.
  const M_SIN = 'Para usar los audífonos, elige una salida abajo, en «Audífonos».', M_ERR = 'Audífonos no disponibles: la salida falló. Quítala o elige otra.';
  const bot = ['sin-salida', 'abriendo', 'lista', 'error', null, 'otro'].map((e) => estadoBotonCue(e));
  ok('cue_boton_cue_estados', JSON.stringify(bot) === JSON.stringify([{ habilitado: false, titulo: SIN, motivo: M_SIN }, { habilitado: true, titulo: null, motivo: null },
    { habilitado: true, titulo: null, motivo: null }, { habilitado: false, titulo: ERR, motivo: M_ERR }, { habilitado: false, titulo: SIN, motivo: M_SIN },
    { habilitado: false, titulo: SIN, motivo: M_SIN }]), { bot });
  // e4b: el motivo en los TRES casos (sin salida, error, la que falta) con los textos escritos acá; `ausente` gana sobre
  // 'sin-salida' y 'error' pero nunca deshabilita un botón habilitado; un ausente vacío o que no es texto no cuenta.
  {
    const W = 'Headphones (Elgato Wave:XLR)', M_AUS = `Audífonos no disponibles: conecta «${W}» o elige otra salida.`;
    const casos = [['sin-salida', null], ['error', null], ['sin-salida', W], ['error', W], ['lista', W], ['abriendo', W], ['sin-salida', ''], ['sin-salida', '  '], ['error', 7], [null, W]];
    const r = casos.map(([e, a]) => estadoBotonCue(e, a));
    const esp = [{ h: false, m: M_SIN }, { h: false, m: M_ERR }, { h: false, m: M_AUS }, { h: false, m: M_AUS }, { h: true, m: null }, { h: true, m: null },
      { h: false, m: M_SIN }, { h: false, m: M_SIN }, { h: false, m: M_ERR }, { h: false, m: M_AUS }];
    ok('cue_e4b_motivo_boton_cue', r.every((x, i) => x.habilitado === esp[i].h && x.motivo === esp[i].m && (x.habilitado ? x.titulo === null : !!x.titulo))
      && MOTIVO_CUE_SIN_SALIDA === M_SIN && MOTIVO_CUE_ERROR === M_ERR && motivoCueAusente(W) === M_AUS && r[2].titulo === M_AUS && r[1].titulo === ERR,
    { r: r.map((x) => [x.habilitado, x.motivo]) });
  }
  // e4b: el desfase al «Usar» (desfaseAlUsar): el guardado de ESA salida (por id; si no, por nombre crudo único) si es
  // otro que el actual; sin guardado, el mismo o basura → null (el actual queda: nunca 0 por no tener).
  {
    const g = { actual: null, salidas: [{ id: 'w', nombre: 'Wave', desfaseMs: 23, usada: 2 }, { id: 'h1', nombre: 'Headphones', desfaseMs: -5, usada: 1 },
      { id: 'h2', nombre: 'Headphones', desfaseMs: 9, usada: 1 }, { id: 'z', nombre: 'Cero', desfaseMs: 0, usada: 1 }] };
    const r = [desfaseAlUsar(g, { id: 'w', nombre: 'Wave' }, 0), desfaseAlUsar(g, { id: 'w', nombre: 'Wave' }, 23), desfaseAlUsar(g, { id: 'otro', nombre: 'Wave' }, 4),
      desfaseAlUsar(g, { id: 'nuevo', nombre: 'Nueva' }, 17), desfaseAlUsar(g, { id: 'h9', nombre: 'Headphones' }, 17), desfaseAlUsar(g, { id: 'h2', nombre: 'Headphones' }, 17),
      desfaseAlUsar(g, { id: 'z', nombre: 'Cero' }, 40), desfaseAlUsar(null, { id: 'w', nombre: 'Wave' }, 3), desfaseAlUsar(g, null, 3), desfaseAlUsar(cueVacio(), { id: 'w', nombre: 'Wave' }, -8)];
    ok('cue_e4b_desfase_al_usar', JSON.stringify(r) === JSON.stringify([23, null, 23, null, null, 9, 0, null, null, null]), { r });
  }
  const VACIO = 'Audífonos activos: carga una canción y dale play para oírla en los audífonos.';
  const PAUSA = 'Audífonos activos: dale play para preescuchar. En esta versión la preescucha no suena en pausa: baja el volumen del deck o el crossfader para que no salga por el master.';
  const notas = [textoNotaCue({ activo: true, cargado: false, sonando: false }), textoNotaCue({ activo: true, cargado: true, sonando: false }),
    textoNotaCue({ activo: true, cargado: true, sonando: true }), textoNotaCue({ activo: false, cargado: true, sonando: false }), textoNotaCue({ activo: false, cargado: false, sonando: false }),
    textoNotaCue(), textoNotaCue({ activo: 1, cargado: true })];
  ok('cue_nota_cue', JSON.stringify(notas) === JSON.stringify([VACIO, PAUSA, null, null, null, null, null]), { notas });
  const des = [12, -8, 0, -0, 0.4, -0.4, 2.5, -2.5, 300, -300, 250, -250, NaN, '12', null, Infinity].map((v) => textoDesfase(v));
  ok('cue_texto_desfase', JSON.stringify(des) === JSON.stringify(['+12 ms', '−8 ms', '0 ms', '0 ms', '0 ms', '0 ms', '+3 ms', '−2 ms', '+250 ms', '−250 ms', '+250 ms', '−250 ms', '', '', '', '']), { des });
  // El diferido con timers FALSOS: una ráfaga → UNA llamada con el último valor, a los ms pedidos.
  {
    const timers = new Map(); let sig = 1; const quitados = [];
    const t = { poner: (f, ms) => { const id = sig++; timers.set(id, { f, ms }); return id; }, quitar: (id) => { quitados.push(id); timers.delete(id); } };
    const llamadas = [];
    const d = crearDiferido((v) => llamadas.push(v), 150, t);
    d.pedir(1); d.pedir(2); d.pedir(3);
    const antes = { llamadas: llamadas.length, vivos: timers.size, ms: [...timers.values()].map((x) => x.ms), pendiente: d.pendiente() };
    for (const [id, x] of [...timers]) { timers.delete(id); x.f(); }
    const tras = { llamadas: [...llamadas], pendiente: d.pendiente() };
    d.pedir(7); d.cancelar();
    const cancelado = { vivos: timers.size, pendiente: d.pendiente(), llamadas: llamadas.length };
    const malo = crearDiferido(() => { throw new Error('x'); }, 10, t);
    malo.pedir(1);
    let lanzo = false;
    try { for (const [id, x] of [...timers]) { timers.delete(id); x.f(); } } catch { lanzo = true; }
    ok('cue_diferido_junta_la_rafaga', antes.llamadas === 0 && antes.vivos === 1 && antes.ms[0] === 150 && antes.pendiente === true && quitados.length >= 2
      && JSON.stringify(tras.llamadas) === JSON.stringify([3]) && tras.pendiente === false, { antes, tras, quitados: quitados.length });
    ok('cue_diferido_cancelar_y_fn_que_lanza', cancelado.vivos === 0 && cancelado.pendiente === false && cancelado.llamadas === 1 && lanzo === false && malo.pendiente() === false, { cancelado, lanzo });
  }
  // El diferido con los timers REALES (los de la página): a 50 ms nada; a los ~150, una vez.
  {
    const llamadas = [];
    const d = crearDiferido((v) => llamadas.push([v, Date.now()]), 150);
    const t0 = Date.now();
    d.pedir(4); await new Promise((r) => setTimeout(r, 30)); d.pedir(5);
    await new Promise((r) => setTimeout(r, 50));
    const a50 = llamadas.length;
    await new Promise((r) => setTimeout(r, 250));
    const dt = llamadas[0] ? llamadas[0][1] - t0 : null;
    ok('cue_diferido_timers_reales', a50 === 0 && llamadas.length === 1 && llamadas[0][0] === 5 && dt >= 170 && dt < 330, { a50, llamadas: llamadas.length, dt });
  }
  const LISTA_V = [{ id: 'hp-1', nombre: 'Headphones' }, { id: 'hp-2', nombre: 'Headphones' }, { id: 'ddj', nombre: 'Línea (2- DDJ-400)' }];
  const vu = [buscarVuelta({ id: 'hp-2', nombre: 'Headphones (2)' }, LISTA_V), buscarVuelta({ id: 'otro-id', nombre: 'Línea (2- DDJ-400)' }, LISTA_V),
    buscarVuelta({ id: 'nuevo', nombre: 'Headphones (2)' }, LISTA_V), buscarVuelta({ id: 'x', nombre: 'Headphones (3)' }, LISTA_V), buscarVuelta({ id: 'x', nombre: '' }, LISTA_V),
    buscarVuelta(null, LISTA_V), buscarVuelta({ id: 'hp-1' }, 'no'), buscarVuelta({ id: 'x', nombre: 'línea (2- ddj-400)' }, LISTA_V)];
  ok('cue_buscar_vuelta', JSON.stringify(vu) === JSON.stringify(['hp-2', 'ddj', 'hp-2', null, null, null, null, null]), { vu });
  ok('cue_aviso_volvio', textoAviso('volvio', 'Headphones') === '«Headphones» volvió: pulsa «Usar» para activarla.'
    && textoAviso('volvio', '') === 'La salida de audífonos volvió: pulsa «Usar» para activarla.', { t: textoAviso('volvio', 'Headphones') });
  const PISTA = 'Parece una mezcladora DJ: sus audífonos suelen ir por los canales 3-4.';
  const pis = [pistaMezcladora('Línea (2- DDJ-400)', '1-2'), pistaMezcladora('Línea (2- DDJ-400)', '3-4'), pistaMezcladora('Headphones', '1-2'), pistaMezcladora('mi ddj', '1-2'),
    pistaMezcladora(null, '1-2'), pistaMezcladora('DDJ-FLX4', '5-6')];
  ok('cue_pista_mezcladora', JSON.stringify(pis) === JSON.stringify([PISTA, null, null, null, null, null]), { pis });
}

// ── salidas.js (sub-paso e3a): la lista de salidas con mediaDevices y permissions FALSOS ──
// El falso: getUserMedia cuenta sus llamadas y da 2 pistas que cuentan sus stop() (o rechaza con `gum`, un
// name); enumerateDevices da la lista con nombres sólo con permiso ('granted') y `nombres`; sin permiso, como
// Chromium: una entrada por tipo, sin id ni nombre. devicechange con disparar(); oyentes contados.
{
  const err = (name) => Object.assign(new Error(name), { name });
  const espera = () => new Promise((r) => setTimeout(r, 0));
  const LISTA = [
    { kind: 'audioinput', deviceId: 'default', label: 'Predeterminado - Micrófono (Wave:XLR)', groupId: 'gw' },
    { kind: 'audiooutput', deviceId: 'default', label: 'Predeterminado - Altavoces (Sound Blaster AE-7)', groupId: 'gsb' },
    { kind: 'audiooutput', deviceId: 'communications', label: 'Comunicaciones - Headphones (Elgato Wave:XLR)', groupId: 'gw' },
    { kind: 'audiooutput', deviceId: 'sb1', label: 'Altavoces (Sound Blaster AE-7)', groupId: 'gsb' },
    { kind: 'audiooutput', deviceId: 'w1', label: 'Headphones (Elgato Wave:XLR)', groupId: 'gw' },
    { kind: 'audiooutput', deviceId: 'ddj1', label: 'Línea (2- DDJ-400)', groupId: 'gddj' },
  ];
  const SIN_PERMISO = [{ kind: 'audioinput', deviceId: '', label: '', groupId: '' }, { kind: 'audiooutput', deviceId: '', label: '', groupId: '' }];
  const falso = ({ permiso = 'prompt', gum = 'ok', nombres = true, lista = LISTA } = {}) => {
    const f = { permiso, lista, gum, gumLlamadas: [], pistas: [], enumeraciones: 0, oy: new Set(), consultas: [] };
    f.getUserMedia = (c) => {
      f.gumLlamadas.push(c);
      if (f.gum !== 'ok') return Promise.reject(err(f.gum));
      f.permiso = 'granted';
      const t = [0, 1].map(() => ({ stops: 0, stop() { this.stops++; } }));
      f.pistas.push(...t);
      return Promise.resolve({ getTracks: () => t });
    };
    f.enumerateDevices = () => { f.enumeraciones++; return Promise.resolve(f.permiso === 'granted' && nombres ? f.lista.map((d) => ({ ...d })) : SIN_PERMISO.map((d) => ({ ...d }))); };
    f.addEventListener = (t, fn) => { if (t === 'devicechange') f.oy.add(fn); };
    f.removeEventListener = (t, fn) => { if (t === 'devicechange') f.oy.delete(fn); };
    f.disparar = () => { for (const fn of [...f.oy]) fn({ type: 'devicechange' }); };
    f.permisos = { query: (d) => { f.consultas.push(d); return Promise.resolve({ state: f.permiso }); } };
    return f;
  };
  const crear = (f, extra = {}) => {
    const cambios = [];
    const l = crearListaSalidas({ medios: f, permisos: f?.permisos, puedeSink: () => true, alCambiar: () => cambios.push(l.estado().estado), ...extra });
    return { l, cambios };
  };
  const ids = (l) => l.estado().salidas.map((s) => s.id);
  try {
    // Sin mediaDevices, o sin setSinkId: 'sin-soporte', y pedir/autoListar no hacen nada.
    {
      const sin = crearListaSalidas({ medios: undefined, permisos: undefined, puedeSink: () => true });
      const f = falso({ permiso: 'granted' });
      const { l } = crear(f, { puedeSink: () => false });
      await l.pedir(); await l.autoListar(); await sin.pedir(); await sin.autoListar();
      ok('salidas_sin_soporte', sin.estado().estado === 'sin-soporte' && l.estado().estado === 'sin-soporte' && f.gumLlamadas.length === 0 && f.enumeraciones === 0 && f.oy.size === 0,
        { sin: sin.estado().estado, l: l.estado().estado, gum: f.gumLlamadas.length, enumeraciones: f.enumeraciones });
      l.cerrar(); sin.cerrar();
    }
    // Permiso ya dado: autoListar enumera SIN getUserMedia; filtra los alias; esMaster por el groupId de 'default'.
    {
      const f = falso({ permiso: 'granted' });
      const { l } = crear(f);
      await l.autoListar();
      const s = l.estado().salidas;
      ok('salidas_granted_lista_sin_getUserMedia', l.estado().estado === 'lista' && f.gumLlamadas.length === 0 && JSON.stringify(f.consultas) === JSON.stringify([{ name: 'microphone' }])
        && JSON.stringify(ids(l)) === JSON.stringify(['sb1', 'w1', 'ddj1']) && JSON.stringify(s.map((x) => x.esMaster)) === JSON.stringify([true, false, false]),
      { estado: l.estado().estado, gum: f.gumLlamadas.length, ids: ids(l) });
      l.cerrar();
    }
    // 'prompt': autoListar no pide ni enumera; 'denied': 'denegado' sin pedir nada.
    {
      const f = falso();
      const { l } = crear(f);
      await l.autoListar();
      const fd = falso({ permiso: 'denied' });
      const { l: ld } = crear(fd);
      await ld.autoListar();
      ok('salidas_prompt_no_hace_nada_hasta_pedir', l.estado().estado === 'inactivo' && f.gumLlamadas.length === 0 && f.enumeraciones === 0
        && ld.estado().estado === 'denegado' && fd.gumLlamadas.length === 0 && fd.enumeraciones === 0, { prompt: l.estado().estado, denied: ld.estado().estado });
      l.cerrar(); ld.cerrar();
    }
    // pedir(): getUserMedia UNA vez, en la llamada (síncrono, dentro del clic), con { audio: true }; un 2.º pedir
    // en vuelo no pide otra vez; cada pista se para UNA vez; después la lista.
    {
      const f = falso();
      const { l, cambios } = crear(f);
      const p1 = l.pedir();
      const enLaLlamada = { gum: f.gumLlamadas.length, estado: l.estado().estado };
      const p2 = l.pedir();
      await p1; await p2;
      ok('salidas_pedir_una_vez_y_para_las_pistas', enLaLlamada.gum === 1 && enLaLlamada.estado === 'pidiendo' && p1 === p2 && f.gumLlamadas.length === 1
        && JSON.stringify(f.gumLlamadas[0]) === JSON.stringify({ audio: true }) && f.pistas.length === 2 && f.pistas.every((t) => t.stops === 1)
        && l.estado().estado === 'lista' && JSON.stringify(ids(l)) === JSON.stringify(['sb1', 'w1', 'ddj1']) && JSON.stringify(cambios) === JSON.stringify(['pidiendo', 'lista']),
      { enLaLlamada, gum: f.gumLlamadas, stops: f.pistas.map((t) => t.stops), cambios });
      l.cerrar();
    }
    // NotAllowedError → 'denegado' (sin lista); se puede volver a pedir.
    {
      const f = falso({ gum: 'NotAllowedError' });
      const { l } = crear(f);
      await l.pedir();
      const e1 = l.estado();
      await l.pedir();
      ok('salidas_not_allowed', e1.estado === 'denegado' && e1.salidas.length === 0 && f.gumLlamadas.length === 2 && l.estado().estado === 'denegado', { e1, gum: f.gumLlamadas.length });
      l.cerrar();
    }
    // NotFoundError (sin micrófono) → 'sin-microfono'.
    {
      const f = falso({ gum: 'NotFoundError' });
      const { l } = crear(f);
      await l.pedir();
      ok('salidas_not_found', l.estado().estado === 'sin-microfono' && l.estado().salidas.length === 0, { e: l.estado() });
      l.cerrar();
    }
    // Un error con los nombres ya disponibles (permiso dado, micrófono ocupado) da la lista sin aviso; sin
    // nombres, 'error' con el name.
    {
      const f = falso({ permiso: 'granted', gum: 'NotReadableError' });
      const { l } = crear(f);
      await l.pedir();
      const f2 = falso({ gum: 'NotReadableError' });
      const { l: l2 } = crear(f2);
      await l2.pedir();
      ok('salidas_error_con_nombres_da_lista', l.estado().estado === 'lista' && l.estado().error === null && JSON.stringify(ids(l)) === JSON.stringify(['sb1', 'w1', 'ddj1'])
        && l2.estado().estado === 'error' && l2.estado().error === 'NotReadableError' && l2.estado().salidas.length === 0, { l: l.estado().estado, l2: l2.estado() });
      l.cerrar(); l2.cerrar();
    }
    // Permiso dado pero las salidas vienen sin nombre → 'sin-nombres', sin lista.
    {
      const f = falso({ nombres: false });
      const { l } = crear(f);
      await l.pedir();
      ok('salidas_sin_nombres', l.estado().estado === 'sin-nombres' && l.estado().salidas.length === 0 && f.permiso === 'granted', { e: l.estado() });
      l.cerrar();
    }
    // Lista vacía: sólo los alias (nada que elegir) o ninguna salida.
    {
      const f = falso({ lista: LISTA.slice(0, 3) });
      const { l } = crear(f);
      await l.pedir();
      const f2 = falso({ lista: [LISTA[0]] });
      const { l: l2 } = crear(f2);
      await l2.pedir();
      ok('salidas_vacia', l.estado().estado === 'vacia' && l.estado().salidas.length === 0 && l2.estado().estado === 'vacia', { l: l.estado().estado, l2: l2.estado().estado });
      l.cerrar(); l2.cerrar();
    }
    // devicechange: con la lista leída vuelve a enumerar (sin pedir) y avisa; antes del permiso no enumera;
    // cerrar() quita el oyente (había UNO) y después nada.
    {
      const f0 = falso();
      const { l: l0 } = crear(f0);
      f0.disparar(); await espera();
      const antesDelPermiso = f0.enumeraciones;
      l0.cerrar();
      const f = falso();
      const { l, cambios } = crear(f);
      const oyAlCrear = f.oy.size;
      await l.pedir();
      const e0 = f.enumeraciones;
      f.lista = LISTA.filter((d) => d.deviceId !== 'w1');
      f.disparar(); await espera(); await espera();
      const tras = { enumeraciones: f.enumeraciones - e0, ids: ids(l), cambios: cambios.length };
      l.cerrar();
      const oyTrasCerrar = f.oy.size;
      f.disparar(); await espera();
      ok('salidas_devicechange_reenumera_y_cerrar_quita', antesDelPermiso === 0 && oyAlCrear === 1 && tras.enumeraciones === 1 && JSON.stringify(tras.ids) === JSON.stringify(['sb1', 'ddj1'])
        && tras.cambios === 3 && f.gumLlamadas.length === 1 && oyTrasCerrar === 0 && f.enumeraciones - e0 === 1,
      { antesDelPermiso, oyAlCrear, tras, oyTrasCerrar });
    }
    // cerrar() con el permiso en vuelo (doble montaje de StrictMode): las pistas igual se paran; no enumera ni avisa.
    {
      const f = falso();
      const { l, cambios } = crear(f);
      const p = l.pedir();
      l.cerrar();
      await p;
      ok('salidas_cerrar_en_vuelo', f.pistas.length === 2 && f.pistas.every((t) => t.stops === 1) && f.enumeraciones === 0 && JSON.stringify(cambios) === JSON.stringify(['pidiendo']),
        { stops: f.pistas.map((t) => t.stops), enumeraciones: f.enumeraciones, cambios });
    }
  } catch (e) {
    ok('salidas_sin_excepciones', false, { lanzo: String(e?.stack ?? e) });
  }
}

// ── Contrato del proveedor (DJ-V2 0c2): validarProveedor, almacenSeguro, ganchos, PistaDj y el proveedor de SonoraRev ──
{
  const mismo = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const fn = () => {};
  const lanza = () => { throw new Error('x'); };
  const completo = () => ({ nombre: 'X', biblioteca: { listar: async () => [] }, bajar: async () => ({ ok: false, error: { tipo: 'red', mensaje: 'm' } }),
    almacen: { leer: () => null, escribir: () => true, borrar: () => true } });
  const sr = crearProveedorSonoraRev({ obtenerToken: () => 'T', listar: async () => [], suscribir: () => fn, insignia: fn, alActivar: fn, alDesactivar: fn, obtenerStorage: () => undefined });
  const vSr = validarProveedor(sr);
  ok('prov_valida_completo_y_el_de_sonorarev', validarProveedor(completo()).ok === true && vSr.ok === true && sr.nombre === 'SonoraRev'
    && validarProveedor({ ...completo(), anfitrion: {} }).ok === true, { vSr });

  const sin = (cambio) => { const p = completo(); cambio(p); return validarProveedor(p); };
  const casos = {
    nulo: validarProveedor(null), numero: validarProveedor(3),
    sinNombre: sin((p) => { p.nombre = '  '; }), sinListar: sin((p) => { p.biblioteca = {}; }), suscribirMalo: sin((p) => { p.biblioteca.suscribir = 1; }),
    sinBajar: sin((p) => { delete p.bajar; }), sinBorrar: sin((p) => { delete p.almacen.borrar; }), sinAlmacen: sin((p) => { delete p.almacen; }),
    anfitrionMalo: sin((p) => { p.anfitrion = { alActivar: 'x', insignia: 3 }; }), anfitrionNulo: sin((p) => { p.anfitrion = null; }),
  };
  const faltan = { nulo: ['proveedor'], numero: ['proveedor'], sinNombre: ['nombre'], sinListar: ['biblioteca.listar'], suscribirMalo: ['biblioteca.suscribir'],
    sinBajar: ['bajar'], sinBorrar: ['almacen.borrar'], sinAlmacen: ['almacen.leer', 'almacen.escribir', 'almacen.borrar'],
    anfitrionMalo: ['anfitrion.alActivar', 'anfitrion.insignia'], anfitrionNulo: ['anfitrion'] };
  ok('prov_rechaza_incompletos_y_dice_que_falta', Object.entries(faltan).every(([k, f]) => casos[k].ok === false && mismo(casos[k].faltan, f)), { casos });

  // Un almacen que lanza (o que devuelve cualquier cosa, o que no existe) no rompe: leer → null, escribir/borrar → false.
  const malos = { lanzaTodo: { leer: lanza, escribir: lanza, borrar: lanza }, noTexto: { leer: () => 42, escribir: () => 'si', borrar: () => 1 }, vacio: {}, nulo: null };
  let lanzoA = null;
  const vistosA = {};
  try { for (const [k, a] of Object.entries(malos)) { const s = almacenSeguro(a); vistosA[k] = [s.leer('cue'), s.escribir('cue', 'v'), s.borrar('cue')]; } } catch (e) { lanzoA = String(e); }
  const bien = almacenSeguro({ leer: () => 'v', escribir: () => true, borrar: () => true });
  ok('prov_almacen_que_lanza_no_rompe', lanzoA === null && Object.values(vistosA).length === 4 && Object.values(vistosA).every((v) => mismo(v, [null, false, false]))
    && mismo([bien.leer('k'), bien.escribir('k', 'v'), bien.borrar('k')], ['v', true, true]), { lanzoA, vistosA });

  const llamadas = [];
  let lanzoG = null;
  try {
    llamarGancho({ alActivar: () => llamadas.push('a') }, 'alActivar');
    llamarGancho({ alDesactivar: lanza }, 'alDesactivar');
    llamarGancho(undefined, 'alActivar');
    llamarGancho({ alActivar: 3 }, 'alActivar');
  } catch (e) { lanzoG = String(e); }
  ok('prov_ganchos_opcionales_y_sin_lanzar', lanzoG === null && mismo(llamadas, ['a']), { lanzoG, llamadas });

  // Traduccion de claves de SonoraRev: 'cue' → 'djCue' (la de siempre), lo demas → 'djrev:sonorarev:<k>'.
  const guardado = new Map();
  const st = { getItem: (k) => (guardado.has(k) ? guardado.get(k) : null), setItem: (k, v) => { guardado.set(k, String(v)); }, removeItem: (k) => { guardado.delete(k); } };
  const alm = crearAlmacenSonoraRev(() => st);
  const e1 = alm.escribir('cue', 'C'), e2 = alm.escribir('bpm', 'B');
  const claves = [...guardado.keys()].sort();
  const l1 = alm.leer('cue'), l2 = alm.leer('bpm'), l3 = alm.leer('nada');
  const b1 = alm.borrar('cue');
  ok('prov_sonorarev_traduce_claves', e1 === true && e2 === true && mismo(claves, ['djCue', 'djrev:sonorarev:bpm']) && l1 === 'C' && l2 === 'B' && l3 === null
    && b1 === true && !guardado.has('djCue') && guardado.get('djrev:sonorarev:bpm') === 'B' && claveReal(CLAVE_CUE) === 'djCue'
    && claveReal('toString') === 'djrev:sonorarev:toString' && CLAVES_GUARDADAS.cue === 'djCue' && PREFIJO_CLAVES === 'djrev:sonorarev:', { claves, l1, l2, l3 });

  // PUNTO 1 de 0c2: lo que Oscar YA tiene guardado en 'djCue', con el formato REAL de hoy (serializarCue de cue.js:
  // v, actual { id, nombre, canales }, salidas [{ id, nombre, desfaseMs, usada }]), se lee IGUAL por el almacen del
  // proveedor que por la lectura de antes (crearAlmacen sobre localStorage, clave 'djCue'). Y lo que se escribe por el
  // camino nuevo queda en 'djCue', donde la lectura de antes lo encuentra.
  const VIEJO = '{"v":1,"actual":{"id":"8f2c41d07a9b","nombre":"Altavoces (DDJ-400)","canales":"3-4"},"salidas":[{"id":"8f2c41d07a9b","nombre":"Altavoces (DDJ-400)","desfaseMs":-12,"usada":1765400000000},{"id":"c1d2e3","nombre":"Auriculares (Realtek(R) Audio)","desfaseMs":23,"usada":1765300000000}]}';
  const ls = new Map([['djCue', VIEJO], ['token', 'T']]);
  const st2 = { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => { ls.set(k, String(v)); }, removeItem: (k) => { ls.delete(k); } };
  const esFormatoReal = serializarCue(leerCueGuardado(VIEJO)) === VIEJO;
  const comoAntes = leerCueGuardado(crearAlmacen(() => st2).leer('djCue'));
  const comoAhora = leerCueGuardado(almacenSeguro(crearAlmacenSonoraRev(() => st2)).leer(CLAVE_CUE));
  const cambiado = recordarDesfase(comoAhora, { id: 'c1d2e3', nombre: 'Auriculares (Realtek(R) Audio)' }, 30);
  const escritoNuevo = almacenSeguro(crearAlmacenSonoraRev(() => st2)).escribir(CLAVE_CUE, serializarCue(cambiado));
  const releido = crearAlmacen(() => st2).leer('djCue');
  ok('prov_continuidad_djcue_guardado_viejo', esFormatoReal && comoAntes !== null && mismo(comoAhora, comoAntes)
    && mismo(comoAhora.actual, { id: '8f2c41d07a9b', nombre: 'Altavoces (DDJ-400)', canales: '3-4' }) && comoAhora.salidas.length === 2
    && comoAhora.salidas[0].desfaseMs === -12 && comoAhora.salidas[1].desfaseMs === 23
    && escritoNuevo === true && releido === serializarCue(cambiado) && releido !== VIEJO && [...ls.keys()].sort().join() === 'djCue,token',
  { esFormatoReal, comoAntes, comoAhora, releido });

  // PistaDj: los campos de la fila TAL CUAL, en espanol; clave 'id:' + id (el listado no trae audio_md5); datos = la fila.
  const fila = { id: 42, title: 'T', artist: 'A', album: 'L', duration: 120.5, sample_rate: 96000, codec: 'FLAC' };
  const pd = aPistaDj(fila);
  const lista = [fila, { id: 7, title: null }];
  const m1 = aPistasDj(lista), m2 = aPistasDj(lista);
  ok('prov_pistadj_campos_en_espanol', mismo(Object.keys(pd), ['id', 'titulo', 'artista', 'album', 'duracionSeg', 'tasaHz', 'clave', 'datos'])
    && pd.id === 42 && pd.titulo === 'T' && pd.artista === 'A' && pd.album === 'L' && pd.duracionSeg === 120.5 && pd.tasaHz === 96000 && pd.clave === 'id:42' && pd.datos === fila
    && m1 === m2 && m1.length === 2 && m1[1].titulo === null && m1[1].duracionSeg === undefined && m1[1].clave === 'id:7', { pd: { ...pd, datos: '(fila)' } });
  const base = [fila];
  const subs = [];
  const sr2 = crearProveedorSonoraRev({ obtenerToken: () => 'T', listar: async () => base, suscribir: (f) => { subs.push(f); return () => subs.push('fuera'); }, obtenerStorage: () => undefined });
  const x1 = await sr2.biblioteca.listar(), x2 = await sr2.biblioteca.listar();
  const quitar = sr2.biblioteca.suscribir(fn);
  quitar();
  ok('prov_sonorarev_listar_y_suscribir', x1 === x2 && x1[0].clave === 'id:42' && x1[0].datos === fila && subs[0] === fn && subs[1] === 'fuera', { subs: subs.length });

  // PUNTO 4 de 0c2: los avisos de bajar son EXACTAMENTE los de 0c1 (textos copiados de djrev/motor/carga.js de 73307cc).
  const AV = {
    html: 'El servidor devolvió una página en vez del audio (puede que haya vencido la sesión de Cloudflare Access). Recarga la página y vuelve a intentarlo.',
    formato: 'El servidor no devolvió audio (application/json).', formatoSin: 'El servidor no devolvió audio (sin tipo).',
    sesion: 'Tu sesión venció. Recarga la página para volver a entrar y cargar pistas.', noExiste: 'El archivo de esta pista no está en el servidor.',
    http: 'El servidor respondió 502 al pedir el audio.', sinToken: 'No hay sesión. Recarga la página para volver a entrar.',
    red: 'No se pudo conectar con el servidor para bajar la pista.', corte: 'Se cortó la descarga de la pista.', cancelada: 'Se canceló la carga.',
  };
  const c = (status, contentType) => clasificarRespuesta({ status, contentType }).error;
  const fetch0 = globalThis.fetch;
  const res = (body) => ({ status: 200, headers: { get: (k) => (k.toLowerCase() === 'content-type' ? 'audio/flac' : null) }, body });
  const bajarCon = async (token, respuesta, opts) => { globalThis.fetch = async () => { if (respuesta instanceof Error) throw respuesta; return respuesta; }; try { return await crearBajarSonoraRev({ obtenerToken: () => token })({ id: 1 }, opts ?? {}); } finally { globalThis.fetch = fetch0; } };
  const sinTok = await bajarCon(null, res(null));
  const red = await bajarCon('T', new TypeError('Failed to fetch'));
  const corte = await bajarCon('T', res({ getReader: () => ({ read: async () => { throw new Error('corte'); } }), cancel: async () => {} }));
  const acx = new AbortController(); acx.abort();
  const cancel = await bajarCon('T', Object.assign(new Error('AbortError'), { name: 'AbortError' }), { signal: acx.signal });
  const vistosAv = { html: c(200, 'text/html')?.mensaje, formato: c(200, 'application/json')?.mensaje, formatoSin: c(200, '')?.mensaje, sesion: c(401, 'application/json')?.mensaje,
    noExiste: c(404, 'text/plain')?.mensaje, http: c(502, 'audio/flac')?.mensaje, sinToken: sinTok.error?.mensaje, red: red.error?.mensaje, corte: corte.error?.mensaje, cancelada: cancel.error?.mensaje };
  ok('prov_bajar_mismos_avisos_que_0c1', mismo(vistosAv, AV) && sinTok.error.tipo === 'sesion' && red.error.tipo === 'red' && corte.error.tipo === 'red' && cancel.error.tipo === 'cancelada',
    { distintos: Object.keys(AV).filter((k) => vistosAv[k] !== AV[k]).map((k) => ({ k, visto: vistosAv[k] })) });
}

// -- DJ-V2 0c3: GUARDA DE FRONTERA de DJRev (frontera-djrev.mjs; falla cerrada) --
// djrev/ solo importa djrev/ (o react / react-dom) y no nombra nada del anfitrion ni hace red propia; en music-client/src
// nadie fuera de src/dj/ importa djrev/ y src/dj/ solo importa djrev/index.js. Los controles prueban que lo que no se
// puede leer o clasificar es FALLA, con archivos falsos en memoria.
{
  const { cargarEsbuild, cargarPostcss, revisarDjrev, revisarInversa, revisarCssAnfitrion, revisarTokensDj, MINIMO_DJREV, HOJA_OBLIGATORIA, REGLAS_DJREV_EN_ANFITRION } = await import('./frontera-djrev.mjs');
  const { sep } = await import('node:path');
  let esb = null; let errEsb = null;
  try { esb = await cargarEsbuild(ROOT); } catch (e) { errEsb = String(e?.message ?? e).split('\n')[0]; }
  // 0a C3: el postcss del worktree (lo trae vite). Sin el, la hoja y el CSS del anfitrion son FALLA.
  let pcss = null; let errPcss = null;
  try { pcss = cargarPostcss(ROOT); } catch (e) { errPcss = String(e?.message ?? e).split('\n')[0]; }
  const NO_CADENA = (f) => f.regla !== 'cadena-prohibida' && f.regla !== 'excepcion-sin-uso';
  let d = null; let inv = null; let lanzo = null;
  try { d = revisarDjrev({ raiz: ROOT, esb, postcss: pcss }); inv = revisarInversa({ raiz: ROOT, esb }); } catch (e) { lanzo = String(e?.message ?? e).split('\n')[0]; }
  ok('frontera_djrev_imports_dentro_o_lista_blanca', !lanzo && !errEsb && d.archivos >= MINIMO_DJREV && d.specs >= 30 && d.fallas.filter(NO_CADENA).length === 0,
    { errEsb, lanzo, archivos: d?.archivos, specs: d?.specs, fallas: d?.fallas.filter(NO_CADENA) });
  ok('frontera_djrev_sin_cadenas_del_anfitrion', !lanzo && !errEsb && d.archivos >= MINIMO_DJREV && d.fallas.filter((f) => !NO_CADENA(f)).length === 0,
    { errEsb, lanzo, fallas: d?.fallas.filter((f) => !NO_CADENA(f)) });
  const inversaOtras = inv?.fallas.filter((f) => f.regla !== 'dj-salta-el-indice') ?? null;
  ok('frontera_inversa_fuera_de_dj_nadie_importa_djrev', !lanzo && !errEsb && inv.archivos >= 50 && inversaOtras.length === 0,
    { lanzo, archivos: inv?.archivos, fallas: inversaOtras });
  const hacia = inv?.haciaDjrev ?? [];
  ok('frontera_inversa_dj_solo_el_indice', !lanzo && !errEsb && inv.fallas.every((f) => f.regla !== 'dj-salta-el-indice')
    && JSON.stringify(hacia) === JSON.stringify([{ archivo: 'music-client/src/dj/DjPage.jsx', destino: 'music-client/src/djrev/index.js' }]),
  { lanzo, haciaDjrev: hacia, fallas: inv?.fallas.filter((f) => f.regla === 'dj-salta-el-indice') });

  // 0a C4: el CSS del anfitrion. La hoja es obligatoria y en el CSS de music-client/src fuera de djrev/ no queda NINGUNA
  // regla de DJRev (REGLAS_DJREV_EN_ANFITRION = 0): ninguna falla, tampoco regla-de-djrev-en-anfitrion.
  let anf = null; let lanzoAnf = null;
  try { anf = revisarCssAnfitrion({ raiz: ROOT, postcss: pcss }); } catch (e) { lanzoAnf = String(e?.message ?? e).split('\n')[0]; }
  const otrasAnf = anf?.fallas.filter((f) => f.regla !== 'regla-de-djrev-en-anfitrion') ?? null;
  ok('frontera_css_anfitrion_solo_lo_pactado', !lanzoAnf && !errPcss && anf.archivos >= 1 && otrasAnf.length === 0
    && HOJA_OBLIGATORIA === true && REGLAS_DJREV_EN_ANFITRION === 0 && anf.reglasDeDjrev === 0 && anf.fallas.length === 0,
  { errPcss, lanzoAnf, archivos: anf?.archivos, reglasDeDjrev: anf?.reglasDeDjrev, hojaObligatoria: HOJA_OBLIGATORIA, esperadas: REGLAS_DJREV_EN_ANFITRION, otras: otrasAnf });

  // Controles: un arbol FALSO en memoria (raiz C:/falso) para cada caso; cada uno tiene que dar SU regla.
  const RF = join('C:', 'falso');
  const fsFalso = (archivos, { ilegibles = [] } = {}) => {
    const m = new Map(Object.entries(archivos).filter(([, v]) => v !== null).map(([k, v]) => [join(RF, 'music-client', 'src', k), v]));
    return {
      listar: (dir) => [...m.keys()].filter((k) => k.startsWith(dir + sep)),
      leer: (f) => { if (ilegibles.some((x) => f === join(RF, 'music-client', 'src', x))) throw Object.assign(new Error('EACCES'), { code: 'EACCES' }); return m.get(f); },
      existe: (f) => m.has(f),
    };
  };
  // MINIMO_DJREV archivos validos de relleno y (0a C4) la hoja con su import: el minimo pasa, la hoja obligatoria esta, y cada control solo agrega su archivo (o lo quita con null).
  const relleno = Object.fromEntries(Array.from({ length: MINIMO_DJREV }, (_, i) => [`djrev/r${i}.js`, `export const r${i} = ${i};`]));
  const djrev = (extra, op, mas = {}) => (esb ? revisarDjrev({ raiz: RF, esb, postcss: pcss, fs: fsFalso({ ...relleno, 'djrev/index.js': IDX, 'djrev/dj.css': HOJA, ...extra }, op), ...mas }) : null);
  // 0a C3: la hoja y su unico importador permitido.
  const IDX = 'import hojaDj from "./dj.css?inline"; export const h = hojaDj;';
  const HOJA = '.dj-a { color: red; }\n.dj-a:hover .dj-b, .dj-c[data-x="y"] p::after { opacity: 1; }\n@media (max-width: 899px) { .dj-a { display: block; } }\n@keyframes dj-entra { from { opacity: 0; } to { opacity: 1; } }';
  const conHoja = (css, extra = {}) => djrev({ 'djrev/index.js': IDX, 'djrev/dj.css': css, ...extra });
  const EXC_INYECTADA = [['motor/cue.js', 'localStorage', 1, 'function crearAlmacen(obtener=()=>globalThis.localStorage){']];
  const reglas = (r) => (r ? [...new Set(r.fallas.map((f) => f.regla))].sort() : ['(sin esbuild)']);
  const CTRL = {
    template_literal: [djrev({ 'djrev/x.js': 'const n = "midi"; export const f = () => import(`./motor/${n}.js`);' }), ['no-clasificable']],
    import_variable: [djrev({ 'djrev/x.js': 'const p = "./r1.js"; export const f = () => import(p);' }), ['no-clasificable']],
    import_meta_env: [djrev({ 'djrev/x.js': 'export const m = import.meta.env;' }), ['no-clasificable']],
    require: [djrev({ 'djrev/x.js': 'const a = require("./r1.js"); export { a };' }), ['no-clasificable']],
    utils_de_sonorarev: [djrev({ 'djrev/x.js': 'import { useListFilter } from "../utils/useListFilter.js"; export { useListFilter };', 'utils/useListFilter.js': 'export const useListFilter = 1;' }), ['fuera-de-djrev']],
    paquete_no_blanco: [djrev({ 'djrev/x.js': 'import x from "lodash"; export { x };' }), ['fuera-de-djrev']],
    subruta_de_react: [djrev({ 'djrev/x.js': 'import { createRoot } from "react-dom/client"; export { createRoot };' }), ['fuera-de-djrev']],
    export_estrella_afuera: [djrev({ 'djrev/x.js': 'export * from "../context/AuthContext.jsx";', 'context/AuthContext.jsx': 'export const a = 1;' }), ['fuera-de-djrev']],
    new_url_afuera: [djrev({ 'djrev/x.js': 'export const u = new URL("../assets/logo.png", import.meta.url);' }), ['fuera-de-djrev']],
    no_resuelve: [djrev({ 'djrev/x.js': 'import { a } from "./no-existe.js"; export { a };' }), ['no-resuelve']],
    ilegible: [djrev({ 'djrev/x.js': 'export const a = 1;' }, { ilegibles: ['djrev/x.js'] }), ['ilegible']],
    no_parsea: [djrev({ 'djrev/x.js': 'export const = ;' }), ['no-parsea']],
    extension: [djrev({ 'djrev/estilo.css': '.a{}' }), ['extension-inesperada']],
    carpeta_vacia: [esb ? revisarDjrev({ raiz: RF, esb, fs: fsFalso({}) }) : null, ['hoja-falta', 'menos-archivos-que-el-minimo']],
    menos_del_minimo: [esb ? revisarDjrev({ raiz: RF, esb, fs: fsFalso({ 'djrev/a.js': 'export {};' }) }) : null, ['hoja-falta', 'menos-archivos-que-el-minimo']],
    sin_esbuild: [revisarDjrev({ raiz: RF, esb: null, fs: fsFalso(relleno) }), ['hoja-falta', 'sin-esbuild']],
    api: [djrev({ 'djrev/x.js': 'export const u = "/api/tracks";' }), ['cadena-prohibida']],
    stream_en_template: [djrev({ 'djrev/x.js': 'export const u = (id) => `/stream/${id}`;' }), ['cadena-prohibida']],
    fetch_propio: [djrev({ 'djrev/x.js': 'export const b = (u) => fetch(u);' }), ['cadena-prohibida']],
    window_location: [djrev({ 'djrev/x.js': 'export const h = () => window.location.href;' }), ['cadena-prohibida']],
    session_storage: [djrev({ 'djrev/x.js': 'export const s = () => sessionStorage;' }), ['cadena-prohibida']],
    bearer: [djrev({ 'djrev/x.js': 'export const h = (t) => "Bearer " + t;' }), ['cadena-prohibida']],
    djcue_suelto: [djrev({ 'djrev/x.js': 'export const k = "djCue";' }), ['cadena-prohibida']],
    localstorage_otro_archivo: [djrev({ 'djrev/x.js': 'export const s = () => globalThis.localStorage;' }), ['cadena-prohibida']],
    // 1a T6: sin excepciones. El getter por defecto de antes es ahora una cadena prohibida; el mecanismo se prueba inyectando una.
    localstorage_getter_en_cue: [djrev({ 'djrev/motor/cue.js': 'export function crearAlmacen(obtener = () => globalThis.localStorage) { return obtener; }' }), ['cadena-prohibida']],
    excepcion_sin_uso: [djrev({ 'djrev/motor/cue.js': 'export function crearAlmacen(obtener) { return obtener; }' }, undefined, { excepciones: EXC_INYECTADA }), ['excepcion-sin-uso']],
    excepcion_inyectada_exacta_pasa: [djrev({ 'djrev/motor/cue.js': 'export function crearAlmacen(obtener = () => globalThis.localStorage) { return obtener; }' }, undefined, { excepciones: EXC_INYECTADA }), []],
    excepcion_inyectada_dos_veces: [djrev({ 'djrev/motor/cue.js': 'export function crearAlmacen(obtener = () => globalThis.localStorage) { return obtener; }\nexport const otra = () => localStorage;' }, undefined, { excepciones: EXC_INYECTADA }), ['cadena-prohibida']],
    // 0a C3: la hoja de DJRev (djrev/dj.css importada SOLO por index.js con ?inline) y el CSS que no puede entrar.
    hoja_valida: [conHoja(HOJA + '\n/* body { } url( /api/ en un comentario no es CSS */'), []],
    otro_css: [djrev({ 'djrev/x.js': 'import "./otro.css"; export {};' }), ['css-no-permitido']],
    importador_equivocado: [djrev({ 'djrev/index.js': 'export {};', 'djrev/ConsolaDj.jsx': IDX }), ['css-no-permitido', 'hoja-sin-importar']],
    css_del_anfitrion: [djrev({ 'djrev/x.js': 'import "../styles/main.css"; export {};', 'styles/main.css': '.a{}' }), ['css-no-permitido']],
    hoja_sin_inline: [djrev({ 'djrev/index.js': 'import "./dj.css"; export {};', 'djrev/dj.css': HOJA }), ['css-no-permitido', 'hoja-sin-importar']],
    hoja_dinamica: [djrev({ 'djrev/index.js': 'export const f = () => import("./dj.css?inline");', 'djrev/dj.css': HOJA }), ['css-no-permitido', 'hoja-sin-importar']],
    extra_css: [conHoja(HOJA, { 'djrev/extra.css': '.dj-z{}' }), ['extension-inesperada']],
    scss: [djrev({ 'djrev/dj.scss': '.dj-z{}' }), ['extension-inesperada']],
    hoja_sin_importar: [djrev({ 'djrev/index.js': 'export {};' }), ['hoja-sin-importar']],
    hoja_dos_veces: [djrev({ 'djrev/index.js': IDX + '\nimport otra from "./dj.css?inline"; export { otra };', 'djrev/dj.css': HOJA }), ['hoja-importada-mas-de-una-vez']],
    hoja_importada_sin_archivo: [djrev({ 'djrev/dj.css': null }), ['no-resuelve']],
    hoja_obligatoria_falta: [djrev({ 'djrev/index.js': 'export {};', 'djrev/dj.css': null }), ['hoja-falta']],
    hoja_no_parsea: [conHoja('.dj-a { color: red;'), ['no-parsea']],
    hoja_ilegible: [djrev({ 'djrev/index.js': IDX, 'djrev/dj.css': HOJA }, { ilegibles: ['djrev/dj.css'] }), ['ilegible']],
    arroba_import: [conHoja('@import "./otra.css";\n' + HOJA), ['css-prohibido']],
    url_de_fondo: [conHoja('.dj-a { background: url(/img/x.png); }'), ['css-prohibido']],
    font_face: [conHoja('@font-face { font-family: X; src: local(X); }\n' + HOJA), ['css-prohibido']],
    selector_body: [conHoja('body { margin: 0; }'), ['selector-fuera-de-djrev']],
    selector_root_y_universal: [conHoja(':root { --x: 1; }\n.dj-a * { margin: 0; }'), ['selector-fuera-de-djrev', 'variable-fuera-de-djrev']],
    selector_del_anfitrion: [conHoja('.player-bar { display: none; }'), ['selector-fuera-de-djrev']],
    clase_ajena_dentro: [conHoja('.dj-x .lib-heading { color: red; }'), ['selector-fuera-de-djrev']],
    keyframes_ajeno: [conHoja('@keyframes spin { from { opacity: 0; } to { opacity: 1; } }'), ['keyframes-fuera-de-djrev']],
    api_en_la_hoja: [conHoja('.dj-a::after { content: "/api/x"; }'), ['cadena-prohibida']],
    // 0a C5: los tokens de la hoja.
    token_del_anfitrion: [conHoja('.dj-a { color: var(--text-muted); }'), ['var-fuera-de-djrev']],
    token_en_mayusculas: [conHoja('.dj-a { color: VAR(--text); }'), ['var-fuera-de-djrev']],
    token_sin_respaldo: [conHoja('.dj-a { color: var(--dj-text); }'), ['var-sin-respaldo']],
    respaldo_vacio: [conHoja('.dj-a { color: var(--dj-text, ); }'), ['var-respaldo-vacio']],
    respaldo_anidado: [conHoja('.dj-a { color: var(--dj-text, var(--text)); }'), ['var-respaldo-anidado']],
    variable_ajena_definida: [conHoja('.dj-a { --text-muted: red; }'), ['variable-fuera-de-djrev']],
    arroba_property: [conHoja('@property --dj-x { syntax: "<color>"; inherits: false; initial-value: red; }\n' + HOJA), ['css-prohibido']],
    var_fuera_de_un_valor: [conHoja('@media (min-width: var(--dj-ancho, 900px)) { .dj-a { color: red; } }'), ['var-fuera-de-declaracion']],
    var_parentesis_en_texto: [conHoja('.dj-a::after { content: var(--dj-txt, "("); }'), ['var-no-clasificable']],
    token_bien_formado: [conHoja('.dj-a { color: var(--dj-text, #f0f0f0); border: 1px solid var(--dj-border, rgba(0, 0, 0, .5)); --dj-propia: 1px; }'), []],
    sin_postcss: [esb ? revisarDjrev({ raiz: RF, esb, postcss: null, fs: fsFalso({ ...relleno, 'djrev/index.js': IDX, 'djrev/dj.css': HOJA }) }) : null, ['sin-postcss']],
    // Lo que SI pasa: __djCue, comentarios (no son codigo), react, react-dom, export from interno, import() y new URL con
    // literal adentro (1a T6: ya no hay excepcion; cue.js sin getter por defecto).
    validos: [djrev({
      'djrev/motor/cue.js': '// localStorage, /api/, fetch( en un comentario no es codigo\nexport function crearAlmacen(obtener) { return obtener; }',
      'djrev/x.js': 'import { useState } from "react"; import { flushSync } from "react-dom"; export { r1 } from "./r1.js"; export * from "./r2.js";\n'
        + '/* window.location */ export const a = () => import("./r3.js"); export const u = new URL("./r4.js", import.meta.url); export const g = () => { window.__djCue = 1; }; export { useState, flushSync };',
    }), []],
  };
  const malos = Object.entries(CTRL).filter(([, [r, esperado]]) => JSON.stringify(reglas(r)) !== JSON.stringify(esperado)).map(([k, [r, esperado]]) => ({ k, esperado, visto: reglas(r), fallas: r?.fallas }));
  ok('frontera_controles_djrev_falla_cerrada', !!esb && malos.length === 0, { controles: Object.keys(CTRL).length, malos });

  const inversa = (archivos, op) => (esb ? revisarInversa({ raiz: RF, esb, fs: fsFalso(archivos, op) }) : null);
  const base = { 'djrev/index.js': 'export const x = 1;', 'djrev/motor/motor.js': 'export const m = 1;', 'App.jsx': 'export default 1;' };
  const CTRL_I = {
    componente_importa_djrev: [inversa({ ...base, 'components/X.jsx': 'import { x } from "../djrev/index.js"; export { x };' }), ['importa-djrev-fuera-de-dj']],
    dinamico_a_djrev: [inversa({ ...base, 'components/X.jsx': 'export const f = () => import("../djrev/index.js");' }), ['importa-djrev-fuera-de-dj']],
    dj_salta_el_indice: [inversa({ ...base, 'dj/DjPage.jsx': 'import { m } from "../djrev/motor/motor.js"; export { m };' }), ['dj-salta-el-indice']],
    dj_a_la_carpeta: [inversa({ ...base, 'dj/DjPage.jsx': 'import x from "../djrev"; export { x };' }), ['dj-salta-el-indice']],
    dj_importa_la_hoja: [inversa({ ...base, 'djrev/dj.css': '.dj-a{}', 'dj/DjPage.jsx': 'import h from "../djrev/dj.css?inline"; export { h };' }), ['dj-salta-el-indice']],
    dj_importa_la_hoja_sin_inline: [inversa({ ...base, 'djrev/dj.css': '.dj-a{}', 'dj/DjPage.jsx': 'import "../djrev/dj.css"; export {};' }), ['dj-salta-el-indice']],
    template_en_la_app: [inversa({ ...base, 'components/X.jsx': 'const n = "index"; export const f = () => import(`../djrev/${n}.js`);' }), ['no-clasificable']],
    ilegible: [inversa({ ...base, 'components/X.jsx': 'export {};' }, { ilegibles: ['components/X.jsx'] }), ['ilegible']],
    sin_esbuild: [revisarInversa({ raiz: RF, esb: null, fs: fsFalso(base) }), ['sin-esbuild']],
    vacia: [inversa({ 'djrev/index.js': 'export {};' }), ['menos-archivos-que-el-minimo']],
    validos: [inversa({ ...base, 'dj/DjPage.jsx': 'import { x } from "../djrev/index.js"; import React from "react"; export { x, React };', 'components/Y.jsx': 'export const f = () => import("../dj/DjPage.jsx");' }), []],
  };
  const malosI = Object.entries(CTRL_I).filter(([, [r, esperado]]) => JSON.stringify(reglas(r)) !== JSON.stringify(esperado)).map(([k, [r, esperado]]) => ({ k, esperado, visto: reglas(r), fallas: r?.fallas }));
  ok('frontera_controles_inversa_falla_cerrada', !!esb && malosI.length === 0, { controles: Object.keys(CTRL_I).length, malos: malosI });

  // 0a C3: controles de la guarda inversa de CSS (en el CSS del anfitrion, solo las clases dj- pactadas).
  const anfitrion = (archivos, op, mas = {}) => revisarCssAnfitrion({ raiz: RF, postcss: pcss, fs: fsFalso(archivos, op), ...mas });
  const MAIN = 'styles/main.css';
  const CTRL_C = {
    solo_lo_pactado: [anfitrion({ [MAIN]: '.dj-page { padding: 0; }\n.layout--dj .player-bar { display: none; }\n.dj-cargando { animation: dj-cargando-aparece 0s; }\n@keyframes dj-cargando-aparece { from { visibility: hidden; } }\n@media (max-width: 899px) { .dj-solo-escritorio { display: block; } }\n.dj-nota-normal{}\n.dj-page input[type="range"]::-webkit-slider-thumb { opacity: 1; }' }), []],
    regla_de_djrev: [anfitrion({ [MAIN]: '.dj-page{}\n.dj-fila { height: 52px; }' }), ['regla-de-djrev-en-anfitrion']],
    regla_de_djrev_en_media: [anfitrion({ [MAIN]: '@media (max-width: 899px) { .dj-decks { grid-template-columns: 1fr; } }' }), ['regla-de-djrev-en-anfitrion']],
    keyframes_de_djrev: [anfitrion({ [MAIN]: '@keyframes dj-otro { from { opacity: 0; } }' }), ['regla-de-djrev-en-anfitrion']],
    otra_hoja_fuera_de_djrev: [anfitrion({ [MAIN]: '.dj-page{}', 'components/x.css': '.dj-aviso { color: red; }' }), ['regla-de-djrev-en-anfitrion']],
    no_parsea: [anfitrion({ [MAIN]: '.dj-page {' }), ['no-parsea']],
    ilegible: [anfitrion({ [MAIN]: '.a{}' }, { ilegibles: [MAIN] }), ['ilegible']],
    sin_css: [anfitrion({ 'App.jsx': 'export {};' }), ['menos-archivos-que-el-minimo']],
    sin_postcss: [revisarCssAnfitrion({ raiz: RF, postcss: null, fs: fsFalso({ [MAIN]: '.a{}' }) }), ['sin-postcss']],
    la_hoja_de_djrev_no_cuenta: [anfitrion({ [MAIN]: '.dj-page{}', 'djrev/dj.css': '.dj-fila{}' }), []],
  };
  const malosC = Object.entries(CTRL_C).filter(([, [r, esperado]]) => JSON.stringify(reglas(r)) !== JSON.stringify(esperado)).map(([k, [r, esperado]]) => ({ k, esperado, visto: reglas(r), fallas: r?.fallas }));
  ok('frontera_controles_css_anfitrion_falla_cerrada', !!pcss && malosC.length === 0, { errPcss, controles: Object.keys(CTRL_C).length, malos: malosC });

  // 0a C5: consistencia de los tokens del lado del ANFITRION (revisarTokensDj). Arbol real: los --dj-* que lee dj.css son
  // exactamente los que mapea .dj-page, cada mapeo es var(--x) y cada respaldo es el valor de hoy en :root.
  let tok = null; let lanzoTok = null;
  try { tok = revisarTokensDj({ raiz: ROOT, postcss: pcss }); } catch (e) { lanzoTok = String(e?.message ?? e).split('\n')[0]; }
  ok('frontera_tokens_anfitrion_consistentes', !lanzoTok && !errPcss && tok.ok && tok.usados.length >= 7 && JSON.stringify(tok.usados) === JSON.stringify(tok.mapeados),
    { errPcss, lanzoTok, usados: tok?.usados, mapeados: tok?.mapeados, fallas: tok?.fallas });
  const tokens = (archivos, op, mas = {}) => revisarTokensDj({ raiz: RF, postcss: pcss, fs: fsFalso(archivos, op), ...mas });
  const RAIZ_T = ':root { --text: #f0f0f0; --border: #2c2c2c; --accent: #a78bfa; }\n';
  const MAPA_T = '.dj-page { padding-bottom: 32px; --dj-text: var(--text); --dj-border: var(--border); }\n';
  const HOJA_T = '.dj-a { color: var(--dj-text, #f0f0f0); border: 1px solid var(--dj-border, #2c2c2c); }\n.dj-b { color: var(--dj-text, #F0F0F0); }';
  const DJ = 'djrev/dj.css';
  const CTRL_T = {
    validos: [tokens({ [MAIN]: RAIZ_T + MAPA_T, [DJ]: HOJA_T }), []],
    falta_un_mapeo: [tokens({ [MAIN]: RAIZ_T + '.dj-page { --dj-text: var(--text); }', [DJ]: HOJA_T }), ['token-sin-mapeo']],
    mapeo_de_mas: [tokens({ [MAIN]: RAIZ_T + MAPA_T.replace('}', ' --dj-accent: var(--accent); }'), [DJ]: HOJA_T }), ['mapeo-sin-uso']],
    mapeo_a_otra_variable: [tokens({ [MAIN]: RAIZ_T + MAPA_T.replace('var(--border)', 'var(--text)'), [DJ]: HOJA_T }), ['mapeo-equivocado']],
    mapeo_literal: [tokens({ [MAIN]: RAIZ_T + MAPA_T.replace('var(--border)', '#2c2c2c'), [DJ]: HOJA_T }), ['mapeo-equivocado']],
    respaldo_distinto: [tokens({ [MAIN]: RAIZ_T + MAPA_T, [DJ]: HOJA_T.replace('#2c2c2c', '#2c2c2d') }), ['respaldo-distinto']],
    el_anfitrion_cambia_su_tema: [tokens({ [MAIN]: RAIZ_T.replace('#2c2c2c', '#333333') + MAPA_T, [DJ]: HOJA_T }), ['respaldo-distinto']],
    un_tema_redefine_la_variable: [tokens({ [MAIN]: RAIZ_T + MAPA_T + '@media (prefers-color-scheme: light) { :root { --border: #dddddd; } }', [DJ]: HOJA_T }), ['token-redefinido']],
    variable_sin_raiz: [tokens({ [MAIN]: ':root { --text: #f0f0f0; }\n' + MAPA_T, [DJ]: HOJA_T }), ['token-sin-raiz']],
    mapeo_fuera_de_dj_page: [tokens({ [MAIN]: RAIZ_T + MAPA_T + '.layout { --dj-text: var(--text); }', [DJ]: HOJA_T }), ['mapeo-fuera-de-dj-page']],
    mapeo_en_un_media: [tokens({ [MAIN]: RAIZ_T + MAPA_T + '@media (max-width: 899px) { .dj-page { --dj-border: var(--border); } }', [DJ]: HOJA_T }), ['mapeo-fuera-de-dj-page']],
    mapeo_repetido: [tokens({ [MAIN]: RAIZ_T + MAPA_T + '.dj-page { --dj-text: var(--text); }', [DJ]: HOJA_T }), ['mapeo-repetido']],
    hoja_sin_tokens: [tokens({ [MAIN]: RAIZ_T + MAPA_T, [DJ]: '.dj-a { color: red; }' }), ['mapeo-sin-uso', 'sin-tokens']],
    hoja_falta: [tokens({ [MAIN]: RAIZ_T + MAPA_T }), ['ilegible']],
    hoja_no_parsea: [tokens({ [MAIN]: RAIZ_T + MAPA_T, [DJ]: '.dj-a {' }), ['no-parsea']],
    anfitrion_ilegible: [tokens({ [MAIN]: RAIZ_T + MAPA_T, [DJ]: HOJA_T }, { ilegibles: [MAIN] }), ['ilegible']],
    sin_css_del_anfitrion: [tokens({ [DJ]: HOJA_T }), ['menos-archivos-que-el-minimo']],
    sin_postcss: [revisarTokensDj({ raiz: RF, postcss: null, fs: fsFalso({ [MAIN]: RAIZ_T + MAPA_T, [DJ]: HOJA_T }) }), ['sin-postcss']],
  };
  const malosT = Object.entries(CTRL_T).filter(([, [r, esperado]]) => JSON.stringify(reglas(r)) !== JSON.stringify(esperado)).map(([k, [r, esperado]]) => ({ k, esperado, visto: reglas(r), fallas: r?.fallas }));
  ok('frontera_controles_tokens_falla_cerrada', !!pcss && malosT.length === 0, { errPcss, controles: Object.keys(CTRL_T).length, malos: malosT });
}

// 0c3: el almacen de localStorage de SonoraRev es una COPIA (src/dj/ ya no importa djrev/proveedor.js): tiene que portarse
// igual que crearAlmacen de djrev en cada caso que no lanza, incluido borrar.
{
  const lanza = (name) => () => { throw Object.assign(new Error(name), { name }); };
  const storages = {
    getterLanza: lanza('SecurityError'), sinStorage: () => undefined, noEsStorage: () => ({ getItem: 1 }),
    getItemLanza: () => ({ getItem: lanza('SecurityError'), setItem: () => {}, removeItem: lanza('SecurityError') }),
    setItemLanza: () => ({ getItem: () => 'x', setItem: lanza('QuotaExceededError') }),
    noEsTexto: () => ({ getItem: () => 42, setItem: () => {}, removeItem: () => {} }),
  };
  const correr = (crear) => {
    const out = {};
    for (const [k, obt] of Object.entries(storages)) { const a = crear(obt); out[k] = [a.leer('cue'), a.escribir('cue', 'v'), a.borrar('cue')]; }
    const mapa = new Map();
    const a = crear(() => ({ getItem: (k) => (mapa.has(k) ? mapa.get(k) : null), setItem: (k, v) => { mapa.set(k, String(v)); }, removeItem: (k) => { mapa.delete(k); } }));
    out.bueno = [a.escribir('djCue', '{"v":1}'), a.leer('djCue'), a.borrar('djCue'), a.leer('djCue'), [...mapa.keys()]];
    return out;
  };
  let lanzo = null; let local = null; let djr = null;
  try { local = correr(crearAlmacenLocal); djr = correr(crearAlmacen); } catch (e) { lanzo = String(e?.name ?? e); }
  ok('prov_almacen_local_igual_al_de_djrev', lanzo === null && JSON.stringify(local) === JSON.stringify(djr) && local.bueno[1] === '{"v":1}' && local.bueno[3] === null,
    { lanzo, local, djr });
}

// DJ-V2 1a T1: lo PURO de la tira de canal (djrev/motor/canal.js): trim, EQ de banda con kill, filtro CFX por canal con
// LP en bypass real y HP en reposo (2 Hz) al centro, constantes del aislador LR4 y la direccion de cada perilla. Se importa aca (y no arriba) para no
// correr las lineas que cita dj-lab.
{
  const { ZONA_MUERTA_CANAL, TRIM_DB, EQ_DB, CRUCES, Q_LR4, Q_ALLPASS, PASO_BAJO_CFX, PASO_ALTO_CFX, HP_REPOSO, EXPONENTE_PASO_ALTO, INVERTIR,
    gananciaTrim, gananciaBanda, frecuenciasCfx, nyquist, orientar } = await desde('music-client/src/djrev/motor/canal.js');
  const TASAS = [44100, 48000];
  const CENTROS = [0.5, 0.5 - ZONA_MUERTA_CANAL, 0.5 + ZONA_MUERTA_CANAL, 0.49, 0.51, 0.481, 0.519, 8192 / 16383];
  const INVALIDOS = [NaN, undefined, null, '0.3', Infinity, -Infinity, {}];
  const eps = 1e-9;
  const barrido = (f) => { const out = []; for (let i = 0; i <= 1000; i++) out.push(f(i / 1000)); return out; };
  // Monotona: nunca baja; y fuera de la zona muerta (indices < 480 y > 520) SUBE de verdad.
  const monotona = (ys) => ys.every((y, i) => i === 0 || y >= ys[i - 1]) && ys.every((y, i) => i === 0 || (i > 480 && i <= 520) || y > ys[i - 1]);

  // Constantes
  ok('canal_constantes', ZONA_MUERTA_CANAL === 0.02 && CRUCES.gravesMedios === 250 && CRUCES.mediosAgudos === 2500
    && Math.abs(Q_LR4 - -3.0103) < 1e-4 && Math.abs(Math.pow(10, Q_LR4 / 20) - Math.SQRT1_2) < 1e-12 && Q_ALLPASS === Math.SQRT1_2
    && TRIM_DB.min === -12 && TRIM_DB.max === 6 && EQ_DB.min === -Infinity && EQ_DB.max === 6
    && PASO_BAJO_CFX.hasta === 60 && PASO_ALTO_CFX.desde === 2 && PASO_ALTO_CFX.desde === HP_REPOSO && PASO_ALTO_CFX.hasta === 12000 && HP_REPOSO === 2
    && [TRIM_DB, EQ_DB, CRUCES, PASO_BAJO_CFX, PASO_ALTO_CFX, INVERTIR].every(Object.isFrozen),
    { ZONA_MUERTA_CANAL, TRIM_DB, EQ_DB, CRUCES, Q_LR4, Q_ALLPASS, PASO_BAJO_CFX, PASO_ALTO_CFX, HP_REPOSO });
  ok('canal_invertir_todo_false', JSON.stringify(Object.keys(INVERTIR)) === JSON.stringify(['trim', 'agudos', 'medios', 'graves', 'cfx'])
    && Object.values(INVERTIR).every((b) => b === false), { INVERTIR });
  const or = [orientar(0.3, false), orientar(0.3, true), orientar(0, true), orientar(1, true), orientar(NaN, true), orientar(0.3, 'si'), orientar(7, false)];
  ok('canal_orientar', or[0] === 0.3 && Math.abs(or[1] - 0.7) < 1e-12 && or[2] === 1 && or[3] === 0 && or[4] === 0.5 && or[5] === 0.3 && or[6] === 1, { or });

  // Trim: -12 dB a la izquierda, +6 a la derecha, 0 dB exacto al centro
  const t0 = gananciaTrim(0), t1 = gananciaTrim(1);
  ok('canal_trim_extremos_exactos', t0 === Math.pow(10, -12 / 20) && t1 === Math.pow(10, 6 / 20)
    && Math.abs(20 * Math.log10(t0) + 12) < 1e-12 && Math.abs(20 * Math.log10(t1) - 6) < 1e-12, { t0, t1 });
  ok('canal_trim_zona_muerta_unidad_exacta', CENTROS.every((v) => gananciaTrim(v) === 1), { vals: CENTROS.map(gananciaTrim) });
  const tr = barrido(gananciaTrim);
  ok('canal_trim_monotono', monotona(tr));
  const tb = [gananciaTrim(0.5 - ZONA_MUERTA_CANAL - eps), gananciaTrim(0.5 + ZONA_MUERTA_CANAL + eps)];
  ok('canal_trim_continuo_en_el_borde', tb.every((g) => g !== 1 && Math.abs(g - 1) < 1e-6), { tb });
  const tm = gananciaTrim(0.24);   // mitad de la izquierda (d = 0,5): -6 dB
  ok('canal_trim_lineal_en_db', Math.abs(20 * Math.log10(tm) + 6) < 1e-9 && Math.abs(20 * Math.log10(gananciaTrim(0.76)) - 3) < 1e-9, { tm });
  ok('canal_trim_invalido_al_centro_y_recorte', INVALIDOS.every((v) => gananciaTrim(v) === 1) && gananciaTrim(-3) === t0 && gananciaTrim(7) === t1);

  // EQ de banda: kill = 0 exacto, +6 dB, 1 exacto al centro
  const e0 = gananciaBanda(0), e1 = gananciaBanda(1);
  ok('canal_eq_kill_cero_exacto', e0 === 0 && gananciaBanda(-5) === 0 && gananciaBanda(1e-6) > 0, { e0, casi: gananciaBanda(1e-6) });
  ok('canal_eq_maximo_6_db', e1 === Math.pow(10, 6 / 20) && Math.abs(20 * Math.log10(e1) - 6) < 1e-12 && gananciaBanda(9) === e1, { e1 });
  ok('canal_eq_zona_muerta_unidad_exacta', CENTROS.every((v) => gananciaBanda(v) === 1), { vals: CENTROS.map(gananciaBanda) });
  ok('canal_eq_monotona', monotona(barrido(gananciaBanda)));
  const eb = [gananciaBanda(0.5 - ZONA_MUERTA_CANAL - eps), gananciaBanda(0.5 + ZONA_MUERTA_CANAL + eps)];
  ok('canal_eq_continua_en_el_borde', eb.every((g) => g !== 1 && Math.abs(g - 1) < 1e-6), { eb });
  ok('canal_eq_curvas', Math.abs(gananciaBanda(0.24) - 0.25) < 1e-12 && Math.abs(20 * Math.log10(gananciaBanda(0.76)) - 3) < 1e-9,
    { izq: gananciaBanda(0.24), der: gananciaBanda(0.76) });
  ok('canal_eq_invalido_al_centro', INVALIDOS.every((v) => gananciaBanda(v) === 1));

  // Filtro CFX al centro: LP en bypass real (Nyquist de la tasa recibida) y HP en reposo (2 Hz), extremos, borde, monotonia, a 44 100 y 48 000
  const porTasa = Object.fromEntries(TASAS.map((sr) => {
    const nq = sr / 2;
    const cen = CENTROS.map((v) => frecuenciasCfx(v, sr));
    const f0 = frecuenciasCfx(0, sr), f1 = frecuenciasCfx(1, sr);
    const bI = frecuenciasCfx(0.5 - ZONA_MUERTA_CANAL - eps, sr), bD = frecuenciasCfx(0.5 + ZONA_MUERTA_CANAL + eps, sr);
    const mI = frecuenciasCfx(0.24, sr), mD = frecuenciasCfx(0.76, sr);
    const sw = barrido((v) => frecuenciasCfx(v, sr));
    return [sr, {
      nq,
      bypass: nyquist(sr) === nq && cen.every((f) => f.lp === nq && f.hp === 2 && f.bypass === true),
      extremos: f0.lp === 60 && f0.hp === 2 && f0.bypass === false && f1.lp === nq && f1.hp === 12000 && f1.bypass === false,
      // Continuo en el borde de la zona muerta, en los DOS filtros (1a T2: el HP arranca en su reposo, sin escalón): a
      // 1e-9 del borde el LP está a < 1e-6 relativo de Nyquist y el HP a < 1e-3 Hz de los 2 Hz del centro (1a T5: con
      // d^0,5 la curva sigue siendo continua pero sube rápido al salir del borde: 2,0008 Hz a 1e-9; el escalón audible
      // lo mide dj-render). Un arranque en 3 o 5 Hz queda a 1 o 3 Hz: falla igual.
      borde: bI.bypass === false && bI.lp < nq && nq - bI.lp < nq * 1e-6 && bI.hp === 2 && bD.bypass === false && bD.lp === nq && bD.hp > 2 && bD.hp - 2 < 1e-3,
      // El LP sigue exponencial puro (a mitad de recorrido, la media geométrica). El HP recorre d^0,5 (1a T5, a oído): a
      // mitad de recorrido (d = 0,5) va por 2 · 6000^√0,5 = 938,83 Hz, no por la media geométrica (155 Hz).
      exponencial: Math.abs(mI.lp - Math.sqrt(nq * 60)) < 1e-6 && mI.hp === 2 && Math.abs(mD.hp - 2 * Math.pow(6000, Math.SQRT1_2)) < 1e-6
        && Math.abs(mD.hp - 938.8287) < 1e-3 && mD.lp === nq && EXPONENTE_PASO_ALTO === 0.5,
      // 1a T5: la zona muerta del paso alto a la derecha (centro → 20 Hz) es < 15 % de la mitad: 20 Hz llega antes de
      // v = 0,57 (bisección sobre la curva real; con d lineal era v = 0,647, el 29 %). Y no antes de salir de la zona muerta.
      muertoDerecha: (() => { let a = 0.52, b = 1; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (frecuenciasCfx(m, sr).hp < 20) a = m; else b = m; } return b < 0.57 && (b - 0.5) / 0.5 < 0.15 && b > 0.52 + 1e-9; })(),
      // El LP sube de 60 a Nyquist y luego queda ahi; el HP queda en 2 y luego sube de 2 a 12 000. Nunca pasa de Nyquist.
      monotono: sw.every((f, i) => i === 0 || (f.lp >= sw[i - 1].lp && f.hp >= sw[i - 1].hp)) && sw.every((f) => f.lp <= nq && f.hp <= 12000 && f.hp >= 2),
      invalido: INVALIDOS.every((v) => { const f = frecuenciasCfx(v, sr); return f.lp === nq && f.hp === 2 && f.bypass === true; }),
      muestra: { cen: cen[0], f0, f1, bI, bD, mI, mD },
    }];
  }));
  ok('canal_cfx_zona_muerta_derecha_menor_15_44100_y_48000', TASAS.every((sr) => porTasa[sr].muertoDerecha), { por: Object.fromEntries(TASAS.map((sr) => [sr, porTasa[sr].muertoDerecha])) });
  for (const k of ['bypass', 'extremos', 'borde', 'exponencial', 'monotono', 'invalido']) {
    ok(`canal_cfx_${k}_44100_y_48000`, TASAS.every((sr) => porTasa[sr][k]), { porTasa: Object.fromEntries(TASAS.map((sr) => [sr, { ok: porTasa[sr][k], ...porTasa[sr].muestra }])) });
  }
  // El limite del LP sale de la tasa recibida: a 48 000 es 24 000 (nunca un 22 050 fijo), a 96 000 es 48 000.
  ok('canal_cfx_lp_sale_de_la_tasa', frecuenciasCfx(0.5, 48000).lp === 24000 && frecuenciasCfx(0.5, 44100).lp === 22050 && frecuenciasCfx(1, 96000).lp === 48000,
    { a48: frecuenciasCfx(0.5, 48000), a96: frecuenciasCfx(1, 96000) });
  const tasasMalas = [0, -44100, NaN, Infinity, undefined, null, '44100'];
  const lanzan = tasasMalas.map((sr) => { try { frecuenciasCfx(0.5, sr); return 'no lanzo'; } catch (e) { return e instanceof RangeError ? 'RangeError' : String(e); } });
  ok('canal_cfx_tasa_invalida_lanza', lanzan.every((x) => x === 'RangeError'), { lanzan });

  // Puro: ningun import ni nada del navegador en el codigo (sin comentarios).
  const { readFileSync } = await import('node:fs');
  const codigo = readFileSync(join(ROOT, 'music-client/src/djrev/motor/canal.js'), 'utf8').split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n');
  const vistos = ['import', 'AudioContext', 'document', 'window', 'globalThis', 'navigator', 'localStorage', 'fetch'].filter((p) => codigo.includes(p));
  ok('canal_puro_sin_imports_ni_navegador', vistos.length === 0, { vistos });
}

// DJ-V2 1a T4a: lo PURO de una perilla (djrev/perilla.js): angulo, teclado, arrastre y texto accesible, mas textoFiltro
// (el texto del Filtro de la Mezcla, que salio de ConsolaDj.jsx SIN cambiar su salida). Se importa aca (y no arriba) para
// no correr las lineas que cita dj-lab.
{
  const { ANGULO_MAX, PASO_FINO, PASO_GRUESO, PX_RANGO, FACTOR_FINO, anguloPerilla, valorTrasTeclado, valorTrasArrastre, textoFiltro, textoPerilla } =
    await desde('music-client/src/djrev/perilla.js');
  const { gananciaBanda } = await desde('music-client/src/djrev/motor/canal.js');
  const INVALIDOS = [NaN, undefined, null, '0.3', Infinity, -Infinity, {}];
  const CENTROS = [0.5, 0.48, 0.52, 0.49, 0.51, 8192 / 16383];
  const cerca = (a, b) => typeof a === 'number' && Math.abs(a - b) < 1e-12;

  ok('perilla_constantes', ANGULO_MAX === 135 && PASO_FINO === 0.01 && PASO_GRUESO === 0.1 && PX_RANGO === 200 && FACTOR_FINO === 0.1,
    { ANGULO_MAX, PASO_FINO, PASO_GRUESO, PX_RANGO, FACTOR_FINO });

  // -- Angulo: -135 a la izquierda, +135 a la derecha, 0 al centro; recorta y lo invalido va al centro --
  const ang = { a0: anguloPerilla(0), a1: anguloPerilla(1), a5: anguloPerilla(0.5), a25: anguloPerilla(0.25), a75: anguloPerilla(0.75) };
  ok('perilla_angulo_extremos_y_centro', ang.a0 === -135 && ang.a1 === 135 && ang.a5 === 0, ang);
  ok('perilla_angulo_lineal_y_con_signo', ang.a25 === -67.5 && ang.a75 === 67.5, ang);
  let angMono = true;
  for (let i = 1; i <= 1000; i++) if (!(anguloPerilla(i / 1000) > anguloPerilla((i - 1) / 1000))) angMono = false;
  ok('perilla_angulo_monotono', angMono);
  ok('perilla_angulo_recorte_e_invalidos', anguloPerilla(-3) === -135 && anguloPerilla(7) === 135 && INVALIDOS.every((v) => anguloPerilla(v) === 0),
    { inv: INVALIDOS.map(anguloPerilla) });

  // -- Teclado --
  const tk = (v, t, s) => valorTrasTeclado(v, t, s);
  const flechas = { up: tk(0.5, 'ArrowUp'), right: tk(0.5, 'ArrowRight'), down: tk(0.5, 'ArrowDown'), left: tk(0.5, 'ArrowLeft') };
  ok('perilla_teclado_flechas_un_centesimo', flechas.up === 0.51 && flechas.right === 0.51 && flechas.down === 0.49 && flechas.left === 0.49, flechas);
  const gruesos = { sUp: tk(0.5, 'ArrowUp', true), sRight: tk(0.5, 'ArrowRight', true), sDown: tk(0.5, 'ArrowDown', true), sLeft: tk(0.5, 'ArrowLeft', true),
    pgUp: tk(0.5, 'PageUp'), pgDown: tk(0.5, 'PageDown'), sPgUp: tk(0.5, 'PageUp', true) };
  ok('perilla_teclado_shift_y_repag_un_decimo', gruesos.sUp === 0.6 && gruesos.sRight === 0.6 && gruesos.sDown === 0.4 && gruesos.sLeft === 0.4
    && gruesos.pgUp === 0.6 && gruesos.pgDown === 0.4 && gruesos.sPgUp === 0.6, gruesos);
  const ini = { home: tk(0.7, 'Home'), end: tk(0.2, 'End'), homeInv: tk(NaN, 'Home'), endShift: tk(0.2, 'End', true) };
  ok('perilla_teclado_inicio_y_fin', ini.home === 0 && ini.end === 1 && ini.homeInv === 0 && ini.endShift === 1, ini);
  const nulos = [' ', 'Spacebar', 'Enter', 'Tab', 'a', 'Escape', undefined].map((t) => [tk(0.5, t), tk(0.5, t, true)]).flat();
  ok('perilla_teclado_espacio_y_enter_no_hacen_nada', nulos.every((x) => x === null), { nulos });
  const rec = { arriba: tk(0.995, 'ArrowUp'), tope: tk(1, 'ArrowUp'), abajo: tk(0.05, 'PageDown'), piso: tk(0, 'ArrowDown'), fuera: tk(7, 'ArrowDown'), fueraB: tk(-3, 'ArrowUp') };
  ok('perilla_teclado_recorta_0_a_1', rec.arriba === 1 && rec.tope === 1 && rec.abajo === 0 && rec.piso === 0 && rec.fuera === 0.99 && rec.fueraB === 0.01, rec);
  ok('perilla_teclado_invalido_desde_el_centro', INVALIDOS.every((v) => tk(v, 'ArrowUp') === 0.51 && tk(v, 'PageDown') === 0.4));
  let diez = 0; for (let i = 0; i < 10; i++) diez = tk(diez, 'ArrowUp');
  let cien = 0; for (let i = 0; i < 100; i++) cien = tk(cien, 'ArrowUp');
  ok('perilla_teclado_pasos_sin_ruido_de_coma_flotante', diez === 0.1 && cien === 1 && tk(0.07, 'ArrowUp') === 0.08, { diez, cien });

  // -- Arrastre vertical: 200 px el rango entero; hacia ARRIBA (dy negativo) sube; fino x0,1 --
  const ar = (v0, dy, f) => valorTrasArrastre(v0, dy, f);
  const dir = { arriba: ar(0.5, -20), abajo: ar(0.5, 20), todoArriba: ar(0, -200), todoAbajo: ar(1, 200), mitad: ar(0, -100), quieto: ar(0.3, 0) };
  ok('perilla_arrastre_hacia_arriba_sube', dir.arriba === 0.6 && dir.abajo === 0.4 && dir.arriba > 0.5 && dir.abajo < 0.5, dir);
  ok('perilla_arrastre_200px_todo_el_rango', dir.todoArriba === 1 && dir.todoAbajo === 0 && dir.mitad === 0.5 && dir.quieto === 0.3, dir);
  const fino = { f20: ar(0.5, -20, true), f200: ar(0.5, -200, true), fAbajo: ar(0.5, 100, true), noBool: ar(0.5, -20, 1) };
  ok('perilla_arrastre_fino_por_un_decimo', fino.f20 === 0.51 && fino.f200 === 0.6 && fino.fAbajo === 0.45 && fino.noBool === 0.6, fino);
  const arRec = { sobre: ar(0.9, -100), bajo: ar(0.1, 100), fuera: ar(7, 20) };
  ok('perilla_arrastre_recorta_0_a_1', arRec.sobre === 1 && arRec.bajo === 0 && arRec.fuera === 0.9, arRec);
  ok('perilla_arrastre_invalidos', INVALIDOS.every((v) => ar(v, -20) === 0.6) && INVALIDOS.every((dy) => ar(0.3, dy) === 0.3),
    { v0: INVALIDOS.map((v) => ar(v, -20)), dy: INVALIDOS.map((dy) => ar(0.3, dy)) });

  // -- Textos (con las curvas de canal.js) --
  const tp = (t, l, v, sr) => textoPerilla(t, l, v, sr);
  const trim = { t0: tp('trim', 'A', 0), t1: tp('trim', 'B', 1), t5: tp('trim', 'A', 0.5), t36: tp('trim', 'A', 0.36), t24: tp('trim', 'B', 0.24) };
  ok('perilla_texto_trim', trim.t0 === 'Trim A −12,0 dB' && trim.t1 === 'Trim B +6,0 dB' && trim.t5 === 'Trim A 0,0 dB' && trim.t36 === 'Trim A −3,0 dB'
    && trim.t24 === 'Trim B −6,0 dB', trim);
  const bandas = { kill: tp('graves', 'B', 0), plano: tp('graves', 'B', 0.5), mas: tp('graves', 'B', 0.712), max: tp('medios', 'A', 1), menos: tp('agudos', 'A', 0.24), menos26: tp('agudos', 'A', 0.26) };
  ok('perilla_texto_bandas', bandas.kill === 'Graves B: kill' && bandas.plano === 'Graves B: plano' && bandas.mas === 'Graves B: +2,4 dB'
    && bandas.max === 'Medios A: +6,0 dB' && bandas.menos === 'Agudos A: −12,0 dB' && bandas.menos26 === 'Agudos A: −10,7 dB', bandas);
  const zm = CENTROS.map((v) => [tp('graves', 'A', v), tp('medios', 'B', v), tp('agudos', 'A', v), tp('filtro', 'B', v, 44100), tp('trim', 'A', v)]);
  ok('perilla_texto_zona_muerta_plano', zm.every(([g, m, a, f, t]) => g === 'Graves A: plano' && m === 'Medios B: plano' && a === 'Agudos A: plano'
    && f === 'Filtro B: plano' && t === 'Trim A 0,0 dB'), { zm });
  // El texto dice lo que hace el grafo: «kill» SOLO cuando la ganancia es 0 exacto y «plano» SOLO cuando es 1 exacto.
  let fiel = true;
  for (let i = 0; i <= 1000; i++) {
    const v = i / 1000, g = gananciaBanda(v), t = tp('graves', 'A', v);
    if ((g === 0) !== (t === 'Graves A: kill') || (g === 1) !== (t === 'Graves A: plano')) fiel = false;
  }
  ok('perilla_texto_kill_y_plano_fieles_a_la_curva', fiel);
  const fil = {};
  for (const sr of [44100, 48000]) {
    fil[sr] = { bajo: tp('filtro', 'A', 0.25, sr), alto: tp('filtro', 'B', 0.75, sr), cerrado: tp('filtro', 'A', 0, sr), abierto: tp('filtro', 'A', 1, sr),
      borde: tp('filtro', 'A', 0.479, sr) };
  }
  ok('perilla_texto_filtro_44100_y_48000', fil[44100].bajo === 'Filtro A: paso bajo 1,3 kHz' && fil[48000].bajo === 'Filtro A: paso bajo 1,4 kHz'
    && fil[44100].alto === 'Filtro B: paso alto 825 Hz' && fil[48000].alto === 'Filtro B: paso alto 825 Hz'
    && fil[44100].cerrado === 'Filtro A: paso bajo 60 Hz' && fil[48000].cerrado === 'Filtro A: paso bajo 60 Hz'
    && fil[44100].abierto === 'Filtro A: paso alto 12 kHz' && fil[48000].abierto === 'Filtro A: paso alto 12 kHz'
    && fil[44100].borde === 'Filtro A: paso bajo 21,8 kHz' && fil[48000].borde === 'Filtro A: paso bajo 23,7 kHz', fil);
  const inv = INVALIDOS.map((v) => [tp('trim', 'A', v), tp('graves', 'A', v), tp('filtro', 'A', v, 48000)]);
  ok('perilla_texto_invalido_al_centro', inv.every(([t, g, f]) => t === 'Trim A 0,0 dB' && g === 'Graves A: plano' && f === 'Filtro A: plano'), { inv });
  const lanza = (fn) => { try { fn(); return 'no lanzo'; } catch (e) { return e instanceof RangeError ? 'RangeError' : String(e); } };
  const errores = { tipo: lanza(() => tp('volumen', 'A', 0.5)), proto: lanza(() => tp('toString', 'A', 0.5)), lado: lanza(() => tp('trim', 'C', 0.5)),
    tasa: lanza(() => tp('filtro', 'A', 0.5)), tasaMala: lanza(() => tp('filtro', 'A', 0.3, NaN)), sinTasaTrim: lanza(() => tp('trim', 'A', 0.3)) };
  ok('perilla_texto_errores_del_que_llama', errores.tipo === 'RangeError' && errores.proto === 'RangeError' && errores.lado === 'RangeError'
    && errores.tasa === 'RangeError' && errores.tasaMala === 'RangeError' && errores.sinTasaTrim === 'no lanzo', errores);

  // -- textoFiltro: el texto del Filtro de la Mezcla, IDENTICO al de ConsolaDj.jsx en 2073938. COPIA CONGELADA (con su hzTexto
  // y el num de ControlDj.jsx de ese commit): si alguien cambia la salida, esto falla.
  const { frecuenciasCfx } = await desde('music-client/src/djrev/motor/canal.js');
  const numViejo = (v) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(2).replace('.', ',')}`;
  const hzViejo = (hz) => (hz >= 1000 ? `${String(Math.round(hz / 100) / 10).replace('.', ',')} kHz` : `${Math.round(hz)} Hz`);
  const textoFiltroViejo = (f, tasa) => {
    const fr = frecuenciasCfx((f + 1) / 2, tasa);
    if (!fr.bypass && f < 0) return `${numViejo(f)} · paso bajo ${hzViejo(fr.lp)}`;
    if (!fr.bypass) return `+${numViejo(f)} · paso alto ${hzViejo(fr.hp)}`;
    return `${numViejo(f)} · plano`;
  };
  const fs = [];
  for (let i = -2000; i <= 2000; i++) fs.push(i / 2000);
  fs.push(-3, 7, -0, 1e-17, -1e-17, 0.04, -0.04, 0.0400000001, NaN, Infinity, -Infinity);
  const distintos = [];
  for (const sr of [44100, 48000, 96000]) for (const f of fs) { const a = textoFiltro(f, sr), b = textoFiltroViejo(f, sr); if (a !== b) distintos.push({ sr, f, a, b }); }
  ok('perilla_texto_filtro_mezcla_identico_a_2073938', distintos.length === 0 && textoFiltro(-0.5, 44100) === '−0,50 · paso bajo 1,3 kHz'
    && textoFiltro(0.5, 48000) === '+0,50 · paso alto 825 Hz' && textoFiltro(0, 44100) === '0,00 · plano',   // 825: la curva d^0,5 (1a T5)
    { comparados: fs.length * 3, distintos: distintos.slice(0, 5) });

  // Puro: solo importa canal.js y formato.js de djrev/, nada del navegador; y formato.js no importa nada.
  const { readFileSync } = await import('node:fs');
  const sinComentarios = (p) => readFileSync(join(ROOT, p), 'utf8').split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n');
  const codigo = sinComentarios('music-client/src/djrev/perilla.js');
  const imports = [...codigo.matchAll(/\bimport\b[^;]*?from\s+'([^']+)'/g)].map((m) => m[1]);
  const vistos = ['AudioContext', 'document', 'window', 'globalThis', 'navigator', 'localStorage', 'fetch', 'react', 'require('].filter((p) => codigo.includes(p));
  const fmt = sinComentarios('music-client/src/djrev/formato.js');
  ok('perilla_pura_solo_canal_y_formato', JSON.stringify(imports) === JSON.stringify(['./motor/canal.js', './formato.js']) && (codigo.match(/\bimport\b/g) ?? []).length === 2
    && vistos.length === 0 && !/\bimport\b/.test(fmt), { imports, vistos });
}

// -- DJ-V2 rebanada 1, sub-paso 1: djrev/transporte.js (la maquina CUE estilo CDJ, reglas R1-R13) y djrev/plato.js (las
// cuentas del plato). PUROS y sin cablear todavia. El deck FALSO anota cada llamada EN ORDEN (pausa antes de seek es parte
// de la regla) y copia la conducta del motor: pausa sin sonar no hace nada y play() parado al final arranca desde 0.
{
  const { crearTransporte, MARGEN_FINAL_S } = await desde('music-client/src/djrev/transporte.js');
  const { RPM_PLATO, anguloPlato, fraccionProgreso, offsetAnillo, debeEscribirAnillo } = await desde('music-client/src/djrev/plato.js');
  const deckFalso = ({ cargado = true, sonando = false, duracion = 200, pos = 0, playDa = null } = {}) => {
    const d = { cargado, sonando, duracion, pos, playDa, llamadas: [] };
    d.api = {
      play() {
        d.llamadas.push('play');
        if (d.playDa !== null) return d.playDa;
        if (!d.cargado || d.sonando) return false;
        if (d.pos >= d.duracion) d.pos = 0;
        d.sonando = true;
        return true;
      },
      pausa() { d.llamadas.push('pausa'); d.sonando = false; },
      seek(s) { d.llamadas.push(`seek:${s}`); if (d.cargado) d.pos = Math.min(Math.max(0, s), d.duracion); },
      posicion() { d.llamadas.push('posicion'); return d.pos; },
      estado() { return { cargado: d.cargado, sonando: d.sonando, duracion: d.cargado ? d.duracion : 0, meta: null }; },
    };
    return d;
  };
  const acciones = (d) => d.llamadas.filter((x) => x !== 'posicion');   // sin las lecturas de posicion()
  const limpio = (t) => JSON.stringify(t.estado()) === JSON.stringify({ puntoCue: 0, cueApretado: false, previsualizando: false });
  // Arma un puntoCue: en pausa en `p`, apretar (preescucha) y soltar (vuelve a p). Deja el deck en pausa en p.
  const fijarPunto = (d, t, p) => { d.pos = p; d.sonando = false; t.apretarCue(); t.soltarCue(); d.llamadas.length = 0; };

  // R1: sin pista, todo no-op y false; tampoco con un deck null.
  {
    const d = deckFalso({ cargado: false }); const t = crearTransporte(d.api); const tn = crearTransporte(null);
    let lanzo = null, r = null, rn = null;
    try { r = [t.apretarCue(), t.soltarCue(), t.play(), t.cancelar(), t.apretarCue()]; t.reiniciar(); rn = [tn.apretarCue(), tn.play(), tn.soltarCue(), tn.cancelar()]; } catch (e) { lanzo = String(e); }
    ok('transporte_r1_sin_pista_no_op', !lanzo && r.every((x) => x === false) && rn.every((x) => x === false) && d.llamadas.length === 0 && limpio(t) && limpio(tn),
      { lanzo, r, rn, llamadas: d.llamadas, estado: t.estado() });
  }
  // R2: sonando, apretar CUE = pausa() y DESPUES seek(puntoCue); sin preescucha.
  {
    const d = deckFalso(); const t = crearTransporte(d.api);
    fijarPunto(d, t, 30); t.play(); d.pos = 50; d.llamadas.length = 0;
    const r = t.apretarCue();
    ok('transporte_r2_sonando_pausa_y_vuelve_al_punto', r === true && JSON.stringify(acciones(d)) === JSON.stringify(['pausa', 'seek:30']) && !d.sonando && d.pos === 30
      && t.estado().previsualizando === false && t.estado().puntoCue === 30, { r, llamadas: d.llamadas, estado: t.estado(), pos: d.pos });
  }
  // R3: en pausa (no al final), apretar = fija el punto en la posicion y play(); preescucha solo si play() da true.
  {
    const d = deckFalso({ pos: 12.5 }); const t = crearTransporte(d.api);
    const r = t.apretarCue();
    const e1 = t.estado(), l1 = [...d.llamadas];
    const d2 = deckFalso({ pos: 12.5, playDa: false }); const t2 = crearTransporte(d2.api);
    const r2 = t2.apretarCue();
    ok('transporte_r3_pausa_fija_punto_y_preescucha', r === true && JSON.stringify(l1) === JSON.stringify(['posicion', 'play']) && e1.puntoCue === 12.5 && e1.previsualizando && e1.cueApretado
      && d.sonando && r2 === false && t2.estado().previsualizando === false, { r, l1, e1, r2, e2: t2.estado() });
  }
  // R4: en pausa AL FINAL (pos >= duracion - MARGEN_FINAL_S), apretar = seek(puntoCue) sin fijar el punto ni reproducir.
  {
    const d = deckFalso(); const t = crearTransporte(d.api);
    fijarPunto(d, t, 40);
    d.pos = 199.99; const r = t.apretarCue(); const l1 = [...d.llamadas], e1 = t.estado(); t.soltarCue();
    d.pos = 200 - MARGEN_FINAL_S; d.llamadas.length = 0; t.apretarCue(); const l2 = [...d.llamadas]; t.soltarCue();
    d.pos = 199; d.llamadas.length = 0; t.apretarCue(); const l3 = [...d.llamadas];   // 1 s antes del final: ya NO es el final (R3)
    ok('transporte_r4_al_final_vuelve_sin_fijar_ni_sonar', MARGEN_FINAL_S === 0.05 && r === true && JSON.stringify(l1) === JSON.stringify(['posicion', 'seek:40']) && e1.puntoCue === 40
      && !e1.previsualizando && JSON.stringify(l2) === JSON.stringify(['posicion', 'seek:40']) && JSON.stringify(l3) === JSON.stringify(['posicion', 'play']),
      { r, l1, e1, l2, l3 });
  }
  // R5: soltar con preescucha = pausa() y DESPUES seek(puntoCue); sin preescucha (CUE apretado sonando), no-op.
  {
    const d = deckFalso({ pos: 25 }); const t = crearTransporte(d.api);
    t.apretarCue(); d.pos = 27; d.llamadas.length = 0;
    const r = t.soltarCue(); const l1 = [...d.llamadas], e1 = t.estado();
    t.play(); d.llamadas.length = 0; t.apretarCue(); d.llamadas.length = 0;   // R2: sin preescucha
    const r2 = t.soltarCue();
    ok('transporte_r5_soltar_pausa_y_vuelve', r === true && JSON.stringify(l1) === JSON.stringify(['pausa', 'seek:25']) && d.pos === 25 && !d.sonando
      && !e1.previsualizando && !e1.cueApretado && r2 === false && d.llamadas.length === 0, { r, l1, e1, r2, l2: d.llamadas });
  }
  // R6 (D6): play() con CUE apretado y preescucha = sigue sonando; no llama deck.play() otra vez y soltar ya no pausa.
  {
    const d = deckFalso({ pos: 10 }); const t = crearTransporte(d.api);
    t.apretarCue(); d.llamadas.length = 0;
    const r = t.play(); const l1 = [...d.llamadas], e1 = t.estado();
    const r2 = t.soltarCue();
    ok('transporte_r6_play_con_cue_sigue_sonando', r === true && l1.length === 0 && !e1.previsualizando && e1.cueApretado && r2 === false && d.llamadas.length === 0 && d.sonando,
      { r, l1, e1, r2, l2: d.llamadas, sonando: d.sonando });
  }
  // R7: play() normal: sonando -> pausa(); en pausa -> deck.play() y su resultado.
  {
    const d = deckFalso({ pos: 5 }); const t = crearTransporte(d.api);
    const r1 = t.play(); const l1 = [...d.llamadas]; d.llamadas.length = 0;
    const r2 = t.play(); const l2 = [...d.llamadas];
    const d3 = deckFalso({ pos: 5, playDa: false }); const r3 = crearTransporte(d3.api).play();
    ok('transporte_r7_play_alterna', r1 === true && JSON.stringify(l1) === JSON.stringify(['play']) && r2 === true && JSON.stringify(l2) === JSON.stringify(['pausa']) && !d.sonando
      && r3 === false && JSON.stringify(d3.llamadas) === JSON.stringify(['play']), { r1, l1, r2, l2, r3 });
  }
  // R8: apretar repetido sin soltar (auto-repeticion, rebote MIDI) se ignora: ni en preescucha ni sonando.
  {
    const d = deckFalso({ pos: 10 }); const t = crearTransporte(d.api);
    t.apretarCue(); d.pos = 11; d.llamadas.length = 0;
    const r = [t.apretarCue(), t.apretarCue()]; const l1 = [...d.llamadas], e1 = t.estado();
    ok('transporte_r8_repeticion_ignorada', r.every((x) => x === false) && l1.length === 0 && e1.puntoCue === 10 && e1.previsualizando && d.sonando, { r, l1, e1 });
  }
  // R9: soltar sin haber apretado se ignora.
  {
    const d = deckFalso({ pos: 10, sonando: true }); const t = crearTransporte(d.api);
    const r = t.soltarCue();
    ok('transporte_r9_soltar_sin_apretar', r === false && d.llamadas.length === 0 && limpio(t) && d.sonando, { r, llamadas: d.llamadas });
  }
  // R10: cancelar = soltar si habia CUE apretado; idempotente; sin apretar, nada.
  {
    const d = deckFalso({ pos: 8 }); const t = crearTransporte(d.api);
    const r0 = t.cancelar();
    t.apretarCue(); d.pos = 9; d.llamadas.length = 0;
    const r1 = t.cancelar(); const l1 = [...d.llamadas]; d.llamadas.length = 0;
    const r2 = t.cancelar();
    ok('transporte_r10_cancelar_suelta_una_vez', r0 === false && r1 === true && JSON.stringify(l1) === JSON.stringify(['pausa', 'seek:8']) && r2 === false && d.llamadas.length === 0
      && !t.estado().cueApretado && !t.estado().previsualizando && d.pos === 8, { r0, r1, l1, r2 });
  }
  // R11: reiniciar = puntoCue 0 y los flags en false, sin llamar al deck.
  {
    const d = deckFalso({ pos: 33 }); const t = crearTransporte(d.api);
    t.apretarCue(); d.llamadas.length = 0;
    const antes = t.estado();
    t.reiniciar();
    const r = t.soltarCue();
    ok('transporte_r11_reiniciar_limpia_sin_deck', antes.puntoCue === 33 && antes.cueApretado && limpio(t) && d.llamadas.length === 0 && r === false, { antes, despues: t.estado(), llamadas: d.llamadas });
  }
  // R12: deck descargado con CUE apretado: soltar y cancelar limpian los flags SIN pausa ni seek.
  {
    const d = deckFalso({ pos: 15 }); const t = crearTransporte(d.api);
    t.apretarCue(); d.cargado = false; d.sonando = false; d.llamadas.length = 0;
    const r = t.soltarCue(); const l1 = [...d.llamadas], e1 = t.estado();
    const d2 = deckFalso({ pos: 15 }); const t2 = crearTransporte(d2.api);
    t2.apretarCue(); d2.cargado = false; d2.sonando = false; d2.llamadas.length = 0;
    const r2 = t2.cancelar();
    ok('transporte_r12_descargado_limpia_sin_deck', r === false && l1.length === 0 && !e1.cueApretado && !e1.previsualizando && r2 === false && d2.llamadas.length === 0
      && !t2.estado().cueApretado && !t2.estado().previsualizando, { r, l1, e1, r2, l2: d2.llamadas });
  }
  // R13: la pista termina sola durante la preescucha: soltar no lanza y deja el deck en puntoCue.
  {
    const d = deckFalso({ pos: 50 }); const t = crearTransporte(d.api);
    t.apretarCue(); d.sonando = false; d.pos = d.duracion; d.llamadas.length = 0;
    let lanzo = null, r = null;
    try { r = t.soltarCue(); } catch (e) { lanzo = String(e); }
    ok('transporte_r13_fin_en_preescucha', !lanzo && d.pos === 50 && !d.sonando && acciones(d).includes('seek:50') && !t.estado().cueApretado && !t.estado().previsualizando,
      { lanzo, r, llamadas: d.llamadas, pos: d.pos });
  }
  // El motor REAL (con un AudioContext falso): play() con el deck parado al final arranca DESDE 0 y devuelve true. Es lo
  // que hace R7 al final de una pista (el transporte no lo cambia).
  {
    const prm = (v) => ({ value: v, setTargetAtTime() {}, setValueAtTime() {}, cancelScheduledValues() {} });
    class NodoFin { connect(d) { return d; } disconnect() {} }
    const arranques = [];
    class ACFin {
      constructor() { this.state = 'running'; this.currentTime = 5; this.sampleRate = 44100; this.destination = new NodoFin(); }
      createGain() { const n = new NodoFin(); n.gain = prm(1); return n; }
    createChannelSplitter() { return new NodoFin(); }
    createAnalyser() { const n = new NodoFin(); n.getFloatTimeDomainData = (b) => b.fill(0); return n; }
      createBiquadFilter() { const n = new NodoFin(); n.type = 'lowpass'; n.frequency = prm(350); n.Q = prm(1); n.gain = prm(0); n.detune = prm(0); return n; }
      createBufferSource() { const n = new NodoFin(); n.start = (cuando, desde) => { arranques.push(desde); }; n.stop = () => {}; return n; }
      resume() { return Promise.resolve(); }
      close() { this.state = 'closed'; return Promise.resolve(); }
    }
    const AC0 = globalThis.AudioContext;
    globalThis.AudioContext = ACFin;
    let lanzo = null, antes = null, r = null, despues = null;
    try {
      const m = crearMotor();
      m.asegurarContexto();
      const dk = m.decks.A;
      dk.cargarBuffer({ duration: 10, numberOfChannels: 2, sampleRate: 44100 });
      dk.seek(10);
      antes = { pos: dk.posicion(), sonando: dk.estado().sonando };
      r = dk.play();
      despues = { pos: dk.posicion(), sonando: dk.estado().sonando, desde: arranques.at(-1) };
      m.cerrar();
    } catch (e) { lanzo = String(e); } finally { globalThis.AudioContext = AC0; }
    ok('transporte_motor_play_al_final_arranca_desde_0', !lanzo && antes?.pos === 10 && antes.sonando === false && r === true && despues?.sonando === true && despues.desde === 0 && despues.pos === 0,
      { lanzo, antes, r, despues });
  }

  // plato.js
  const dist = (a, b) => { const x = Math.abs(a - b) % 360; return Math.min(x, 360 - x); };
  {
    const conocidos = [[0, 0], [0.45, 90], [0.9, 180], [1.35, 270], [1.8, 0], [2.25, 90], [3.6, 0]];
    const a = conocidos.map(([p, g]) => ({ p, g, a: anguloPlato(p) }));
    ok('plato_angulo_segundos_conocidos', RPM_PLATO === 100 / 3 && a.every((x) => dist(x.a, x.g) < 1e-9) && anguloPlato(0) === 0 && dist(anguloPlato(1, 45), 270) < 1e-9, { a });
  }
  {
    const fuera = [];
    for (let p = 0; p <= 600; p += 0.37) {
      const g = anguloPlato(p);
      if (!(Number.isFinite(g) && g >= 0 && g < 360) || dist(anguloPlato(p + 1.8), g) > 1e-6) fuera.push({ p, g });
    }
    ok('plato_angulo_en_0_360_y_periodo', fuera.length === 0, { fuera: fuera.slice(0, 5) });
  }
  {
    const malos = [NaN, -1, -0.0001, Infinity, -Infinity, undefined, null, '3'].map((p) => anguloPlato(p));
    ok('plato_angulo_invalidos_cero', malos.every((g) => g === 0) && Object.is(anguloPlato(-0), 0) && anguloPlato(1, NaN) === 0, { malos });
  }
  {
    const a1 = anguloPlato(1.234);
    const t0 = performance.now(); while (performance.now() - t0 < 5) { /* pasa el tiempo */ }
    const a2 = anguloPlato(1.234);
    ok('plato_angulo_misma_pos_mismo_angulo', a1 === a2 && dist(a1, 246.8) < 1e-9, { a1, a2 });
  }
  ok('plato_progreso_extremos', fraccionProgreso(0, 200) === 0 && fraccionProgreso(200, 200) === 1 && fraccionProgreso(100, 200) === 0.5,
    { cero: fraccionProgreso(0, 200), fin: fraccionProgreso(200, 200), mitad: fraccionProgreso(100, 200) });
  ok('plato_progreso_recorta', fraccionProgreso(250, 200) === 1 && fraccionProgreso(-5, 200) === 0 && fraccionProgreso(Infinity, 200) === 1 && fraccionProgreso(-Infinity, 200) === 0,
    { mayor: fraccionProgreso(250, 200), negativa: fraccionProgreso(-5, 200) });
  {
    const r = [];
    for (const dur of [0, -1, NaN, Infinity, -Infinity, undefined, null, '200']) for (const pos of [0, 5, NaN]) r.push({ dur, pos, f: fraccionProgreso(pos, dur) });
    r.push({ dur: 200, pos: NaN, f: fraccionProgreso(NaN, 200) });
    ok('plato_progreso_dur_invalida_cero_nunca_nan', r.every((x) => x.f === 0), { malos: r.filter((x) => x.f !== 0).map((x) => ({ ...x, f: String(x.f) })) });
  }
  {
    const C = 2 * Math.PI * 118;
    const v = { ini: offsetAnillo(0, 200, C), fin: offsetAnillo(200, 200, C), mitad: offsetAnillo(100, 200, C), mayor: offsetAnillo(250, 200, C),
      durMala: offsetAnillo(5, 0, C), cNan: offsetAnillo(5, 200, NaN), cNeg: offsetAnillo(5, 200, -1) };
    ok('plato_offset_anillo', v.ini === C && v.fin === 0 && Math.abs(v.mitad - C / 2) < 1e-9 && v.mayor === 0 && v.durMala === C && v.cNan === 0 && v.cNeg === 0
      && Object.values(v).every(Number.isFinite), v);
  }
  {
    const v = { limite: debeEscribirAnillo(10.5, 10), pasa: debeEscribirAnillo(10.51, 10), bajaPasa: debeEscribirAnillo(9.49, 10), igual: debeEscribirAnillo(10, 10),
      primeraNull: debeEscribirAnillo(10, null), primeraUndef: debeEscribirAnillo(10), ultimoNan: debeEscribirAnillo(10, NaN), actualNan: debeEscribirAnillo(NaN, 10),
      umbral1: debeEscribirAnillo(11, 10, 1), umbral1Pasa: debeEscribirAnillo(11.01, 10, 1) };
    ok('plato_umbral_anillo_limite', !v.limite && v.pasa && v.bajaPasa && !v.igual && v.primeraNull && v.primeraUndef && v.ultimoNan && !v.actualNan && !v.umbral1 && v.umbral1Pasa, v);
  }

  // Los dos son PUROS: sin imports, sin reloj ni azar, sin navegador ni audio, y sin nombres de producto.
  const { readFileSync } = await import('node:fs');
  const sinCom = (p) => readFileSync(join(ROOT, p), 'utf8').split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n');
  const PROHIBIDOS = ['import', 'require(', 'AudioContext', 'document', 'window', 'globalThis', 'navigator', 'localStorage', 'fetch', 'react', 'performance', 'Date',
    'Math.random', 'setTimeout', 'setInterval', 'requestAnimationFrame', '.value', 'setTargetAtTime'];
  const PRODUCTOS = /ddj|pioneer|rekordbox|virtualdj/i;
  for (const [caso, p] of [['transporte_puro_sin_imports_ni_reloj', 'music-client/src/djrev/transporte.js'], ['plato_puro_sin_imports_ni_reloj', 'music-client/src/djrev/plato.js']]) {
    const codigo = sinCom(p);
    const vistos = PROHIBIDOS.filter((x) => codigo.includes(x));
    const producto = PRODUCTOS.test(readFileSync(join(ROOT, p), 'utf8'));
    ok(caso, vistos.length === 0 && !producto, { vistos, producto });
  }
}

// -- DJ-V2 rebanada 1, sub-paso 2: el MIDI lee NOTAS (PLAY y CUE de transporte) y despacha alTransporte(lado, accion). Sin
// transporte.js ni motor de audio para esto: un navigator.requestMIDIAccess falso y un alTransporte que anota.
{
  const { interpretarNota, MAPA_NOTAS, claveNota } = await desde('music-client/src/djrev/motor/midi.js');
  const tic = () => new Promise((r) => setTimeout(r, 0));
  // Un acceso MIDI falso con las entradas `nombres` (todas conectadas) y el permiso ya dado.
  const fakeMidi = (nombres = ['PIONEER DDJ-400 MIDI 1']) => {
    class Puerto {
      constructor(nombre, i) { this.id = `in-${i}`; this.name = nombre; this.state = 'connected'; this.oy = new Set(); }
      addEventListener(t, fn) { if (t === 'midimessage') this.oy.add(fn); }
      removeEventListener(t, fn) { if (t === 'midimessage') this.oy.delete(fn); }
      open() { return Promise.resolve(this); }
      enviar(bytes) { for (const fn of [...this.oy]) fn({ data: Uint8Array.from(bytes), timeStamp: 100 }); }
    }
    const entradas = new Map(nombres.map((x, i) => [`in-${i}`, new Puerto(x, i)]));
    const acc = { inputs: entradas, outputs: new Map(), oy: new Set(),
      addEventListener(t, fn) { if (t === 'statechange') this.oy.add(fn); }, removeEventListener(t, fn) { if (t === 'statechange') this.oy.delete(fn); },
      cambio(p) { for (const fn of [...this.oy]) fn({ port: p }); } };
    const nav = { requestMIDIAccess: () => Promise.resolve(acc), permissions: { query: async () => ({ state: 'granted' }) } };
    return { nav, acc, puertos: [...entradas.values()] };
  };
  // Una conexion ya enganchada. ev = lo que llega a alTransporte; log = el motor falso; perillas = llamadas a alPerilla.
  const armar = async ({ diag = true, nombres, mapaNotas, alTransporte } = {}) => {
    const F = fakeMidi(nombres);
    const ev = [], log = [], perillas = [];
    let cambios = 0;
    const motor = motorFalso(log);
    const cx = crearConexionMidi({ motor, diag, nav: F.nav, ahora: () => 0, alCambiar: () => { cambios++; }, alPerilla: (l, f) => perillas.push(`${l}:${f}`),
      ...(mapaNotas ? { mapaNotas } : {}), alTransporte: alTransporte ?? ((lado, accion) => ev.push(`${lado}:${accion}`)) });
    await cx.conectar(); await tic();
    return { F, cx, motor, ev, log, perillas, cambios: () => cambios, ddj: F.puertos[0] };
  };

  {
    const p = (b) => interpretarNota(b);
    const v = { on1: p([0x90, 11, 127]), on2: p(new Uint8Array([0x91, 12, 1])), cero: p([0x90, 12, 0]), off: p([0x81, 11, 64]), off0: p([0x8f, 60, 0]), on16: p([0x9f, 127, 100]) };
    const nulos = [[0xb0, 11, 64], [0xa0, 11, 64], [0x7f, 11, 64], [0x90, 11], [], null, undefined, [0x90, 128, 1], [0x90, 11, 200], [0xe0, 0, 64], [0xf8, 0, 0]].map(p);
    ok('midi_nota_interpretar_on_off_y_vel_cero', JSON.stringify(v) === JSON.stringify({ on1: { canal: 1, nota: 11, apretar: true }, on2: { canal: 2, nota: 12, apretar: true },
      cero: { canal: 1, nota: 12, apretar: false }, off: { canal: 2, nota: 11, apretar: false }, off0: { canal: 16, nota: 60, apretar: false }, on16: { canal: 16, nota: 127, apretar: true } })
      && nulos.every((x) => x === null) && interpretar([0x90, 11, 127]) === null, { v, nulos });
  }
  {
    const ent = Object.entries(MAPA_NOTAS);
    const esperado = { '1:n11': ['transporte_play', 'A'], '1:n12': ['transporte_cue', 'A'], '2:n11': ['transporte_play', 'B'], '2:n12': ['transporte_cue', 'B'],
      '1:n72': ['transporte_cue_soltar', 'A'], '2:n72': ['transporte_cue_soltar', 'B'] };
    const cruces = Object.keys(MAPA_NOTAS).filter((k) => k in MAPA_DDJ400).concat(Object.keys(MAPA_DDJ400).filter((k) => k in MAPA_NOTAS));
    ok('midi_nota_mapa_datos_aparte_verificadas', Object.isFrozen(MAPA_NOTAS) && ent.every(([, c]) => Object.isFrozen(c)) && ent.length === 6
      && ent.every(([k, c]) => esperado[k]?.[0] === c.funcion && esperado[k]?.[1] === c.lado && c.verificado === true)
      && claveNota(1, 11) === '1:n11' && cruces.length === 0 && Object.keys(controlesActivos(false, MAPA_NOTAS)).length === 6
      && Object.keys(MAPA_DDJ400).length === 15, { mapa: MAPA_NOTAS, cruces });
  }
  {
    const a = await armar();
    a.ddj.enviar([0x90, 11, 100]); a.ddj.enviar([0x90, 12, 100]); a.ddj.enviar([0x91, 11, 1]); a.ddj.enviar([0x91, 12, 127]);
    ok('midi_nota_apretar_va_al_lado_correcto', JSON.stringify(a.ev) === JSON.stringify(['A:play', 'A:cue-apretar', 'B:play', 'B:cue-apretar']) && a.log.length === 0, { ev: a.ev, log: a.log });
  }
  {
    const a = await armar();
    a.ddj.enviar([0x90, 12, 127]); a.ddj.enviar([0x90, 12, 0]); a.ddj.enviar([0x91, 12, 64]); a.ddj.enviar([0x91, 12, 0]);
    ok('midi_nota_on_vel_cero_suelta', JSON.stringify(a.ev) === JSON.stringify(['A:cue-apretar', 'A:cue-soltar', 'B:cue-apretar', 'B:cue-soltar']), { ev: a.ev });
  }
  {
    const a = await armar();
    a.ddj.enviar([0x90, 12, 127]); a.ddj.enviar([0x80, 12, 64]); a.ddj.enviar([0x91, 12, 127]); a.ddj.enviar([0x81, 12, 0]);
    ok('midi_nota_off_suelta', JSON.stringify(a.ev) === JSON.stringify(['A:cue-apretar', 'A:cue-soltar', 'B:cue-apretar', 'B:cue-soltar']), { ev: a.ev });
  }
  {
    const a = await armar();
    a.ddj.enviar([0x90, 11, 127]); a.ddj.enviar([0x80, 11, 0]); a.ddj.enviar([0x90, 11, 64]); a.ddj.enviar([0x90, 11, 0]);
    ok('midi_nota_11_canal_1_no_mueve_medios_a', a.log.length === 0 && JSON.stringify(a.ev) === JSON.stringify(['A:play', 'A:play']), { log: a.log, ev: a.ev });
  }
  {
    const a = await armar();
    a.ddj.enviar([0xb0, 11, 100]); a.ddj.enviar([0xb0, 43, 5]); a.ddj.enviar([0xb0, 12, 127]); a.ddj.enviar([0xb1, 11, 64]);
    const medios = a.log.filter((x) => x[0] === 'fijarEq' && x[2] === 'medios');
    ok('midi_cc_11_canal_1_no_dispara_transporte', a.ev.length === 0 && medios.length === 3 && medios[0][1] === 'A' && medios[2][1] === 'B', { ev: a.ev, log: a.log });
  }
  {
    const a = await armar();
    let lanzo = null;
    try { for (const b of [[0x90, 60, 127], [0x90, 13, 127], [0x92, 11, 127], [0x92, 12, 127], [0x96, 11, 127], [0x9f, 12, 127], [0x80, 60, 0], [0x82, 12, 0]]) a.ddj.enviar(b); } catch (e) { lanzo = String(e); }
    ok('midi_nota_no_mapeada_o_canal_ajeno_se_ignora', !lanzo && a.ev.length === 0 && a.log.length === 0, { lanzo, ev: a.ev, log: a.log });
  }
  {
    const a = await armar();
    a.ddj.enviar([0x90, 12, 127]);
    const antes = [...a.ev];
    a.ddj.state = 'disconnected'; a.F.acc.cambio(a.ddj);
    const trasDesc = [...a.ev];
    a.F.acc.cambio(a.ddj);
    ok('midi_nota_desconectar_suelta_el_cue', JSON.stringify(antes) === JSON.stringify(['A:cue-apretar']) && JSON.stringify(trasDesc) === JSON.stringify(['A:cue-apretar', 'A:cue-soltar'])
      && a.ev.length === 2 && a.cx.estado().estado === 'desconectado', { ev: a.ev, estado: a.cx.estado() });
  }
  {
    const a = await armar({ nombres: ['DDJ-400 puerto 1', 'DDJ-400 puerto 2'] });
    a.F.puertos[0].enviar([0x91, 12, 127]);
    a.F.puertos[0].state = 'disconnected'; a.F.acc.cambio(a.F.puertos[0]);
    const tras = [...a.ev];
    a.F.acc.cambio(a.F.puertos[0]);
    ok('midi_nota_cambiar_de_puerto_suelta_el_cue', JSON.stringify(tras) === JSON.stringify(['B:cue-apretar', 'B:cue-soltar']) && a.ev.length === 2
      && a.cx.estado().estado === 'conectado' && a.cx.estado().nombre === 'DDJ-400 puerto 2' && a.F.puertos[1].oy.size === 1, { ev: a.ev, estado: a.cx.estado() });
  }
  {
    const a = await armar();
    a.ddj.enviar([0x90, 12, 127]); a.ddj.enviar([0x91, 12, 127]);
    a.cx.cerrar();
    const tras = [...a.ev];
    a.cx.cerrar();
    const b = await armar();   // cerrar el MOTOR tambien suelta (motor.alCerrar -> cerrar)
    b.ddj.enviar([0x91, 12, 127]);
    b.motor._cierre?.();
    ok('midi_nota_cerrar_suelta_el_cue_una_vez', JSON.stringify(tras) === JSON.stringify(['A:cue-apretar', 'B:cue-apretar', 'A:cue-soltar', 'B:cue-soltar']) && a.ev.length === 4
      && JSON.stringify(b.ev) === JSON.stringify(['B:cue-apretar', 'B:cue-soltar']), { a: a.ev, b: b.ev });
  }
  {
    const a = await armar();
    a.ddj.enviar([0x90, 12, 0]); a.ddj.enviar([0x80, 12, 0]);   // soltar sin haber apretado
    a.ddj.state = 'disconnected'; a.F.acc.cambio(a.ddj);
    a.cx.cerrar();
    ok('midi_nota_sin_cue_apretado_no_emite', a.ev.length === 0, { ev: a.ev });
  }
  {
    const a = await armar();
    a.ddj.enviar([0x90, 11, 127]); a.ddj.enviar([0x90, 12, 127]); a.ddj.enviar([0x90, 11, 127]); a.ddj.enviar([0x90, 11, 0]); a.ddj.enviar([0x80, 12, 0]); a.ddj.enviar([0x90, 11, 127]);
    ok('midi_nota_play_no_depende_del_cue', JSON.stringify(a.ev) === JSON.stringify(['A:play', 'A:cue-apretar', 'A:play', 'A:cue-soltar', 'A:play']), { ev: a.ev });
  }
  {
    const a = await armar();
    a.ddj.enviar([0x90, 12, 127]); a.ddj.enviar([0x90, 12, 127]); a.ddj.enviar([0x90, 12, 127]); a.ddj.enviar([0x90, 12, 0]); a.ddj.enviar([0x90, 12, 0]);
    // DJ-TREN-2: la ventana sin foco suelta el CUE en la consola; sin olvidarCues(), el apretar siguiente se perdia porque el
    // soltar de la DDJ no llego. Olvidar no despacha nada, y un soltar tardio tampoco.
    const b = await armar();
    b.ddj.enviar([0x90, 12, 127]); b.cx.olvidarCues(); b.ddj.enviar([0x90, 12, 127]); b.cx.olvidarCues(); b.ddj.enviar([0x90, 12, 0]);
    ok('midi_nota_tras_olvidar_el_siguiente_apretar_vale', JSON.stringify(b.ev) === JSON.stringify(['A:cue-apretar', 'A:cue-apretar']), { ev: b.ev });
    ok('midi_nota_cue_solo_en_la_transicion', JSON.stringify(a.ev) === JSON.stringify(['A:cue-apretar', 'A:cue-soltar']), { ev: a.ev });
  }
  {
    const a = await armar();
    const c0 = a.cambios();
    const s0 = [a.cx.sinSincronizar('A', 'trim'), a.cx.sinSincronizar('B', 'medios')];
    a.ddj.enviar([0x90, 11, 127]); a.ddj.enviar([0x90, 12, 127]); a.ddj.enviar([0x80, 12, 0]); a.ddj.enviar([0x91, 12, 127]); a.ddj.enviar([0x81, 12, 0]);
    const s1 = [a.cx.sinSincronizar('A', 'trim'), a.cx.sinSincronizar('B', 'medios')];
    const c1 = a.cambios();
    a.ddj.enviar([0xb0, 4, 64]);   // Trim A por CC: ese si se sincroniza
    const s2 = a.cx.sinSincronizar('A', 'trim');
    const c2 = a.cambios();
    a.ddj.enviar([0x90, 12, 127]); a.ddj.enviar([0x90, 12, 0]); a.ddj.enviar([0x90, 11, 127]);
    const s3 = [a.cx.sinSincronizar('A', 'trim'), a.cx.sinSincronizar('B', 'medios')];
    const botones = ['transporte_play', 'transporte_cue'].flatMap((f) => ['A', 'B'].map((l) => a.cx.sinSincronizar(l, f)));
    ok('midi_nota_no_toca_sin_sincronizar', s0.every(Boolean) && s1.every(Boolean) && s2 === false && s3[0] === false && s3[1] === true && botones.every((x) => x === false)
      && JSON.stringify(a.perillas) === JSON.stringify(['A:trim']) && c1 === c0 && a.cambios() === c2, { s0, s1, s2, s3, botones, perillas: a.perillas, cambios: [c0, c1, c2, a.cambios()] });
  }
  {
    // Una nota SIN verificar solo se escucha con diag; las del mapa real (verificadas) suenan sin el.
    const crudas = Object.fromEntries(Object.entries(MAPA_NOTAS).map(([k, c]) => [k, { ...c, verificado: false }]));
    const a = await armar({ diag: false, mapaNotas: crudas });
    a.ddj.enviar([0x90, 11, 127]); a.ddj.enviar([0x90, 12, 127]); a.ddj.enviar([0x80, 12, 0]);
    const b = await armar({ diag: false });
    b.ddj.enviar([0x91, 11, 127]);
    ok('midi_nota_sin_verificar_solo_con_diag', a.ev.length === 0 && JSON.stringify(b.ev) === JSON.stringify(['B:play']), { a: a.ev, b: b.ev });
  }
  // DJ-TREN-1: con SHIFT la DDJ manda 0x48 (CUE) y 0x47 (PLAY). Apretarlas (y soltarlas sin CUE apretado) no hace nada.
  {
    const a = await armar({ diag: false });
    for (const st of [0x90, 0x91]) for (const n of [0x47, 0x48]) { a.ddj.enviar([st, n, 127]); a.ddj.enviar([st, n, 0]); a.ddj.enviar([st, n, 127]); a.ddj.enviar([st - 0x10, n, 0]); }
    ok('midi_nota_shift_apretar_no_hace_nada', a.ev.length === 0 && a.log.length === 0, { ev: a.ev });
  }
  // CUE apretado y despues SHIFT: el soltar puede llegar como 0x0C o como 0x48. Suelta con el primero que llegue, una vez y en
  // su lado; el que llegue despues, o el 0x47, no hace nada.
  {
    const casos = [];
    for (const [i, lado] of ['A', 'B'].entries()) for (const fin of [[0x90 + i, 0x48, 0], [0x80 + i, 0x48, 64], [0x90 + i, 0x0c, 0]]) {
      const a = await armar({ diag: false });
      a.ddj.enviar([0x90 + i, 0x0c, 127]); a.ddj.enviar([0x90 + i, 0x47, 0]); a.ddj.enviar([0x91 - i, 0x48, 0]);
      const antes = a.ev.length;
      a.ddj.enviar(fin);
      const tras = a.ev.join();
      a.ddj.enviar([0x90 + i, 0x48, 0]); a.ddj.enviar([0x90 + i, 0x0c, 0]);
      casos.push({ lado, fin, antes, bien: antes === 1 && tras === `${lado}:cue-apretar,${lado}:cue-soltar` && a.ev.length === 2 });
    }
    ok('midi_nota_shift_soltar_suelta_el_cue', casos.length === 6 && casos.every((c) => c.bien), casos);
  }
  {
    let lanzo = null, llamadas = 0;
    const a = await armar({ alTransporte: () => { llamadas++; throw new Error('transporte roto'); } });
    try { a.ddj.enviar([0x90, 11, 127]); a.ddj.enviar([0x90, 12, 127]); a.ddj.enviar([0xb0, 19, 64]); a.cx.cerrar(); } catch (e) { lanzo = String(e); }
    ok('midi_nota_alTransporte_que_lanza_no_rompe', !lanzo && llamadas === 3 && a.log.some((x) => x[0] === 'fijarVolumen'), { lanzo, llamadas, log: a.log });
  }
  {
    const { readFileSync } = await import('node:fs');
    const codigo = readFileSync(join(ROOT, 'music-client/src/djrev/motor/midi.js'), 'utf8').split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n');
    const imports = [...codigo.matchAll(/\bimport\b/g)].length;
    ok('midi_no_importa_nada_ni_el_transporte', imports === 0 && !codigo.includes('transporte.js') && !codigo.includes('crearTransporte'), { imports });
  }
}

// -- DJ-V2 rebanada 1, 3a-3c-1: djrev/colores.js (el color de cada deck: PALETA de 12, POR_DEFECTO, elegirColor con
// intercambio, leer/serializar lo recordado y el fondo de la letra). PURO y sin cablear todavia (ConsolaDj lo usa en
// 3a-3c-2). Cada caso envuelve sus llamadas: una funcion que lanza es una FALLA del caso, nunca corta la suite.
{
  const { PALETA, POR_DEFECTO, CLAVE_COLORES, PREDETERMINADO, elegirColor, leerColores, serializarColores, fondoLetra, nombreMuestra } = await desde('music-client/src/djrev/colores.js');
  const probar = (fn) => { try { return { v: fn() }; } catch (e) { return { lanzo: String(e?.message ?? e) }; } };
  const HEX = /^#[0-9a-f]{6}$/;
  const AB = (A, B) => ({ A, B });
  // La paleta: 12 colores, hex de 7 caracteres en minusculas, sin repetir, cada uno con un nombre propio no vacio.
  {
    const hex = PALETA.map((c) => c.hex), nom = PALETA.map((c) => c.nombre);
    ok('colores_paleta_12_unicos_con_nombre', PALETA.length === 12 && hex.every((h) => HEX.test(h)) && new Set(hex).size === 12
      && nom.every((n) => typeof n === 'string' && n.trim() !== '') && new Set(nom).size === 12, { hex, nom });
  }
  // Congelados: nadie puede cambiar la paleta ni los de fabrica en tiempo de ejecucion.
  ok('colores_paleta_y_por_defecto_congelados', Object.isFrozen(PALETA) && PALETA.every((c) => Object.isFrozen(c)) && Object.isFrozen(POR_DEFECTO),
    { paleta: Object.isFrozen(PALETA), elementos: PALETA.filter((c) => !Object.isFrozen(c)).length, porDefecto: Object.isFrozen(POR_DEFECTO) });
  // Los de fabrica (D24) estan en la paleta, son distintos y son exactamente A verde y B azul; la clave logica es 'colores'.
  ok('colores_por_defecto_en_paleta_y_distintos', POR_DEFECTO.A === '#22c55e' && POR_DEFECTO.B === '#60a5fa' && POR_DEFECTO.A !== POR_DEFECTO.B
    && PALETA.some((c) => c.hex === POR_DEFECTO.A) && PALETA.some((c) => c.hex === POR_DEFECTO.B) && CLAVE_COLORES === 'colores', { POR_DEFECTO, CLAVE_COLORES });
  // Elegir un color libre: cambia solo ese lado y devuelve un objeto NUEVO.
  {
    const a = AB('#22c55e', '#60a5fa');
    const r = probar(() => [elegirColor(a, 'A', '#ff6347'), elegirColor(a, 'B', '#94a3b8')]);
    const [x, y] = r.v ?? [];
    ok('colores_elegir_sin_choque', !r.lanzo && x !== a && x.A === '#ff6347' && x.B === '#60a5fa' && y !== a && y.A === '#22c55e' && y.B === '#94a3b8', { r });
  }
  // Elegir el color que tiene el OTRO lado: se intercambian (el otro recibe el color anterior de este).
  {
    const a = AB('#22c55e', '#60a5fa');
    const r = probar(() => [elegirColor(a, 'A', '#60a5fa'), elegirColor(a, 'B', '#22c55e')]);
    const [x, y] = r.v ?? [];
    ok('colores_elegir_intercambia', !r.lanzo && x !== a && x.A === '#60a5fa' && x.B === '#22c55e' && y !== a && y.A === '#60a5fa' && y.B === '#22c55e', { r });
  }
  // Elegir el color que ese lado ya tiene: el MISMO objeto (React no re-renderiza ni se escribe el almacen).
  {
    const a = AB('#ff6347', '#60a5fa');
    const r = probar(() => [elegirColor(a, 'A', '#ff6347'), elegirColor(a, 'A', '#FF6347'), elegirColor(a, 'B', '#60a5fa')]);
    ok('colores_elegir_el_mismo_devuelve_el_mismo_objeto', !r.lanzo && r.v.every((x) => x === a), { r: r.lanzo ?? r.v.map((x) => x === a) });
  }
  // 'predeterminado' (D30): solo su lado vuelve al de fabrica; si el otro lado lo tenia, se intercambian.
  {
    const libre = AB('#ff6347', '#94a3b8'), choque = AB('#ff6347', '#22c55e'), yaEs = AB('#22c55e', '#94a3b8');
    const r = probar(() => [elegirColor(libre, 'A', 'predeterminado'), elegirColor(libre, 'B', 'predeterminado'), elegirColor(choque, 'A', 'predeterminado'), elegirColor(yaEs, 'A', 'predeterminado')]);
    const [p1, p2, p3, p4] = r.v ?? [];
    ok('colores_predeterminado_sin_choque_y_con_intercambio', !r.lanzo && p1.A === '#22c55e' && p1.B === '#94a3b8' && p2.A === '#ff6347' && p2.B === '#60a5fa'
      && p3.A === '#22c55e' && p3.B === '#ff6347' && p4 === yaEs, { r });
  }
  // Lo que no vale (un hex fuera de la paleta, otro formato, un lado inexistente, un valor que no es texto): el MISMO objeto.
  {
    const a = AB('#22c55e', '#60a5fa');
    const malos = [['A', '#ef4444'], ['A', 'ff6347'], ['A', '#f63'], ['A', 'rojo'], ['A', null], ['A', 12], ['C', '#ff6347'], ['a', '#ff6347'], [undefined, '#ff6347']];
    const r = probar(() => malos.map(([l, v]) => elegirColor(a, l, v) === a));
    ok('colores_elegir_invalidos_devuelve_el_mismo_objeto', !r.lanzo && r.v.every(Boolean), { r: r.lanzo ?? malos.filter((_, i) => !r.v[i]) });
  }
  // No muta su entrada: ni al elegir libre, ni al intercambiar, ni con 'predeterminado'.
  {
    const a = AB('#22c55e', '#60a5fa'), antes = JSON.stringify(a);
    const r = probar(() => { elegirColor(a, 'A', '#ff6347'); elegirColor(a, 'A', '#60a5fa'); elegirColor(a, 'B', 'predeterminado'); elegirColor(a, 'B', '#22c55e'); return JSON.stringify(a); });
    ok('colores_elegir_no_muta_la_entrada', !r.lanzo && r.v === antes, { antes, despues: r.v, lanzo: r.lanzo });
  }
  // leerColores: lo que no se puede leer es «nada guardado» (los de fabrica, en un objeto nuevo); un lado invalido toma
  // su color de fabrica; A igual a B vuelve a los dos de fabrica. Nunca lanza. Y uno valido se lee tal cual.
  {
    const fab = JSON.stringify(POR_DEFECTO);
    const corruptos = [
      ['null', null, fab], ['vacio', '', fab], ['json_roto', '{"v":1,"A":', fab], ['v_distinta', '{"v":2,"A":"#ff6347","B":"#94a3b8"}', fab],
      ['tipo_raro_numero', '5', fab], ['tipo_raro_lista', '[1,2]', fab], ['tipo_raro_null', 'null', fab], ['no_es_texto', 42, fab],
      ['A_invalido', '{"v":1,"A":"#ef4444","B":"#94a3b8"}', JSON.stringify(AB('#22c55e', '#94a3b8'))],
      ['B_no_es_texto', '{"v":1,"A":"#ff6347","B":7}', JSON.stringify(AB('#ff6347', '#60a5fa'))],
      ['A_igual_a_B', '{"v":1,"A":"#ff6347","B":"#ff6347"}', fab],
      ['invalido_choca_con_el_otro', '{"v":1,"A":"#zzzzzz","B":"#22c55e"}', fab],
      ['valido', '{"v":1,"A":"#ff6347","B":"#94a3b8"}', JSON.stringify(AB('#ff6347', '#94a3b8'))],
    ];
    const res = corruptos.map(([n, t, esp]) => { const r = probar(() => leerColores(t)); return { n, ok: !r.lanzo && JSON.stringify(r.v) === esp && r.v !== POR_DEFECTO, got: r.lanzo ?? JSON.stringify(r.v) }; });
    ok('colores_leer_corruptos_a_por_defecto', res.every((x) => x.ok), { malos: res.filter((x) => !x.ok) });
  }
  // Mayusculas: un hex guardado en mayusculas se acepta y se normaliza a minusculas.
  {
    const r = probar(() => leerColores('{"v":1,"A":"#FF6347","B":"#94A3B8"}'));
    ok('colores_leer_mayusculas_normaliza', !r.lanzo && r.v.A === '#ff6347' && r.v.B === '#94a3b8', { r });
  }
  // serializar: la forma EXACTA (llaves v, A, B en ese orden) y se lee de vuelta igual.
  {
    const c = AB('#ff6347', '#94a3b8');
    const r = probar(() => { const s = serializarColores(c); return { s, vuelta: leerColores(s) }; });
    ok('colores_serializar_forma_exacta_e_ida_y_vuelta', !r.lanzo && r.v.s === '{"v":1,"A":"#ff6347","B":"#94a3b8"}' && JSON.stringify(r.v.vuelta) === JSON.stringify(c), { r });
  }
  // fondoLetra: el color al 14 % en canales decimales; un hex mal formado da ''.
  {
    const r = probar(() => [fondoLetra('#22c55e'), fondoLetra('#60A5FA'), fondoLetra('#22c55'), fondoLetra('22c55e0'), fondoLetra('#gggggg'), fondoLetra(null)]);
    ok('colores_fondo_letra', !r.lanzo && r.v[0] === 'rgba(34, 197, 94, .14)' && r.v[1] === 'rgba(96, 165, 250, .14)' && r.v.slice(2).every((x) => x === ''), { r });
  }
  // 3a-3c-3: nombreMuestra, el nombre accesible de cada muestra del menu. Libre: el nombre de la paleta; el del otro deck:
  // el aviso de intercambio; el propio: solo el nombre (elegirlo no cambia nada); mayusculas normalizan.
  {
    const r = probar(() => {
      const c = AB('#22c55e', '#60a5fa');
      return [nombreMuestra(c, 'A', '#ff6347'), nombreMuestra(c, 'A', '#60a5fa'), nombreMuestra(c, 'A', '#22c55e'),
        nombreMuestra(c, 'B', '#22C55E'), nombreMuestra(c, 'B', '#f9a8d4')];
    });
    ok('colores_nombre_muestra_libre_otro_y_propio', !r.lanzo && r.v[0] === 'Rojo tomate' && r.v[1] === 'Azul, lo usa el deck B: se intercambian'
      && r.v[2] === 'Verde' && r.v[3] === 'Verde, lo usa el deck A: se intercambian' && r.v[4] === 'Rosa claro', { r });
  }
  // «Predeterminado»: con y sin intercambio, y lo que no vale da '' (lado, valor fuera de la paleta, colores nulo).
  {
    const r = probar(() => [nombreMuestra(AB('#ff6347', '#60a5fa'), 'A', PREDETERMINADO), nombreMuestra(AB('#60a5fa', '#ff6347'), 'B', PREDETERMINADO),
      nombreMuestra(AB('#22c55e', '#60a5fa'), 'A', PREDETERMINADO), nombreMuestra(AB('#ff6347', '#22c55e'), 'A', PREDETERMINADO),
      nombreMuestra(AB('#22c55e', '#60a5fa'), 'C', '#ff6347'), nombreMuestra(AB('#22c55e', '#60a5fa'), 'A', '#123456'), nombreMuestra(null, 'A', '#ff6347')]);
    ok('colores_nombre_muestra_predeterminado_e_invalidos', !r.lanzo && r.v[0] === 'Predeterminado' && r.v[1] === 'Predeterminado, lo usa el deck A: se intercambian'
      && r.v[2] === 'Predeterminado' && r.v[3] === 'Predeterminado, lo usa el deck B: se intercambian' && r.v.slice(4).every((x) => x === ''), { r });
  }
  // CONTRASTE WCAG (formula dentro del test): cada color como anillo >= 3:1 contra el deck (#1a1a1a) y contra el aro vacio
  // (#2c2c2c), y como letra >= 4.5:1 sobre su propio fondo al 14 % compuesto sobre el deck.
  {
    const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
    const razon = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    const DECK = rgb('#1a1a1a'), ARO = rgb('#2c2c2c'), PAD = rgb('#2a2a2a');
    const r = PALETA.map(({ hex }) => { const c = rgb(hex), fondo = c.map((v, i) => v * 0.14 + DECK[i] * 0.86);
      return { hex, deck: +razon(c, DECK).toFixed(2), aro: +razon(c, ARO).toFixed(2), pad: +razon(c, PAD).toFixed(2), letra: +razon(c, fondo).toFixed(2) }; });
    const malos = r.filter((x) => x.deck < 4.5 || x.pad < 4.5 || x.aro < 3 || x.letra < 4.5);
    ok('colores_contraste_wcag_paleta', malos.length === 0 && r.length === 12, { malos, peor: { aro: Math.min(...r.map((x) => x.aro)), letra: Math.min(...r.map((x) => x.letra)) } });
  }
  // Los nombres de la paleta no nombran ningun producto ni fabricante.
  ok('colores_nombres_sin_productos', PALETA.every((c) => !/ddj|pioneer|rekordbox|virtual\s*dj|cdj|serato|traktor|denon|numark/i.test(c.nombre)), { nombres: PALETA.map((c) => c.nombre) });
  // PURO como plato.js y transporte.js: sin imports, sin reloj ni azar, sin navegador, almacen ni React (lo cablea la consola).
  {
    const { readFileSync } = await import('node:fs');
    const codigo = readFileSync(join(ROOT, 'music-client/src/djrev/colores.js'), 'utf8').split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n');
    const PROHIBIDOS = ['import', 'require(', 'document', 'window', 'globalThis', 'navigator', 'localStorage', 'sessionStorage', 'fetch', 'react', 'performance', 'Date', 'Math.random', 'setTimeout'];
    const vistos = PROHIBIDOS.filter((x) => codigo.includes(x));
    ok('colores_puro_sin_imports_ni_reloj', vistos.length === 0, { vistos });
  }
}

// -- DJ-TREN-1, bloque 3: el giro del plato. jog.js (que hace un giro), empuje.js (la cuenta), el motor (empujar, con un
// AudioContext falso cuyo playbackRate anota lo programado y se SIMULA aparte) y midi.js (los CC relativos y el toque).
{
  const { crearJog, difGrados, EMPUJE_MAX, VENTANA_MS } = await desde('music-client/src/djrev/jog.js');
  const { enEmpuje, finEmpuje, programarEmpuje, EMPUJE_BLOQUES } = await desde('music-client/src/djrev/motor/empuje.js');
  const { TAU } = await desde('music-client/src/djrev/motor/motor.js');
  const { SENTIDO_JOG, PASOS_POR_VUELTA, MAPA_JOG, gradosJog } = await desde('music-client/src/djrev/motor/midi.js');
  const casi = (a, b, tol = 1e-9) => Number.isFinite(a) && Math.abs(a - b) <= tol;
  const deckJog = (o = {}) => {
    const d = { pos: 10, duracion: 100, sonando: false, cargado: true, seeks: [], empujes: [], ...o };
    d.api = { estado: () => ({ cargado: d.cargado, sonando: d.sonando, duracion: d.duracion }), posicion: () => d.pos,
      buscar: (s) => { d.seeks.push(s); d.pos = s; }, empujar: (v) => { d.empujes.push(v); return true; } };
    return d;
  };

  {
    const c = [[0, 90, 90], [90, 0, -90], [170, -170, 20], [-170, 170, -20], [0, 180, 180], [10, 10, 0], [350, 10, 20]];
    ok('jog_dif_grados_camino_corto', c.every(([a, b, e]) => casi(difGrados(a, b), e)), { c: c.map(([a, b]) => difGrados(a, b)) });
  }
  {
    const d = deckJog(), j = crearJog(d.api);
    const r = [j.girar(360, 0), j.girar(-90, 1)], p1 = d.pos;
    j.girar(-36000, 2); const p2 = d.pos, tope0 = j.girar(-10, 3);
    j.girar(360000, 4); const p3 = d.pos, topeF = j.girar(10, 5);
    ok('jog_en_pausa_busca_una_vuelta_1_8_s', r.every(Boolean) && casi(p1, 10 + 1.8 - 0.45) && p2 === 0 && tope0 === false && p3 === 100 && topeF === false && d.empujes.length === 0,
      { p1, p2, p3, r, tope0, topeF });
  }
  {
    const d = deckJog({ sonando: true }), j = crearJog(d.api);
    j.girar(6, 0); j.girar(-6, 1000); j.girar(200, 2000); j.girar(-200, 3000);
    const [suave, atras, tope, topeAtras] = d.empujes;
    // La misma vuelta repartida en 10 mensajes dentro de la ventana empuja igual que en uno; fuera de la ventana ya no cuenta.
    const e = deckJog({ sonando: true }), k = crearJog(e.api);
    for (let i = 0; i < 10; i++) k.girar(0.6, i);
    const junta = e.empujes.at(-1);
    k.girar(0.6, 9 + VENTANA_MS);
    ok('jog_sonando_empuja_segun_la_velocidad_y_no_busca', suave > 0 && casi(atras, -suave) && tope === EMPUJE_MAX && topeAtras === -EMPUJE_MAX && EMPUJE_MAX <= 0.2
      && casi(junta, suave) && casi(e.empujes.at(-1), suave / 10) && d.seeks.length === 0 && e.seeks.length === 0, { empujes: d.empujes, junta, sola: e.empujes.at(-1) });
  }
  {
    const d = deckJog({ cargado: false }), j = crearJog(d.api);
    const r = [j.girar(90, 0), crearJog(null).girar(90, 0), crearJog(deckJog().api).girar(NaN, 0), crearJog(deckJog().api).girar(0, 0)];
    ok('jog_sin_pista_o_giro_invalido_nada', r.every((x) => x === false) && d.seeks.length === 0 && d.empujes.length === 0, { r });
  }

  // Un playbackRate falso: guarda lo programado como un AudioParam (cancelScheduledValues quita desde t) y `integrar` avanza
  // paso a paso con la definicion de setTargetAtTime, sin usar empuje.js. → { avance, tasa } entre t1 y t2.
  const paramFalso = () => {
    const p = { ev: [] };
    p.cancelScheduledValues = (t) => { p.ev = p.ev.filter((e) => e.t < t); };
    p.setTargetAtTime = (v, t, tau) => { p.ev.push({ v, t, tau }); p.ev.sort((a, b) => a.t - b.t); };
    p.integrar = (desde0, t1, t2) => {
      const h = 2e-5;
      let v = p.value ?? 1, avance = 0;
      for (let t = desde0; t < t2 - h / 2; t += h) {
        const e = p.ev.filter((x) => x.t <= t + h / 2).at(-1);
        const antes = v;
        if (e) v += (e.v - v) * (1 - Math.exp(-h / e.tau));
        if (t >= t1 - h / 2) avance += ((antes + v) / 2) * h;
      }
      return { avance, tasa: v };
    };
    return p;
  };
  class NodoJog { constructor(c) { this.context = c; } connect(d) { return d; } disconnect() {} }
  const prmJog = (v) => ({ value: v, setTargetAtTime() {}, setValueAtTime() {}, cancelScheduledValues() {} });
  class ACJog {
    constructor(op) { this.sampleRate = 44100; this.state = 'running'; this.currentTime = op?.sinkId ? 50 : 5; this.sinkId = ''; this.destination = new NodoJog(this); this.fuentes = []; ACJog.lista.push(this); }
    createGain() { const n = new NodoJog(this); n.gain = prmJog(1); return n; }
    createChannelSplitter() { return new NodoJog(this); }
    createAnalyser() { const n = new NodoJog(this); n.getFloatTimeDomainData = (b) => b.fill(0); return n; }
    createBiquadFilter() { const n = new NodoJog(this); Object.assign(n, { type: 'lowpass', frequency: prmJog(350), Q: prmJog(1), gain: prmJog(0), detune: prmJog(0) }); return n; }
    createBufferSource() { const n = new NodoJog(this); n.playbackRate = paramFalso(); n.start = (cuando, offset) => { n.inicio = { cuando, offset }; }; n.stop = (t) => { n.parada = t ?? 'ya'; }; this.fuentes.push(n); return n; }
    setSinkId(id) { this.sinkId = id; return Promise.resolve(); }
    addEventListener() {} removeEventListener() {}
    resume() { return Promise.resolve(); }
    close() { this.state = 'closed'; return Promise.resolve(); }
  }
  const conMotor = async (fn, op) => {
    const AC0 = globalThis.AudioContext;
    globalThis.AudioContext = ACJog; ACJog.lista = [];
    let m = null;
    try {
      m = crearMotor(op); m.asegurarContexto();
      m.decks.A.cargarBuffer({ duration: 100, length: 4410000, numberOfChannels: 2, sampleRate: 44100 });
      return await fn(m, m.decks.A, ACJog.lista[0]);
    } catch (e) { return { lanzo: String(e?.stack ?? e) }; } finally { m?.cerrar(); globalThis.AudioContext = AC0; }
  };
  // TONO que no carga (aca no hay libreria ni worklet): queda apagado, avisa el lado una vez y el deck sigue sonando directo.
  {
    const fallo = [], r = await conMotor(async (m, dk) => { dk.play(); const p = m.fijarTono('A', true), a = m.tono('A'), bien = await p; await new Promise((z) => setTimeout(z, 20)); return { a, bien, b: m.tono('A'), suena: dk.estado().sonando, nodo: dk._reloj().tono }; }, { alFallarTono: (l) => fallo.push(l) });
    ok('tono_que_no_carga_se_apaga_y_avisa', r.a === true && r.bien === false && r.b === false && r.suena && !r.nodo && fallo.join() === 'A', { r, fallo });
  }

  {
    const r = await conMotor(async (m, dk, c) => {
      const enPausa = dk.empujar(0.1), nan = (dk.play(), dk.empujar(NaN)), f = c.fuentes[0];
      const log = [];
      const mirar = (t) => { c.currentTime = t; log.push({ t, pos: dk.posicion(), sim: f.playbackRate.integrar(5, 5, t).avance }); };
      for (const [t, v] of [[6, 0.1], [6.004, 0.08], [6.05, -0.05], [6.3, 0.1], [6.31, 0.1]]) { mirar(t); dk.empujar(v); }
      for (const t of [6.33, 6.4, 6.45, 6.6, 7, 9]) mirar(t);
      return { enPausa, nan, fuentes: c.fuentes.length, log, tasa: f.playbackRate.integrar(5, 5, 7).tasa, corrido: dk.posicion() - 4 };
    });
    // En la guarda (10 ms) la posicion supone la tasa del arranque: a lo sumo 10 ms al 10 %. Fuera de ella, la integral exacta.
    ok('empuje_posicion_es_la_integral_y_vuelve_a_1', !r.lanzo && r.enPausa === false && r.nan === false && r.fuentes === 1 && casi(r.tasa, 1, 1e-6) && r.corrido > 0.01
      && r.log.every((x) => casi(x.pos, x.sim, x.t >= 6.33 ? 1e-4 : 1.1e-3)), r);
  }
  {
    const r = await conMotor(async (m, dk, c) => {
      dk.play(); c.currentTime = 6; dk.empujar(0.1); c.currentTime = 6.05; dk.seek(40);
      const enSeek = dk.posicion(); c.currentTime = 6.5; const trasSeek = dk.posicion();
      dk.empujar(-0.1); c.currentTime = 6.55; const antes = dk.posicion(); dk.pausa(); c.currentTime = 8;
      const pausa = dk.posicion();
      // La pista termina a mitad de un empujon: el proximo play arranca de 0 y cuenta normal.
      dk.seek(99); dk.play(); c.currentTime = 9; dk.empujar(0.1); c.currentTime = 9.05; c.fuentes.at(-1).onended();
      const alFinal = dk.posicion(); dk.play(); c.currentTime = 10.05;
      return { enSeek, trasSeek, antes, pausa, alFinal, otra: dk.posicion(), fuentes: c.fuentes.length };
    });
    ok('empuje_seek_y_pausa_lo_cortan', !r.lanzo && r.enSeek === 40 && casi(r.trasSeek, 40.45) && casi(r.pausa, r.antes) && r.antes < 40.5 && r.alFinal === 100 && casi(r.otra, 1) && r.fuentes === 4, r);
  }
  {
    const r = await conMotor(async (m, dk, c) => {
      await m.fijarSalidaCue('salida-1', 'Audifonos', { abrir: true });
      m.fijarCue('A', true); dk.play();
      const cc = ACJog.lista[1], K = 45;
      const f1 = cc.fuentes.at(-1);
      const ir = (t) => { c.currentTime = t; cc.currentTime = t + K; };
      ir(6); dk.empujar(0.1); ir(6.03); dk.empujar(0.06);
      const evM = c.fuentes[0].playbackRate.ev.map((e) => [e.v, +(e.t).toFixed(6)]), evC = f1.playbackRate.ev.map((e) => [e.v, +(e.t - K).toFixed(6)]);
      // Cada contexto alinea a SU rejilla de bloques: la hora puede diferir hasta un bloque; las duraciones, no.
      const paso = (ev) => ev.slice(1).map((e, i) => e[1] - ev[i][1]);
      ir(6.06); m.fijarDesfaseCue(0);   // resincronizar A MITAD de un empujon: la fuente nueva nace donde el master va a quedar
      const f2 = cc.fuentes.at(-1);
      ir(8);
      return { iguales: evM.length === evC.length && evM.every((e, i) => e[0] === evC[i][0] && casi(e[1], evC[i][1], 0.003)) && casi(paso(evM).at(-1), paso(evC).at(-1), 2e-6), n: evM.length, otra: f2 !== f1, cue: f2.inicio.offset + (cc.currentTime - f2.inicio.cuando), master: dk.posicion() };
    });
    // Encender los audifonos A MITAD de un empujon y seguir girando: la fuente que nacio ahi queda corrida, y se rehace una vez
    // cuando el plato para (400 ms de reloj real).
    const q = await conMotor(async (m, dk, c) => {
      await m.fijarSalidaCue('salida-1', 'Audifonos', { abrir: true });
      const cc = ACJog.lista[1], K = 45, ir = (t) => { c.currentTime = t; cc.currentTime = t + K; };
      dk.play(); ir(6); dk.empujar(0.1); ir(6.02); m.fijarCue('A', true);
      for (const t of [6.04, 6.06, 6.08]) { ir(t); dk.empujar(0.1); }
      const antes = cc.fuentes.length, f0 = cc.fuentes.at(-1);
      ir(7); await new Promise((r2) => setTimeout(r2, 460));
      const f = cc.fuentes.at(-1), g = c.fuentes.at(-1);
      return { antes, despues: cc.fuentes.length, sinHueco: f0.parada === f.inicio.cuando, cue: f.inicio.offset + (7 + K - f.inicio.cuando), master: g.inicio.offset + (7 - g.inicio.cuando) };
    });
    ok('empuje_cue_encendido_girando_se_realinea', !q.lanzo && q.antes === 1 && q.despues === 2 && q.sinHueco && casi(q.cue, q.master, 1e-6), q);
    // El relevo: tras el ultimo giro, otra fuente en una muestra ENTERA, en el instante exacto en que la vieja se para, y en la
    // posicion que la cuenta da (a media muestra). Pausar antes de que arranque para las dos.
    const v = await conMotor(async (m, dk, c) => {
      dk.play(); c.currentTime = 6; dk.empujar(0.0731); c.currentTime = 6.5;
      const corrido = dk.posicion() - 1.5;
      await new Promise((r2) => setTimeout(r2, 460));
      const [a, b] = c.fuentes, m1 = b.inicio.offset * 44100;
      const o = { n: c.fuentes.length, corrido, entera: Math.abs(m1 - Math.round(m1)), juntas: a.parada === b.inicio.cuando, salto: (b.inicio.offset - (b.inicio.cuando - 5 + corrido)) * 44100, pos: dk.posicion() - 1.5 - corrido };
      dk.pausa(); return { ...o, paradas: [a.parada, b.parada] };
    });
    ok('empuje_relevo_en_una_muestra_entera_sin_hueco', !v.lanzo && v.n === 2 && v.entera < 1e-3 && v.juntas && Math.abs(v.salto) <= 0.51 && casi(v.pos, 0, 2e-5) && v.paradas.every((x) => x === 'ya'), v);
    ok('empuje_el_cue_recibe_la_misma_rampa_y_sigue_en_fase', !r.lanzo && r.iguales && r.n === 3 && r.otra && casi(r.cue, r.master, 1e-6) && r.master > 3.005, r);
  }
  {
    const q = 128 / 44100, horas = [0.3, 0.3007, 100 * q, 100 * q - 1e-12, 12345.678].map((d) => ({ d, ...programarEmpuje(paramFalso(), d, 1.1, TAU, 44100) }));
    const emp = { ...horas[1], p0: 20, r0: 1, v: 1.1 };
    const fin = finEmpuje(emp, TAU), a = enEmpuje(emp, fin, TAU);
    ok('empuje_dura_poco_y_no_puede_quedar_pegado', emp.dur <= 0.2 && fin - emp.t0 < 0.3 && casi(a.tasa, 1, 1e-5) && casi(a.pos - 20 - (fin - emp.t0), 0.1 * EMPUJE_BLOQUES * q, 1e-6), { a, fin });
    // A mitad de un bloque de 128 muestras y por bloques enteros: es lo que hace exacta la cuenta (medido en Chromium).
    ok('empuje_alineado_a_mitad_de_bloque', horas.every((h) => casi((h.t0 / q) % 1, 0.5, 1e-6) && h.t0 > h.d && h.t0 - h.d < 2 * q && casi(h.dur / q, EMPUJE_BLOQUES, 1e-9)), { horas });
  }

  // midi.js: el jog es RELATIVO (dos mensajes iguales son dos giros) y no pasa por el combinador ni por el motor.
  const conMidi = async () => {
    const oy = new Set();
    const puerto = { name: 'DDJ-400', state: 'connected', addEventListener: (t, fn) => { if (t === 'midimessage') oy.add(fn); }, removeEventListener: (t, fn) => { oy.delete(fn); }, open: () => Promise.resolve() };
    const acc = { inputs: new Map([['1', puerto]]), addEventListener: (t, fn) => { acc.cambio = fn; }, removeEventListener() {} };
    const giros = [], toques = [], log = [];
    const cx = crearConexionMidi({ motor: motorFalso(log), nav: { requestMIDIAccess: () => Promise.resolve(acc) }, ahora: () => 0,
      alJog: (l, g, t) => giros.push([l, g, t]), alToque: (l, si) => toques.push(`${l}:${si}`) });
    await cx.conectar();
    return { giros, toques, log, cx, puerto, acc, enviar: (...b) => { for (const fn of [...oy]) fn({ data: Uint8Array.from(b), timeStamp: 7 }); } };
  };
  {
    const a = await conMidi();
    a.enviar(0xb0, 0x22, 65); a.enviar(0xb0, 0x22, 65); a.enviar(0xb0, 0x21, 63); a.enviar(0xb1, 0x22, 70); a.enviar(0xb1, 0x21, 64); a.enviar(0xb2, 0x22, 70);
    const u = (360 / PASOS_POR_VUELTA) * SENTIDO_JOG;
    ok('midi_jog_relativo_por_lado_sin_duplicados', JSON.stringify(a.giros) === JSON.stringify([['A', u, 7], ['A', u, 7], ['A', -u, 7], ['B', 6 * u, 7]]) && a.log.length === 0
      && Object.keys(MAPA_JOG).every((k) => !(k in MAPA_DDJ400)), { giros: a.giros, log: a.log });
    ok('midi_jog_mayor_que_64_es_adelante', [1, -1].includes(SENTIDO_JOG) && gradosJog(65) > 0 && gradosJog(63) < 0 && gradosJog(64) === 0 && gradosJog(65) === -gradosJog(63), { sentido: SENTIDO_JOG });
  }
  {
    const a = await conMidi();
    a.enviar(0x90, 0x36, 127); a.enviar(0x90, 0x36, 127); a.enviar(0x90, 0x36, 0); a.enviar(0x91, 0x36, 127);
    a.puerto.state = 'disconnected'; a.acc.cambio({});
    ok('midi_jog_toque_y_se_suelta_al_desconectar', a.toques.join() === 'A:true,A:false,B:true,B:false', { toques: a.toques });
  }
  // DJ-TREN-2, bloque 2: los pads (hotcues.js), con un almacen y un deck falsos y con el motor de verdad.
  {
    const { crearPads, leerPads, clavePads, tocarPad, N_PADS, MARGEN_PAD_S } = await desde('music-client/src/djrev/hotcues.js');
    const alm = (m = new Map()) => ({ m, leer: (k) => m.get(k) ?? null, escribir: (k, v) => { m.set(k, v); return true; }, borrar: (k) => m.delete(k) });
    {
      const a = alm(), p = crearPads(a);
      const r = [p.guardar('1', 0, 12.5), p.guardar('1', 7, 0), p.guardar('2', 0, 3), p.borrar('1', 3), p.guardar('1', 8, 1), p.guardar('', 0, 1), p.guardar('1', 1, NaN), p.guardar('1', 1, -1)];
      const otra = crearPads(alm(new Map(a.m)));
      const vuelta = [otra.de('1'), otra.de('2')];
      p.borrar('2', 0);
      ok('pads_guardados_por_pista_y_vueltos_a_leer', r.join() === 'true,true,true,false,false,false,false,false' && JSON.stringify(vuelta) === JSON.stringify([[12.5, null, null, null, null, null, null, 0], [3, null, null, null, null, null, null, null]])
        && !a.m.has(clavePads('2')) && a.m.has(clavePads('1')), { r, vuelta, claves: [...a.m.keys()] });
      const mal = [null, '', 'x', '{}', '[]', '{"v":2,"p":[1]}', '{"v":1,"p":{"0":1}}', '{"v":1,"p":["1",-1,null,1e999,true]}'].map(leerPads);
      const sinDisco = crearPads({ leer: () => null, escribir: () => false, borrar: () => false });
      sinDisco.guardar('1', 2, 9);
      ok('pads_guardado_ilegible_o_sin_disco_no_rompe', mal.every((x) => x.length === N_PADS && x.every((v) => v === null)) && sinDisco.de('1')[2] === 9 && sinDisco.de(undefined).every((v) => v === null), { mal });
    }
    {
      const r = await conMotor(async (m, dk, c) => {
        const pads = crearPads(alm()), log = [];
        const pad = (i, borrar) => tocarPad({ pads, deck: dk, clave: '1', i, borrar, cortar: () => log.push('cortar') });
        dk.seek(30.00001); const g = pad(0), pausa = [dk.estado().sonando, dk.posicion(), pads.de('1')[0]];
        dk.seek(70); const s = pad(0), salto = [dk.estado().sonando, dk.posicion()], f = c.fuentes.at(-1).inicio.offset * 44100;
        c.currentTime += 1; const suena = pad(1), sigue = pads.de('1')[1]; pad(0); const otra = dk.posicion();
        const b = [pad(0, true), pad(0, true)], trasBorrar = [dk.posicion(), dk.estado().sonando, pads.de('1')[0]];
        dk.pausa(); dk.seek(100); pad(2);
        const vacio = tocarPad({ pads, deck: { estado: () => ({ cargado: false }) }, clave: '1', i: 1 });
        return { g, pausa, s, salto, entera: Math.abs(f - Math.round(f)), suena, sigue, otra, b, trasBorrar, tope: pads.de('1')[2], vacio, log: log.length };
      });
      ok('pads_vacio_guarda_lleno_salta_y_suena_shift_borra', !r.lanzo && r.g && r.pausa[0] === false && r.pausa[2] === 30.00001 && r.s && r.salto[0] === true && casi(r.salto[1], 30.00001, 2e-5) && r.entera < 1e-3
        && casi(r.sigue, 31, 2e-5) && casi(r.otra, 30, 1e-4) && r.b.join() === 'true,false' && r.trasBorrar[1] === true && r.trasBorrar[2] === null && r.tope === 100 - MARGEN_PAD_S && r.vacio === false && r.log === 2, r);
    }
    {
      const r = await conMotor(async (m, dk, c) => {
        await m.fijarSalidaCue('salida-1', 'Audifonos', { abrir: true }); m.fijarCue('A', true);
        const cc = ACJog.lista[1], K = 45, pads = crearPads(alm()), ir = (t) => { c.currentTime = t; cc.currentTime = t + K; };
        ir(6); dk.play(); pads.guardar('1', 4, 62); ir(8);
        const antes = cc.fuentes.length;
        tocarPad({ pads, deck: dk, clave: '1', i: 4 }); ir(9);
        const f = cc.fuentes.at(-1);
        return { nuevas: cc.fuentes.length - antes, cue: f.inicio.offset + (cc.currentTime - f.inicio.cuando), master: dk.posicion() };
      });
      ok('pads_los_audifonos_siguen_el_salto', !r.lanzo && r.nuevas === 1 && casi(r.master, 63, 2e-5) && casi(r.cue, r.master, 2e-5), r);
    }
    {
      const oy = new Set(), puerto = { name: 'DDJ-400', state: 'connected', addEventListener: (t, fn) => { if (t === 'midimessage') oy.add(fn); }, removeEventListener() {}, open: () => Promise.resolve() };
      const acc = { inputs: new Map([['1', puerto]]), addEventListener() {}, removeEventListener() {} }, visto = [], otros = [];
      const cx = crearConexionMidi({ motor: motorFalso(otros), nav: { requestMIDIAccess: () => Promise.resolve(acc) }, ahora: () => 0, alPad: (l, i, b, m) => visto.push(`${l}${i}${b ? '-' : ''}${m === 'hotcue' ? '' : m}`), alTransporte: (...x) => otros.push(x), alToque: (...x) => otros.push(x) });
      await cx.conectar();
      for (const b of [[0x97, 96, 127], [0x99, 103, 127], [0x99, 37, 127], [0x97, 33, 0], [0x98, 97, 127], [0x97, 112, 127], [0x97, 0, 127], [0x97, 0, 0], [0x87, 0, 0], [0x97, 7, 1], [0x99, 3, 127], [0x98, 2, 127], [0x9a, 5, 127], [0x97, 8, 127], [0x96, 0, 127], [0x9b, 0, 127]]) for (const fn of oy) fn({ data: Uint8Array.from(b), timeStamp: 1 });
      ok('midi_pads_por_lado_y_con_shift_borran', visto.join() === 'A0bucles,B7bucles,B5saltos,A0,A7,B3,A2-,B5-' && otros.length === 0, { visto, otros });
    }
  }
  // DJ-TREN-2, bloque 3: el tempo. La cuenta (tempo.js), la posicion a cualquier velocidad y los audifonos en fase con ella.
  {
    const { tasaTempo, textoTempo, siguienteRango, RANGOS_TEMPO } = await desde('music-client/src/djrev/motor/tempo.js');
    const extremos = RANGOS_TEMPO.map((r) => [tasaTempo(0, r), tasaTempo(1, r)]), centro = [0.5, 0.4951, 0.5049, 8192 / 16383].map((x) => tasaTempo(x, 16));
    const sube = Array.from({ length: 101 }, (_, i) => tasaTempo(i / 100, 10));
    ok('tempo_rangos_centro_exacto_y_mas_es_mas_rapido', JSON.stringify(extremos) === JSON.stringify([[0.94, 1.06], [0.9, 1.1], [0.84, 1.16]]) && centro.every((x) => x === 1) && sube.every((x, i) => i === 0 || x >= sube[i - 1])
      && RANGOS_TEMPO.map(siguienteRango).join() === '10,16,6' && [1, 1.0213, 0.84, 1.00001].map(textoTempo).join('|') === '0,0 %|+2,1 %|\u221216,0 %|0,0 %', { extremos, centro });
  }
  {
    const r = await conMotor(async (m, dk, c) => {
      const mal = [m.fijarTempo('C', 1), m.fijarTempo('A', NaN), m.fijarRangoTempo('A', 8), m.tempo('A').tasa === 1];
      m.fijarTempo('A', 1); const enPausa = c.fuentes.length;
      dk.play(); const f = c.fuentes[0], inicial = f.playbackRate.value; c.currentTime = 15;
      const pos10 = dk.posicion(), log = [];
      const sim = (t) => f.playbackRate.integrar(5, 5, t).avance;
      const en = (t) => { c.currentTime = t; log.push({ t, pos: dk.posicion(), sim: sim(t) }); };
      m.fijarTempo('A', 0); en(15.03); en(15.2); m.fijarTempo('A', 0.8); en(15.203); m.fijarTempo('A', 0.9); en(15.3); dk.empujar(0.1); en(15.35); en(15.9);
      const vuelve = f.playbackRate.integrar(5, 5, 15.9).tasa, tempo = m.tempo('A');
      m.fijarRangoTempo('A', 16); en(16.5); const tasa16 = m.tempo('A').tasa;
      dk.empujar(0.1); c.currentTime = 16.56; m.fijarTempo('A', 0.6); en(16.61); const suma = f.playbackRate.integrar(5, 5, 16.61).tasa - m.tempo('A').tasa; en(17);
      m.fijarTempo('A', 0.9);
      dk.seek(20); const f2 = c.fuentes.at(-1); c.currentTime = 18; const trasSeek = dk.posicion();
      dk.cargarBuffer({ duration: 100, length: 4410000, numberOfChannels: 2, sampleRate: 44100 });
      return { suma, mal, enPausa, inicial, pos10, log, vuelve, tempo, tasa16, nace: f2.playbackRate.value, trasSeek, otra: m.tempo('A').tasa, b: m.tempo('B').tasa };
    });
    ok('tempo_la_posicion_es_exacta_a_cualquier_velocidad', !r.lanzo && r.mal.join() === 'false,false,false,true' && r.enPausa === 0 && r.inicial === 1.1 && casi(r.pos10, 11, 1e-9)
      && r.log.every((x) => casi(x.pos, x.sim, 1.2e-3)) && [1, 3, 5, 6].every((i) => casi(r.log[i].pos, r.log[i].sim, 1e-4)) && casi(r.vuelve, r.tempo.tasa, 1e-6) && casi(r.suma, 0.1, 5e-3) && r.nace === r.tasa16 && casi(r.trasSeek, 20 + r.tasa16, 3e-5)
      && r.otra === r.tasa16 && r.b === 1, r);
  }
  {
    // Los audifonos: nacen a la velocidad del deck, reciben la misma rampa (tambien un empujon encima) y una fuente creada a mitad
    // del cambio, con desfase, queda donde el master va a quedar. Se mide la posicion REAL de cada fuente integrando su tasa.
    const r = await conMotor(async (m, dk, c) => {
      await m.fijarSalidaCue('salida-1', 'Audifonos', { abrir: true }); m.fijarCue('A', true); m.fijarTempo('A', 0.9);
      const cc = ACJog.lista[1], K = 45, ir = (t) => { c.currentTime = t; cc.currentTime = t + K; };
      const real = (f, hasta) => f.inicio.offset + f.playbackRate.integrar(f.inicio.cuando, f.inicio.cuando, hasta).avance;
      const dif = () => { const f = cc.fuentes.at(-1); return real(f, cc.currentTime) - dk.posicion(); };
      const out = [];
      dk.play(); ir(8); out.push(dif());
      m.fijarTempo('A', 0.1); ir(8.4); out.push(dif());
      dk.empujar(-0.08); ir(9); out.push(dif());
      m.fijarTempo('A', 0.7); ir(9.003); m.fijarDesfaseCue(100); ir(9.6); const t1 = m.tempo('A').tasa; out.push(dif() + 0.1 * t1);
      m.fijarDesfaseCue(250); ir(10); m.fijarTempo('A', 0); ir(10.8); out.push(dif() + 0.25 * m.tempo('A').tasa); m.fijarDesfaseCue(100); m.fijarTempo('A', 0.7); ir(11.2);
      await new Promise((r2) => setTimeout(r2, 460)); ir(12); out.push(dif() + 0.1 * t1);
      return { out, fuentes: cc.fuentes.length, tasa: cc.fuentes.at(-1).playbackRate.value, t1 };
    });
    // Hasta el relevo, cada contexto alinea su rampa a su rejilla: a lo sumo un bloque (2,9 ms) por el cambio de velocidad.
    ok('tempo_los_audifonos_van_a_la_misma_velocidad_y_en_fase', !r.lanzo && casi(r.out[0], 0, 5e-5) && r.out.slice(1, 5).every((x) => Math.abs(x) < 6e-4) && casi(r.out[5], 0, 5e-5) && r.tasa === r.t1, r);
  }
  {
    const a = await conMidi();
    const s = SENTIDO_TEMPO > 0 ? (x) => x : (x) => 1 - x;
    a.enviar(0xb0, 0, 127); a.enviar(0xb0, 0x20, 127); a.enviar(0xb1, 0, 64); a.enviar(0xb1, 0x20, 0); a.enviar(0xb2, 0, 9);
    ok('midi_tempo_de_14_bits_por_lado', Math.abs(SENTIDO_TEMPO) === 1 && JSON.stringify(a.log) === JSON.stringify([['fijarTempo', 'A', s(1)], ['fijarTempo', 'B', s(64 / 127)], ['fijarTempo', 'B', s(8192 / 16383)]]) && a.giros.length === 0, { log: a.log });
  }
  {
    // MASTER LEVEL, HEADPHONES MIXING y HEADPHONES LEVEL de la DDJ (CC 8, 12 y 13 del canal 7): los resuelve el aparato y no se mapean.
    const { MAPA_DDJ400: MD } = await desde('music-client/src/djrev/motor/midi.js');
    ok('midi_master_y_audifonos_del_aparato_sin_mapa', [8, 12, 13].every((n) => !(`7:${n}` in MD)));
  }
  {
    const { dbDe, bajarNivel, fraccion, satura, SUELO_DB } = await desde('music-client/src/djrev/motor/medidor.js');
    ok('medidor_cuenta', dbDe(1) === 0 && casi(dbDe(0.5), -6.0206, 1e-4) && dbDe(0) === SUELO_DB && dbDe(1e-9) === SUELO_DB && fraccion(SUELO_DB) === 0 && fraccion(0) === 1 && fraccion(6) === 1 && casi(fraccion(-12), 0.75, 1e-9)
      && bajarNivel(-40, 1, 16) === 0 && casi(bajarNivel(0, 0, 100), -2, 1e-9) && casi(bajarNivel(0, 0.5, 1000), -6.0206, 1e-4) && bajarNivel(-47, 0, 1000) === SUELO_DB && bajarNivel(-10, 0, -50) === -10
      && satura([0, 32767 / 32768]) && satura([1.2, 0]) && !satura([0.999, 0.9]), { medio: dbDe(0.5) });
  }
  // -- Rebanada 6, 6c: SYNC en el motor (salta sin parar, los dos medidos en el mismo instante) y la toma suave.
  {
    const r = await conMotor(async (m, dk, c) => {
      const B = m.decks.B, b = { duration: 100, length: 4410000, numberOfChannels: 2, sampleRate: 44100 }, visto = [];
      B.cargarBuffer(b);
      const solo = [m.acomodar('A', (p) => p), dk.play(), m.acomodar('A', (p) => p), m.acomodar('C', (p) => p)];
      B.seek(40); B.play(); m.fijarTempo('B', 1); c.currentTime += 3; m.fijarTempo('A', 0.8, 16);
      const n = c.fuentes.length, si = m.acomodar('A', (pos, otra) => { visto.push(pos, otra); return otra - 20; }), f = c.fuentes.at(-1);
      c.currentTime = f.inicio.cuando + 0.5;
      const o = { solo, si, nuevas: c.fuentes.length - n, visto, tasa: m.tempo('A'), nace: f.playbackRate.value, desde: f.inicio.offset, A: dk.posicion(), B: B.posicion(), suenan: [dk.estado().sonando, B.estado().sonando] };
      // Empujando el otro: al terminar el empujon, los golpes quedan donde se pidio.
      B.empujar(0.1); c.currentTime += 0.02; m.acomodar('A', (pos, otra) => otra - 20); m.fijarTempo('A', 1, 10); c.currentTime += 0.001; m.acomodar('A', (pos, otra) => otra - 20); c.currentTime += 1; o.empujado = B.posicion() - dk.posicion();
      o.final = m.acomodar('A', () => 99.99); o.sigue = dk.posicion();
      return o;
    });
    ok('motor_acomodar_en_el_mismo_instante', !r.lanzo && r.solo.join() === 'false,true,false,false' && r.si && r.nuevas === 1 && r.tasa.rango === 16 && r.nace === r.tasa.tasa && casi(r.desde, r.visto[1] - 20, 2e-5) && casi(r.A, r.visto[1] - 20 + 0.5 * r.tasa.tasa, 5e-5)
      && casi(r.B, r.visto[1] + 0.55, 2e-3) && r.suenan.every(Boolean) && casi(r.empujado, 20, 5e-5) && r.final === false, r);
  }
  // -- Rebanada 7, 7a: el bucle ya medido y el salto, en una muestra exacta.
  {
    const A = await desde('music-client/src/djrev/motor/aguja.js'), J = await desde('music-client/src/djrev/jog.js'), fs2 = 44100, dichos = [], N = fs2 * 20;
    const L = Float32Array.from({ length: N }, (_, i) => i / N), v = { ini: 0, fin: N, L, R: L }, a = A.crearAguja(fs2, (m) => dichos.push(m)); let f = 0, l = new Float32Array(128); const r0 = new Float32Array(128);
    const correr = (s) => { let m = 0; for (let k = 0; k < Math.round((s * fs2) / 128); k++) { a.procesar(l, r0, f); f += 128; for (const x of l) m = Math.max(m, Math.abs(x)); } return m; }, ult = () => dichos[dichos.length - 1];
    const callada = correr(0.05) === 0 && !dichos.length;
    a.recibir({ que: 'tomar', n: 3, cuadro: f + 64, pos: fs2 * 5, vel: 1, fin: N, ventana: v }); a.procesar(l, r0, f); f += 128; const espera = l[63] === 0 && l[64] > 0.249;
    correr(0.3); const para = Math.abs(ult().pos - fs2 * 5 - 294) < 1 && ult().n === 3, muda = correr(0.05) < 1e-4;
    a.recibir({ que: 'mover', d: -fs2 }); const suena = correr(0.03) > 0.1; correr(0.3); const atras = Math.abs(ult().pos - fs2 * 4 - 294) < 1;
    a.recibir({ que: 'mover', d: -99 * fs2 }); correr(0.5); const tope = Math.abs(ult().pos) < 1;
    a.recibir({ que: 'soltar', vel: 1.05 }); correr(0.3); const p = dichos.filter((m) => m.lista), recta = p.length > 1 && Math.abs(p[1].pos - p[0].pos - (p[1].cuadro - p[0].cuadro) * 1.05) < 1e-3;
    a.recibir({ que: 'callar', cuadro: f + 10, suave: false }); a.procesar(l, r0, f); f += 128; const calla = l[9] !== 0 && l[10] === 0 && l[127] === 0 && correr(0.05) === 0;
    // Tomar otra vez durante el relevo: la aguja vieja suena hasta su cuadro y la nueva entra en el suyo, con lo que la mano movio mientras. Pausa
    // recien soltada: se detiene sin volver atras.
    a.recibir({ que: 'tomar', n: 4, cuadro: f, pos: fs2 * 5, vel: 1, fin: N, ventana: v }); a.recibir({ que: 'soltar', vel: 1 }); correr(0.3); a.recibir({ que: 'callar', cuadro: f + 40, suave: false });
    a.recibir({ que: 'tomar', n: 5, cuadro: f + 80, pos: fs2 * 9, vel: 1, fin: N, ventana: v }); a.recibir({ que: 'mover', d: fs2 }); a.procesar(l, r0, f); f += 128; const relevo = l[39] > 0.2 && l[39] < 0.3 && l[40] === 0 && l[79] === 0 && l[80] > 0.44;
    correr(0.4); const retoma = ult().n === 5 && Math.abs(ult().pos - fs2 * 10 - 294) < 1; a.recibir({ que: 'soltar', vel: 1 }); correr(0.1); const x0 = ult().pos; let minimo = Infinity; const desdeAca = dichos.length; a.recibir({ que: 'soltar', vel: 0 }); correr(0.3); for (const m of dichos.slice(desdeAca)) minimo = Math.min(minimo, m.pos); const sinVolver = minimo >= x0 && ult().vel === 0;
    const pasos = [], dk = { r: false, estado: () => ({ cargado: true, sonando: true, duracion: 60 }), posicion: () => 5, rascando: () => dk.r, rascar() { dk.r = true; return true; }, soltarPlato() { dk.r = false; return true; }, mover(d) { pasos.push(d); return true; }, empujar(x) { pasos.push(['e', x]); return true; } };
    const j = J.crearJog(dk); j.girar(9, 1); j.tomar(); j.girar(-90, 2); j.soltar(); j.girar(9, 3); const jog = pasos.length === 3 && pasos[0][0] === 'e' && casi(pasos[1], -0.45, 1e-9) && pasos[2][0] === 'e' && J.crearJog({ estado: dk.estado }).tomar() === false;
    ok('aguja_del_scratch', callada && espera && para && muda && suena && atras && tope && recta && calla && jog && relevo && retoma && sinVolver && A.cortarVentana({ sampleRate: 10, length: 1000, numberOfChannels: 1, getChannelData: () => L }, 500).L.length === 200, { callada, espera, para, muda, suena, atras, tope, recta, calla, jog, relevo, retoma, sinVolver });
  }
  {
    const S = await desde('music-client/src/djrev/motor/sampler.js'), log = [], disco = new Map([[2, { nombre: 'Guardado', bytes: new ArrayBuffer(4) }]]);
    const param = { setValueAtTime() {}, linearRampToValueAtTime(v, t) { log.push(['calla', v, t]); } }, fuentes = [];
    const ctx = { currentTime: 5, createBufferSource() { const f = { connect() {}, disconnect() {}, start() { log.push(['suena', this.buffer.duration]); }, stop(t) { log.push(['para', t]); } }; fuentes.push(f); return f; }, createGain: () => ({ gain: param, connect() {}, disconnect() {} }) };
    let hay = null, avisos = 0;
    const s = S.crearSampler({ destino: () => hay, avisar: () => { avisos += 1; }, mide: async (a) => (a.largo ? 90 : null), decodifica: async (b) => { if (b.byteLength === 1) throw new Error('no'); return { duration: b.byteLength }; },
      guardado: { leer: async (i) => disco.get(i) ?? null, escribir: async (i, v) => { disco.set(i, v); return i !== 7; }, borrar: async (i) => disco.delete(i) } });
    const arch = (name, n, size = n) => ({ name, size, arrayBuffer: async () => new ArrayBuffer(n) });
    await s.traer(); const traido = s.estado()[2];
    const r = [await s.poner(0, arch('Bocina_de aire.wav', 3)), await s.poner(1, arch('Lluvia.flac', 30)), await s.poner(3, arch('x.mp3', 1)), await s.poner(3, arch('y.mp3', 61)), await s.poner(3, arch('z.wav', 2, 21 * 1048576)), await s.poner(7, arch('.wav', 2)), await s.poner(8, arch('a', 2))];
    const sinCtx = s.tocar(0); hay = { ctx, nodo: {} };
    s.tocar(0); s.tocar(0); const dos = log.splice(0).map((x) => x[0]).join();                 // corto: vuelve a empezar y calla el anterior
    fuentes[0].onended(); const sigue = s.suena(); fuentes[1].onended(); const fin = s.suena();   // el final de la voz vieja no apaga la nueva
    s.tocar(1); s.tocar(1); const largo = log.splice(0).map((x) => x[0]).join(), callado = s.suena();
    const quitado = await s.quitar(2) === true && await s.quitar(2) === null && !disco.has(2) && s.estado()[2] === null && !s.tocar(2);
    // Dos al mismo pad: gana el ultimo que sirve, y uno que falla no se lleva al que venia en camino. Uno larguisimo ni se decodifica.
    let soltarA; const lento = { name: 'lento.wav', size: 4, arrayBuffer: () => new Promise((si) => { soltarA = () => si(new ArrayBuffer(4)); }) };
    const pa = s.poner(4, lento); await new Promise((si) => setTimeout(si)); const enCamino = s.estado()[4]?.cargando === true, malo = await s.poner(4, arch('malo.mp3', 1)); soltarA(); await pa; const trasMalo = s.estado()[4]?.nombre;
    const pb = s.poner(4, lento); await new Promise((si) => setTimeout(si)); await s.poner(4, arch('nuevo.wav', 5)); soltarA(); const viejo = await pb, carrera = enCamino && !malo.ok && trasMalo === 'lento' && viejo.viejo === true && s.estado()[4]?.nombre === 'nuevo' && !(await s.poner(5, { ...arch('l.mp3', 2), largo: true })).ok;
    ok('sampler_pads', traido?.nombre === 'Guardado' && r.map((x) => (x.ok ? (x.guardado ? 'g' : 's') : 'e')).join('') === 'ggeeese' && carrera && r.every((x) => x.ok || x.error.length > 10) && s.estado()[0].nombre === 'Bocina de aire' && disco.get(0).bytes.byteLength === 3
      && sinCtx === false && dos === 'suena,calla,para,suena' && sigue && !fin && largo === 'suena,calla,para' && !callado && quitado && avisos > 6 && S.nombreSonido('') === 'Sonido', { traido, r, sinCtx, dos, sigue, fin, largo, callado, quitado, avisos });
  }
  {
    const E = await desde('music-client/src/djrev/motor/efectos.js'), rejilla = { bpm: 120, uno: 0.25, firme: true };
    const a = E.ritmoEfecto({ rejilla, n: 2, tasa: 1, pos: 10.5, ahora: 100 }), b = E.ritmoEfecto({ rejilla, n: 0.5, tasa: 1.05, pos: 10.25, ahora: 7 }), s = E.ritmoEfecto({ rejilla: null, n: 1 });
    ok('efectos_el_ritmo', casi(a.segundos, 1, 1e-9) && casi(a.ancla, 99.75, 1e-9) && casi(b.segundos, 0.25 / 1.05, 1e-9) && casi(b.ancla, 7, 1e-9) && s.segundos === 0.5
      && !E.seCorrio('corte', a, { segundos: 1, ancla: 102.76 }) && E.seCorrio('corte', a, { segundos: 1, ancla: 102.8 }) && !E.seCorrio('eco', a, { segundos: 1, ancla: 102.8 }) && E.seCorrio('eco', a, { segundos: 1.01, ancla: 99.75 })
      && E.EFECTOS.every((t) => { const m = E.mezclaEfecto(t, 1); return m.mojado > 0 && m.seco + m.mojado <= 2 && E.mezclaEfecto(t, 0).seco === 1 && E.mezclaEfecto(t, NaN).mojado === 0; }), { a, b, s });
  }
  {
    const r = await conMotor(async (m, dk, c) => {
      const o = {}, hasta = () => { c.currentTime = c.fuentes.at(-1).inicio.cuando; }, b = { duration: 100, length: 4410000, numberOfChannels: 2, sampleRate: 44100 };
      dk.cargarBuffer(b); o.pausa = [dk.saltar(5), dk.posicion(), dk.saltar(-9), dk.posicion(), dk.saltar(100), dk.saltar(NaN), dk.posicion()];
      dk.seek(10); dk.play(); const n0 = c.fuentes.length; o.salto = dk.saltar(2); hasta(); o.sigue = [c.fuentes.length - n0, dk.posicion(), dk.estado().sonando];
      o.bucle = dk.fijarBucle(12, 14); hasta(); o.gira = [c.fuentes.at(-1).loop, dk.posicion()]; c.currentTime += 2; o.vuelta = dk.posicion();
      dk.saltar(4); hasta(); o.muda = [dk.bucle().a, dk.bucle().b, dk.posicion(), c.fuentes.at(-1).loopStart]; c.currentTime += 2; o.sigueAdentro = dk.posicion();
      const antes = JSON.stringify(dk.bucle()); o.noCabe = [dk.saltar(-40), dk.saltar(90), dk.fijarBucle(99, 101), dk.fijarBucle(5, 5.01), dk.fijarBucle(-1, 3), dk.fijarBucle(NaN, 3), JSON.stringify(dk.bucle()) === antes];
      dk.fijarBucle(16, 16.5); hasta(); o.corto = dk.posicion();
      // Dos saltos seguidos y pausa: no queda ninguna fuente sonando. Antes de la entrada, en pausa o suspendido, el bucle sigue puesto.
      dk.saltar(1); dk.saltar(1); dk.pausa(); o.paradas = c.fuentes.every((f) => f.parada === 'ya');
      dk.seek(10.2); dk.fijarBucle(10.25, 12.25); const p0 = dk.saltar(2); o.antes = [p0, dk.bucle().activo, dk.bucle().a, Math.round(dk.posicion() * 1000)];
      dk.play(); c.state = 'suspended'; const p1 = dk.fijarBucle(12.5, 13.5); o.suspendido = [p1, dk.bucle().activo, dk.bucle().a]; c.state = 'running';
      return o;
    });
    ok('motor_bucles_y_saltos_en_tiempos', !r.lanzo && r.pausa.join() === 'true,5,true,0,false,false,0' && r.salto && r.sigue[0] === 1 && casi(r.sigue[1], 12.03, 1e-4) && r.sigue[2] && r.bucle && r.gira[0] === true && casi(r.gira[1], 12.06, 1e-4) && casi(r.vuelta, 12.06, 1e-4)
      && r.muda[0] === 16 && r.muda[1] === 18 && r.muda[3] === 16 && casi(r.muda[2], 16.09, 1e-4) && casi(r.sigueAdentro, 16.09, 1e-4) && r.paradas && r.antes.join() === 'true,true,12.25,12200' && r.suspendido.join() === 'true,true,12.5' && r.noCabe.join() === 'false,false,false,false,false,false,true' && r.corto >= 16 && r.corto < 16.5, r);
  }
  {
    const log = [], tempo = { A: 0.5, B: 0.5 }, oy = new Set(), ddj = { name: 'DDJ-400', state: 'connected', addEventListener: (t, f) => oy.add(f), removeEventListener: (t, f) => oy.delete(f), open: () => Promise.resolve() };
    const mf = { contexto: () => null, fijarTempo: (l, v) => { tempo[l] = v; log.push(l + Math.round(v * 127)); return true; }, tempo: (l) => ({ pos: tempo[l] }) };
    const cx = crearConexionMidi({ motor: mf, nav: { requestMIDIAccess: () => Promise.resolve({ inputs: new Map([['1', ddj]]), addEventListener() {}, removeEventListener() {} }) }, ahora: () => 0 });
    await cx.conectar();
    const s = SENTIDO_TEMPO > 0 ? (x) => x : (x) => 127 - x, manda = (canal, ...vs) => { for (const v of vs) for (const f of oy) f({ data: new Uint8Array([0xb0 + canal, 0, s(v)]), timeStamp: 0 }); };
    manda(0, 30); tempo.A = 80 / 127; cx.esperarTempo('A'); manda(0, 31, 60, 79); manda(1, 5); const antes = log.join(); manda(0, 82, 20);
    tempo.A = 60 / 127; cx.esperarTempo('A'); manda(0, 90, 61, 60, 61); cx.esperarTempo('A'); manda(0, 60); tempo.A = 60 / 127; cx.esperarTempo('A'); manda(0, 99);   // ya estaba ahi: manda enseguida
    ok('midi_tempo_toma_suave_tras_sync', antes === 'A30,B5' && log.join() === 'A30,B5,A82,A20,A90,A61,A60,A61,A60,A99', { antes, log });
    cx.cerrar();
  }
  // ── DJ-TREN-3: los botones y BROWSE de la DDJ.
  {
    const { MAPA_BOTONES, pasosBrowse, CLAVE_BROWSE, SENTIDO_BROWSE } = await desde('music-client/src/djrev/motor/midi.js');
    ok('midi_botones_datos', JSON.stringify(Object.fromEntries(Object.entries(MAPA_BOTONES).map(([k, b]) => [k, `${b.accion} ${b.lado}`]))) === JSON.stringify({ '1:n16': 'bucle-in A', '1:n17': 'bucle-out A', '1:n77': 'bucle-reloop A', '2:n16': 'bucle-in B', '2:n17': 'bucle-out B', '2:n77': 'bucle-reloop B', '7:n70': 'cargar A', '7:n71': 'cargar B', '1:n84': 'audifonos A', '2:n84': 'audifonos B', '1:n27': 'modo-hotcue A', '1:n109': 'modo-bucles A', '1:n32': 'modo-saltos A', '1:n34': 'modo-sampler A', '2:n27': 'modo-hotcue B', '2:n109': 'modo-bucles B', '2:n32': 'modo-saltos B', '2:n34': 'modo-sampler B', '5:n71': 'fx-encender null', '5:n74': 'fx-menos null', '5:n75': 'fx-mas null', '5:n99': 'fx-siguiente null', '5:n16': 'fx-A null', '5:n17': 'fx-B null', '5:n20': 'fx-master null', '1:n88': 'sync A', '2:n88': 'sync B' })
      && Object.values(MAPA_BOTONES).every((b) => b.medido === false));
    ok('midi_browse_complemento_a_dos', CLAVE_BROWSE === '7:64' && SENTIDO_BROWSE === 1 && [1, 5, 30, 63, 127, 98, 65, 64].map(pasosBrowse).join() === '1,5,30,63,-1,-30,-63,-64' && Object.is(pasosBrowse(0), 0));
    const oy = new Set(), ddj = { name: 'DDJ-400', state: 'connected', addEventListener: (t, f) => oy.add(f), removeEventListener: (t, f) => oy.delete(f), open: () => Promise.resolve() };
    const visto = [], otros = [], acc = { inputs: new Map([['1', ddj]]), addEventListener() {}, removeEventListener() {} };
    const cx = crearConexionMidi({ motor: motorFalso(otros), nav: { requestMIDIAccess: () => Promise.resolve(acc) }, ahora: () => 0, alBoton: (a, l) => { visto.push(`${a} ${l}`); if (visto.length === 1) throw new Error('x'); }, alBrowse: (n) => visto.push(n), alPad: (...x) => otros.push(x), alTransporte: (...x) => otros.push(x), alToque: (...x) => otros.push(x), alJog: (...x) => otros.push(x) });
    await cx.conectar();
    const manda = (...b) => { for (const f of oy) f({ data: new Uint8Array(b), timeStamp: 0 }); };
    manda(0x90, 16, 127); manda(0x90, 16, 0); manda(0x81, 17, 0); manda(0x91, 77, 127); manda(0x96, 70, 127); manda(0x96, 70, 0); manda(0x96, 71, 127); manda(0x90, 84, 127); manda(0x91, 84, 127);
    manda(0xb6, 64, 1); manda(0xb6, 64, 1); manda(0xb6, 64, 126); manda(0xb6, 64, 0); manda(0xb6, 100, 1); manda(0xb0, 64, 1); manda(0x97, 70, 127); manda(0x90, 80, 127); manda(0x90, 104, 127);
    cx.cerrar();
    // Rebanada 8: cada modelo con lo suyo, elegido por el nombre de la entrada. Los numeros son los de la documentacion, no de un aparato.
    const mueve = [], deModelo = async (name, ...bs) => {
      const oy = new Set(), sale = [], puerto = { name, state: 'connected', addEventListener: (t, f) => oy.add(f), removeEventListener: (t, f) => oy.delete(f), open: () => Promise.resolve() };
      const cx = crearConexionMidi({ motor: motorFalso(mueve), nav: { requestMIDIAccess: () => Promise.resolve({ inputs: new Map([['1', puerto]]), addEventListener() {}, removeEventListener() {} }) }, ahora: () => 0,
        alBoton: (a, l) => sale.push(`${a} ${l}`), alIntensidad: (v) => sale.push(`cuanto ${Math.round(v * 100) / 100}`), alJog: (l) => sale.push(`plato ${l}`), alBrowse: (n) => sale.push(`lista ${n}`), alToque: (l, si) => si && sale.push(`toca ${l}`), alPad: (l, i, b, m) => sale.push(`${l}${i}${b ? '-' : ''}${m}`), alTransporte: (l, a) => sale.push(`${a} ${l}`) });
      await cx.conectar();
      for (const b of bs) for (const f of oy) f({ data: Uint8Array.from([...b, 127]), timeStamp: 0 });
      const r = [cx.modelo()?.busca ?? null, sale.join(), cx.sinSincronizar('A', 'trim')]; cx.cerrar(); return r;
    };
    const mod = {
      rev1: await deModelo('2- PIONEER DDJ-REV1', [0x90, 16], [0x91, 17], [0x90, 80], [0x90, 77], [0x91, 11], [0x91, 88], [0x97, 0], [0x98, 0], [0x99, 18], [0x97, 49], [0x97, 65], [0x97, 96]),
      sb3: await deModelo('DDJ-SB3', [0x90, 97], [0x91, 98], [0x90, 26], [0x91, 105], [0x97, 9], [0x98, 2], [0x98, 10], [0x98, 81], [0x99, 1], [0x90, 16]),
      sb2: await deModelo('DDJ-SB2', [0x97, 32], [0x98, 33], [0x97, 34], [0x98, 3], [0x98, 8], [0x99, 33]),
      flx4: await deModelo('DDJ-FLX4', [0x95, 71], [0x95, 17], [0x90, 77], [0x97, 96]),
      d200: await deModelo('DDJ-200', [0x90, 84], [0x96, 70], [0x97, 3]),
      d400: await deModelo('DDJ-400', [0x90, 77], [0x90, 80], [0x97, 16]),
      otra: await deModelo('Teclado 49', [0x90, 11]),
    };
    ok('midi_modelos_cada_uno_con_lo_suyo', JSON.stringify(mod) === JSON.stringify({
      rev1: ['DDJ-REV1', 'bucle-in A,bucle-out B,bucle-reloop A,play B,sync B,A0hotcue,A0-hotcue,B2bucles,A1sampler,A1saltos', true],
      sb3: ['DDJ-SB3', 'bucle-in A,bucle-out B,tono A,modo-saltos B,A1-hotcue,B2hotcue,B2-hotcue,B1bucles,A1hotcue', true],
      sb2: ['DDJ-SB2', 'bucle-in A,bucle-out B,bucle-reloop A,B3hotcue,B0-hotcue,bucle-out A', true],
      flx4: ['DDJ-FLX4', 'fx-encender null,fx-B null,bucle-reloop A,A0bucles', true],
      d200: ['DDJ-200', 'audifonos A,A3hotcue', false],
      d400: ['DDJ-400', 'bucle-reloop A', true],
      otra: [null, '', false],
    }), mod);
    // Las capas de deck 3 y 4: los mismos controles fisicos por otros canales, asi que van a los decks A y B. La 400 no tiene capas: por ahi no entra nada.
    const deCapas = [[0x92, 11], [0x93, 11], [0x92, 16], [0x93, 54], [0xb2, 34], [0x96, 72], [0x96, 73], [0x9b, 1], [0x9c, 1], [0x9d, 1], [0x9e, 1], [0xb2, 19], [0xb3, 7], [0xb6, 25], [0xb6, 26]], deFx = [[0x94, 112], [0x95, 114], [0x94, 99], [0xb4, 2], [0xb5, 2]];
    const capas = {}; for (const [k, name, ...bs] of [['rev1', 'DDJ-REV1', ...deCapas, ...deFx], ['sb3', 'DDJ-SB3', [0x93, 11], [0x99, 1], [0x9a, 9], [0x94, 71], [0x95, 73], [0xb3, 19], [0xb6, 26]], ['d400', 'DDJ-400', ...deCapas.filter(([c]) => c !== 0x99 && c !== 0x9a), [0xb5, 2], [0x94, 112]]]) { mueve.length = 0; const r = await deModelo(name, ...bs); capas[k] = [r[1], JSON.stringify(mueve)]; }
    ok('midi_modelos_decks_3_y_4_y_efectos', capas.rev1[0] === 'play A,play B,bucle-in A,toca B,plato A,cargar A,cargar B,A1hotcue,A1-hotcue,B1hotcue,B1-hotcue,fx-tocar-eco A,fx-tocar-flanger B,fx-siguiente null,cuanto 1,cuanto 1'
      && capas.sb3[0] === 'play B,A1hotcue,B1-hotcue,fx-tocar-eco A,fx-tocar-flanger B' && capas.d400[0] === '' && capas.d400[1] === '[]' && (capas.rev1[1].match(/\[/g) ?? []).length === 5 && (capas.sb3[1].match(/\[/g) ?? []).length === 3, capas);
    // Las otras familias: toda la mezcla por otros numeros, el plato en complemento a dos y, en una, pads cuyo modo lo dice el ultimo boton de modo.
    const fam = {}; for (const [k, name, ...bs] of [
      ['i200', 'DJControl Inpulse 200 MK2', [0x91, 7], [0x92, 6], [0x91, 8], [0x91, 5], [0x92, 12], [0x92, 13], [0x91, 10], [0x96, 1], [0x97, 9], [0x97, 17], [0x96, 33], [0xb1, 9], [0xb2, 10], [0xb0, 1], [0xb0, 0], [0xb1, 0], [0xb2, 2], [0xb1, 3], [0xb1, 8], [0x90, 11], [0xb6, 31]],
      ['i500', 'DJControl Inpulse 500', [0x91, 9], [0x92, 10], [0x91, 16], [0x92, 22], [0x96, 113], [0x97, 50], [0xb2, 3], [0xb1, 9]],
      ['mfx', 'MixTrack Pro FX', [0x90, 0], [0x91, 1], [0x91, 6], [0x90, 2], [0x91, 27], [0x9f, 3], [0x94, 20], [0x94, 29], [0x95, 13], [0x95, 22], [0x95, 30], [0x94, 21], [0x95, 11], [0x95, 27], [0x94, 54], [0x95, 65], [0x99, 3], [0xb0, 6], [0xbf, 0], [0xbf, 8], [0xb0, 28], [0xb1, 23], [0xb0, 9], [0x92, 0]],
      ['mpla', 'Mixtrack Platinum FX', [0x92, 0], [0x97, 13], [0x95, 20], [0x9f, 5], [0xb3, 28]],
      ['fiesta', 'Party Mix', [0x90, 0], [0x94, 11], [0x94, 23], [0x94, 24], [0x95, 21], [0xb1, 24], [0xb0, 9]]]) { mueve.length = 0; const r = await deModelo(name, ...bs); fam[k] = [r[0], r[1], mueve.map((x) => x.join('-')).join()]; }
    ok('midi_modelos_otras_familias', JSON.stringify(fam) === JSON.stringify({
      i200: ['INPULSE 200', 'play A,cue-apretar B,toca A,sync A,audifonos B,cargar B,bucle-reloop A,A1hotcue,B1-hotcue,B1bucles,fx-tocar-reverb A,plato A,plato B,lista -1', 'fijarCrossfader-1,fijarVolumen-A-1,fijarEq-B-graves-1,fijarTempo-A-0'],
      i500: ['INPULSE 500', 'bucle-in A,bucle-out B,modo-bucles A,modo-saltos B,A1saltos,B2sampler,plato A', 'fijarEq-B-medios-1'],
      mfx: ['MIXTRACK PRO FX', 'play A,cue-apretar B,toca B,sync A,audifonos B,cargar B,A0null,A1-null,modo-bucles B,B2bucles,A1null,modo-sampler B,B7sampler,bucle-in A,bucle-reloop B,fx-tocar-eco master,plato A,lista -1', 'fijarCrossfader-1,fijarVolumen-A-1,fijarEq-B-agudos-1,fijarTempo-A-1'],
      mpla: ['MIXTRACK PLATINUM FX', 'play A,modo-bucles B,B0null,cargar B', 'fijarVolumen-B-1'],
      fiesta: ['PARTY MIX', 'play A,modo-bucles A,A3bucles,B1null', 'fijarEq-B-agudos-1,fijarTempo-A-0'],
    }), fam);
    // En la misma conexion, pasar de una familia a otra: el CUE apretado en una se suelta, lo que no trae no queda «sin sincronizar», el modo de pad se olvida
    // y la 400 vuelve a lo suyo. Soltar el CUE con SHIFT tambien lo suelta.
    {
      const oy = new Set(), ve = [], puerto = { name: 'DJControl Inpulse 200', state: 'connected', addEventListener: (t, f) => oy.add(f), removeEventListener: (t, f) => oy.delete(f), open: () => Promise.resolve() };
      let avisa; const acc = { inputs: new Map([['1', puerto]]), addEventListener: (t, f) => { avisa = f; }, removeEventListener() {} }, cx = crearConexionMidi({ motor: motorFalso([]), nav: { requestMIDIAccess: () => Promise.resolve(acc) }, ahora: () => 0, alPad: (l, i, b, m) => ve.push(`${l}${i}${m}`), alTransporte: (l, a) => ve.push(`${a} ${l}`), alBoton: (a, l) => ve.push(`${a} ${l}`) });
      const manda = (...bs) => { for (const b of bs) for (const f of [...oy]) f({ data: Uint8Array.from(b), timeStamp: 0 }); }, pasa = (name) => { puerto.state = 'disconnected'; avisa(); puerto.name = name; puerto.state = 'connected'; avisa(); };
      await cx.conectar(); manda([0x91, 6, 127], [0x94, 6, 0], [0x92, 6, 127]); const sinI = ['medios', 'trim'].map((f) => cx.sinSincronizar('A', f)).join();
      pasa('Party Mix'); const sinP = ['medios', 'filtro', 'trim'].map((f) => cx.sinSincronizar('A', f)).join(); manda([0x94, 11, 127], [0x94, 20, 127]); pasa('Party Mix'); manda([0x94, 20, 127]);
      pasa('DDJ-400'); manda([0x90, 0, 127], [0x90, 11, 127], [0x97, 2, 127]); const sin4 = cx.sinSincronizar('A', 'medios'); cx.cerrar();
      ok('midi_cambiar_de_familia_no_deja_nada_pegado', ve.join() === 'cue-apretar A,cue-soltar A,cue-apretar B,cue-soltar B,modo-bucles A,A0bucles,A0null,play A,A2hotcue' && sinI === 'false,true' && sinP === 'false,false,true' && sin4, { ve, sinI, sinP, sin4 });
    }
    { const uno = (n) => MODELOS.find((m) => m.busca === n).propio; ok('midi_plato_de_otras_familias', Math.abs(gradosJog(1, uno('INPULSE 200')) - 360 / 248) < 1e-9 && Math.abs(gradosJog(127, uno('MIXTRACK PRO FX')) + 360 / 1024) < 1e-9 && gradosJog(0, uno('PARTY MIX')) === 0 && gradosJog(64) === 0); }
    ok('midi_modelos_dicen_de_donde_salen', MODELOS.filter((m) => m.fuente === 'aparato').map((m) => m.busca).join() === 'DDJ-400' && MODELOS.every((m) => ['aparato', 'documentacion'].includes(m.fuente)) && modeloDe(null) === null && modeloDe('ddj-rev1')?.busca === 'DDJ-REV1');
    ok('midi_botones_y_browse_se_despachan_una_vez', visto.join() === 'bucle-in A,bucle-reloop B,cargar A,cargar B,audifonos A,audifonos B,1,1,-2' && otros.length === 0, { visto, otros });
  }
  // ── DJ-TREN-3, bloque 2: los bucles. La posicion REAL de una fuente = su arranque mas la integral de su velocidad, dando la vuelta
  // en loopStart y loopEnd como el navegador (que, si se arranca mas alla de la salida, empieza EN la salida: no da vueltas de mas).
  const { envolver, envolverMuestra, gira, BUCLE_MIN_S } = await desde('music-client/src/djrev/motor/bucle.js');
  const vuelta = (f, x) => (f.loop && x >= f.loopEnd ? f.loopStart + ((x - f.loopStart) % (f.loopEnd - f.loopStart)) : x);
  const realDe = (f, hasta) => { const i = f.inicio.cuando || f.desdeT || 0; return vuelta(f, (f.loop ? Math.min(f.inicio.offset, f.loopEnd) : f.inicio.offset) + f.playbackRate.integrar(i, i, hasta).avance); };
  {
    const b = { a: 2, b: 5, activo: true };
    ok('bucle_cuenta', gira(b) && !gira({ ...b, activo: false }) && !gira({ a: 2, b: null, activo: true }) && !gira(null) && envolver(1, b) === 1 && envolver(4.5, b) === 4.5 && envolver(5, b) === 2 && envolver(12.5, b) === 3.5 && envolver(9, { ...b, activo: false }) === 9
      && envolverMuestra(5 - 1e-7, b, 44100) === 2 && Number.isInteger(Math.round(envolverMuestra(7.123456, b, 44100) * 44100 * 1e6) / 1e6) && envolver(3, null) === 3);
  }
  {
    const r = await conMotor(async (m, dk, c) => {
      const o = {}, log = [], ir = (t) => { c.currentTime = t; }, activa = () => c.fuentes.at(-1);
      const mirar = (t) => { ir(t); log.push([t, dk.posicion(), realDe(activa(), t)]); };
      o.vacias = [dk.marcarSalida(), dk.alternarBucle(), dk.bucle()];
      dk.play(); activa().desdeT = 5;
      ir(8); o.in = [dk.marcarEntrada(), dk.bucle()]; ir(8.02); o.corto = dk.marcarSalida(); mirar(8.5);
      ir(10); const vieja = activa(); o.out = dk.marcarSalida(); o.b1 = dk.bucle(); const f = activa();
      o.relevo = [vieja !== f, vieja.parada === f.inicio.cuando, vieja.loop, f.loop, f.loopStart, f.loopEnd, f.inicio.offset - (f.inicio.cuando - 10)];
      for (const t of [10.1, 11.9, 12.5, 30.3]) mirar(t);
      m.fijarTempo('A', 1); mirar(30.6); mirar(33); dk.empujar(-0.1); mirar(33.5);
      await new Promise((r2) => setTimeout(r2, 460)); mirar(33.6); mirar(40); o.sigue = activa().loop;
      const previa = dk.posicion(); o.sale = dk.alternarBucle(); const pos = dk.posicion(); o.continua = pos - previa; o.b2 = dk.bucle(); mirar(40.1); mirar(45); o.linea = [activa().loop, dk.posicion() - pos];
      o.vuelve = dk.alternarBucle(); activa().desdeT = 45; o.enA = dk.posicion(); mirar(45.5); mirar(47);
      dk.seek(4); activa().desdeT = 47; o.adentro = gira(dk.bucle()); mirar(48.5);
      dk.seek(60); activa().desdeT = 48.5; o.afuera = dk.bucle(); mirar(50);
      o.reentra = dk.alternarBucle(); activa().desdeT = 50; mirar(50.7);
      ir(51); dk.pausa(); const p0 = dk.posicion(); dk.play(); activa().desdeT = 51; mirar(54); o.pausa = [p0, gira(dk.bucle())];
      ir(54.5); o.acorta = dk.marcarSalida(); o.b3 = dk.bucle(); mirar(54.7); mirar(56);
      ir(56.5); o.inNuevo = dk.marcarEntrada(); o.b4 = dk.bucle(); mirar(56.7); mirar(60);
      dk.cargarBuffer({ duration: 100, length: 4410000, numberOfChannels: 2, sampleRate: 44100 }); o.otra = dk.bucle();
      // En pausa: OUT cierra y vuelve a IN; RELOOP no lo hace sonar.
      dk.seek(20); dk.marcarEntrada(); dk.seek(24); o.p1 = [dk.marcarSalida(), dk.posicion(), dk.estado().sonando]; dk.seek(30); o.p2 = [gira(dk.bucle()), dk.alternarBucle(), dk.posicion(), dk.estado().sonando];
      dk.descargar(); o.descargado = dk.bucle();
      return { o, log };
    });
    const o = r.o ?? {}, s = JSON.stringify, B1 = { a: 3, b: 5, activo: true };
    ok('bucle_in_out_reloop_reglas', !r.lanzo && s(o.vacias) === '[false,false,null]' && s(o.in) === s([true, { a: 3, b: null, activo: false }]) && o.corto === false && BUCLE_MIN_S === 0.05 && o.out && s(o.b1) === s(B1) && o.sale && s(o.b2) === s({ ...B1, activo: false })
      && o.vuelve && casi(o.enA, 3, 1e-9) && o.adentro && s(o.afuera) === s({ ...B1, activo: false }) && o.reentra && o.pausa[1] && o.acorta && o.b3.a === 3 && o.b3.b < 5 && o.b3.b > 3 && o.b3.activo && o.inNuevo && o.b4.b === null && !o.b4.activo && o.otra === null
      && s(o.p1) === '[true,20,false]' && s(o.p2) === '[false,true,20,false]' && o.descargado === null, o);
    ok('bucle_entra_y_sale_con_un_relevo_en_muestra_entera', !r.lanzo && o.relevo[0] && o.relevo[1] && o.relevo[2] === undefined && o.relevo[3] === true && o.relevo[4] === 3 && o.relevo[5] === 5 && casi(o.relevo[6], 3, 3e-5) && o.sigue === true && o.linea[0] === undefined && casi(o.linea[1], 5 * 1.1, 1e-3) && casi(o.continua, 0, 3e-5), o);
    ok('bucle_la_posicion_es_la_que_suena', !r.lanzo && r.log.length === 22 && r.log.every(([, p, f]) => casi(p, f, 1e-3)) && r.log.filter(([t]) => (t >= 10 && t < 30.5) || t >= 33.6).every(([, p, f]) => casi(p, f, 5e-5)), r.log ?? r);
  }
  {
    // Un punto que no cae en una muestra entera: volver a el no apaga el bucle, y OUT en pausa siempre vuelve a IN. El jog en pausa
    // da la vuelta para los dos lados y el bucle sigue.
    const { crearJog: cj } = await desde('music-client/src/djrev/jog.js');
    const r = await conMotor(async (m, dk) => {
      const mal = [], s = 1 / 44100;
      for (const k of [0.1, 0.4, 0.49, 0.51, 0.6, 0.9]) {
        const a = 20 + k * s, b = 24 + k * s;
        dk.seek(a); dk.marcarEntrada(); dk.seek(b); dk.marcarSalida();
        if (dk.posicion() !== dk.bucle().a) mal.push(['out', k, dk.posicion()]);
        dk.seek(a); if (!gira(dk.bucle())) mal.push(['volver', k]);
      }
      const j = cj(dk, { rpm: 100 / 3 }), g = [];   // 100 grados = 0,5 s
      dk.seek(20); dk.marcarEntrada(); dk.seek(24); dk.marcarSalida();
      j.girar(-100, 0); g.push(dk.posicion()); j.girar(200, 0); g.push(dk.posicion()); j.girar(-1000, 0); g.push(dk.posicion()); g.push(gira(dk.bucle()));
      dk.alternarBucle(); j.girar(-600, 0); g.push(dk.posicion());
      return { mal, g };
    });
    ok('bucle_redondeo_y_jog_en_pausa_dan_la_vuelta', !r.lanzo && r.mal.length === 0 && casi(r.g[0], 23.5, 3e-5) && casi(r.g[1], 20.5, 3e-5) && casi(r.g[2], 23.5, 3e-5) && r.g[3] === true && casi(r.g[4], 20.5, 3e-5), r);
  }
  {
    // Los audifonos adentro del bucle: con y sin desfase, con tempo, empujon, al salir y al volver. Se compara con lo que el master
    // toco hace `desfase`, contado con la vuelta.
    const r = await conMotor(async (m, dk, c) => {
      await m.fijarSalidaCue('salida-1', 'Audifonos', { abrir: true }); m.fijarCue('A', true);
      const cc = ACJog.lista[1], K = 45, ir = (t) => { c.currentTime = t; cc.currentTime = t + K; }, out = {};
      const atras = (p, d) => { const b = dk.bucle(); const q = p - d; return b?.activo && q < b.a ? q + (b.b - b.a) : q; };
      const dif = (d = 0) => realDe(cc.fuentes.at(-1), cc.currentTime) - atras(dk.posicion(), d);
      dk.play(); ir(8); dk.marcarEntrada(); ir(10); dk.marcarSalida(); const fc = cc.fuentes.at(-1);
      out.lazo = [fc.loop, fc.loopStart, fc.loopEnd];
      ir(10.5); out.entra = dif(); ir(13.7); out.vuelta = dif();
      m.fijarDesfaseCue(150); ir(16.4); out.desfase = dif(0.15); ir(20.05); out.desfase2 = dif(0.15);
      m.fijarTempo('A', 0.9); ir(21); dk.empujar(0.1); await new Promise((r2) => setTimeout(r2, 460)); ir(23.3); out.tempo = dif(0.15 * m.tempo('A').tasa); ir(29); out.tempo2 = dif(0.15 * m.tempo('A').tasa);
      dk.alternarBucle(); ir(31); out.sale = dif(0.15 * m.tempo('A').tasa); out.suelto = cc.fuentes.at(-1).loop === undefined;
      dk.alternarBucle(); ir(34); out.vuelve = dif(0.15 * m.tempo('A').tasa);
      m.fijarCue('A', false); ir(35); m.fijarCue('A', true); ir(36); out.prendido = dif(0.15 * m.tempo('A').tasa);
      return out;
    });
    const { lazo, suelto, ...difs } = r;
    ok('bucle_los_audifonos_dan_la_misma_vuelta', !r.lanzo && JSON.stringify(lazo) === '[true,3,5]' && suelto && Object.keys(difs).length === 9 && Object.values(difs).every((x) => casi(x, 0, 6e-5)), r);
  }
  {
    const { dibujarOnda, SEGUNDOS_VISTA, COLOR_BUCLE } = await desde('music-client/src/djrev/onda.js');
    const pinta = (bucle, picos = null) => { const rs = []; const g = { clearRect() {}, beginPath() {}, fill() {}, rect() {}, globalAlpha: 1, fillRect(...a) { rs.push([g.fillStyle, g.globalAlpha, ...a]); } }; dibujarOnda(g, { picos, pos: 10, ancho: 800, alto: 40, color: '#123456', bucle }); return { rs, alfa: g.globalAlpha }; };
    const px = 800 / SEGUNDOS_VISTA, on = pinta({ a: 9, b: 11, activo: true }), off = pinta({ a: 9, b: 11, activo: false }), solo = pinta({ a: 9, b: null, activo: false }), lejos = pinta({ a: 30, b: 40, activo: true }), nada = pinta(null), largo = pinta({ a: 0, b: 60, activo: true });
    ok('onda_la_zona_del_bucle', on.rs.length === 3 && on.rs[0][0] === COLOR_BUCLE && Math.abs(on.rs[0][2] - (400 - px)) < 1e-6 && Math.abs(on.rs[0][4] - 2 * px) < 1e-6 && on.rs[0][5] === 40 && on.rs[0][1] > off.rs[0][1] && on.alfa === 1 && solo.rs.length === 1 && lejos.rs.length === 0 && nada.rs.length === 0
      && largo.rs.length === 1 && largo.rs[0][2] === 0 && largo.rs[0][4] === 800, { on: on.rs, solo: solo.rs, largo: largo.rs });
  }
  {
    const { readFileSync } = await import('node:fs');
    const malos = ['motor/bucle.js', 'motor/medidor.js', 'jog.js', 'motor/empuje.js', 'motor/tempo.js', 'hotcues.js'].filter((f) => /\b(import|document|window|performance|Date|setTimeout|Math\.random)\b/.test(readFileSync(join(ROOT, 'music-client/src/djrev', f), 'utf8').split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n')));
    ok('jog_y_empuje_puros', malos.length === 0, { malos });
  }
}

// -- DJ-TREN-1, bloque 4: la onda (onda.js). Los picos, de un AudioBuffer falso, y el dibujo, en un contexto 2D que anota.
{
  const { calcularPicos, dibujarOnda, PICOS_POR_S, SEGUNDOS_VISTA } = await desde('music-client/src/djrev/onda.js');
  const buffer = (canales, sampleRate = 44100) => ({ numberOfChannels: canales.length, length: canales[0].length, sampleRate, getChannelData: (c) => canales[c] });
  {
    const n = 44100 * 2, L = new Float32Array(n), D = new Float32Array(n);
    L[Math.floor(44100 * 0.5) + 3] = 0.5; D[Math.floor(44100 * 1.5) + 3] = -1; D[n - 1] = 1.7;
    const p = await calcularPicos(buffer([L, D]));
    const conAlgo = [...p].map((v, i) => [i, v]).filter(([, v]) => v > 0);
    ok('onda_picos_maximo_absoluto_de_todos_los_canales', p.length === 2 * PICOS_POR_S && JSON.stringify(conAlgo) === JSON.stringify([[0.5 * PICOS_POR_S, 128], [1.5 * PICOS_POR_S, 255], [2 * PICOS_POR_S - 1, 255]]), { largo: p.length, conAlgo });
  }
  {
    // Cede el hilo: con un reloj que avanza 2 ms por mirada, ninguna parte pasa de unas pocas miradas; y otra pista lo corta.
    const b = buffer([new Float32Array(44100 * 60)]);
    let t = 0, cedidas = 0, vivas = 0;
    const p = await calcularPicos(b, { ahora: () => (t += 2), ceder: async () => { cedidas++; } });
    const cortado = await calcularPicos(b, { ahora: () => (t += 2), ceder: async () => {}, vigente: () => ++vivas < 3 });
    ok('onda_picos_por_partes_y_se_cortan', p?.length === 60 * PICOS_POR_S && cedidas >= 10 && cortado === null && vivas === 3, { cedidas, vivas, largo: p?.length });
  }
  {
    const pintar = (pos, picos) => {
      const rs = [];
      const g = { clearRect() { rs.length = 0; }, beginPath() {}, fill() {}, fillRect: (x, y, w, h) => rs.push([x, y, h]), set fillStyle(c) { g.color = c; } };
      dibujarOnda(g, { picos, pos, ancho: 800, alto: 40, color: '#123456' });
      return { rs, color: g.color };
    };
    const picos = new Uint8Array(100 * PICOS_POR_S); picos[50 * PICOS_POR_S] = 255;
    const golpe = (pos) => pintar(pos, picos).rs.filter((r) => r[2] > 30).map((r) => r[0]);
    const enCentro = golpe(50), antes = golpe(49), px1s = 800 / SEGUNDOS_VISTA;
    const ini = pintar(0, picos), fin = pintar(100, picos), nada = pintar(5, null);
    ok('onda_dibujo_la_posicion_va_al_centro', enCentro.length >= 1 && enCentro.every((x) => Math.abs(x - 400) <= 1.5) && antes.length >= 1 && antes.every((x) => Math.abs(x - 400 - px1s) <= 1.5)
      && ini.rs.length > 0 && ini.rs.every((r) => r[0] >= 398) && fin.rs.length > 0 && fin.rs.every((r) => r[0] <= 401) && nada.rs.length === 0 && ini.color === '#123456', { enCentro, antes, ini: ini.rs.length, fin: fin.rs.length });
  }
}

// -- Rebanada 6, 6a: el BPM y la rejilla (motor/ritmo.js), con golpes sinteticos: se sabe el tempo y donde cae cada uno.
{
  const { analizarRitmo, BPM_MIN, BPM_MAX } = await desde('music-client/src/djrev/motor/ritmo.js');
  const pista = (seg, llenar, sampleRate = 44100, canales = 1) => {
    const n = Math.round(sampleRate * seg), datos = new Float32Array(n);
    llenar(datos, sampleRate);
    return { numberOfChannels: canales, length: n, sampleRate, duration: n / sampleRate, getChannelData: () => datos };
  };
  const golpe = (d, sr, s, barrido = 900) => {
    const a = Math.round(s * sr), n = Math.min(sr * 0.05, d.length - a);
    for (let i = 0; i < n; i++) d[a + i] += 0.8 * Math.exp(-i / (sr * 0.01)) * Math.sin((2 * Math.PI * (60 + barrido * Math.exp(-i / (sr * 0.004))) * i) / sr);
  };
  const golpes = (bpm, primero, barrido) => (d, sr) => { for (let s = primero; s < d.length / sr; s += 60 / bpm) golpe(d, sr, s, barrido); };
  const rapido = { ceder: async () => {} };
  const errorMs = (r, bpm, primero) => { const p = 60 / bpm, e = r.primero - primero; return Math.abs(e - Math.round(e / p) * p) * 1000; };
  {
    const casos = [];
    for (const [sr, bpm, primero, canales] of [[44100, 124, 0.3, 1], [48000, 97.3, 0.25, 2], [44100, 140.55, 0.02, 1], [44100, 174, 0.2, 1]]) {
      const r = await analizarRitmo(pista(45, golpes(bpm, primero), sr, canales), rapido);
      casos.push({ sr, bpm, da: r.bpm, firme: r.firme, primero: r.primero, ms: errorMs(r, bpm, primero) });
    }
    ok('ritmo_bpm_y_primer_tiempo', casos.every((c) => c.firme && Math.abs(c.da - c.bpm) <= 0.02 && c.ms <= 2 && c.primero >= 0 && c.primero < 60 / c.bpm), { casos });
  }
  {
    // Contratiempo mas fuerte y agudo (un platillo): la rejilla va con el bombo.
    const r = await analizarRitmo(pista(45, (d, sr) => {
      golpes(120, 0.1, 50)(d, sr);
      let x = 1;
      for (let s = 0.35; s < 44; s += 0.5) for (let i = 0, a = Math.round(s * sr), antes = 0; i < 1500; i++) { x = (x * 16807) % 2147483647; const v = x / 1073741824 - 1; d[a + i] += 4 * Math.exp(-i / 400) * (v - antes); antes = v; }
    }), rapido);
    ok('ritmo_la_rejilla_va_con_el_bombo', r.firme && Math.abs(r.bpm - 120) <= 0.05 && errorMs(r, 120, 0.1) <= 10, { ...r, ms: errorMs(r, 120, 0.1) });
  }
  {
    // Lo que no tiene un tempo parejo NO es firme: acelera, a la mitad se corre medio tiempo, ruido, silencio y demasiado corta.
    const acelera = await analizarRitmo(pista(60, (d, sr) => { let s = 0.1; while (s < 59) { golpe(d, sr, s); s += 60 / (110 + s / 3); } }), rapido);
    const salto = await analizarRitmo(pista(80, (d, sr) => { for (let s = 0.1; s < 40; s += 0.5) golpe(d, sr, s); for (let s = 40.35; s < 79; s += 0.5) golpe(d, sr, s); }), rapido);
    let x = 7;
    const ruido = await analizarRitmo(pista(45, (d) => { for (let i = 0; i < d.length; i++) { x = (x * 16807) % 2147483647; d[i] = x / 2147483647 - 0.5; } }), rapido);
    const silencio = await analizarRitmo(pista(20, () => {}), rapido), corta = await analizarRitmo(pista(5, golpes(120, 0)), rapido);
    ok('ritmo_sin_tempo_parejo_no_es_firme', !acelera.firme && !salto.firme && !ruido.firme && !silencio.firme && silencio.bpm === null && !corta.firme && corta.bpm === null
      && [acelera, salto, ruido].every((r) => r.bpm >= BPM_MIN - 2 && r.bpm <= BPM_MAX + 2 && Number.isFinite(r.primero)), { acelera, salto, ruido, silencio, corta });
  }
  {
    // Lo que casi pasa: dos tercios en su lugar y el resto a contratiempo o sin golpes, y pistas cortas que aceleran o pierden el pulso.
    const tramos = (seg, ...ts) => pista(seg, (d, sr) => { for (const [de, a, cada] of ts) for (let s = de; s < a; s += cada) golpe(d, sr, s); });
    const casos = {
      contratiempo: await analizarRitmo(tramos(120, [0.1, 78, 0.5], [78.35, 119, 0.5]), rapido),
      sinGolpes: await analizarRitmo(tramos(120, [0.1, 60, 0.5]), rapido),
      ondula: await analizarRitmo(pista(120, (d, sr) => { for (let s = 0.2; s < 119; s += 0.5) golpe(d, sr, s + (s % 40 < 20 ? 0.045 : -0.045)); }), rapido),   // 45 ms antes o despues, como una banda
      cortaAcelera: await analizarRitmo(pista(15, (d, sr) => { let s = 0.1; while (s < 14.8) { golpe(d, sr, s); s += 60 / (110 + 2 * s); } }), rapido),
      cortaPierde: await analizarRitmo(tramos(39, [0.1, 20, 0.5], [20.35, 38, 0.43]), rapido),
    };
    const cortaBien = await analizarRitmo(tramos(15, [0.1, 14.8, 0.5]), rapido);
    ok('ritmo_lo_que_casi_pasa_no_es_firme', Object.values(casos).every((r) => !r.firme) && cortaBien.firme && Math.abs(cortaBien.bpm - 120) <= 0.05, { ...casos, cortaBien });
  }
  {
    // Un golpe mas fuerte justo afuera de donde se busca el pico (una semicorchea antes del bombo): la fase no sale disparada.
    const casos = [];
    for (const antes of [0.17, 0.19, 0.21, 0.25]) {
      const p = 60 / 124;
      const r = await analizarRitmo(pista(30, (d, sr) => {
        for (let k = 0; 0.3 + k * p < 29; k++) { golpe(d, sr, 0.3 + k * p, 0); const a = Math.round((0.3 + (k - antes) * p) * sr); for (let i = 0; i < 900; i++) d[a + i] += 0.5 * Math.exp(-i / 300) * Math.sin(i * 0.9); }
      }), rapido);
      casos.push({ antes, primero: r.primero, ms: errorMs(r, 124, 0.3), limite: (antes + 0.05) * p * 1000 });
    }
    ok('ritmo_la_fase_no_se_dispara', casos.every((c) => c.ms <= c.limite), { casos });
  }
  {
    // Cede el hilo por partes, y otra pista lo corta (null, sin terminar).
    const b = pista(30, golpes(120, 0.1));
    let t = 0, cedidas = 0, vivas = 0;
    const r = await analizarRitmo(b, { ahora: () => (t += 2), ceder: async () => { cedidas++; } });
    const cortado = await analizarRitmo(b, { ahora: () => (t += 2), ceder: async () => {}, vigente: () => ++vivas < 3 });
    const { readFileSync } = await import('node:fs');
    const fuente = readFileSync(join(ROOT, 'music-client/src/djrev/motor/ritmo.js'), 'utf8').replace(/\/\/.*$/gm, '');
    ok('ritmo_por_partes_se_corta_y_es_puro', r?.firme === true && cedidas >= 50 && cortado === null && vivas === 3 && !/\b(import|document|window|Date|Math\.random)\b/.test(fuente), { cedidas, vivas });
  }
}

// -- Rebanada 6, 6c: SYNC (sincro.js), su salto exacto en el motor y la toma suave del fader de tempo.
{
  const S = await desde('music-client/src/djrev/sincro.js'), { posTempo, tasaTempo, RANGOS_TEMPO } = await desde('music-client/src/djrev/motor/tempo.js');
  const rj = (bpm, uno = 0.25, firme = true) => ({ bpm, uno, firme }), dk = (bpm, tasa = 1, extra) => ({ cargado: true, rejilla: rj(bpm), tasa, ...extra });
  {
    const vuelta = RANGOS_TEMPO.flatMap((r) => [-1, -0.7, -0.001, 0, 0.002, 0.5, 1].map((x) => { const t = 1 + (x * r) / 100; return Math.abs(tasaTempo(posTempo(t, r), r) - t); }));
    ok('tempo_la_posicion_de_una_velocidad', vuelta.every((e) => e < 1e-12) && posTempo(1.0601, 6) === null && posTempo(0.93, 6) === null && posTempo(1.00001, 10) === 0.5 && posTempo(NaN, 10) === null, { vuelta });
  }
  {
    const bpm = (p, mia) => Math.round(tasaTempo(p.pos, p.rango) * mia * 1e6) / 1e6;
    const p = [[dk(121.3), dk(122.9)], [dk(70), dk(140)], [dk(140), dk(70, 1.05)], [dk(100), dk(114)], [dk(120), dk(120)], [dk(100), dk(130)]].map(([mia, otra]) => S.planSync({ mia, otra, rango: 10 }));
    const e = [[dk(120, 1, { cargado: false }), dk(120)], [dk(120), dk(120, 1, { cargado: false })], [dk(120, 1, { rejilla: null }), dk(120)], [dk(120), dk(120, 1, { rejilla: rj(120, 0, false) })], [dk(120, 1, { rejilla: { bpm: null, uno: null, firme: false } }), dk(120)]].map(([mia, otra]) => S.planSync({ mia, otra, rango: 10 }));
    ok('sincro_el_plan', bpm(p[0], 121.3) === 122.9 && p[0].k === 1 && p[1].k === 0.5 && bpm(p[1], 70) === 70 && p[2].k === 2 && bpm(p[2], 140) === 147 && p[3].rango === 16 && bpm(p[3], 100) === 114 && p[4].pos === 0.5 && p[4].rango === 10 && p[5].error === 'lejos'
      && e.map((x) => `${x.error} ${x.cual}`).join() === 'vacio mia,vacio otra,calculando mia,sinRejilla otra,sinRejilla mia' && /Falta el deck A/.test(S.textoSync(e[1], 'B')) && /deck B/.test(S.textoSync(e[2], 'B')) && /demasiado lejos/.test(S.textoSync(p[5], 'A')), { p, e });
  }
  {
    // Desde muchos lugares: el golpe de este deck cae con uno del otro y no se corre mas de medio golpe (al comienzo de la pista, uno).
    const peor = { fase: 0, salto: 0 }; let bajoCero = 0;
    for (const [m, o, k] of [[121.3, 122.9, 1], [70, 140, 0.5], [140, 70, 2]]) for (let i = 0; i < 300; i++) {
      const mia = rj(m, 0.4), otra = rj(o, 7.13), pos = i < 20 ? i * 0.01 : 3 + i * 0.317, posOtra = 11 + i * 0.193, s = S.posSync({ mia, otra, k, pos, posOtra });
      const tm = ((s - 0.4) * m) / 60, to = ((posOtra - 7.13) * o) / 60, d = k === 2 ? tm - 2 * to : tm / k - to;   // en golpes del otro (con k 2, en los de este)
      peor.fase = Math.max(peor.fase, Math.abs(d - Math.round(d)));
      if (s < 0) bajoCero++;
      if (i >= 20) peor.salto = Math.max(peor.salto, (Math.abs(s - pos) * m) / 60 / Math.min(1, k));
    }
    // Con un bucle de 2,5 golpes girando: siempre adentro y con el golpe puesto. Uno de un cuarto de golpe, donde se pueda.
    const bucle = { a: 10, b: 11.25, activo: true }, r120 = rj(120, 0), adentro = Array.from({ length: 200 }, (_, i) => { const posOtra = 20 + i * 0.0137, s = S.posSync({ mia: r120, otra: r120, k: 1, pos: 10 + (i % 25) * 0.05, posOtra, bucle }), f = (s - posOtra) * 2; return s >= 10 && s < 11.25 && Math.abs(f - Math.round(f)) < 1e-9; });
    const corto = S.posSync({ mia: r120, otra: r120, k: 1, pos: 10.05, posOtra: 20.3, bucle: { a: 10, b: 10.125, activo: true } }), libre = S.posSync({ mia: r120, otra: r120, k: 1, pos: 11.2, posOtra: 20.4, bucle: { ...bucle, activo: false } });
    ok('sincro_los_golpes_juntos_a_lo_sumo_medio', peor.fase < 1e-9 && peor.salto <= 0.5 + 1e-9 && bajoCero === 0 && adentro.every(Boolean) && Number.isFinite(corto) && Math.abs(libre - 11.4) < 1e-9, { peor, bajoCero, corto, libre });
  }
}
// -- Rebanada 7, 7a: bucles y saltos en tiempos (tiempos.js) y en el deck.
{
  const T = await desde('music-client/src/djrev/tiempos.js'), rejilla = { bpm: 120, uno: 0.25, firme: true };
  {
    const de = (pos, n, extra) => T.bucleDe({ rejilla, pos, n, duracion: 100, ...extra }), r = [de(10.2, 4), de(10.3, 4), de(10.3, 0.25), de(0, 1, { rejilla: { ...rejilla, uno: 0.3 } }), de(11, 8, { bucle: { a: 10.25, b: 12.25, activo: true } }), de(20.1, 1, { bucle: { a: 10.25, b: 12.25, activo: false } })];
    const e = [de(99, 4), de(1, 4, { rejilla: null }), de(1, 4, { rejilla: { ...rejilla, firme: false } }), T.saltoDe({ rejilla: null, n: 1 }), T.saltoDe({ rejilla: { ...rejilla, firme: false }, n: 1 })].map((x) => x.error).join();
    ok('tiempos_donde_va_el_bucle', r.map((x) => [x.a, x.b].map((v) => Math.round(v * 1e6) / 1e6).join('-')).join() === '10.25-12.25,10.25-12.25,10.25-10.375,0.3-0.8,10.25-14.25,20.25-20.75' && e === 'final,calculando,sinRejilla,calculando,sinRejilla'
      && T.saltoDe({ rejilla, n: -4 }).ds === -2 && T.BUCLES_T.map((n) => T.cualGira({ rejilla, bucle: { a: 10, b: 10 + n / 2, activo: true } })).join() === '0,1,2,3,4,5,6,7' && T.cualGira({ rejilla, bucle: { a: 10, b: 11.6, activo: true } }) === -1 && T.cualGira({ rejilla, bucle: { a: 10, b: 12, activo: false } }) === -1
      && T.BUCLES_T.map(T.textoTiempos).join() === '1/4,1/2,1,2,4,8,16,32' && ['calculando', 'sinRejilla', 'final'].every((x) => T.textoErrorTiempos(x, 'A').length > 10), { r, e });
  }
}
// -- Rebanada 6, 6b: la rejilla y sus correcciones (rejilla.js) y las vistas de la onda (onda.js).
{
  const RJ = await desde('music-client/src/djrev/rejilla.js');
  const { analizarRitmo } = await desde('music-client/src/djrev/motor/ritmo.js');
  const r = RJ.deAnalisis({ bpm: 120, primero: 0.25, firme: true, fuerza: 1, deriva: 0 }), floja = RJ.deAnalisis({ bpm: 120, primero: 0.25, firme: false });
  const cerca = (a, b, tol = 1e-9) => typeof a === 'number' && Math.abs(a - b) <= tol;
  {
    const uno = RJ.unoAqui(r, 10.3), libre = RJ.unoAqui(floja, 10.3);
    const casos = { doble: RJ.porDos(r)?.bpm, mitad: RJ.entreDos(r)?.bpm, tope: RJ.porDos({ ...r, bpm: 130 }), piso: RJ.entreDos({ ...r, bpm: 70 }), corre: RJ.correr(r, -0.01)?.uno, flojaNoCorre: RJ.correr(floja, 0.01), uno: uno.uno, libre: [libre.uno, libre.firme], nada: RJ.unoAqui(RJ.SIN_REJILLA, 3) };
    ok('rejilla_las_correcciones', casos.doble === 240 && casos.mitad === 60 && casos.tope === null && casos.piso === null && cerca(casos.corre, 0.24) && casos.flojaNoCorre === null && cerca(casos.uno, 10.25) && casos.libre[0] === 10.3 && casos.libre[1] === true
      && casos.nada === null && r.uno === 0.25 && RJ.deAnalisis(null) === RJ.SIN_REJILLA && RJ.deAnalisis({ bpm: null, primero: null, firme: false }) === RJ.SIN_REJILLA, casos);
  }
  {
    const ruido = [0.012, -0.015, 0.01, -0.008, 0.014, -0.012, 0.006, -0.009], t = RJ.deToques(ruido.map((e, i) => 30 + i * 0.5 + e));
    const malos = [[1, 1.5, 2], [1, 1.5, 1.4, 2], [1, 1, 1, 1], [1, 9, 17, 25], [1, NaN, 2, 3], [0, 0.5, 1, 1.5, 6, 6.5], [0, 0.5, 1, 2, 2.5, 3]].map((ps) => RJ.deToques(ps));
    ok('rejilla_tocar_el_ritmo', !!t && t.firme && cerca(t.bpm, 120, 0.6) && cerca(t.uno, 30, 0.012) && malos.every((x) => x === null), { t, malos });
  }
  {
    // Los toques afinados por el analisis: un tempo que el analisis solo no elegiria (la mitad) y toques 60 ms tarde.
    const n = 44100 * 60, d = new Float32Array(n);
    for (let g = 0; 0.25 + g * 0.5 < 60; g++) { const a = Math.round((0.25 + g * 0.5) * 44100); for (let i = 0; i < 4000 && a + i < n; i++) d[a + i] += Math.sin((2 * Math.PI * 60 * i) / 44100) * Math.exp(-i / 900); }
    const buffer = { numberOfChannels: 1, length: n, sampleRate: 44100, duration: 60, getChannelData: () => d };
    const de = async (bpm, tiempo) => { return RJ.afinar({ bpm, uno: tiempo, firme: true }, (cerca) => analizarRitmo(buffer, { cerca, ceder: async () => {} })); };
    const entero = await de(121.4, 10.31), mitad = await de(59.3, 10.31), ajeno = await de(97, 10.31);
    const flojo = await RJ.afinar({ bpm: 121, uno: 7, firme: true }, async ({ bpm }) => ({ bpm: bpm > 200 ? 240 : 120.5, primero: 0.1, firme: false, fuerza: bpm > 200 ? 0.2 : 0.06 }));
    ok('rejilla_el_analisis_afina_los_toques', entero.firme && cerca(entero.bpm, 120, 0.03) && cerca(entero.uno, 10.25, 0.015) && cerca(mitad.bpm, 60, 0.03) && cerca(mitad.uno, 10.25, 0.015) && ajeno.bpm === 97 && ajeno.uno === 10.31 && flojo.bpm === 120.5 && flojo.uno === 7 && flojo.firme && JSON.stringify(await RJ.afinar({ bpm: 41, uno: 7, firme: true }, async ({ bpm }) => (bpm > 60 ? { bpm: 79, primero: 0.1, firme: true, fuerza: 0.5 } : { bpm: 41, primero: 0, firme: false, fuerza: 0 }))) === '{"bpm":41,"uno":7,"firme":true}', { flojo, entero, mitad, ajeno });
  }
  {
    const m = new Map(), almacen = { leer: (k) => m.get(k) ?? null, escribir: (k, v) => { m.set(k, v); return true; }, borrar: (k) => m.delete(k) };
    const a = RJ.crearRejillas(almacen), corrida = RJ.correr(r, 0.01), guardo = a.guardar('id:7', corrida), vuelve = RJ.crearRejillas(almacen).de('id:7'), claves = [...m.keys()].join();
    const misma = a.de('id:7') === a.de('id:7'), borro = a.borrar('id:7'), otra = a.borrar('id:7');
    const rotos = ['', '{', '{"v":2,"bpm":120,"uno":0}', '{"v":1,"bpm":9,"uno":0}', '{"v":1,"bpm":120}', null].map((x) => RJ.leerRejilla(x));
    ok('rejilla_se_guarda_por_pista', guardo && claves === 'ritmo:id:7' && vuelve?.bpm === 120 && cerca(vuelve.uno, 0.26) && vuelve.firme && misma && borro && !otra && m.size === 0 && a.de('id:7') === null && !a.guardar('', r) && !a.guardar('id:7', RJ.SIN_REJILLA) && a.de(null) === null && rotos.every((x) => x === null), { claves, vuelve, rotos });
  }
  {
    const T = (o) => { const x = RJ.textosBpm({ cargado: true, r, ...o }); return x.numero + '|' + x.nota; };
    const t = [RJ.textosBpm({ cargado: false, r }).numero, T({}), T({ r: null }), T({ r: RJ.SIN_REJILLA }), T({ r: floja }), T({ tasa: 1.022, pct: '+2,2 %' }), T({ corregida: true })];
    ok('rejilla_textos', JSON.stringify(t) === JSON.stringify(['–', '120,0|BPM', '…|calculando', '?|sin ritmo', '≈120,0|sin rejilla', '122,6|120,0 · +2,2 %', '120,0|corregido']), { t });
  }
  const O = await desde('music-client/src/djrev/onda.js');
  {
    const n = 44100 * 6, d = new Float32Array(n);
    [60, 800, 8000].forEach((hz, b) => { for (let i = 0; i < 44100; i++) d[(2 * b) * 44100 + i] = 0.5 * Math.sin((2 * Math.PI * hz * i) / 44100); });
    const buffer = { numberOfChannels: 2, length: n, sampleRate: 44100, getChannelData: () => d };
    let t = 0, cedidas = 0, vivas = 0;
    const b = await O.calcularBandas(buffer, { ahora: () => (t += 2), ceder: async () => { cedidas++; } }), cortado = await O.calcularBandas(buffer, { ahora: () => (t += 2), ceder: async () => {}, vigente: () => ++vivas < 2 });
    const en = (x, s) => x[Math.round((s + 0.5) * O.PICOS_POR_S)], tabla = ['graves', 'medios', 'agudos'].map((k) => [0, 2, 4].map((s) => en(b[k], s)));
    ok('onda_bandas_cada_una_lo_suyo', b.graves.length === 6 * O.PICOS_POR_S && tabla.every((f, i) => f.every((v, j) => (i === j ? v > 200 : v < 40))) && cedidas >= 1 && cortado === null, { tabla, cedidas });
  }
  {
    // Cada vista dibuja; las rayas, solo con la rejilla firme: una por tiempo, la del 1 mas gruesa y en su lugar, sin pasar del final.
    const picos = new Uint8Array(100 * O.PICOS_POR_S).fill(128), bandas = { graves: picos, medios: picos, agudos: picos };
    const pinta = (vista, rejilla, extra = {}) => {
      const rs = [], colores = new Set(); let formas = 0;
      const g = { clearRect() {}, beginPath() {}, closePath() {}, lineTo() { formas++; }, rect() { formas++; }, roundRect() { formas++; }, moveTo() {}, arc() { formas++; }, fill() { colores.add(g.fillStyle); }, stroke() { colores.add(g.strokeStyle); }, createLinearGradient: () => ({ addColorStop() {} }), globalAlpha: 1, fillRect(...a) { if (a[3] === 40 && (g.fillStyle === '#0f0f0f' || g.fillStyle === '#f0f0f0' || g.fillStyle === '#a78bfa')) rs.push([g.fillStyle, ...a]); else { formas++; colores.add(g.fillStyle); } } };
      O.dibujarOnda(g, { picos, bandas, pos: 50, ancho: 800, alto: 40, color: '#123456', vista, rejilla, duracion: 100, ...extra });
      return { rs: rs.filter((x) => x[0] !== '#0f0f0f'), formas, colores: [...colores].filter((x) => typeof x === 'string').join(), alfa: g.globalAlpha };
    };
    const vistas = O.VISTAS.map((v) => pinta(v.id, null)), con = pinta('solida', { bpm: 120, uno: 50.5, firme: true }), sin = pinta('solida', { bpm: 120, uno: 50.5, firme: false }), fin = pinta('barras', { bpm: 120, uno: 0, firme: true }, { pos: 100 });
    const unos = con.rs.filter((x) => x[3] === 2).map((x) => x[1] + 1), px = 800 / O.SEGUNDOS_VISTA;
    ok('onda_vistas_y_rayas', vistas.length === 10 && vistas.every((v) => v.formas > 50 && v.rs.length === 0 && v.alfa === 1) && vistas[2].colores === Object.values(O.COLORES_BANDAS).join() && pinta('frecuencias', null, { bandas: null }).colores === '#123456'
      && con.rs.length === 17 && JSON.stringify(unos.map((x) => Math.round(x))) === JSON.stringify([-3.5, -1.5, 0.5, 2.5].map((s) => Math.round(400 + s * px))) && con.rs.every((x) => x[4] === 40) && con.alfa === 1 && sin.rs.length === 0 && fin.rs.length > 0 && fin.rs.every((x) => x[1] <= 401)
      && O.leerVista('nada') === 'solida' && O.leerVista('montana') === 'montana' && O.VISTAS.filter((v) => O.usaBandas(v.id)).map((v) => v.id).join() === 'frecuencias,carriles' && vistas[9].colores === [...Object.values(O.COLORES_BANDAS)].reverse().join() && vistas[8].colores.startsWith('hsl('), { formas: vistas.map((v) => v.formas), unos, rayas: con.rs.length, fin: fin.rs.length });
  }
}

const fails = Object.entries(R).filter(([, v]) => (typeof v === 'object' ? !v.ok : !v));
console.log(JSON.stringify(R, null, 1));
console.log(`\ndj-unit: ${Object.keys(R).length - fails.length}/${Object.keys(R).length}`);
process.exit(fails.length ? 1 : 0);
