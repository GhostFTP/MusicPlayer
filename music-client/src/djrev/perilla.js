// MODO DJ · lo PURO de una perilla de la tira de canal (DJ-V2 1a T4a): su ángulo, el teclado, el arrastre y el texto
// accesible. Sin DOM, sin AudioContext, sin React: lo prueba dj-unit.mjs con node. Sólo importa lo puro de djrev/
// (las curvas de motor/canal.js y el formato de formato.js). En T4a ninguna perilla lo usa todavía (T4b la dibuja);
// lo único que ya sale de acá es textoFiltro, el texto del Filtro de la Mezcla, que vivía en ConsolaDj.jsx y se movió
// TAL CUAL para que el filtro de cada canal y el de la Mezcla digan sus frecuencias con la misma lógica.
//
// Escala: la de canal.js, v de 0 a 1 con el centro en 0,5. Lo que no es un número finito cae al CENTRO (el mismo
// recorte de canal.js: orientar(v, false)).
import { gananciaTrim, gananciaBanda, frecuenciasCfx, orientar } from './motor/canal.js';
import { khz, num } from './formato.js';

const recortar = (v) => orientar(v, false);
// Quita el ruido de coma flotante de sumar pasos (0,07 + 0,01 = 0,08000000000000002) sin tocar un valor de 14 bits.
const limpio = (v) => Math.round(v * 1e9) / 1e9;

// ── Ángulo: de −ANGULO_MAX (v = 0) a +ANGULO_MAX (v = 1), 0 al centro. Como una perilla física: 270° de recorrido.
export const ANGULO_MAX = 135;

export function anguloPerilla(v) {
  return (recortar(v) - 0.5) * 2 * ANGULO_MAX;
}

// ── Teclado (con el foco en la perilla): flechas ±PASO_FINO; Mayús+flecha y RePág/AvPág ±PASO_GRUESO; Inicio = 0 y
// Fin = 1. Devuelve el valor nuevo, ya recortado a 0..1, o null si la tecla no le toca a la perilla. Espacio y Enter
// devuelven null A PROPÓSITO: en /dj Espacio no activa nada (dj-lab) y una perilla no tiene acción que confirmar.
export const PASO_FINO = 0.01;
export const PASO_GRUESO = 0.1;
const SUBE = new Set(['ArrowUp', 'ArrowRight']);
const BAJA = new Set(['ArrowDown', 'ArrowLeft']);

export function valorTrasTeclado(v, tecla, shift) {
  if (tecla === 'Home') return 0;
  if (tecla === 'End') return 1;
  let paso = 0;
  if (SUBE.has(tecla)) paso = shift === true ? PASO_GRUESO : PASO_FINO;
  else if (BAJA.has(tecla)) paso = -(shift === true ? PASO_GRUESO : PASO_FINO);
  else if (tecla === 'PageUp') paso = PASO_GRUESO;
  else if (tecla === 'PageDown') paso = -PASO_GRUESO;
  else return null;   // Espacio, Enter y cualquier otra
  return recortar(limpio(recortar(v) + paso));
}

// ── Arrastre vertical: PX_RANGO px recorren el rango entero (0 → 1). dyPx es lo que bajó el puntero desde que se
// agarró la perilla (positivo = hacia ABAJO, como clientY): arrastrar hacia ARRIBA sube. Con `fino` (Mayús) el mismo
// recorrido mueve FACTOR_FINO veces menos. Un dyPx que no es un número finito no mueve nada.
export const PX_RANGO = 200;
export const FACTOR_FINO = 0.1;

export function valorTrasArrastre(v0, dyPx, fino) {
  const dy = typeof dyPx === 'number' && Number.isFinite(dyPx) ? dyPx : 0;
  const escala = fino === true ? FACTOR_FINO : 1;
  return recortar(limpio(recortar(v0) - (dy / PX_RANGO) * escala));
}

// ── Textos. Frecuencias: «129 Hz» por debajo de 1 kHz y «1,3 kHz» desde 1 kHz (el formato que ya tenía el Filtro de la
// Mezcla; khz de formato.js).
const hzTexto = (hz) => (hz >= 1000 ? khz(hz) : `${Math.round(hz)} Hz`);

// El filtro CFX en palabras, con las frecuencias REALES (frecuenciasCfx, con la tasa del contexto): { alto, texto }.
// Fuera de la zona muerta el lado sale de v: por debajo del centro manda el paso bajo, por encima el paso alto.
function describirFiltro(v, tasa) {
  const fr = frecuenciasCfx(v, tasa);
  if (fr.bypass) return { alto: false, texto: 'plano' };
  if (recortar(v) < 0.5) return { alto: false, texto: `paso bajo ${hzTexto(fr.lp)}` };
  return { alto: true, texto: `paso alto ${hzTexto(fr.hp)}` };
}

// El texto del Filtro de la Mezcla (f de −1 a 1; la perilla única lleva los dos canales a v = (f + 1) / 2). Salió de
// ConsolaDj.jsx en 1a T4a SIN cambiar su salida: dj-unit lo compara con la copia congelada del commit 2073938.
export function textoFiltro(f, tasa) {
  const d = describirFiltro((f + 1) / 2, tasa);
  return `${d.alto ? '+' : ''}${num(f)} · ${d.texto}`;
}

// dB con un decimal, coma decimal y signo menos tipográfico (como num). Lo que redondea a 0 sale «0,0 dB», sin signo.
function dbTexto(db) {
  const r = Math.round(db * 10) / 10;
  if (r === 0) return '0,0 dB';
  return `${r > 0 ? '+' : '−'}${Math.abs(r).toFixed(1).replace('.', ',')} dB`;
}

const NOMBRES = Object.freeze({ trim: 'Trim', graves: 'Graves', medios: 'Medios', agudos: 'Agudos', filtro: 'Filtro' });
const LADOS = new Set(['A', 'B']);

// El texto accesible de una perilla (aria-valuetext): «Trim A −3,0 dB»; «Graves B: kill» / «plano» / «+2,4 dB»;
// «Filtro A: paso bajo 1,3 kHz» / «paso alto 129 Hz» / «plano». Las curvas son las de canal.js: el texto dice lo que
// el grafo hace. `sampleRate` sólo lo usa el filtro (el límite del paso bajo sale de la tasa del contexto). Un tipo o
// un lado desconocidos LANZAN (error del que llama), y el filtro con una tasa inválida también (nyquist de canal.js).
export function textoPerilla(tipo, lado, v, sampleRate) {
  if (!Object.prototype.hasOwnProperty.call(NOMBRES, tipo)) throw new RangeError(`perilla desconocida: ${tipo}`);
  if (!LADOS.has(lado)) throw new RangeError(`lado desconocido: ${lado}`);
  const nombre = `${NOMBRES[tipo]} ${lado}`;
  if (tipo === 'trim') return `${nombre} ${dbTexto(20 * Math.log10(gananciaTrim(v)))}`;
  if (tipo === 'filtro') return `${nombre}: ${describirFiltro(v, sampleRate).texto}`;
  const g = gananciaBanda(v);
  if (g === 0) return `${nombre}: kill`;
  if (g === 1) return `${nombre}: plano`;
  return `${nombre}: ${dbTexto(20 * Math.log10(g))}`;
}

// DJ-V2 1a T5: la marca «sin sincronizar» (el DDJ-400 está conectado y esta perilla todavía no mandó ningún mensaje, así
// que la pantalla puede no coincidir con la perilla física). Se suma al final del texto accesible; el aro punteado lo
// pone dj.css con [data-sin-sync].
export const TEXTO_SIN_SYNC = 'sin sincronizar con la controladora';
export function textoAccesible(tipo, lado, v, sampleRate, sinSync) {
  const t = textoPerilla(tipo, lado, v, sampleRate);
  return sinSync ? `${t}, ${TEXTO_SIN_SYNC}` : t;
}
