// MODO DJ · el SAMPLER (rebanada 7, 7d): 8 sonidos sueltos que se disparan con los pads y se suman a la mezcla (bus: los oye el master, sus
// efectos y la grabacion; el crossfader y los audifonos, no). Los mismos 8 desde los dos decks. Sin React ni DOM.
//   · Cada disparo empieza el sonido de cero y calla el anterior del MISMO pad en CORTE_S.
//   · Los archivos los pone el usuario y se guardan en ESTE navegador (IndexedDB), enteros y sin decodificar: son de la
//     computadora, no de la cuenta ni del proveedor (por eso no van por su almacen, que es de textos cortos). Se decodifican en un
//     OfflineAudioContext: cargar un sonido no crea el contexto del motor ni necesita un gesto.
//   · Sin IndexedDB (ventana privada, bloqueado) sirven igual, pero solo hasta recargar: `poner` lo dice con guardado: false.

export const PADS_SAMPLER = 8;
export const TOPE_MB = 20;              // del archivo
export const TOPE_S = 60;               // de duracion: es un sampler, no un tercer deck
export const CORTE_S = 0.005;
export const LARGO_S = 10;              // desde aca, tocar el pad mientras suena lo PARA en vez de volver a empezar
const BASE = 'djrev-sampler', ALMACEN = 'sonidos';

// "Bocina de aire.wav" -> "Bocina de aire".
export function nombreSonido(archivo) {
  const n = String(archivo ?? '').replace(/\.[a-z0-9]{1,5}$/i, '').replace(/[_\s]+/g, ' ').trim();
  return n || 'Sonido';
}

// Los sonidos en el disco del navegador. Todo devuelve null / false si no se puede; nunca lanza. Si el navegador cerro la base, se reabre
// y se intenta una vez mas.
export function crearGuardado(idb) {
  let abierta = null;
  const abrir = () => (abierta ??= new Promise((si, no) => {
    const p = (idb ?? globalThis.indexedDB).open(BASE, 1), soltar = () => { abierta = null; };
    p.onupgradeneeded = () => p.result.createObjectStore(ALMACEN);
    p.onsuccess = () => { const db = p.result; db.onclose = soltar; db.onversionchange = () => { db.close(); soltar(); }; si(db); };
    p.onerror = () => no(p.error);
    p.onblocked = () => no(new Error('bloqueada'));
  }));
  const hacer = async (modo, fn) => {
    const db = await abrir();
    return new Promise((si, no) => {
      const t = db.transaction(ALMACEN, modo), r = fn(t.objectStore(ALMACEN));
      t.oncomplete = () => si(r.result);
      t.onerror = t.onabort = () => no(t.error);
    });
  };
  const seguro = async (modo, fn, bien, mal) => {
    for (let n = 0; n < 2; n++) { try { return bien(await hacer(modo, fn)); } catch { abierta = null; } }
    return mal;
  };
  return {
    leer: (i) => seguro('readonly', (a) => a.get(i), (v) => (v && typeof v.nombre === 'string' && v.bytes instanceof ArrayBuffer ? v : null), null),
    escribir: (i, v) => seguro('readwrite', (a) => a.put(v, i), () => true, false),
    borrar: (i) => seguro('readwrite', (a) => a.delete(i), () => true, false),
    cerrar() { abierta?.then((db) => db.close(), () => {}); abierta = null; },
  };
}

const decodificar = (bytes) => new OfflineAudioContext(2, 1, 44100).decodeAudioData(bytes);
// Los segundos de un archivo sin decodificarlo (un MP3 de 20 MB puede durar 40 minutos y ocupar casi 1 GB). null = no se supo.
function medir(archivo) {
  return new Promise((si) => {
    const a = new Audio(), url = URL.createObjectURL(archivo);
    const fin = (v) => { clearTimeout(t); a.onloadedmetadata = a.onerror = null; a.removeAttribute('src'); URL.revokeObjectURL(url); si(v); };
    const t = setTimeout(() => fin(null), 4000);
    a.preload = 'metadata'; a.onloadedmetadata = () => fin(Number.isFinite(a.duration) ? a.duration : null); a.onerror = () => fin(null); a.src = url;
  });
}

// `destino()` -> { ctx, nodo } con el motor armado, o null. `avisar()` cuando cambia que hay o que suena.
export function crearSampler({ destino, avisar = () => {}, guardado = crearGuardado(), decodifica = decodificar, mide = medir }) {
  const lista = (v) => Array.from({ length: PADS_SAMPLER }, () => v);
  const pads = lista(null);       // { nombre, buffer }, o { nombre, roto: true } si lo guardado no se pudo leer
  const voces = lista(null);      // { fuente, g, ctx }
  const cargando = lista(0);      // cuantos archivos vienen en camino a cada pad
  const puesto = lista(0);        // el turno de lo ultimo que se le puso o quito: algo pedido antes ya no entra. Un intento fallido no cuenta
  let turno = 0, vivo = true;
  const callar = (i) => {
    const v = voces[i];
    if (!v) return false;
    voces[i] = null;
    const t = v.ctx.currentTime + CORTE_S;   // con guarda: en el instante actual la rampa podria empezar tarde y dar un clic
    v.g.gain.setValueAtTime(1, t); v.g.gain.linearRampToValueAtTime(0, t + CORTE_S);
    try { v.fuente.stop(t + CORTE_S * 2); } catch { /* ya termino */ }
    return true;
  };
  const vale = (i) => Number.isInteger(i) && i >= 0 && i < PADS_SAMPLER;
  const largo = (p) => p.buffer.duration > LARGO_S;
  const conAviso = async (i, fn) => { cargando[i] += 1; avisar(); try { return await fn(); } finally { cargando[i] -= 1; avisar(); } };
  return {
    // [{ nombre, suena, largo } | { nombre, roto } | { cargando } | null] x 8.
    estado() { return pads.map((p, i) => (cargando[i] ? { cargando: true } : !p ? null : p.roto ? { nombre: p.nombre, roto: true } : { nombre: p.nombre, suena: !!voces[i], largo: largo(p) })); },
    // Trae lo guardado. Un pad que ya se lleno mientras tanto no se pisa.
    async traer() {
      await Promise.all(pads.map((_, i) => conAviso(i, async () => {
        const v = await guardado.leer(i);
        if (!v) return;
        let p; try { p = { nombre: v.nombre, buffer: await decodifica(v.bytes) }; } catch { p = { nombre: v.nombre, roto: true }; }
        if (vivo && !puesto[i]) pads[i] = p;
      })));
    },
    // Un File en el pad i -> { ok, guardado } / { ok: false, error }. Si la consola se cierra mientras se lee, igual queda guardado.
    async poner(i, archivo) {
      if (!vale(i) || !archivo) return { ok: false, error: 'No se eligió ningún archivo.' };
      const nombre = nombreSonido(archivo.name), mio = ++turno, dura = { ok: false, error: `«${nombre}» dura más de ${TOPE_S} segundos. El sampler es para sonidos cortos.` };
      if (archivo.size > TOPE_MB * 1048576) return { ok: false, error: `«${nombre}» pasa de ${TOPE_MB} MB. El sampler es para sonidos cortos.` };
      return conAviso(i, async () => {
        let bytes, buffer;
        try {
          if (await mide(archivo) > TOPE_S) return dura;
          bytes = await archivo.arrayBuffer(); buffer = await decodifica(bytes.slice(0));
        } catch { return { ok: false, error: `No se pudo leer «${nombre}». Prueba con WAV, MP3 o FLAC.` }; }
        if (buffer.duration > TOPE_S) return dura;
        if (puesto[i] > mio) return { ok: true, guardado: false, viejo: true };
        puesto[i] = mio;
        if (vivo) { callar(i); pads[i] = { nombre, buffer }; }
        return { ok: true, guardado: await guardado.escribir(i, { nombre, bytes }) };
      });
    },
    // -> null si no habia nada; si no, si se borro tambien del disco.
    async quitar(i) {
      if (!vale(i) || !pads[i]) return null;
      puesto[i] = ++turno; callar(i); pads[i] = null; avisar();
      return guardado.borrar(i);
    },
    suena() { return voces.some(Boolean); },
    // Lo que hace un pad: un sonido corto vuelve a empezar; uno largo que suena, se para. false si esta vacio o el motor no tiene contexto.
    tocar(i) {
      const p = vale(i) ? pads[i] : null, d = p?.buffer ? destino() : null;
      if (!d) return false;
      if (callar(i) && largo(p)) { avisar(); return true; }
      const fuente = d.ctx.createBufferSource(), g = d.ctx.createGain(), voz = { fuente, g, ctx: d.ctx };
      fuente.buffer = p.buffer; fuente.connect(g); g.connect(d.nodo);
      fuente.onended = () => { fuente.disconnect(); g.disconnect(); if (voces[i] === voz) { voces[i] = null; avisar(); } };
      voces[i] = voz; fuente.start(); avisar();
      return true;
    },
    cerrar() { vivo = false; voces.forEach((_, i) => callar(i)); if (!cargando.some(Boolean)) guardado.cerrar?.(); },
  };
}
