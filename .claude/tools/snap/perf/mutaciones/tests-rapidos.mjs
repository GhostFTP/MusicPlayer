// Mutaciones de control de TESTS-RAPIDOS-1: la regresión rápida (rapida.mjs + mapa-suites.mjs) y lo que regresion.mjs
// informa (segundos por script, las 10 más lentas, el mensaje de cada caso que falla).
// SÓLO DATOS LITERALES, con el formato de playlists-p0.mjs: cada `ancla` aparece EXACTAMENTE una vez en su archivo; si
// no, la mutación sale NO APLICÓ y no se toca nada. `prueba` = qué se corre con la mutación puesta (rapida-test.mjs no
// levanta nada; regresion-informe-test.mjs levanta el runner con --sin-build en 3100/4173). `esperados` = los casos
// que deberían caer; `planSale3` = además, `node rapida.mjs --plan --archivos README.md` tiene que salir con código 3.
// Se corrieron con un driver fuera del repo (restaura desde los bytes y verifica el sha256 después de cada una).
export const mutaciones = [
  {
    id: 'R1',
    que: 'una suite del baseline desaparece del mapa (radio-e2e-func fuera del grupo radio)',
    prueba: 'rapida-test.mjs',
    cambios: [{
      archivo: '.claude/tools/snap/perf/mapa-suites.mjs',
      ancla: "'radio-menu-func', 'radio-mod-api', 'radio-mod-func', 'radio-e2e-func',",
      reemplazo: "'radio-menu-func', 'radio-mod-api', 'radio-mod-func',",
    }],
    esperados: ['mapa_real_valida'],
    planSale3: true,
  },
  {
    id: 'R2',
    que: 'sin la regla de COMPARTIDOS (main.css, PlayerContext, el runner… dejan de pedir la completa por compartidos)',
    prueba: 'rapida-test.mjs',
    cambios: [{
      archivo: '.claude/tools/snap/perf/rapida.mjs',
      ancla: 'if (mapa.compartidos.some((p) => coincide(f, p))) {',
      reemplazo: 'if (false) {',
    }],
    esperados: ['main_css_completa', 'tooling_runner_completa'],
  },
  {
    id: 'R3',
    que: 'el runner deja de guardar los ms de cada script',
    prueba: 'regresion-informe-test.mjs',
    cambios: [{
      archivo: '.claude/tools/snap/perf/regresion.mjs',
      ancla: 'add({ nombre: s.nombre, ...veredicto(s, n), ms, fallos });',
      reemplazo: 'add({ nombre: s.nombre, ...veredicto(s, n), fallos });',
    }],
    esperados: ['consola_segundos_por_script', 'md_segundos_por_script', 'md_10_mas_lentas_ordenada'],
  },
  {
    id: 'R4',
    que: 'el runner deja de guardar el mensaje de error de los casos que fallan',
    prueba: 'regresion-informe-test.mjs',
    cambios: [{
      archivo: '.claude/tools/snap/perf/regresion.mjs',
      ancla: 'const fallos = n.fallan.length ? mensajesDeFallo(r.out, n.fallan)',
      reemplazo: 'const fallos = false ? mensajesDeFallo(r.out, n.fallan)',
    }],
    esperados: ['md_mensaje_con_detalle', 'md_mensaje_sin_detalle_desde_la_consola', 'md_tolerado_marcado'],
  },
  {
    id: 'R5',
    que: 'el mensaje vuelve a ser sólo el nombre del caso (se pierde el detalle que guardó el script)',
    prueba: 'regresion-informe-test.mjs',
    cambios: [{
      archivo: '.claude/tools/snap/perf/regresion.mjs',
      ancla: 'if (Object.keys(resto).length) return { caso, msg: recortar(JSON.stringify(resto)) };',
      reemplazo: 'if (Object.keys(resto).length) return { caso, msg: caso };',
    }],
    esperados: ['md_mensaje_con_detalle', 'md_tolerado_marcado'],
  },
  {
    id: 'R6',
    que: 'las «10 más lentas» sin ordenar (quedan en el orden de la corrida)',
    prueba: 'regresion-informe-test.mjs',
    cambios: [{
      archivo: '.claude/tools/snap/perf/regresion.mjs',
      ancla: '.sort((a, b) => b.ms - a.ms).slice(0, 10);',
      reemplazo: '.slice(0, 10);',
    }],
    esperados: ['md_10_mas_lentas_ordenada'],
  },
];
