// MODO DJ · curvas de la tira de canal (DJ-V2 1a): TRIM, EQ de 3 bandas tipo aislador y filtro CFX por canal.
// PURO: sin AudioContext, sin DOM, sin almacenamiento (lo prueba dj-unit.mjs con node). En 1a T1 todavía no lo
// importa nadie: el grafo (T2), el cue (T3), la UI (T4) y el MIDI (T5) lo van a usar.
//
// Las tres perillas usan la MISMA escala: v de 0 a 1, centro 0,5 (la que manda el MIDI de 14 bits, sin pasar por
// el pos·2 − 1 del filtro de V1). Lo que no es un número finito cae al CENTRO: un control que manda basura no debe
// dejar un deck mudo, con kill ni con el filtro cerrado.
//
// ZONA MUERTA ±ZONA_MUERTA_CANAL alrededor del centro en las tres: una perilla física o MIDI rara vez vuelve EXACTA al
// centro (el centro del DDJ-400 en 14 bits es 8192/16383 = 0,50003), y fuera de la zona muerta el valor ya no es el
// neutro exacto. Es el mismo 4 % de cada mitad que el filtro de V1 (±0,04 en su escala de −1 a 1).

export const ZONA_MUERTA_CANAL = 0.02;
// Tolerancia del borde de la zona muerta: 0,5 − 0,02 da −0,020000000000000018 en coma flotante, y sin ella el borde
// exacto (0,48) caería fuera. La misma que mezcla.js.
const TOL = 1e-12;
const ANCHO_MITAD = 0.5 - ZONA_MUERTA_CANAL;

function recortar(v) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0.5;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

// Dónde cae v: { lado: 0 (zona muerta) | −1 (izquierda) | 1 (derecha), d } con d de 0 (borde de la zona muerta) a 1
// (extremo). En el extremo d es 1 EXACTO, para que cada curva devuelva el valor exacto de su tabla.
function ubicar(v) {
  const x = recortar(v);
  const dist = x - 0.5;
  if (Math.abs(dist) <= ZONA_MUERTA_CANAL + TOL) return { lado: 0, d: 0 };
  const d = x === 0 || x === 1 ? 1 : Math.min(1, (Math.abs(dist) - ZONA_MUERTA_CANAL) / ANCHO_MITAD);
  return { lado: dist < 0 ? -1 : 1, d };
}

const desdeDb = (db) => Math.pow(10, db / 20);

// ── TRIM: de TRIM_DB.min a TRIM_DB.max dB, con 0 dB (ganancia 1 EXACTA) en el centro. Lineal en dB en cada mitad:
// la izquierda baja de 0 a −12 dB y la derecha sube de 0 a +6 dB. El centro es 0 dB y no el punto 2/3 de un recorrido
// lineal de −12 a +6 porque el canal arranca plano con la perilla al centro (decisión (d) de 1a).
export const TRIM_DB = Object.freeze({ min: -12, max: 6 });

export function gananciaTrim(v) {
  const { lado, d } = ubicar(v);
  if (lado === 0) return 1;
  return desdeDb(lado < 0 ? TRIM_DB.min * d : TRIM_DB.max * d);
}

// ── EQ DE UNA BANDA (graves, medios o agudos): kill a la izquierda, +EQ_DB.max dB a la derecha, 1 EXACTO al centro.
//   · Izquierda: ganancia = (1 − d)², de 1 en el borde de la zona muerta a 0 EXACTO en el extremo (kill real: la
//     banda sale del todo, no queda en −40 dB). Cuadrática como el volumen de V1: con una curva lineal casi todo el
//     recorrido quedaría en la parte alta y el corte se concentraría al final.
//   · Derecha: lineal en dB, de 0 a +6 dB.
// Es la GANANCIA DE LA BANDA del aislador (un GainNode por banda en el grafo de T2), no un biquad peaking: con las
// tres bandas en 1 la suma del LR4 compensado es plana.
export const EQ_DB = Object.freeze({ min: -Infinity, max: 6 });

export function gananciaBanda(v) {
  const { lado, d } = ubicar(v);
  if (lado === 0) return 1;
  if (lado > 0) return desdeDb(EQ_DB.max * d);
  if (d === 1) return 0;
  const g = 1 - d;
  return g * g;
}

// ── AISLADOR: árbol Linkwitz-Riley de 4º orden con los cruces en CRUCES (graves | medios | agudos). Cada LR4 son dos
// biquad Butterworth en serie. En 'lowpass'/'highpass' la Q de BiquadFilterNode es una resonancia EN dB en el corte:
// el Butterworth (Q clásica 1/√2) es 20·log10(1/√2) = −3,0103 dB (con 0,707, la Q_FILTRO de V1, salen +0,707 dB de
// pico en el corte, no un Butterworth). La banda de graves pasa además por un 'allpass' en el cruce de arriba, que sí
// usa la Q clásica: 1/√2. Sin él, la suma de las tres bandas no es plana.
export const CRUCES = Object.freeze({ gravesMedios: 250, mediosAgudos: 2500 });
export const Q_LR4 = 20 * Math.log10(Math.SQRT1_2);
export const Q_ALLPASS = Math.SQRT1_2;

// ── FILTRO CFX DEL CANAL: un 'lowpass' y un 'highpass' FIJOS en serie (nunca cambia el .type, como V1). En la zona
// muerta el lowpass queda en BYPASS REAL (Nyquist, frecuenciaMuestreo / 2: el caso límite de la especificación de Web
// Audio, pasa la señal muestra por muestra) y el highpass DESCANSA en HP_REPOSO (2 Hz), NO en 0. El 0 Hz también es
// bypass exacto, pero Chromium salta a él como caso especial y tira el estado del filtro: VOLVER al centro desde la
// derecha daba un clic de 141x a 40 Hz y 392x a 20 Hz (render offline, 1a T2). En 2 Hz el clic es <= 1,15x y el centro
// colorea +0,07 dB a 20 Hz y +0,02 a 40 (el de V1, en 20 000 / 20 Hz, +0,75 dB a 20 Hz, +1,12 a 40 y +1,63 a 19 kHz).
//   · Izquierda: el lowpass baja de Nyquist a PASO_BAJO_CFX.hasta (60 Hz); el highpass sigue en HP_REPOSO.
//   · Derecha: el highpass sube de PASO_ALTO_CFX.desde (= HP_REPOSO, 2 Hz) a PASO_ALTO_CFX.hasta (12 000 Hz); el
//     lowpass queda en Nyquist. Arranca JUSTO en el reposo: la curva es continua en el borde de la zona muerta y no hay
//     escalón (arrancando en 5 Hz, salir del centro subía 0,27 dB a 20 Hz; render offline, 1a T2).
// Recorrido EXPONENCIAL (f = desde · (hasta/desde)^d): el oído oye octavas. El highpass, además, recorre d^EXPONENTE_PASO_ALTO
// (0,5; fijado a oído por Oscar con la DDJ-400, 1a T5): con d lineal, de 2 a 20 Hz hay 3,3 de las 12,5 octavas y el 29 % de
// la mitad derecha quedaba muerto (20 Hz recién en v = 0,647); con 0,5, 20 Hz llega en v = 0,554 y 100 Hz en 0,617. Sigue
// valiendo 2 Hz en el borde (sin escalón) y 12 000 en el extremo; lo que paga es que de 20 a 100 Hz recorre el 13 % de la
// mitad y no el 18,5 % (render offline, scratch 1a T5).
// El límite del lowpass sale de la frecuencia de muestreo DEL CONTEXTO que se recibe, nunca de un 22 050 fijo: a
// 48 000 Hz Nyquist es 24 000. Una frecuencia de muestreo que no es un número finito positivo LANZA (es un error del
// que llama: el grafo siempre pasa ctx.sampleRate).
export const PASO_BAJO_CFX = Object.freeze({ hasta: 60 });
export const HP_REPOSO = 2;
export const PASO_ALTO_CFX = Object.freeze({ desde: HP_REPOSO, hasta: 12000 });
export const EXPONENTE_PASO_ALTO = 0.5;

export function nyquist(frecuenciaMuestreo) {
  if (typeof frecuenciaMuestreo !== 'number' || !Number.isFinite(frecuenciaMuestreo) || frecuenciaMuestreo <= 0) {
    throw new RangeError(`frecuencia de muestreo inválida: ${frecuenciaMuestreo}`);
  }
  return frecuenciaMuestreo / 2;
}

const exponencial = (desde, hasta, d) => desde * Math.pow(hasta / desde, d);

export function frecuenciasCfx(v, frecuenciaMuestreo) {
  const lpBypass = nyquist(frecuenciaMuestreo);
  const { lado, d } = ubicar(v);
  if (lado === 0) return { lp: lpBypass, hp: HP_REPOSO, bypass: true };
  if (lado < 0) return { lp: d === 1 ? PASO_BAJO_CFX.hasta : exponencial(lpBypass, PASO_BAJO_CFX.hasta, d), hp: HP_REPOSO, bypass: false };
  return { lp: lpBypass, hp: d === 1 ? PASO_ALTO_CFX.hasta : exponencial(PASO_ALTO_CFX.desde, PASO_ALTO_CFX.hasta, Math.pow(d, EXPONENTE_PASO_ALTO)), bypass: false };
}

// ── DIRECCIÓN DE CADA PERILLA: false = el 0 del control es la izquierda (lo que se asume hasta que Oscar mida la
// dirección real del DDJ-400 en Edge; 1a-DIAG no la midió). Si un control resulta al revés, se cambia SU bandera.
export const INVERTIR = Object.freeze({ trim: false, agudos: false, medios: false, graves: false, cfx: false });

export function orientar(v, invertido) {
  const x = recortar(v);
  return invertido === true ? 1 - x : x;
}
