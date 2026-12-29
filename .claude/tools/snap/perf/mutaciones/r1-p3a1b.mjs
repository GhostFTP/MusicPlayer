// Mutaciones de control del sub-sub-paso 3a-1b de la rebanada 1 del Modo DJ web (los textos de "Cue" que significan
// AUDIFONOS pasan a decir "Audifonos"; dj-func guarda los accesos a botones() para que un boton ausente haga caer un
// caso y no tumbe la suite). Se corren con:
//   node mutar.mjs mutaciones/r1-p3a1b.mjs
// cue.js y CueDj.jsx SI los sirve Vite (van en el chunk DjPage): avisar a Oscar antes de correrlas para que cierre /dj.
// Corre solo dj-func. SOLO DATOS LITERALES (sin logica), con el formato de mutar.mjs. Archivo en ASCII: las anclas son
// prefijos ASCII y el texto viejo se escribe con escapes \u00xx (en cue.js queda el MISMO string en tiempo de ejecucion;
// el resto de la cadena nueva queda en una constante muerta).
// M1 = NOTA_CUE_VACIO vuelve a decir "Cue activo: ...".
// M2 = MOTIVO_CUE_SIN_SALIDA vuelve a decir "Para usar Cue, ...".
// M3 = el titulo del panel vuelve a "Audifonos (cue)".
// M4 = la U8 de r1-p3a1.mjs (el boton de audifonos sigue tambien en el deck): ahora tiene que caer UN caso y la suite
//      contar sus 163, sin excepcion.
export const suites = ['dj-func'];
export const mutaciones = [
  {
    id: 'M1',
    que: 'NOTA_CUE_VACIO vuelve a decir "Cue activo"',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/cue.js',
      ancla: "export const NOTA_CUE_VACIO = '",
      reemplazo: "export const NOTA_CUE_VACIO = 'Cue activo: carga una canci\\u00f3n y dale play para o\\u00edrla en los aud\\u00edfonos.'; const M1_RESTO = '",
    }],
  },
  {
    id: 'M2',
    que: 'MOTIVO_CUE_SIN_SALIDA vuelve a decir "Para usar Cue"',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/cue.js',
      ancla: "export const MOTIVO_CUE_SIN_SALIDA = '",
      reemplazo: "export const MOTIVO_CUE_SIN_SALIDA = 'Para usar Cue, elige una salida de aud\\u00edfonos abajo, en \\u00abAud\\u00edfonos (cue)\\u00bb.'; const M2_RESTO = '",
    }],
  },
  {
    id: 'M3',
    que: 'el titulo del panel vuelve a "Audifonos (cue)"',
    cambios: [{
      archivo: 'music-client/src/djrev/CueDj.jsx',
      ancla: '</h2>\n        {textoEstado && <span className="dj-cue-estado"',
      reemplazo: ' (cue)</h2>\n        {textoEstado && <span className="dj-cue-estado"',
    }],
  },
  {
    id: 'M4',
    que: 'el boton de audifonos sigue tambien dentro del deck (la U8 de r1-p3a1)',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: '        <span className="dj-deck-estado">{textoEstado}</span>',
      reemplazo: '        <button type="button" className="dj-btn dj-audifonos" data-lado={lado}>Audifonos</button>\n        <span className="dj-deck-estado">{textoEstado}</span>',
    }],
  },
];
