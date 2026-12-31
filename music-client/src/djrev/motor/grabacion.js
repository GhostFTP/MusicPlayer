// MODO DJ - grabar la mezcla (rebanada 7, 7e): lo que sale del master, sin volver a comprimir, en un WAV de 16 bits. Una rama lateral: un
// AudioWorklet que copia las muestras y no suena; grabar no cambia el sonido. Los audifonos no se graban. No abre ningun contexto: usa el
// del motor. Los trozos se guardan como Blob, que el navegador puede pasar a disco: una hora son unos 635 MB.
//
// El modulo va como texto en una URL de Blob: asi viaja en el mismo trozo diferido y no hace falta otro archivo.

export const CANALES = 2;
export const TOPE_BYTES = 4_000_000_000;   // el tamaño de un WAV se escribe en 32 bits: un poco menos de 4 GiB (6 h a 44 100)

export function cabeceraWav(bytes, fs) {
  const v = new DataView(new ArrayBuffer(44)), txt = (i, s) => [...s].forEach((c, k) => v.setUint8(i + k, c.charCodeAt(0))), marco = CANALES * 2;
  txt(0, 'RIFF'); v.setUint32(4, 36 + bytes, true); txt(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, CANALES, true);
  v.setUint32(24, fs, true); v.setUint32(28, fs * marco, true); v.setUint16(32, marco, true); v.setUint16(34, 16, true); txt(36, 'data'); v.setUint32(40, bytes, true);
  return v.buffer;
}
export const nombreGrabacion = (d) => `Mezcla ${d.getFullYear()}-${[d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-')} ${[d.getHours(), d.getMinutes()].map((x) => String(x).padStart(2, '0')).join('.')}.wav`;

// Medio segundo por envio. Una mezcla que pasa de 0 dBFS se recorta, como en la salida. Entrada mono = lo mismo en los dos lados.
const MODULO = `registerProcessor('dj-grabadora', class extends AudioWorkletProcessor {
  constructor() { super(); this.n = Math.round(sampleRate / 2) * 2; this.nuevo(); this.vive = true; this.port.onmessage = () => { this.mandar(); this.port.postMessage(null); this.vive = false; }; }
  nuevo() { this.b = new Int16Array(this.n); this.i = 0; }
  mandar() { if (!this.i) return; const d = this.b.slice(0, this.i).buffer; this.port.postMessage(d, [d]); this.nuevo(); }
  process([e]) {
    if (!this.vive) return false;
    const L = e[0], R = e[1] || L, n = L ? L.length : 128;
    for (let k = 0; k < n; k++) for (let c = 0; c < 2; c++) {
      const x = L ? (c ? R : L)[k] : 0;
      this.b[this.i++] = Math.round(Math.max(-1, Math.min(1, x)) * 32767);
    }
    if (this.i >= this.n - 256) this.mandar();
    return true;
  }
});`;
const listos = new WeakMap();   // contexto → la promesa del modulo cargado
function cargar(ctx) {
  if (!listos.has(ctx)) {
    const url = URL.createObjectURL(new Blob([MODULO], { type: 'text/javascript' }));
    const p = ctx.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url));
    p.catch(() => listos.delete(ctx));   // se puede volver a intentar
    listos.set(ctx, p);
  }
  return listos.get(ctx);
}

// `avisar`: cuando empieza o termina. Los numeros en vivo se leen con datos().
export function crearGrabadora({ avisar = () => {} } = {}) {
  let va = null;   // { ctx, de, nodo, trozos, bytes, fin }
  let abriendo = false;
  const datos = () => ({ grabando: !!va, abriendo, llena: !!va?.llena, bytes: va?.bytes ?? 0, segundos: va ? va.bytes / (va.ctx.sampleRate * CANALES * 2) : 0 });
  return {
    datos,
    // De `de` (el master). → true, o false si ya grababa, el navegador no puede o el contexto se cerro.
    async iniciar(ctx, de) {
      if (va || abriendo || !ctx?.audioWorklet || ctx.state === 'closed') return false;
      abriendo = true;
      try {
        await cargar(ctx);
        if (ctx.state === 'closed') return false;
        const nodo = new AudioWorkletNode(ctx, 'dj-grabadora', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: CANALES, channelCountMode: 'explicit' });
        const g = { ctx, de, nodo, trozos: [], bytes: 0, fin: null };
        nodo.port.onmessage = ({ data }) => {
          if (data === null) { g.fin?.(); return; }
          if (g.bytes + data.byteLength > TOPE_BYTES) { g.llena = true; return; }
          g.trozos.push(new Blob([data])); g.bytes += data.byteLength;
        };
        de.connect(nodo);
        va = g;
        return true;
      } catch { return false; } finally { abriendo = false; avisar(); }
    },
    // → { blob, segundos } o null si no grababa. Si el contexto se cerro o esta suspendido, lo que haya llegado hasta ahi.
    async detener(esperaMs = 500) {
      const g = va;
      if (!g || g.fin) return null;
      await new Promise((si) => { g.fin = si; setTimeout(si, esperaMs); g.nodo.port.postMessage(0); });
      try { g.de.disconnect(g.nodo); } catch { /* ya suelto */ }
      if (g.rescatada) return null;
      g.nodo.port.onmessage = null;
      va = null;
      avisar();
      return armar(g);
    },
    // Lo grabado hasta ahora, sin esperar (le puede faltar el ultimo medio segundo): para cuando la consola se cierra. Vale despues de cerrar
    // el contexto. null si no grababa.
    rescatar() {
      const g = va;
      if (!g) return null;
      g.rescatada = true; va = null; g.nodo.port.onmessage = null;
      return g.bytes ? armar(g) : null;
    },
  };
}
function armar(g) { return { blob: new Blob([cabeceraWav(g.bytes, g.ctx.sampleRate), ...g.trozos], { type: 'audio/wav' }), segundos: g.bytes / (g.ctx.sampleRate * CANALES * 2) }; }
