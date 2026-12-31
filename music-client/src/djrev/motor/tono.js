import { cargarModulo } from './modulo.js';

/*! signalsmith-stretch 1.3.2 · Geraint Luff / Signalsmith Audio · licencia MIT */
// MODO DJ · TONO (rebanada 7, 7g): cambiar el tempo sin que cambie la nota. La fuente del deck suena a su velocidad de siempre y este nodo le
// sube o le baja la nota lo justo para devolverla a la original. Todo lo demas (bucles, saltos, SYNC, empujar) sigue siendo de la fuente.
//   · El nodo atrasa el sonido `latencia` segundos (120 ms exactos, medido): el deck lo alimenta por adelantado y cuenta la posicion que se OYE.
//   · Dos caminos hasta `entrada`: `seco` (directo) y el del nodo. cambiar() pasa de uno a otro con un cruce corto; a velocidad normal los dos
//     suenan igual (medido: 123 dB de diferencia).
//   · La libreria se baja la primera vez que se usa, en su propio trozo, y corre entera en el navegador. Se carga como TEXTO: su envoltorio
//     arma el worklet con toString() y al minificar se romperia. Por eso se le habla por el puerto: → [id, metodo, ...datos] · ← ['ready'] y
//     [id, respuesta]. Si esa bajada falla, el navegador la da por fallida hasta recargar la pagina (medido): por eso el aviso pide recargar.
export const CRUCE_S = 0.02;   // lo que tarda en apagarse el camino que sale (e^-6,7)
const TAU_CRUCE = 0.003;
const NOMBRE = 'signalsmith-stretch';
const ESPERA_NODO_MS = 10000;   // si el nodo no arranca por dentro, la libreria no avisa

export const semitonosDe = (tasa) => -12 * Math.log2(tasa);

// Devuelve ya el objeto; `cargado` = promesa de true (lista) o false (no se pudo). `alListo` se llama justo antes de cumplirse.
export function ponerTono(ctx, entrada, alListo = () => {}) {
  let nodo = null, seco = null, mojado = null, cero = null, latencia = 0, van = 0, suelta = false;
  const esperan = new Map(), relojes = new Set();
  const pedir = (metodo, ...datos) => new Promise((si) => { esperan.set(++van, si); nodo.port.postMessage([van, metodo, ...datos]); });
  const llevar = (p, v, t) => {
    if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(ctx.currentTime); else p.cancelScheduledValues(ctx.currentTime);
    p.setTargetAtTime(v, t, TAU_CRUCE);
  };
  async function cargar() {
    const { default: texto } = await import('signalsmith-stretch?raw');
    await cargarModulo(ctx, NOMBRE, texto);
    if (suelta || ctx.state === 'closed') return false;
    nodo = new AudioWorkletNode(ctx, NOMBRE, { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
    await new Promise((si, no) => {
      nodo.onprocessorerror = () => no(new Error('tono'));
      setTimeout(no, ESPERA_NODO_MS, new Error('tono'));
      nodo.port.onmessage = ({ data: [id, v] }) => { if (id === 'ready') si(); esperan.get(id)?.(v); esperan.delete(id); };
    });
    latencia = Math.round((await pedir('latency')) * ctx.sampleRate) / ctx.sampleRate;
    await pedir('schedule', { active: true, semitones: 0 });
    if (suelta || ctx.state === 'closed') return false;
    seco = ctx.createGain(); mojado = ctx.createGain(); mojado.gain.value = 0;
    // Un cero constante: sin nada conectado que suene, el nodo creeria que no tiene entrada y cambia de modo.
    cero = ctx.createConstantSource(); cero.offset.value = 0; cero.connect(nodo); cero.start();
    nodo.connect(mojado); mojado.connect(entrada); seco.connect(entrada);
    alListo();
    return true;
  }
  const yo = {
    cargado: null,
    lista: () => !!seco && !suelta,
    get latencia() { return latencia; },
    get entrada() { return nodo; },
    get seco() { return seco; },
    // Desde el instante `t` se oye el camino del nodo (true) o el directo (false).
    cambiar(alNodo, t) { if (seco && !suelta) try { llevar(seco.gain, alNodo ? 0 : 1, t); llevar(mojado.gain, alNodo ? 1 : 0, t); } catch { /* contexto cerrandose */ } },
    // La velocidad de lo que entra. `en` s despues: la del final de una rampa llega al centro del analisis medio retraso mas tarde.
    fijar(tasa, en = 0) {
      if (!seco || suelta) return;
      const ya = () => { pedir('schedule', { semitones: semitonosDe(tasa) }); };
      if (!en) { for (const r of relojes) clearTimeout(r); relojes.clear(); ya(); return; }
      const r = setTimeout(() => { relojes.delete(r); if (!suelta) ya(); }, en * 1000);
      relojes.add(r);
    },
    soltar() {
      suelta = true;
      for (const r of relojes) clearTimeout(r);
      if (nodo) nodo.port.onmessage = null;
      try { cero?.stop(); } catch { /* ya parada */ }
      for (const n of [cero, nodo, mojado, seco]) n?.disconnect();
    },
  };
  yo.cargado = cargar().catch(() => false);
  return yo;
}
