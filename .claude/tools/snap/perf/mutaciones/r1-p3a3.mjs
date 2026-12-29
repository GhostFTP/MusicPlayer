// Mutaciones de control del sub-sub-paso 3a-3 de la rebanada 1 del Modo DJ web (el PLATO de cada deck: anillo de progreso y
// marca que gira, colores de deck, movimiento reducido; y Espacio tapado por el propio CUE). Se corren con:
//   node mutar.mjs mutaciones/r1-p3a3.mjs
// ConsolaDj.jsx y dj.css SI los sirve Vite (van en el chunk DjPage): avisar a Oscar antes de correrlas para que cierre /dj.
// Corre solo dj-func. SOLO DATOS LITERALES (sin logica), con el formato de mutar.mjs. Archivo en ASCII.
// W1 = la marca gira con el reloj de pared (performance.now) y no con la posicion: gira en pausa.
// W2 = el anillo no avanza (no se escribe el stroke-dashoffset).
// W3 = movimiento reducido ignorado (la marca gira igual).
// W4 = movimiento reducido tambien congela el anillo.
// W5 = el deck B usa el color del A. (3a-3c-2: el literal de dj.css ya no existe; el color sale de colores.js, asi que la
//      mutacion pasa a POR_DEFECTO.B = '#22c55e'. La detectan pl6 y, en dj-func, pe1.)
// W6 = el plato mide 240 px fijos y no min(240px, 100%).
// W7 = los tiempos se reubican con elementos NUEVOS y queda el viejo duplicado (fuera del plato y sin actualizarse).
// W8 = el CUE ya no tapa Espacio (sin el preventDefault de keydown y keyup).
// W9 = al cargar otra pista el anillo no vuelve a 0: el anillo solo se reescribe cuando AVANZA (un offset que crece, como
//      el de una pista nueva en 0 o un seek hacia atras, no se escribe). El anillo sale de la posicion en cada cuadro, asi
//      que "no se reinicia al cargar" solo puede pasar si se deja de escribir el retroceso: es esa la mutacion.
// MM1 = (CONTINUA 3a-3) prueba de que sin_solapes sigue mordiendo con la exclusion 6: el CUE de transporte se monta
//       sobre el PLAY (margin-right negativo). Tiene que caer sin_solapes con un par html x html (no svg). Se corre APARTE
//       con dj-matriz: node mutar.mjs mutaciones/r1-p3a3.mjs --ids MM1 --suites dj-matriz (W1-W9 con dj-func, --ids W1,...).
export const suites = ['dj-func'];
export const mutaciones = [
  {
    id: 'W1',
    que: 'la marca gira segun el reloj de pared y no segun la posicion',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: 'const ang = quieto ? 0 : Math.round(anguloPlato(pos, RPM_PLATO) * 100) / 100;',
      reemplazo: 'const ang = quieto ? 0 : Math.round(anguloPlato(performance.now() / 1000, RPM_PLATO) * 100) / 100;',
    }],
  },
  {
    id: 'W2',
    que: 'el anillo no avanza (no se escribe el offset)',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: "if (debeEscribirAnillo(off, v.ultimoOff)) { v.anillo.setAttribute('stroke-dashoffset', off.toFixed(2)); v.ultimoOff = off; }",
      reemplazo: 'if (debeEscribirAnillo(off, v.ultimoOff)) { v.ultimoOff = off; }',
    }],
  },
  {
    id: 'W3',
    que: 'movimiento reducido ignorado (la marca gira)',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: 'const ang = quieto ? 0 : Math.round(',
      reemplazo: 'const ang = false ? 0 : Math.round(',
    }],
  },
  {
    id: 'W4',
    que: 'movimiento reducido tambien congela el anillo',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: 'if (debeEscribirAnillo(off, v.ultimoOff)) {',
      reemplazo: 'if (!quieto && debeEscribirAnillo(off, v.ultimoOff)) {',
    }],
  },
  {
    id: 'W5',
    que: 'el deck B usa el color del A',
    cambios: [{
      archivo: 'music-client/src/djrev/colores.js',
      ancla: "export const POR_DEFECTO = Object.freeze({ A: '#22c55e', B: '#60a5fa' });",
      reemplazo: "export const POR_DEFECTO = Object.freeze({ A: '#22c55e', B: '#22c55e' });",
    }],
  },
  {
    id: 'W6',
    que: 'el plato mide 240 fijos y no min(240px, 100%)',
    cambios: [{
      archivo: 'music-client/src/djrev/dj.css',
      ancla: '.dj-plato { position: relative; width: min(240px, 100%);',
      reemplazo: '.dj-plato { position: relative; width: 240px;',
    }],
  },
  {
    id: 'W7',   // 3a-3c-2: el PlatoDj de las anclas lleva color={color}
    que: 'los tiempos se reubican con elementos nuevos y queda uno viejo duplicado',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: '      <PlatoDj vista={vista} color={color}>\n        <div className="dj-deck-tiempos">\n          <span className="dj-deck-transcurrido" ref={refTiempo}>0:00</span>\n          <span className="dj-deck-duracion">{mmss(duracion)}</span>\n        </div>\n      </PlatoDj>\n',
      reemplazo: '      <div className="dj-deck-tiempos">\n        <span className="dj-deck-transcurrido">0:00</span>\n        <span className="dj-deck-duracion">{mmss(duracion)}</span>\n      </div>\n      <PlatoDj vista={vista} color={color}>\n        <div className="dj-plato-tiempos">\n          <span className="dj-plato-transcurrido" ref={refTiempo}>0:00</span>\n          <span className="dj-plato-duracion">{mmss(duracion)}</span>\n        </div>\n      </PlatoDj>\n',
    }],
  },
  {
    id: 'W8',
    que: 'se quita el preventDefault de Espacio del CUE',
    cambios: [
      { archivo: 'music-client/src/djrev/ConsolaDj.jsx', ancla: "if (e.key === ' ') { e.preventDefault(); return; }   // D15", reemplazo: "if (e.key === ' ') { return; }   // D15" },
      { archivo: 'music-client/src/djrev/ConsolaDj.jsx', ancla: "if (e.key === ' ') { e.preventDefault(); return; }   // sin el click nativo", reemplazo: "if (e.key === ' ') { return; }   // sin el click nativo" },
    ],
  },
  {
    id: 'W9',
    que: 'al cargar otra pista el anillo no vuelve a 0 (solo se reescribe cuando avanza)',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: 'if (debeEscribirAnillo(off, v.ultimoOff)) {',
      reemplazo: 'if (debeEscribirAnillo(off, v.ultimoOff) && !(off > v.ultimoOff)) {',
    }],
  },
  {
    id: 'MM1',
    que: 'el CUE de transporte se monta sobre el PLAY (sin_solapes con la exclusion 6 tiene que caer)',
    cambios: [{
      archivo: 'music-client/src/djrev/dj.css',
      ancla: '.dj-cue-transporte { touch-action: none; user-select: none; }',
      reemplazo: '.dj-cue-transporte { touch-action: none; user-select: none; margin-right: -40px; }',
    }],
  },
];
