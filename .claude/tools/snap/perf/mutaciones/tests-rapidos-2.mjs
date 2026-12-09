// Mutaciones de control de TESTS-RAPIDOS-2: baseline.json comparado contra la base (rapida.mjs), la salida de los
// scripts que se caen (regresion.mjs), el margen del pauseAt de G (radio-ordenes-func) y el registro del DELETE de
// cierre de 10c y e2e_5 (radio-cierre-comun.mjs). Mismo formato que tests-rapidos.mjs (SÓLO DATOS; cada `ancla`
// aparece EXACTAMENTE una vez; si no, NO APLICÓ y no se toca nada), con dos campos más:
//   prueba: 'x.mjs' (un script de prueba) o { solo: [...suites], build: bool } (regresion.mjs --solo; build sólo si
//           la mutación toca la app, que es lo que sirve el preview)
//   control: true = NO es una mutación sino un control: tiene que PASAR (esperados vacío)
//   diagnostico: { caso: texto } = además, el `diagnostico` de ese caso en el dump de la suite tiene que contener el texto
// Se corrieron con un driver fuera del repo (restaura desde los bytes y verifica el sha256 después de cada una; al
// final, un build limpio).
export const mutaciones = [
  {
    id: 'S1',
    que: 'baseline.json vuelve a ser COMPARTIDO (cualquier cambio pide la completa)',
    prueba: 'rapida-test.mjs',
    cambios: [{ archivo: '.claude/tools/snap/perf/mapa-suites.mjs', ancla: '`${P}regresion.mjs`, `${P}video-fixtures.mjs`,', reemplazo: '`${P}regresion.mjs`, `${P}baseline.json`, `${P}video-fixtures.mjs`,' }],
    esperados: ['baseline_suma_sin_completa', 'baseline_cambia_conteo_sin_completa', 'baseline_cambia_tolerados_sin_completa', 'baseline_solo_nota_solo_humo'],
  },
  {
    id: 'S2',
    que: 'de un script que se cae se guardan sólo 2 líneas de su salida',
    prueba: 'regresion-informe-test.mjs',
    cambios: [{ archivo: '.claude/tools/snap/perf/regresion.mjs', ancla: 'const SALIDA_LINEAS = 40;', reemplazo: 'const SALIDA_LINEAS = 2;' }],
    esperados: ['md_cae_40_lineas_de_salida'],
  },
  {
    id: 'S3',
    que: 'pauseAt otra vez a ahora+50 ms, con CARGA SIMULADA (300 ms entre leer el ahora y pausar)',
    prueba: { solo: ['radio-ordenes-func'], build: false },
    cambios: [{ archivo: '.claude/tools/snap/perf/radio-ordenes-func.mjs', ancla: 'await q.clock.pauseAt(ahoraQ + MARGEN_PAUSA_MS);', reemplazo: 'await sleep(300); await q.clock.pauseAt(ahoraQ + 50);' }],
    esperados: ['G_excepcion'],
  },
  {
    id: 'S3c',
    que: 'CONTROL: el arreglo (ahora+MARGEN_PAUSA_MS) con la MISMA carga simulada de 300 ms',
    prueba: { solo: ['radio-ordenes-func'], build: false },
    control: true,
    cambios: [{ archivo: '.claude/tools/snap/perf/radio-ordenes-func.mjs', ancla: 'await q.clock.pauseAt(ahoraQ + MARGEN_PAUSA_MS);', reemplazo: 'await sleep(300); await q.clock.pauseAt(ahoraQ + MARGEN_PAUSA_MS);' }],
    esperados: [],
  },
  {
    id: 'S4',
    que: 'la app avisa "Esperando al anfitrión…" a los 3 s en vez de a los 5 s (lo que G atrapaba)',
    prueba: { solo: ['radio-ordenes-func'], build: true },
    cambios: [{ archivo: 'music-client/src/utils/radioSync.js', ancla: 'export const ORDEN_ESPERANDO_MS = 5000;', reemplazo: 'export const ORDEN_ESPERANDO_MS = 3000;' }],
    esperados: ['G_esperando_a_los_5s_y_no_se_aplico_a_los_30s'],
  },
  {
    id: 'S5',
    que: 'la cuenta regresiva del 429 arranca un segundo corrida (lo que G atrapaba)',
    prueba: { solo: ['radio-ordenes-func'], build: true },
    cambios: [{ archivo: 'music-client/src/utils/radioSync.js', ancla: 'export const textoDeEspera = (s) => `Espera ${s} s`;', reemplazo: 'export const textoDeEspera = (s) => `Espera ${s + 1} s`;' }],
    esperados: ['G_429_cuenta_regresiva_con_retry_after'],
  },
  {
    id: 'S6',
    que: 'se quita el registro del cierre (el fetch envuelto ya no avisa)',
    prueba: { solo: ['radio-func', 'radio-e2e-func'], build: false },
    cambios: [{ archivo: '.claude/tools/snap/perf/radio-cierre-comun.mjs', ancla: 'window.__cierreRadioEnviado({ keepalive: init?.keepalive === true });', reemplazo: 'void 0;' }],
    esperados: ['10c_cerrar_la_pagina_deja_ended', 'e2e_5_cerrar_la_pestana_termina_la_radio_para_los_dos_oyentes'],
    diagnostico: { '10c_cerrar_la_pagina_deja_ended': 'registro roto', 'e2e_5_cerrar_la_pestana_termina_la_radio_para_los_dos_oyentes': 'registro roto' },
  },
  {
    id: 'S7',
    que: 'la app NO manda el DELETE al cerrar la pestaña: el diagnóstico tiene que decir NO SE ENVIÓ',
    prueba: { solo: ['radio-func', 'radio-e2e-func'], build: true },
    cambios: [{ archivo: 'music-client/src/context/RadioContext.jsx', ancla: 'api.radioTerminar(codigoRef.current, { keepalive: true });', reemplazo: 'void 0;' }],
    esperados: ['10c_cerrar_la_pagina_deja_ended', 'e2e_5_cerrar_la_pestana_termina_la_radio_para_los_dos_oyentes'],
    diagnostico: { '10c_cerrar_la_pagina_deja_ended': 'NO SE ENVIÓ', 'e2e_5_cerrar_la_pestana_termina_la_radio_para_los_dos_oyentes': 'NO SE ENVIÓ' },
  },
  {
    id: 'S8',
    que: 'la app manda el DELETE SIN el Bearer (sale, y el servidor lo rechaza): el diagnóstico tiene que decir SE ENVIÓ … Y NO SE APLICÓ',
    prueba: { solo: ['radio-func', 'radio-e2e-func'], build: true },
    cambios: [{ archivo: 'music-client/src/context/RadioContext.jsx', ancla: 'api.radioTerminar(codigoRef.current, { keepalive: true });', reemplazo: "fetch('/api/radio/' + codigoRef.current, { method: 'DELETE', keepalive: true });" }],
    esperados: ['10c_cerrar_la_pagina_deja_ended', 'e2e_5_cerrar_la_pestana_termina_la_radio_para_los_dos_oyentes'],
    diagnostico: { '10c_cerrar_la_pagina_deja_ended': 'Y NO SE APLICÓ', 'e2e_5_cerrar_la_pestana_termina_la_radio_para_los_dos_oyentes': 'Y NO SE APLICÓ' },
  },
];
