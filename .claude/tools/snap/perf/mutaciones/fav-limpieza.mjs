// Mutaciones de control de PAPELERA-P1b: las suites de favoritos que cambiaron de limpieza (fav-limpieza.mjs) siguen
// atrapando lo suyo. Una por suite tocada (fav-caminos-func tiene las suyas en fav-caminos.mjs, M0-M7, que se
// vuelven a correr enteras). Mismo formato que fav-caminos.mjs (SÓLO DATOS; cada `ancla` aparece EXACTAMENTE una
// vez; si no, NO APLICÓ y no se toca nada). N1-N3 tocan la app y llevan build; P1-P2 son del tooling (la ruta de la
// copia de la base que el runner pasa en SNAP_DB_COPIA y el ayudante que la usa). `prueba.script` = se corre ese
// script directo (sin runner) y se leen los casos de su línea «fallan: …».
// Se corrieron con un driver fuera del repo (regresion.mjs --solo <suite>, restaura los bytes y verifica el sha256
// después de cada una; al final, un build limpio).
const FV = 'music-client/src/utils/favorites.js';

export const mutaciones = [
  {
    id: 'N1',
    que: 'fav-func: la web confía a ciegas en el id guardado aunque ya no esté en la lista (le pide a la vieja)',
    prueba: { solo: ['fav-func'], build: true },
    cambios: [{ archivo: FV, ancla: '    if (s) return s;', reemplazo: '    return s ?? { id: savedId };' }],
    esperados: ['borrada_re_resuelve'],
  },
  {
    id: 'N2',
    que: 'fav-sync-func: el detalle de «Mis favoritos» no se relee cuando cambia el corazón',
    prueba: { solo: ['fav-sync-func'], build: true },
    cambios: [{ archivo: 'music-client/src/components/Playlists.jsx', ancla: '    const seq = ++favSeq.current;', reemplazo: '    return;' }],
    esperados: ['barra_agrega_al_detalle', 'desde_vacia_agrega'],
  },
  {
    id: 'N3',
    que: 'fav-bar-mobile-func: el corazón no guarda (el toque no llama a toggle)',
    prueba: { solo: ['fav-bar-mobile-func'], build: true },
    cambios: [{ archivo: 'music-client/src/components/FavButton.jsx', ancla: "        toggle(trackId, (msg) => toast(msg, { variant: 'warning' }));", reemplazo: '' }],
    esperados: ['tap_corazon_y_servidor_360', 'tap_corazon_y_servidor_390', 'tap_corazon_y_servidor_430', 'tap_corazon_y_servidor_700'],
  },
  {
    id: 'P1a',
    que: 'el runner no pasa SNAP_DB_COPIA a las suites (lo ve regresion-informe-test)',
    prueba: { script: 'regresion-informe-test.mjs', build: false },
    cambios: [{ archivo: '.claude/tools/snap/perf/regresion.mjs', ancla: ', SNAP_DB_COPIA: dbCopy };', reemplazo: ' };' }],
    esperados: ['suite_recibe_snap_db_copia'],
  },
  {
    id: 'P1b',
    que: 'el runner no pasa SNAP_DB_COPIA (lo ve una suite real: D se queda sin poder quitar «Mis favoritos»)',
    prueba: { solo: ['fav-caminos-func'], build: true },
    cambios: [{ archivo: '.claude/tools/snap/perf/regresion.mjs', ancla: ', SNAP_DB_COPIA: dbCopy };', reemplazo: ' };' }],
    esperados: ['D_crear_desde_el_mas_enciende'],
  },
  {
    id: 'P2',
    que: 'el ayudante vuelve a buscar la base en el disco (<tmp>/regresion-*) si falta SNAP_DB_COPIA',
    prueba: { script: 'fav-limpieza-unit.mjs', build: false },
    cambios: [
      { archivo: '.claude/tools/snap/perf/fav-limpieza.mjs', ancla: "import { existsSync, realpathSync } from 'node:fs';", reemplazo: "import { existsSync, readdirSync, realpathSync } from 'node:fs';\nimport { tmpdir } from 'node:os';" },
      { archivo: '.claude/tools/snap/perf/fav-limpieza.mjs', ancla: '  const v = process.env.SNAP_DB_COPIA;', reemplazo: "  const v = process.env.SNAP_DB_COPIA ?? readdirSync(tmpdir()).filter((d) => d.startsWith('regresion-')).map((d) => join(tmpdir(), d, 'music.db')).find((x) => existsSync(x));" },
    ],
    esperados: ['sin_variable_falla_sin_escribir'],
  },
];
