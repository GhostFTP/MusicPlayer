// MODO DJ - los efectos al ritmo (rebanada 7, 7c): el grafo de UN efecto puesto en un punto de la mezcla (la salida de un deck o la
// del master). Sin DOM ni React; la prueba dj-render, en un OfflineAudioContext. Apagado, el sonido pasa por dos ganancias en 1:
// identico. Los nodos del efecto se crean al encenderlo y se sueltan cuando se apago su cola.
//
//   entrada ─┬─ seco ───────────────────────┬─ salida
//            └─ envio ─ [efecto] ─ mojado ──┘
//   · eco: se repite cada `segundos`, cada vez mas bajo. reverb: una sala cuya cola dura unos `segundos` mas. Los dos se SUMAN a la
//     cancion y, al apagarlos, la cola termina sola.
//   · flanger: una copia con un retardo de ms que va y viene una vez cada `segundos`; se suma.
//   · corte: abre y cierra una vez cada `segundos` (abierto la primera mitad). filtro: un pasabajos que se cierra y se abre en ese
//     tiempo. Los dos REEMPLAZAN a la cancion, tanto como diga la intensidad.
// `segundos` = los tiempos elegidos, a la velocidad a la que va el deck. `ancla` = un instante del contexto en que cae un tiempo: ahi
// empieza cada vuelta del flanger, el corte y el filtro. Todo cambio va con rampa.

export const EFECTOS = Object.freeze(['eco', 'reverb', 'flanger', 'corte', 'filtro']);
export const TIEMPOS_EFECTO = Object.freeze([0.25, 0.5, 1, 2, 4, 8]);
export const RETARDO_MAX_S = 8;
const TAU = 0.01, TAU_RETARDO = 0.05;
const FS_ONDA = 1024;   // muestras de una vuelta de la onda lenta
const recortar = (x, a, b) => (x < a ? a : x > b ? b : x);

// Cuanto queda del original y cuanto del efecto con esta intensidad (0 a 1).
export function mezclaEfecto(tipo, intensidad) {
  const i = recortar(Number(intensidad) || 0, 0, 1);
  if (tipo === 'corte' || tipo === 'filtro') return { seco: 1 - i, mojado: i };
  return { seco: 1, mojado: (tipo === 'eco' ? 0.8 : tipo === 'reverb' ? 0.9 : 0.7) * i };
}
export const repite = (intensidad) => 0.35 + 0.35 * recortar(Number(intensidad) || 0, 0, 1);   // el eco: siempre menos de 1, se apaga
export const colaReverb = (segundos) => recortar(0.8 + segundos, 0.8, 5);
// Cuanto tarda en callarse, a -60 dB, desde que se apaga.
// Un eco apagado no pasa de COLA_ECO_MAX (o de dos vueltas): si le tocaba mas, se apaga mas rapido.
export const COLA_ECO_MAX = 6;
export const repiteAlApagar = (segundos, intensidad) => Math.min(repite(intensidad), 0.001 ** (segundos / Math.max(COLA_ECO_MAX, 2 * segundos)));
export function colaEfecto(tipo, segundos, intensidad) {
  if (tipo === 'eco') return (Math.ceil(Math.log(0.001) / Math.log(repiteAlApagar(segundos, intensidad))) + 1) * segundos;
  return tipo === 'reverb' ? colaReverb(segundos) : 0.1;
}
// El ritmo de un efecto de `n` tiempos sobre un deck: { segundos, ancla } en el reloj del contexto (`ahora` = currentTime; `pos`, donde va
// el deck; `tasa`, su velocidad). Cada vuelta empieza en un multiplo de n tiempos contado desde el 1. Sin rejilla firme, el BPM que haya (o
// 120) y sin ancla propia.
export function ritmoEfecto({ rejilla, n, tasa = 1, pos = 0, ahora = 0 }) {
  const segundos = (n * 60) / ((rejilla?.bpm || 120) * tasa);
  if (!rejilla?.bpm || !rejilla.firme) return { segundos, ancla: 0 };
  const vuelta = ((pos - rejilla.uno) * rejilla.bpm) / 60 / n;
  return { segundos, ancla: ahora - (vuelta - Math.floor(vuelta)) * segundos };
}
// Si el ritmo `b` ya no es el de `a`: otro largo (0,2 %; la sala, que es cara de rehacer, 5 %) o, en los que van con la onda, corrido mas de
// 15 ms. `libre`: el deck no avanza parejo (en pausa, o en un bucle que no mide vueltas enteras): la onda sigue sola.
export function seCorrio(tipo, a, b, libre = false) {
  if (Math.abs(b.segundos / a.segundos - 1) > (tipo === 'reverb' ? 0.05 : 0.002)) return true;
  if (libre || tipo === 'eco' || tipo === 'reverb') return false;
  const v = (b.ancla - a.ancla) / b.segundos;
  return Math.abs(v - Math.round(v)) * b.segundos > 0.015;
}
// Una vuelta de la onda lenta, en 0..1. corte: abierto media vuelta, con bordes suaves; los otros, una curva que sube y baja.
export function vueltaOnda(tipo, n = FS_ONDA) {
  const borde = 0.02;
  return Float32Array.from({ length: n }, (_, k) => {
    const x = k / n;
    if (tipo !== 'corte') return 0.5 + 0.5 * Math.cos(2 * Math.PI * x);
    return x < borde ? x / borde : x < 0.5 ? 1 : x < 0.5 + borde ? 1 - (x - 0.5) / borde : 0;
  });
}
// La sala: ruido que se apaga, distinto en cada oido, siempre el mismo (semilla fija) y con energia 1.
function sala(ctx, segundos) {
  const n = Math.round(colaReverb(segundos) * ctx.sampleRate), b = ctx.createBuffer(2, n, ctx.sampleRate);
  let s = 1;
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let e = 0, y = 0;
    for (let i = 0; i < n; i++) {
      s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
      y += 0.45 * ((s / 0x3fffffff - 1) - y);   // un poco menos de agudos
      d[i] = y * Math.exp((-6.9 * i) / n) * Math.min(1, i / (0.003 * ctx.sampleRate)); e += d[i] * d[i];
    }
    const g = 1 / Math.sqrt(e || 1);
    for (let i = 0; i < n; i++) d[i] *= g;
  }
  return b;
}

export function armarPuntoEfecto(ctx) {
  const ganancia = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const lleva = (param, v, tau = TAU, t = ctx.currentTime) => param.setTargetAtTime(v, t, tau);
  const entrada = ganancia(1), seco = ganancia(1), salida = ganancia(1);
  entrada.connect(seco);
  seco.connect(salida);
  let puesto = null;   // el que esta encendido
  const colas = new Set();   // los apagados que todavia se oyen

  // La onda lenta. Cambiar el ritmo pone otra, en fase con el ancla, y cruza de una a la otra.
  function onda(tipo, destino) {
    const buf = ctx.createBuffer(1, FS_ONDA, ctx.sampleRate); buf.copyToChannel(vueltaOnda(tipo), 0);
    let va = null;
    const quitar = (v, t) => { lleva(v.g.gain, 0, TAU / 2, t); v.f.stop(t + 0.1); v.f.onended = () => { v.f.disconnect(); v.g.disconnect(); }; };
    return {
      poner(segundos, ancla) {
        const t = ctx.currentTime, f = ctx.createBufferSource(), g = ganancia(va ? 0 : 1), fase = (((t - ancla) / segundos) % 1 + 1) % 1, dura = FS_ONDA / ctx.sampleRate;
        f.buffer = buf; f.loop = true; f.playbackRate.value = dura / segundos;
        f.connect(g); g.connect(destino); f.start(t, fase * dura);
        if (va) { lleva(g.gain, 1, TAU / 2, t); quitar(va, t); }
        va = { f, g };
      },
      soltar() { if (va) { va.f.onended = null; va.f.stop(); va.f.disconnect(); va.g.disconnect(); va = null; } },
    };
  }

  function armar(tipo, o) {
    const envio = ganancia(0), mojado = ganancia(0), nodos = [envio, mojado], m = mezclaEfecto(tipo, o.intensidad), salas = new Set();
    let lenta = null, ritmo = () => {}, fuerza = () => {};
    const nodo = (n) => { nodos.push(n); return n; };
    if (tipo === 'eco') {
      const d = nodo(ctx.createDelay(RETARDO_MAX_S)), bloque = nodo(ctx.createDelay(0.05)), r = nodo(ganancia(repite(o.intensidad))), f = nodo(ctx.createBiquadFilter());
      f.type = 'highpass'; f.frequency.value = 120;   // los graves repetidos embarran
      // Una vuelta de realimentacion tarda ademas un bloque: se le resta al retardo y se le devuelve a la salida, asi cada repeticion cae justo.
      const B = 128 / ctx.sampleRate, va = (s) => recortar(s, 0.02, RETARDO_MAX_S) - B;
      d.delayTime.value = va(o.segundos); bloque.delayTime.value = B;
      envio.connect(d); d.connect(f); f.connect(r); r.connect(d); f.connect(bloque); bloque.connect(mojado);
      ritmo = (s) => lleva(d.delayTime, va(s), TAU_RETARDO);
      fuerza = (i, g = repite(i)) => lleva(r.gain, g);
    } else if (tipo === 'reverb') {
      let c = null;
      ritmo = (s) => {
        const v = c, n = ctx.createConvolver(), g = ganancia(v ? 0 : 1);
        n.normalize = false; n.buffer = sala(ctx, s);
        envio.connect(n); n.connect(g); g.connect(mojado); c = { n, g }; salas.add(c);
        if (v) { lleva(g.gain, 1, 0.03); lleva(v.g.gain, 0, 0.03); setTimeout(() => { if (salas.delete(v)) { envio.disconnect(v.n); v.n.disconnect(); v.g.disconnect(); } }, 400); }
      };
      ritmo(o.segundos);
    } else if (tipo === 'flanger') {
      const d = nodo(ctx.createDelay(0.05)), r = nodo(ganancia(0.45)), hondo = nodo(ganancia(0.006));
      d.delayTime.value = 0.004;   // con realimentacion, un retardo nunca baja de un bloque (3 ms)
      envio.connect(d); d.connect(r); r.connect(d); d.connect(mojado); hondo.connect(d.delayTime);
      lenta = onda(tipo, hondo);
    } else if (tipo === 'corte') {
      const puerta = nodo(ganancia(0));
      envio.connect(puerta); puerta.connect(mojado); lenta = onda(tipo, puerta.gain);
    } else {
      const f = nodo(ctx.createBiquadFilter()), hondo = nodo(ganancia(7200));   // seis octavas, de 250 Hz a 16 kHz
      f.type = 'lowpass'; f.frequency.value = 250; f.Q.value = 4;
      envio.connect(f); f.connect(mojado); hondo.connect(f.detune); lenta = onda(tipo, hondo);
    }
    if (lenta) { ritmo = (s, ancla) => lenta.poner(s, ancla); ritmo(o.segundos, o.ancla); }
    entrada.connect(envio); mojado.connect(salida);
    lleva(envio.gain, 1); lleva(mojado.gain, m.mojado); lleva(seco.gain, m.seco);
    return { tipo, o, envio, mojado, ritmo, fuerza, soltar() { lenta?.soltar(); entrada.disconnect(envio); for (const s of salas) { s.n.disconnect(); s.g.disconnect(); } salas.clear(); for (const n of nodos) n.disconnect(); }, callar: (g) => fuerza(null, g) };
  }

  function apagar() {
    if (!puesto) return;
    const p = puesto; puesto = null;
    lleva(p.envio.gain, 0); lleva(seco.gain, 1);   // con rampa: soltarlo de golpe deja un clic adentro del eco
    if (p.tipo === 'eco') p.callar(repiteAlApagar(p.o.segundos, p.o.intensidad));
    else if (p.tipo !== 'reverb') lleva(p.mojado.gain, 0);
    p.fin = setTimeout(() => { colas.delete(p); p.soltar(); }, 1000 * colaEfecto(p.tipo, p.o.segundos, p.o.intensidad) + 100);
    colas.add(p);
  }

  return {
    entrada, salida,
    // { tipo, segundos, intensidad, ancla }. Con el mismo tipo encendido solo cambia lo que cambio. false = algo no vale.
    poner(o) {
      if (!EFECTOS.includes(o?.tipo) || ![o.segundos, o.intensidad, o.ancla].every(Number.isFinite) || o.segundos <= 0) return false;
      if (puesto?.tipo !== o.tipo) { apagar(); puesto = armar(o.tipo, o); return true; }
      const v = puesto.o; puesto.o = o;
      if (v.segundos !== o.segundos || (v.ancla !== o.ancla && o.tipo !== 'eco' && o.tipo !== 'reverb')) puesto.ritmo(o.segundos, o.ancla);
      if (v.intensidad !== o.intensidad) { const m = mezclaEfecto(o.tipo, o.intensidad); puesto.fuerza(o.intensidad); lleva(puesto.mojado.gain, m.mojado); lleva(seco.gain, m.seco); }
      return true;
    },
    apagar,
    puesto: () => puesto?.o ?? null,
    soltar() { for (const p of [...colas, ...(puesto ? [puesto] : [])]) { clearTimeout(p.fin); p.soltar(); } colas.clear(); puesto = null; for (const n of [entrada, seco, salida]) n.disconnect(); },
  };
}
