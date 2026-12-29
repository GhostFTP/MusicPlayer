// MODO DJ · la tira de canal en el grafo (DJ-V2 1a T2): arma los nodos de UN canal sobre un contexto y dice a qué
// valor tiene que ir cada AudioParam. Las curvas son las de canal.js; acá sólo está la topología. La usa motor.js para
// el master y, desde T3, para replicar la misma cadena en el cue: una sola función, así las dos no pueden divergir.
//
//   entrada = trim ─┬─ lowpass 250 ─ lowpass 250 ─ allpass 2500 ─ graves ─┐
//                   └─ highpass 250 ─ highpass 250 ─┬─ lowpass 2500 ─ lowpass 2500 ─ medios ─┤
//                                                   └─ highpass 2500 ─ highpass 2500 ─ agudos ─┴─ suma ─ cfxLP ─ cfxHP = salida
//   · trim y graves/medios/agudos (GainNode): gananciaTrim y gananciaBanda (kill = 0 exacto). suma (GainNode, 1).
//   · AISLADOR: árbol Linkwitz-Riley de 4º orden (cada LR4 = dos biquad Butterworth, Q = Q_LR4 en dB) con los cruces de
//     CRUCES. La banda de graves pasa por un 'allpass' en el cruce de arriba (Q_ALLPASS, Q clásica): sin él la suma de
//     las tres bandas no es plana. Con las tres en 1 el aislador es un allpass: plano en magnitud (medido en 1a-DIAG:
//     0,000 dB de 20 Hz a 19 kHz), con ~2 ms de retardo de grupo en los graves.
//   · CFX: un 'lowpass' y un 'highpass' FIJOS en serie (Q_CFX, la de V1). Al centro (frecuenciasCfx) el lowpass en
//     Nyquist es bypass real y el highpass descansa en HP_REPOSO (2 Hz; en 0 Hz volver al centro daba clic).
// El .type de cada biquad se pone al crearlo y nunca más; .value se escribe sólo al crear (los valores iniciales). Todo
// cambio posterior es una rampa que hace el que llama (motor.js: setTargetAtTime con TAU).
// La tasa es SIEMPRE la del contexto recibido (ctx.sampleRate): el límite del lowpass es su Nyquist.

import { gananciaTrim, gananciaBanda, frecuenciasCfx, CRUCES, Q_LR4, Q_ALLPASS } from './canal.js';

// Q de los dos biquad del CFX: la del filtro de V1 (en 'lowpass'/'highpass' es una resonancia en dB en el corte). Al
// centro: en Nyquist el lowpass deja pasar la señal tal cual sea cual sea su Q; el highpass en 2 Hz sí la usa.
export const Q_CFX = 0.707;
export const BANDAS = Object.freeze(['graves', 'medios', 'agudos']);
// Posiciones de un canal recién creado: todo al centro (plano). No se guardan.
export const CANAL_INICIAL = Object.freeze({ trim: 0.5, graves: 0.5, medios: 0.5, agudos: 0.5, cfx: 0.5 });

// A qué valor va cada AudioParam del canal con estas posiciones y esta tasa. Lanza (RangeError, de canal.js) si la tasa
// no es un número finito positivo.
export function objetivosCanal(pos, tasa) {
  const fr = frecuenciasCfx(pos.cfx, tasa);
  return {
    trim: gananciaTrim(pos.trim), graves: gananciaBanda(pos.graves), medios: gananciaBanda(pos.medios), agudos: gananciaBanda(pos.agudos),
    lp: fr.lp, hp: fr.hp,
  };
}

// Crea los nodos de un canal en `ctx` con las posiciones `pos` como valores INICIALES y los conecta entre sí (no a la
// fuente ni a lo que sigue: eso lo hace el que llama con `entrada` y `salida`).
export function armarCanal(ctx, pos = CANAL_INICIAL) {
  const tasa = ctx.sampleRate;
  const v = objetivosCanal(pos, tasa);
  const ganancia = (g) => { const n = ctx.createGain(); n.gain.value = g; return n; };
  const biquad = (tipo, hz, q) => { const f = ctx.createBiquadFilter(); f.type = tipo; f.frequency.value = hz; f.Q.value = q; return f; };
  const lr4 = (tipo, hz) => { const a = biquad(tipo, hz, Q_LR4); const b = biquad(tipo, hz, Q_LR4); a.connect(b); return [a, b]; };
  const trim = ganancia(v.trim);
  const [bajo1, bajo2] = lr4('lowpass', CRUCES.gravesMedios);
  const compensa = biquad('allpass', CRUCES.mediosAgudos, Q_ALLPASS);
  const [alto1, alto2] = lr4('highpass', CRUCES.gravesMedios);
  const [medio1, medio2] = lr4('lowpass', CRUCES.mediosAgudos);
  const [agudo1, agudo2] = lr4('highpass', CRUCES.mediosAgudos);
  const graves = ganancia(v.graves);
  const medios = ganancia(v.medios);
  const agudos = ganancia(v.agudos);
  const suma = ganancia(1);
  const lp = biquad('lowpass', v.lp, Q_CFX);
  const hp = biquad('highpass', v.hp, Q_CFX);
  trim.connect(bajo1);
  bajo2.connect(compensa);
  compensa.connect(graves);
  trim.connect(alto1);
  alto2.connect(medio1);
  alto2.connect(agudo1);
  medio2.connect(medios);
  agudo2.connect(agudos);
  graves.connect(suma);
  medios.connect(suma);
  agudos.connect(suma);
  suma.connect(lp);
  lp.connect(hp);
  return { entrada: trim, salida: hp, tasa, trim, bandas: { graves, medios, agudos }, suma, lp, hp };
}
