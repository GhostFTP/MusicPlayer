// MODO DJ · bajar una pista entera y decodificarla a un AudioBuffer. Sin React. Lo importa dj-unit.mjs
// con node: nada del navegador se toca al importar (fetch, performance y console se usan al llamar).
//
// NUNCA LANZA. Toda función devuelve { ok: true, ... } o { ok: false, error: { tipo, mensaje, status? } },
// con `mensaje` listo para mostrar en pantalla. Tipos de error:
//   'sin-duracion' · 'larga'      → antesDeBajar: no se baja nada
//   'decodificar' · 'cancelada'   → cargarPista
//   los de BAJAR los da el proveedor (0c2: el fetch, el token y la clasificación de la respuesta —'sesion', 'html',
//   'formato', 'no-existe', 'http', 'red'— salieron a dj/proveedorSonoraRev.js); si el proveedor lanza o devuelve
//   otra cosa, 'red'.

export const MAX_SEG = 900;          // 15 min: más que eso no se baja (una pista de 45 min en 96 kHz son
                                     // cientos de MB de descarga y de memoria decodificada)
export const HZ_AVISO = 88200;       // 88,2 kHz o más: se avisa antes de bajar (pesa y tarda más)
// MEMORIA. decodeAudioData remuestrea a la tasa del CONTEXTO, así que lo que ocupa un deck depende de
// esa tasa, no de la del archivo: duración × tasa del contexto × 2 canales × 4 B (Float32). Se cuentan
// 2 canales siempre (la base no guarda canales; casi todo es estéreo). Más de MEMORIA_AVISO_B = aviso
// con «Cargar igual»; NO hay rechazo por memoria (el único tope duro sigue siendo MAX_SEG).
// El contexto del Modo DJ va a 44 100 Hz (TASA_DJ en motor.js): con el tope de 900 s son ≈ 318 MB por
// deck, así que con esa tasa el aviso NO SALE NUNCA. Se queda como protección por si la tasa cambia
// (a 96 kHz, 900 s serían 691 MB y el aviso saldría desde los 521 s).
// Sin contexto todavía, se supone el peor caso TASA_PEOR_CASO. MB = 1 000 000 B.
export const MEMORIA_AVISO_B = 400_000_000;
export const TASA_PEOR_CASO = 96000;
const CANALES_SUPUESTOS = 2;
export const mbTexto = (bytes) => `${Math.round(bytes / 1_000_000)} MB`;

const fallo = (tipo, mensaje, status) => ({ ok: false, error: status === undefined ? { tipo, mensaje } : { tipo, mensaje, status } });
const CANCELADA = Object.freeze({ ok: false, error: Object.freeze({ tipo: 'cancelada', mensaje: 'Se canceló la carga.' }) });

function mmss(seg) {
  const s = Math.round(seg);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
const khz = (hz) => String(Math.round(hz / 100) / 10).replace('.', ',');

// ¿Se puede bajar? Sólo con los datos de la PistaDj (duracionSeg, tasaHz) y la tasa REAL del
// contexto (`tasa`, la sampleRate del AudioContext; sin ella, TASA_PEOR_CASO), sin pedir nada.
// → { ok: true, aviso: string|null, avisos: string[], memoriaEstimadaBytes, tasaUsada, tasaEsPeorCaso }
//   · { ok: false, error }. `aviso` junta los avisos (96 kHz, memoria) en un texto. Sin duración
// conocida NO se baja: el límite existe para no bajar a ciegas un archivo enorme. Exactamente 900 s
// se acepta.
export function antesDeBajar(pista, { tasa } = {}) {
  const dur = pista?.duracionSeg == null ? NaN : Number(pista.duracionSeg);
  if (!Number.isFinite(dur) || dur <= 0) {
    return fallo('sin-duracion', 'No se conoce la duración de esta pista, así que el Modo DJ no la carga.');
  }
  if (dur > MAX_SEG) {
    return fallo('larga', `Esta pista dura ${mmss(dur)}. El Modo DJ carga pistas de hasta 15 minutos: no se bajó nada.`);
  }
  const tasaReal = Number.isFinite(tasa) && tasa > 0;
  const tasaUsada = tasaReal ? tasa : TASA_PEOR_CASO;
  const memoriaEstimadaBytes = Math.round(dur * tasaUsada * CANALES_SUPUESTOS * 4);
  const avisos = [];
  const hz = Number(pista.tasaHz);
  if (Number.isFinite(hz) && hz >= HZ_AVISO) {
    avisos.push(`Esta pista es de ${khz(hz)} kHz: el archivo pesa más y tarda más en bajarse y decodificarse.`);
  }
  if (memoriaEstimadaBytes > MEMORIA_AVISO_B) {
    avisos.push(`Ocupará ≈ ${mbTexto(memoriaEstimadaBytes)} en memoria (${mmss(dur)} a ${khz(tasaUsada)} kHz${tasaReal ? '' : ', el peor caso'}, 2 canales).`);
  }
  return { ok: true, aviso: avisos.length ? avisos.join(' ') : null, avisos, memoriaEstimadaBytes, tasaUsada, tasaEsPeorCaso: !tasaReal };
}

// Baja la pista con bajar(pista, { signal, onProgreso }) del proveedor y la decodifica con `contexto` (el AudioContext del motor: decodeAudioData remuestrea
// a SU sampleRate, así que el buffer queda a la tasa del contexto, no a la del archivo).
// → { ok: true, buffer, registro } · { ok: false, error }.
// `registro` (también va a console.info): bytes, ms de bajada, ms de decodificación, duración,
// sampleRate del buffer, canales y memoria estimada = muestras × canales × 4 B (Float32).
export async function cargarPista(pista, { contexto, bajar, signal, onProgreso } = {}) {
  const pre = antesDeBajar(pista, { tasa: contexto?.sampleRate });   // sólo importa el tope duro; los avisos ya los vio la página
  if (!pre.ok) return pre;
  if (signal?.aborted) return CANCELADA;

  const t0 = performance.now();
  let r;
  try {
    r = await bajar(pista, { signal, onProgreso });   // el proveedor: nunca debería lanzar, pero no se le cree
  } catch {
    return signal?.aborted ? CANCELADA : fallo('red', 'No se pudo bajar la pista.');
  }
  if (r?.ok === false && r.error) return r;
  if (r?.ok !== true || typeof r.bytes?.byteLength !== 'number') return fallo('red', 'No se pudo bajar la pista.');
  const datos = r.bytes;
  const msBajada = performance.now() - t0;
  const bytes = datos.byteLength;   // ANTES de decodificar: decodeAudioData desprende (detach) el ArrayBuffer
  if (signal?.aborted) return CANCELADA;

  const t1 = performance.now();
  let buffer;
  try {
    buffer = await contexto.decodeAudioData(datos);
  } catch {
    return signal?.aborted ? CANCELADA : fallo('decodificar', 'El navegador no pudo decodificar este archivo de audio.');
  }
  const msDecodificacion = performance.now() - t1;
  if (signal?.aborted) return CANCELADA;

  const registro = {
    id: pista.id,
    bytes,
    msBajada: Math.round(msBajada),
    msDecodificacion: Math.round(msDecodificacion),
    duracion: buffer.duration,
    sampleRate: buffer.sampleRate,
    sampleRateArchivo: pista.tasaHz ?? null,
    canales: buffer.numberOfChannels,
    memoriaBytes: buffer.length * buffer.numberOfChannels * 4,
  };
  console.info('[dj] carga', registro);
  return { ok: true, buffer, registro };
}
