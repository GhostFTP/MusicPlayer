// MODO DJ · el giro del plato de un deck (DJ-TREN-1, bloque 3). PURO: sin imports, sin reloj propio y sin audio (lo prueba
// dj-unit con node y un deck falso). Lo usan el raton (PlatoDj) y el jog fisico (midi.js), los dos por la consola.
//
// `deck` = la API del motor por deck: estado(), posicion(), seek(s) y empujar(v).
//   · EN PAUSA: girar busca en la pista. El plato y la pista van 1 a 1: una vuelta son 60 / RPM segundos (1,8 s).
//   · SONANDO: girar empuja (adelante) o frena (atras) un instante; la velocidad normal vuelve sola, la programa el motor
//     (deck.empujar): nunca se detiene ni va hacia atras. Eso lo hace el scratch (tomar).
//   · La fuerza del empujon sale de la VELOCIDAD del giro: los grados de los ultimos VENTANA_MS (los mensajes del jog llegan
//     en rafagas; con una ventana no importa como vengan repartidos). VUELTA_POR_S_MAX vueltas por segundo = el maximo.

export const VENTANA_MS = 60;
export const EMPUJE_MAX = 0.1;        // 10 % de velocidad, a cada lado
export const VUELTA_POR_S_MAX = 1;

const finito = (x) => typeof x === 'number' && Number.isFinite(x);
const recortar = (x, a, b) => (x < a ? a : x > b ? b : x);

// Lo que cambia el angulo entre dos direcciones, por el camino corto: (-180, 180].
export function difGrados(desde, hasta) {
  const d = (((hasta - desde) % 360) + 360) % 360;
  return d > 180 ? d - 360 : d;
}

export function crearJog(deck, { rpm = 100 / 3 } = {}) {
  let giros = [];   // [{ t, g }] de los ultimos VENTANA_MS, solo sonando
  return {
    // SCRATCH (rebanada 7, 7f): la mano en el centro del plato (raton o dedo) o tocando el de la DDJ. Desde ahi girar lleva la pista, 1 a 1,
    // suene o no. false = el deck no puede rascar: girar sigue empujando o buscando.
    tomar() { giros = []; return !!deck?.rascar?.(); },
    soltar() { return !!deck?.soltarPlato?.(); },
    // `grados` > 0 = hacia adelante. `t` = el timeStamp (ms) del evento. true si movio algo.
    girar(grados, t) {
      if (!finito(grados) || grados === 0) return false;
      const e = deck?.estado?.();
      if (!e?.cargado) { giros = []; return false; }
      if (deck.rascando?.()) return deck.mover((grados / 360) * (60 / rpm));
      if (!e.sonando) {
        giros = [];
        const antes = deck.posicion();
        deck.buscar(recortar(antes + (grados / 360) * (60 / rpm), 0, e.duracion));   // en un bucle, da la vuelta
        return deck.posicion() !== antes;
      }
      const ahora = finito(t) ? t : 0;
      giros = giros.filter((x) => ahora - x.t < VENTANA_MS && ahora >= x.t);
      giros.push({ t: ahora, g: grados });
      const suma = giros.reduce((s, x) => s + x.g, 0);
      const vueltasPorS = (suma / 360) / (VENTANA_MS / 1000);
      return deck.empujar(recortar(vueltasPorS / VUELTA_POR_S_MAX, -1, 1) * EMPUJE_MAX);
    },
  };
}
