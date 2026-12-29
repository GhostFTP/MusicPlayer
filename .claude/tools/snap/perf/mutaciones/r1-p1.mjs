// Mutaciones de control del sub-paso 1 de la rebanada 1 del Modo DJ web (lo puro: djrev/transporte.js, la maquina CUE
// estilo CDJ, y djrev/plato.js, las cuentas del plato). Se corren con:
//   node mutar.mjs mutaciones/r1-p1.mjs
// En este sub-paso nadie importa los dos modulos todavia (build identico): corre solo dj-unit.
// SOLO DATOS LITERALES (sin logica), con el formato de mutar.mjs. Archivo en ASCII (las anclas tambien).
// M1  = apretarCue sonando no llama pausa (R2).
// M2  = apretarCue sonando no vuelve al puntoCue (R2).
// M3  = apretarCue en pausa no fija el puntoCue (queda el anterior, 0 en un transporte nuevo) (R3).
// M4  = soltarCue no pausa (R5).
// M5  = soltarCue no vuelve al puntoCue (R5).
// M6  = reiniciar no limpia el puntoCue (R11).
// M7  = play con CUE apretado no cancela la preescucha: al soltar se pausa (R6).
// M8  = sin el guard de la auto-repeticion (R8).
// M9  = al final de la pista fija el puntoCue (R4).
// M10 = cancelar no suelta (R10).
// M11 = anguloPlato usa el reloj (performance.now) en vez de la posicion.
// M12 = fraccionProgreso no recorta pos > dur.
// M13 = fraccionProgreso devuelve NaN con dur 0.
export const suites = ['dj-unit'];
export const mutaciones = [
  {
    id: 'M1',
    que: 'apretarCue sonando no llama pausa',
    cambios: [{
      archivo: 'music-client/src/djrev/transporte.js',
      ancla: '      deck.pausa();\n      deck.seek(puntoCue);\n      return true;\n    }\n    const pos',
      reemplazo: '      deck.seek(puntoCue);\n      return true;\n    }\n    const pos',
    }],
    esperados: ['transporte_r2_sonando_pausa_y_vuelve_al_punto'],
  },
  {
    id: 'M2',
    que: 'apretarCue sonando no vuelve al puntoCue',
    cambios: [{
      archivo: 'music-client/src/djrev/transporte.js',
      ancla: '      deck.pausa();\n      deck.seek(puntoCue);\n      return true;\n    }\n    const pos',
      reemplazo: '      deck.pausa();\n      return true;\n    }\n    const pos',
    }],
    esperados: ['transporte_r2_sonando_pausa_y_vuelve_al_punto', 'transporte_r5_soltar_pausa_y_vuelve'],
  },
  {
    id: 'M3',
    que: 'apretarCue en pausa no fija el puntoCue',
    cambios: [{
      archivo: 'music-client/src/djrev/transporte.js',
      ancla: '    puntoCue = pos;\n    if (deck.play() === true) {\n',
      reemplazo: '    if (deck.play() === true) {\n',
    }],
  },
  {
    id: 'M4',
    que: 'soltarCue no pausa',
    cambios: [{
      archivo: 'music-client/src/djrev/transporte.js',
      ancla: '    if (!leer().cargado) return false;\n    deck.pausa();\n',
      reemplazo: '    if (!leer().cargado) return false;\n',
    }],
  },
  {
    id: 'M5',
    que: 'soltarCue no vuelve al puntoCue',
    cambios: [{
      archivo: 'music-client/src/djrev/transporte.js',
      ancla: '    deck.pausa();\n    deck.seek(puntoCue);\n    return true;\n  }\n\n  function play() {\n',
      reemplazo: '    deck.pausa();\n    return true;\n  }\n\n  function play() {\n',
    }],
  },
  {
    id: 'M6',
    que: 'reiniciar no limpia el puntoCue',
    cambios: [{
      archivo: 'music-client/src/djrev/transporte.js',
      ancla: '  function reiniciar() {\n    puntoCue = 0;\n',
      reemplazo: '  function reiniciar() {\n',
    }],
    esperados: ['transporte_r11_reiniciar_limpia_sin_deck'],
  },
  {
    id: 'M7',
    que: 'play con CUE apretado no cancela la preescucha',
    cambios: [{
      archivo: 'music-client/src/djrev/transporte.js',
      ancla: '      previsualizando = false;\n      if (e.sonando) return true;\n',
      reemplazo: '      if (e.sonando) return true;\n',
    }],
    esperados: ['transporte_r6_play_con_cue_sigue_sonando'],
  },
  {
    id: 'M8',
    que: 'sin el guard de la auto-repeticion (R8)',
    cambios: [{
      archivo: 'music-client/src/djrev/transporte.js',
      ancla: '  function apretarCue() {\n    if (cueApretado) return false;\n',
      reemplazo: '  function apretarCue() {\n',
    }],
  },
  {
    id: 'M9',
    que: 'al final de la pista fija el puntoCue (R4)',
    cambios: [{
      archivo: 'music-client/src/djrev/transporte.js',
      ancla: '    if (pos >= e.duracion - MARGEN_FINAL_S) {\n      deck.seek(puntoCue);\n',
      reemplazo: '    if (pos >= e.duracion - MARGEN_FINAL_S) {\n      puntoCue = pos;\n      deck.seek(puntoCue);\n',
    }],
    esperados: ['transporte_r4_al_final_vuelve_sin_fijar_ni_sonar'],
  },
  {
    id: 'M10',
    que: 'cancelar no suelta',
    cambios: [{
      archivo: 'music-client/src/djrev/transporte.js',
      ancla: '    return cueApretado ? soltarCue() : false;\n',
      reemplazo: '    return false;\n',
    }],
    esperados: ['transporte_r10_cancelar_suelta_una_vez'],
  },
  {
    id: 'M11',
    que: 'anguloPlato usa el reloj (performance.now) en vez de pos',
    cambios: [{
      archivo: 'music-client/src/djrev/plato.js',
      ancla: '  const g = ((pos * rpm) / 60 * 360) % 360;\n',
      reemplazo: '  const g = ((performance.now() / 1000 * rpm) / 60 * 360) % 360;\n',
    }],
  },
  {
    id: 'M12',
    que: 'fraccionProgreso no recorta pos > dur',
    cambios: [{
      archivo: 'music-client/src/djrev/plato.js',
      ancla: '  return Math.min(1, Math.max(0, pos / dur));\n',
      reemplazo: '  return Math.max(0, pos / dur);\n',
    }],
  },
  {
    id: 'M13',
    que: 'fraccionProgreso devuelve NaN con dur 0',
    cambios: [{
      archivo: 'music-client/src/djrev/plato.js',
      ancla: '  if (!finito(dur) || dur <= 0) return 0;\n',
      reemplazo: '  if (!finito(dur) || dur < 0) return 0;\n',
    }],
    esperados: ['plato_progreso_dur_invalida_cero_nunca_nan'],
  },
];
