// Mutaciones de control del sub-paso 0a C5 (tokens --dj-*: la guarda de la hoja y la consistencia del anfitrion en
// dj-unit). Se corren con:
//   node mutar.mjs mutaciones/c5.mjs
// y, para ver ademas si la identidad en pantalla las atrapa, con el modo de capturas (DJ_MATRIZ_CAPTURAS=1,
// DJ_MATRIZ_CAPTURAS_TODAS=1, DJ_MATRIZ_ESTILOS=1) y cada carpeta comparada con dj-identico.mjs contra una corrida "antes".
// SOLO DATOS LITERALES (sin logica), con el formato de mutar.mjs: cada `ancla` tiene que aparecer EXACTAMENTE una vez en
// su archivo (en main.css, CRLF, mutar pasa ancla y reemplazo a \r\n). Archivo en ASCII.
// Lo que se espera de cada una (el porque):
// T1 = un respaldo con otro valor. Dentro de .dj-page el token esta mapeado, asi que el respaldo NO se usa: en pantalla no
//      cambia nada. Solo la ve la regla (c) de la consistencia (respaldo = valor de hoy en :root).
// T2 = falta un mapeo en .dj-page. El token cae a su respaldo, que vale lo mismo: en pantalla no cambia nada. Regla (a).
// T3 = un mapeo a la variable equivocada (--dj-border -> --text). Se ve: los bordes pasan de #2c2c2c a #f0f0f0. Regla (b).
// T4 = vuelve una lectura vieja var(--text-muted) a dj.css. Resuelve al mismo color: solo la guarda de la hoja.
// T5 = una var(--dj-x) sin respaldo. Mismo color mientras el anfitrion la mapee: la guarda de la hoja, y como es la unica
//      lectura de --dj-time-elapsed, tambien la consistencia (queda un mapeo sin uso).
export const suites = ['dj-unit', 'dj-matriz'];
export const mutaciones = [
  {
    id: 'T1',
    que: 'el respaldo de --dj-time-elapsed pasa a #ff0000 (en :root vale #b7a3f5)',
    cambios: [{
      archivo: 'music-client/src/djrev/dj.css',
      ancla: '.dj-deck-transcurrido { color: var(--dj-time-elapsed, #b7a3f5); }\n',
      reemplazo: '.dj-deck-transcurrido { color: var(--dj-time-elapsed, #ff0000); }\n',
    }],
    esperados: ['frontera_tokens_anfitrion_consistentes'],
  },
  {
    id: 'T2',
    que: 'se quita el mapeo --dj-surface de .dj-page en main.css',
    cambios: [{
      archivo: 'music-client/src/styles/main.css',
      ancla: '  --dj-surface: var(--surface);\n',
      reemplazo: '',
    }],
    esperados: ['frontera_tokens_anfitrion_consistentes'],
  },
  {
    id: 'T3',
    que: '--dj-border mapeado a --text (variable equivocada)',
    cambios: [{
      archivo: 'music-client/src/styles/main.css',
      ancla: '  --dj-border: var(--border);\n',
      reemplazo: '  --dj-border: var(--text);\n',
    }],
    esperados: ['frontera_tokens_anfitrion_consistentes'],
  },
  {
    id: 'T4',
    que: 'dj.css vuelve a leer var(--text-muted) del anfitrion',
    cambios: [{
      archivo: 'music-client/src/djrev/dj.css',
      ancla: '.dj-deck-cue-nota, .dj-deck-cue-motivo { margin: 0; padding-left: 8px; border-left: 3px solid var(--dj-accent, #a78bfa); color: #ddd6fe; font-size: 13px; }\n',
      reemplazo: '.dj-deck-cue-nota, .dj-deck-cue-motivo { margin: 0; padding-left: 8px; border-left: 3px solid var(--dj-accent, #a78bfa); color: var(--text-muted); font-size: 13px; }\n',
    }],
    esperados: ['frontera_djrev_imports_dentro_o_lista_blanca'],
  },
  {
    id: 'T5',
    que: 'var(--dj-time-elapsed) sin respaldo',
    cambios: [{
      archivo: 'music-client/src/djrev/dj.css',
      ancla: '.dj-deck-transcurrido { color: var(--dj-time-elapsed, #b7a3f5); }\n',
      reemplazo: '.dj-deck-transcurrido { color: var(--dj-time-elapsed); }\n',
    }],
    esperados: ['frontera_djrev_imports_dentro_o_lista_blanca', 'frontera_tokens_anfitrion_consistentes'],
  },
];
