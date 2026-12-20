// Mutaciones de control del sub-sub-paso 3a-2 de la rebanada 1 del Modo DJ web (el CUE de transporte en cada deck, PLAY
// por el transporte y sin "Al inicio"). Se corren con:
//   node mutar.mjs mutaciones/r1-p3a2.mjs
// ConsolaDj.jsx y transporte.js SI los sirve Vite (van en el chunk DjPage): avisar a Oscar antes de correrlas para que
// cierre /dj. Corre solo dj-func. SOLO DATOS LITERALES (sin logica), con el formato de mutar.mjs. Archivo en ASCII.
// V1  = al soltar el puntero (pointerup y lostpointercapture) no se suelta el CUE.
// V2  = al soltar, el CUE solo pausa: no vuelve al punto cue (transporte.js, soltarCue sin el seek).
// V3  = Espacio tambien aprieta el CUE (se quita D15).
// V4  = Enter mantenido: sin el e.repeat (una repeticion que llega sin su keydown aprieta).
// V5  = el click de respaldo tambien actua despues de un gesto de puntero (doble accion).
// V6  = el click de respaldo no hace nada (D17 fuera).
// V7  = PLAY llama directo al deck (el codigo de antes de 3a-2) y no al transporte (se rompe D6).
// V8  = "Al inicio" vuelve a la fila de controles del deck.
// V9  = pointercancel no suelta.
// V10 = cargar otra pista no reinicia el punto cue.
// V11 = PLAY usa OTRO transporte del mismo deck (un duplicado), no el del CUE.
export const suites = ['dj-func'];
export const mutaciones = [
  {
    id: 'V1',
    que: 'pointerup y lostpointercapture no sueltan el CUE',
    cambios: [
      { archivo: 'music-client/src/djrev/ConsolaDj.jsx', ancla: "onPointerUp={() => soltar('puntero', false)}", reemplazo: 'onPointerUp={() => {}}' },
      { archivo: 'music-client/src/djrev/ConsolaDj.jsx', ancla: "onLostPointerCapture={() => soltar('puntero', false)}", reemplazo: 'onLostPointerCapture={() => {}}' },
    ],
  },
  {
    id: 'V2',
    que: 'soltarCue pausa pero no vuelve a puntoCue',
    cambios: [{
      archivo: 'music-client/src/djrev/transporte.js',
      ancla: '    if (!leer().cargado) return false;\n    deck.pausa();\n    deck.seek(puntoCue);\n',
      reemplazo: '    if (!leer().cargado) return false;\n    deck.pausa();\n',
    }],
  },
  {
    id: 'V3',
    que: 'Espacio aprieta el CUE',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: "if (e.key !== 'Enter' || !c) return;",
      reemplazo: "if ((e.key !== 'Enter' && e.key !== ' ') || !c) return;",
    }],
  },
  {
    id: 'V4',
    que: 'Enter sin el e.repeat',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: 'if (e.repeat || c.gesto) return;',
      reemplazo: 'if (c.gesto) return;',
    }],
  },
  {
    id: 'V5',
    que: 'el click de respaldo no se traga tras un gesto de puntero',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: 'if (c.tragarClick) { c.tragarClick = false; return; }',
      reemplazo: 'if (c.tragarClick) { c.tragarClick = false; }',
    }],
  },
  {
    id: 'V6',
    que: 'el click de respaldo no hace nada',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: '        if (!c) return;\n        if (c.tragarClick)',
      reemplazo: '        if (c) return;\n        if (c.tragarClick)',
    }],
  },
  {
    id: 'V7',
    que: 'PLAY llama directo al deck',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: 'onClick={() => onPlay(lado)}>',
      reemplazo: 'onClick={() => (sonando ? deck?.pausa() : deck?.play())}>',
    }],
  },
  {
    id: 'V8',
    que: '"Al inicio" vuelve al deck',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: '        <span className="dj-deck-estado">{textoEstado}</span>',
      reemplazo: '        <button type="button" className="dj-btn dj-inicio" disabled={!cargado}\n          aria-label={`Volver al inicio del deck ${lado}`} onClick={() => deck?.alInicio()}>\n          Al inicio\n        </button>\n        <span className="dj-deck-estado">{textoEstado}</span>',
    }],
  },
  {
    id: 'V9',
    que: 'pointercancel no suelta',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: "onPointerCancel={() => soltar('puntero', true)}",
      reemplazo: 'onPointerCancel={() => {}}',
    }],
  },
  {
    id: 'V10',
    que: 'cargar otra pista no reinicia el punto cue',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: '    cueLado?.t.reiniciar();\n',
      reemplazo: '    void cueLado;\n',
    }],
  },
  {
    id: 'V11',
    que: 'PLAY usa otro transporte del mismo deck (duplicado)',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: 'const tocarPlay = useCallback((lado) => { transportesRef.current[lado]?.t.play(); }, []);',
      reemplazo: 'const tocarPlay = useCallback((lado) => { const mo = motorRef.current; if (mo) crearTransporte(mo.decks[lado]).play(); }, []);',
    }],
  },
];
