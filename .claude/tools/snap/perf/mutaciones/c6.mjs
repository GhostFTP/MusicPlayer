// Mutaciones de control del sub-paso 0a C6 (base propia del arnes de DJRev y el caso ar4 de dj-func). Se corren con:
//   node mutar.mjs mutaciones/c6.mjs
// SOLO DATOS LITERALES (sin logica), con el formato de mutar.mjs: cada `ancla` tiene que aparecer EXACTAMENTE una vez en
// su archivo. Archivo en ASCII. Lo que se espera de cada una:
// G1 = un respaldo con otro valor (como T1 de c5, pero en uno que ar4 mira): en el arnes no hay mapeo --dj-*, asi que el
//      respaldo SI se ve. La ven ar4 (el fondo del deck) y dj-unit (la regla (c) de la consistencia).
// G2 = layout: los decks en una sola columna. Solo ar4 (a).
// G3 = layout: la biblioteca con un ancho fijo de 1400 px. Solo ar4 (b)/(c).
// G4 y G5 (la base del arnes sin el reset `*` / sin color-scheme: dark) NO estan aca: mutar.mjs solo acepta archivos de
// music-client/src/ (a proposito) y djrev-arnes/index.html esta en perf/. Se corrieron a mano en 0a C6, con el mismo
// protocolo (sha256 antes, ancla exactamente una vez, dj-func por el runner, restaurar y verificar el sha).
export const suites = ['dj-unit', 'dj-func'];
export const mutaciones = [
  {
    id: 'G1',
    que: 'el respaldo de --dj-surface en .dj-deck pasa a #ff0000',
    cambios: [{
      archivo: 'music-client/src/djrev/dj.css',
      ancla: '.dj-deck {\n  background: var(--dj-surface, #1a1a1a);\n',
      reemplazo: '.dj-deck {\n  background: var(--dj-surface, #ff0000);\n',
    }],
  },
  {
    id: 'G2',
    que: 'los dos decks en una sola columna',
    cambios: [{
      archivo: 'music-client/src/djrev/dj.css',
      ancla: '.dj-decks {\n  display: grid;\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n',
      reemplazo: '.dj-decks {\n  display: grid;\n  grid-template-columns: 1fr;\n',
    }],
  },
  {
    id: 'G3',
    que: 'la biblioteca con un ancho fijo de 1400 px (fuerza scroll horizontal)',
    cambios: [{
      archivo: 'music-client/src/djrev/dj.css',
      ancla: '.dj-biblioteca { margin-top: 20px; }\n',
      reemplazo: '.dj-biblioteca { margin-top: 20px; width: 1400px; }\n',
    }],
  },
];
