// MODO DJ · los puntos de los 8 pads de una pista (DJ-TREN-2, bloque 2). PURO: sin imports, sin DOM y sin reloj (lo prueba
// dj-unit con node). Lo usa ConsolaDj.jsx, que pone el deck, el transporte y la DDJ.
//
//   · Son de la PISTA, no del deck: se guardan con el almacen del proveedor bajo 'pads:<clave de la pista>' (PistaDj.clave), asi
//     que la misma cancion los trae en A, en B y en otra sesion. Los dos decks leen la misma instancia.
//   · Una posicion en segundos de pista por pad, o null si esta vacio. La velocidad (tempo) no los toca.
//   · Un almacen que no escribe no rompe nada: valen en esta sesion. Lo guardado que no se entiende es «sin puntos».
// En la interfaz son «Pads»: «Cue» es solo el CUE de transporte.

export const LETRAS_PADS = Object.freeze(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
export const N_PADS = LETRAS_PADS.length;
export const MARGEN_PAD_S = 0.05;   // un punto guardado al final deja este resto por sonar
const VERSION = 1;
export const clavePads = (clave) => `pads:${clave}`;

const esClave = (c) => typeof c === 'string' && c !== '';
const esPad = (i) => Number.isInteger(i) && i >= 0 && i < N_PADS;
const punto = (s) => (typeof s === 'number' && Number.isFinite(s) && s >= 0 ? s : null);
const VACIOS = Object.freeze(Array(N_PADS).fill(null));

// texto guardado (string o null) → un arreglo de N_PADS posiciones o null. Nunca lanza.
export function leerPads(texto) {
  let o = null;
  try { o = JSON.parse(texto); } catch { return VACIOS; }
  if (o?.v !== VERSION || !Array.isArray(o.p)) return VACIOS;
  return Object.freeze(VACIOS.map((_, i) => punto(o.p[i])));
}

export function crearPads(almacen) {
  const vistos = new Map();   // clave de pista → puntos
  const de = (clave) => {
    if (!esClave(clave)) return VACIOS;
    let p = vistos.get(clave);
    if (!p) { p = leerPads(almacen.leer(clavePads(clave))); vistos.set(clave, p); }
    return p;
  };
  const poner = (clave, i, s) => {
    const p = Object.freeze(de(clave).map((x, k) => (k === i ? s : x)));
    vistos.set(clave, p);
    if (p.every((x) => x === null)) almacen.borrar(clavePads(clave));
    else almacen.escribir(clavePads(clave), JSON.stringify({ v: VERSION, p }));
    return true;
  };
  return {
    de,
    guardar: (clave, i, s) => esClave(clave) && esPad(i) && punto(s) !== null && poner(clave, i, s),
    borrar: (clave, i) => esClave(clave) && esPad(i) && de(clave)[i] !== null && poner(clave, i, null),
  };
}

// Tocar un pad: borrar (con SHIFT), guardar (vacio) o saltar y sonar (lleno). `cortar` suelta antes un CUE en curso: si no, al
// soltarlo el deck volveria al punto cue. → true si cambio algo.
export function tocarPad({ pads, deck, clave, i, borrar = false, cortar = () => {} }) {
  const e = deck?.estado?.();
  if (!e?.cargado || !esClave(clave) || !esPad(i)) return false;
  if (borrar) return pads.borrar(clave, i);
  const tope = Math.max(0, e.duracion - MARGEN_PAD_S);
  const s = pads.de(clave)[i];
  if (s === null) return pads.guardar(clave, i, Math.min(deck.posicion(), tope));
  cortar();
  deck.seek(Math.min(s, tope));
  if (!deck.estado().sonando) deck.play();
  return true;
}
