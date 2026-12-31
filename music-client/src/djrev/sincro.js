import { esFirme, periodo, tiempoEn } from './rejilla.js';
import { RANGOS_TEMPO, posTempo } from './motor/tempo.js';

// MODO DJ - SYNC (rebanada 6, 6c): que hace falta para que un deck vaya al tempo del otro y con los golpes juntos. PURO (lo prueba dj-unit
// con node); lo aplica la consola. UNA VEZ por toque: no queda enganchado, el fader sigue libre. Junta golpes, no el 1 del compas (la
// rejilla automatica no sabe cual es).
//   · El doble y la mitad valen como el mismo tempo (140 y 70): `k` = golpes de este deck por cada golpe del otro (1, 2 o 0,5). Se elige
//     lo que menos cambia la velocidad.
//   · Si el rango del fader no alcanza, sube al que alcance; si ni el mayor, no se hace nada.

// `mia` y `otra` = { cargado, rejilla (null = calculandose), tasa }; `rango`, el del fader de este deck.
// -> { k, pos, rango } o { error, cual } ('mia' u 'otra'). Los errores se miran antes que nada: con uno no se toca el deck.
export function planSync({ mia, otra, rango }) {
  for (const [cual, d] of [['mia', mia], ['otra', otra]]) if (!d.cargado) return { error: 'vacio', cual };
  for (const [cual, d] of [['mia', mia], ['otra', otra]]) {
    if (!d.rejilla) return { error: 'calculando', cual };
    if (!esFirme(d.rejilla)) return { error: 'sinRejilla', cual };
  }
  const meta = otra.rejilla.bpm * otra.tasa;
  const [k, tasa] = [1, 2, 0.5].map((n) => [n, (meta * n) / mia.rejilla.bpm]).reduce((m, x) => (Math.abs(Math.log(x[1])) < Math.abs(Math.log(m[1])) ? x : m));
  const alcanza = [rango, ...RANGOS_TEMPO.filter((r) => r > rango)].find((r) => posTempo(tasa, r) !== null);
  return alcanza === undefined ? { error: 'lejos', cual: 'mia' } : { k, pos: posTempo(tasa, alcanza), rango: alcanza };
}

// La posicion a la que salta este deck (s de pista), con los dos en el MISMO instante: la mas cercana en que su golpe cae con uno del otro. A lo
// sumo medio golpe; al filo del comienzo de la pista, uno entero para adelante. Con el `bucle` de este deck girando se queda adentro: la
// vuelta le restaria su largo, que puede no ser de golpes enteros (y un bucle asi se vuelve a correr solo en cada vuelta).
export function posSync({ mia, otra, k, pos, posOtra, bucle = null }) {
  const paso = Math.min(1, k);   // a la mitad de tempo, cualquier golpe del otro sirve
  const falta = tiempoEn(otra, posOtra) * k - tiempoEn(mia, pos);
  const seg = paso * periodo(mia), s = pos + (falta - Math.round(falta / paso) * paso) * periodo(mia);
  if (bucle?.activo && bucle.b !== null && pos >= bucle.a) {
    const d = s < bucle.a ? s + Math.ceil((bucle.a - s) / seg) * seg : s >= bucle.b ? s - (Math.floor((s - bucle.b) / seg) + 1) * seg : s;
    if (d >= bucle.a && d < bucle.b) return d;   // uno mas corto que un golpe puede no tener lugar
  }
  return s < 0 ? s + seg : s;
}

const deckDe = (cual, lado) => (cual === 'mia' ? lado : lado === 'A' ? 'B' : 'A');
const TEXTOS = {
  vacio: (l) => `SYNC necesita una canción en cada deck. Falta el deck ${l}.`,
  calculando: (l) => `Todavía se está calculando el BPM del deck ${l}. Prueba en un momento.`,
  sinRejilla: (l) => `El ritmo del deck ${l} no es claro. Toca su BPM, corrígelo y vuelve a pulsar SYNC.`,
  sinGolpes: () => 'Se igualó el BPM, pero no los golpes. Vuelve a pulsar SYNC.',
  lejos: () => 'Los BPM están demasiado lejos para igualarlos con el tempo.',
};
export const textoSync = ({ error, cual }, lado) => TEXTOS[error](deckDe(cual, lado));
