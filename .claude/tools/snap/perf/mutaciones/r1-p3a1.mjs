// Mutaciones de control del sub-sub-paso 3a-1 de la rebanada 1 del Modo DJ web (el boton de AUDIFONOS de cada lado pasa
// del deck a la Mezcla: CanalDj = la tira y, debajo, el boton con su nota o su motivo). Se corren con:
//   node mutar.mjs mutaciones/r1-p3a1.mjs
// ConsolaDj.jsx SI lo sirve Vite (va en el chunk DjPage): avisar a Oscar antes de correrlas para que cierre la pestana /dj.
// Corre solo dj-func (el boton, su nota y su motivo los leen botones() y aud() de dj-func).
// SOLO DATOS LITERALES (sin logica), con el formato de mutar.mjs. Archivo en ASCII (las anclas tambien). Sin esperados en
// U8-U8d (el reporte nombra los casos que cayeron); U8e espera su caso, cs12b.
// U8  = el boton de audifonos sigue (tambien) dentro del deck: duplicado.
// U8b = aria-describedby apunta a un id que no existe.
// U8c = el boton del lado B llama onCue('A').
// U8d = la nota del canal sale con el estado del OTRO deck (la nota de un lado bajo la tira equivocada).
// U8e = sin align-self: start, Volumen A, Crossfader y Volumen B se estiran al alto del canal en la fila unica.
export const suites = ['dj-func'];
export const mutaciones = [
  {
    id: 'U8',
    que: 'el boton de audifonos sigue tambien dentro del deck (duplicado)',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: '        <span className="dj-deck-estado">{textoEstado}</span>',
      reemplazo: '        <button type="button" className="dj-btn dj-audifonos" data-lado={lado}>Audifonos</button>\n        <span className="dj-deck-estado">{textoEstado}</span>',
    }],
  },
  {
    id: 'U8b',
    que: 'aria-describedby apunta a un id que no existe',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: 'aria-describedby={botonCue.motivo ? idMotivo : undefined}',
      reemplazo: "aria-describedby={botonCue.motivo ? idMotivo + '-viejo' : undefined}",
    }],
  },
  {
    id: 'U8c',
    que: "el boton del lado B llama onCue('A')",
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: 'onClick={() => onCue(lado)}',
      reemplazo: "onClick={() => onCue('A')}",
    }],
  },
  {
    id: 'U8d',
    que: 'la nota de cada canal se calcula con el estado del otro deck',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: '    const e = motor?.decks[lado].estado() ?? null;',
      reemplazo: "    const e = motor?.decks[lado === 'A' ? 'B' : 'A'].estado() ?? null;",
    }],
  },
  {
    id: 'U8e',
    que: 'los faders de la fila unica se estiran al alto del canal (sin align-self: start)',
    cambios: [{
      archivo: 'music-client/src/djrev/dj.css',
      ancla: '.dj-mezcla-controles > .dj-control { align-self: start; }',
      reemplazo: '',
    }],
    esperados: ['cs12b_mezcla_una_fila_faders_con_su_alto'],
  },
];
