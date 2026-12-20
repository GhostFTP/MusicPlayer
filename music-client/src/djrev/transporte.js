// MODO DJ · transporte de un deck (DJ-V2 rebanada 1, sub-paso 1): la máquina del CUE de transporte. PURO: no importa nada, no
// crea AudioContext, no escribe AudioParam, no usa Date ni performance (lo prueba dj-unit con node y un deck falso).
// Lo importa ConsolaDj.jsx desde 3a-2 (el botón CUE y el PLAY de cada deck); el MIDI lo cablea en el sub-paso 4.
//
// NOMBRES: en el motor «cue» es el de AUDÍFONOS (fijarCue, cue(), estadoBotonCue). El punto de transporte se llama
// `puntoCue` y vive SÓLO acá; no tiene nada que ver con el cue a audífonos.
//
// `deck` = la API que el motor ya expone por deck (motor.js, crearDeck): play() → bool, pausa(), seek(s), posicion() y
// estado() = { cargado, sonando, duracion, meta }. Este módulo sólo llama a esos métodos.
//
// REGLAS (cada una con su caso en dj-unit, transporte_r1 … transporte_r13):
//   R1  Sin pista cargada: todo es no-op, devuelve false y no lanza.
//   R2  apretarCue SONANDO: pausa() y DESPUÉS seek(puntoCue). No inicia preescucha.
//   R3  apretarCue en PAUSA (no al final): puntoCue = posicion() y play(); si play() da true, previsualizando = true; si
//       da false, no se marca la preescucha y devuelve false.
//   R4  apretarCue en PAUSA y al FINAL (posicion() >= duracion - MARGEN_FINAL_S): seek(puntoCue), sin fijar el punto y
//       sin reproducir.
//   R5  soltarCue con preescucha: pausa(), DESPUÉS seek(puntoCue) y previsualizando = false. Sin preescucha: no-op.
//   R6  play() con CUE apretado y preescucha (D6): la preescucha pasa a reproducción normal (previsualizando = false, así
//       soltar no pausa). No llama deck.play() otra vez. Devuelve true.
//   R7  play() normal: sonando → pausa(); si no → deck.play() y su resultado.
//   R8  apretarCue repetido sin soltar (auto-repetición del teclado, rebote MIDI): se ignora.
//   R9  soltarCue sin haber apretado: se ignora.
//   R10 cancelar(): soltarCue() si había CUE apretado; idempotente (pointercancel, blur, desconexión MIDI).
//   R11 reiniciar(): puntoCue = 0 y los dos flags en false, sin llamar al deck (al cargar otra pista).
//   R12 Si el deck dejó de estar cargado con CUE apretado, soltar/cancelar limpian los flags SIN pausa ni seek.
//   R13 Si la pista terminó sola durante la preescucha, soltarCue no lanza y deja el deck en puntoCue.
// El motor, al dar play() con la pista parada al final, arranca desde 0 (motor.js, play): R7 no lo cambia.

// Margen para considerar que la pista está «al final» (s): R4.
export const MARGEN_FINAL_S = 0.05;

export function crearTransporte(deck) {
  let puntoCue = 0;
  let cueApretado = false;
  let previsualizando = false;

  const leer = () => {
    const e = deck && typeof deck.estado === 'function' ? deck.estado() : null;
    return e && typeof e === 'object' ? e : { cargado: false, sonando: false, duracion: 0 };
  };

  function apretarCue() {
    if (cueApretado) return false;
    const e = leer();
    if (!e.cargado) return false;
    cueApretado = true;
    if (e.sonando) {
      deck.pausa();
      deck.seek(puntoCue);
      return true;
    }
    const pos = deck.posicion();
    if (pos >= e.duracion - MARGEN_FINAL_S) {
      deck.seek(puntoCue);
      return true;
    }
    puntoCue = pos;
    if (deck.play() === true) {
      previsualizando = true;
      return true;
    }
    return false;
  }

  function soltarCue() {
    if (!cueApretado) return false;
    cueApretado = false;
    if (!previsualizando) return false;
    previsualizando = false;
    if (!leer().cargado) return false;
    deck.pausa();
    deck.seek(puntoCue);
    return true;
  }

  function play() {
    const e = leer();
    if (!e.cargado) return false;
    if (cueApretado && previsualizando) {
      previsualizando = false;
      if (e.sonando) return true;
    }
    if (e.sonando) {
      deck.pausa();
      return true;
    }
    return deck.play() === true;
  }

  function cancelar() {
    return cueApretado ? soltarCue() : false;
  }

  function reiniciar() {
    puntoCue = 0;
    cueApretado = false;
    previsualizando = false;
  }

  return {
    apretarCue,
    soltarCue,
    play,
    cancelar,
    reiniciar,
    estado: () => ({ puntoCue, cueApretado, previsualizando }),
  };
}
