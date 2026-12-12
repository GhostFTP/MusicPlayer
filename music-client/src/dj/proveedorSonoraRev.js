// SonoraRev como PROVEEDOR de DJRev (DJ-V2 0c2; el contrato esta en djrev/proveedor.js). Puro: sin React y sin nada del
// navegador al importar (lo importa dj-unit con node); lo que depende de React (el token, la pausa, el aviso, la lista
// de la biblioteca, el chip de calidad) lo inyecta DjPage.jsx al crearlo.
//
// BAJAR (sale de djrev/motor/carga.js tal cual: clasificarRespuesta, leerCuerpo y el fetch). Los avisos son los MISMOS:
//   'sesion'                      → 401 (o no hay token)
//   'html'                        -> 200 con una pagina (Cloudflare Access con la sesion vencida contesta
//                                   200 con su login en HTML, no 401)
//   'formato'                     → 200 con otra cosa que no es audio/*
//   'no-existe' / 'http'          -> 404 / cualquier otro codigo
//   'red' / 'cancelada'
// AUTENTICACION: cabecera Authorization: Bearer, NUNCA ?token= en la URL (la URL queda en el historial
// del proxy y en los logs). El token lo da obtenerToken (DjPage lo saca de useAuth()).
// Un 401 NO dispara la reautenticacion: el handler que la hace (setUnauthorizedHandler en
// api/client.js, que registra AuthContext) es privado del modulo y solo lo llama request(), que
// tampoco se exporta. Por eso aca solo se avisa ("recarga la pagina").
//
// PISTAS: cada fila de /api/tracks -> PistaDj con los campos TAL CUAL (sin convertir ni rellenar: la consola los trata
// igual que antes trataba los de la fila). clave = 'id:' + id: el listado de /api/tracks NO trae audio_md5 (la columna
// existe en la base pero el SELECT de music-server/src/api/tracks.js no la incluye), asi que el id es lo unico estable
// que llega. datos = la fila original (la insignia la necesita: QualityChip lee codec, bits, tasa...).
//
// ALMACEN: localStorage con las claves logicas de DJRev traducidas. 'cue' se sigue guardando en 'djCue' (la clave de
// siempre: la salida de audifonos que ya guardo Oscar se sigue leyendo); cualquier clave nueva va a
// 'djrev:sonorarev:<clave>'.
// (0c3) Sin imports de djrev/: el almacen de localStorage es del anfitrion (crearAlmacenLocal, al final del archivo).

const fallo = (tipo, mensaje, status) => ({ ok: false, error: status === undefined ? { tipo, mensaje } : { tipo, mensaje, status } });
const CANCELADA = Object.freeze({ ok: false, error: Object.freeze({ tipo: 'cancelada', mensaje: 'Se canceló la carga.' }) });

// ¿La respuesta es audio? Puro: recibe el código y el Content-Type. Sólo 200 (no se pide Range).
export function clasificarRespuesta({ status, contentType } = {}) {
  const ct = String(contentType ?? '').trim().toLowerCase();
  if (status === 200) {
    if (ct.startsWith('audio/')) return { ok: true };
    if (ct.startsWith('text/html')) {
      return fallo('html', 'El servidor devolvió una página en vez del audio (puede que haya vencido la sesión de Cloudflare Access). Recarga la página y vuelve a intentarlo.', 200);
    }
    return fallo('formato', `El servidor no devolvió audio (${ct || 'sin tipo'}).`, 200);
  }
  if (status === 401) return fallo('sesion', 'Tu sesión venció. Recarga la página para volver a entrar y cargar pistas.', 401);
  if (status === 404) return fallo('no-existe', 'El archivo de esta pista no está en el servidor.', 404);
  return fallo('http', `El servidor respondió ${status} al pedir el audio.`, status);
}

// Lee el cuerpo entero avisando el progreso. `total` es null si no vino Content-Length.
//   · CON Content-Length: se reserva UN Uint8Array de ese tamaño y cada trozo se copia directo a su
//     lugar. Así nunca hay dos copias del archivo en memoria (antes: lista de trozos + la copia final).
//   · SIN Content-Length: lista de trozos y una copia al final (no hay otra forma de saber el tamaño).
//   · Si el Content-Length MIENTE (no debería: /stream no comprime y manda el tamaño del archivo):
//     con MENOS bytes se devuelve una copia recortada; con MÁS, lo que no cupo va a una lista y se
//     junta al final. En los dos casos `bytes` es lo recibido de verdad.
async function leerCuerpo(res, onProgreso) {
  const total = Number(res.headers.get('content-length')) || null;
  if (!res.body?.getReader) {
    const ab = await res.arrayBuffer();
    onProgreso?.({ recibidos: ab.byteLength, total });
    return ab;
  }
  const lector = res.body.getReader();
  let recibidos = 0;
  if (total) {
    const destino = new Uint8Array(total);
    let sobra = null;                     // trozos que ya no cupieron (Content-Length menor que el cuerpo)
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      if (!sobra && recibidos + value.byteLength <= total) destino.set(value, recibidos);
      else (sobra ??= []).push(value);
      recibidos += value.byteLength;
      onProgreso?.({ recibidos, total });
    }
    if (!sobra) return recibidos === total ? destino.buffer : destino.buffer.slice(0, recibidos);
    const todo = new Uint8Array(recibidos);
    let pos = recibidos - sobra.reduce((s, t) => s + t.byteLength, 0);
    todo.set(destino.subarray(0, pos), 0);
    for (const t of sobra) { todo.set(t, pos); pos += t.byteLength; }
    return todo.buffer;
  }
  const trozos = [];
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    trozos.push(value);
    recibidos += value.byteLength;
    onProgreso?.({ recibidos, total });
  }
  const todo = new Uint8Array(recibidos);
  let pos = 0;
  for (const t of trozos) { todo.set(t, pos); pos += t.byteLength; }
  return todo.buffer;
}

// bajar(pista, { signal, onProgreso }) del contrato, contra /stream/<id> de SonoraRev. NUNCA LANZA.
export function crearBajarSonoraRev({ obtenerToken }) {
  return async function bajar(pista, { signal, onProgreso } = {}) {
    const token = obtenerToken?.();
    if (!token) return fallo('sesion', 'No hay sesión. Recarga la página para volver a entrar.');
    let res;
    try {
      res = await fetch(`/stream/${encodeURIComponent(pista.id)}`, { headers: { Authorization: `Bearer ${token}` }, signal });
    } catch {
      return signal?.aborted ? CANCELADA : fallo('red', 'No se pudo conectar con el servidor para bajar la pista.');
    }
    const clase = clasificarRespuesta({ status: res.status, contentType: res.headers.get('content-type') });
    if (!clase.ok) {
      try { await res.body?.cancel?.(); } catch { /* el cuerpo ya no importa */ }
      return clase;
    }
    let datos;
    try {
      datos = await leerCuerpo(res, onProgreso);
    } catch {
      return signal?.aborted ? CANCELADA : fallo('red', 'Se cortó la descarga de la pista.');
    }
    return { ok: true, bytes: datos };
  };
}

// Una fila de /api/tracks -> PistaDj. Los valores pasan TAL CUAL (null, undefined o lo que traiga la fila).
export function aPistaDj(t) {
  return { id: t.id, titulo: t.title, artista: t.artist, album: t.album, duracionSeg: t.duration, tasaHz: t.sample_rate, clave: `id:${t.id}`, datos: t };
}
// La misma lista de la biblioteca -> la misma lista de PistaDj (la consola memoiza por la referencia de la lista).
const convertidas = new WeakMap();
export function aPistasDj(lista) {
  if (!Array.isArray(lista)) return lista;
  let r = convertidas.get(lista);
  if (!r) { r = lista.map(aPistaDj); convertidas.set(lista, r); }
  return r;
}

export const CLAVES_GUARDADAS = Object.freeze({ cue: 'djCue' });
export const PREFIJO_CLAVES = 'djrev:sonorarev:';
export const claveReal = (clave) => (Object.prototype.hasOwnProperty.call(CLAVES_GUARDADAS, clave) ? CLAVES_GUARDADAS[clave] : PREFIJO_CLAVES + clave);
export function crearAlmacenSonoraRev(obtener = () => globalThis.localStorage) {
  const base = crearAlmacenLocal(obtener);
  return {
    leer: (clave) => base.leer(claveReal(clave)),
    escribir: (clave, valor) => base.escribir(claveReal(clave), valor),
    borrar: (clave) => base.borrar(claveReal(clave)),
  };
}

// El proveedor entero. listar/suscribir: los de la biblioteca de SonoraRev (utils/viewTracks.js); insignia, alActivar
// y alDesactivar: los arma DjPage.
export function crearProveedorSonoraRev({ obtenerToken, listar, suscribir, insignia, alActivar, alDesactivar, obtenerStorage }) {
  return {
    nombre: 'SonoraRev',
    biblioteca: {
      listar: () => listar().then(aPistasDj),
      suscribir: (alCambiar) => suscribir(alCambiar),
    },
    bajar: crearBajarSonoraRev({ obtenerToken }),
    almacen: crearAlmacenSonoraRev(obtenerStorage),
    anfitrion: { alActivar, alDesactivar, insignia },
  };
}

// El almacen de localStorage de SonoraRev (0c3): COPIA de crearAlmacen de djrev/motor/cue.js, sin cambiar la conducta
// (dj-unit lo compara caso por caso con el de djrev). Es copia y no import porque src/dj/ solo importa djrev/index.js,
// y ese indice trae el componente (JSX), que node no carga: dj-unit importa este archivo con node.
// leer(clave) -> string | null, escribir(clave, valor) y borrar(clave) -> true | false. NUNCA lanza: ni al obtener el
// storage (con las cookies del sitio bloqueadas, leer window.localStorage lanza SecurityError), ni en getItem, ni en
// setItem (QuotaExceededError con el almacenamiento lleno: la escritura se pierde en silencio).
export function crearAlmacenLocal(obtener) {
  const storage = () => {
    try {
      const s = obtener();
      return s && typeof s.getItem === 'function' && typeof s.setItem === 'function' ? s : null;
    } catch { return null; }
  };
  return {
    leer(clave) {
      try {
        const s = storage();
        if (!s) return null;
        const v = s.getItem(clave);
        return typeof v === 'string' ? v : null;
      } catch { return null; }
    },
    escribir(clave, valor) {
      try {
        const s = storage();
        if (!s) return false;
        s.setItem(clave, valor);
        return true;
      } catch { return false; }
    },
    borrar(clave) {
      try {
        const s = storage();
        if (!s || typeof s.removeItem !== 'function') return false;
        s.removeItem(clave);
        return true;
      } catch { return false; }
    },
  };
}
