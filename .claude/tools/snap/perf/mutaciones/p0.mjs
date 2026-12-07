// Mutaciones de control del sub-paso p0 (el Modo DJ en su propio chunk: music-client/src/components/DjDiferido.jsx y la
// línea que lo importa en Layout.jsx). Se corren con: node mutar.mjs mutaciones/p0.mjs --suites dj-func
// SÓLO DATOS LITERALES (sin lógica), con el formato de mutar.mjs: cada `ancla` tiene que aparecer EXACTAMENTE una vez en
// su archivo, contando sobre el texto ya cambiado por los cambios anteriores de la MISMA mutación.
// `esperados` = los casos que deberían caer.
export const suites = ['dj-func'];

export const mutaciones = [
  {
    id: "P0A",
    que: "Layout vuelve a importar DjPage de forma estática (el DJ entra en el bundle de entrada)",
    cambios: [
      {
        archivo: "music-client/src/components/Layout.jsx",
        ancla: "import DjPage    from './DjDiferido.jsx';   // p0: el Modo DJ se descarga al abrir /dj (ver DjDiferido)",
        reemplazo: "import DjPage    from '../dj/DjPage.jsx';",
      },
    ],
    // Sin chunk: el código del DJ está en la entrada (p0_1), no hay un .js aparte que se pida al abrir /dj (p0_2) y no
    // hay nada que abortar para ver el aviso (p0_3).
    esperados: ["p0_1_sin_abrir_dj_no_se_descarga_el_dj", "p0_2_al_abrir_dj_se_descarga_una_vez", "p0_3_si_el_chunk_falla_avisa_y_la_app_sigue", "p0_4_si_el_chunk_falla_pausa_lo_que_sonaba"],
  },
  {
    id: "P0B",
    que: "el import diferido se rompe: el chunk llega pero la carga falla",
    cambios: [
      {
        archivo: "music-client/src/components/DjDiferido.jsx",
        ancla: "const DjPage = lazy(() => import('../dj/DjPage.jsx'));",
        reemplazo: "const DjPage = lazy(() => import('../dj/DjPage.jsx').then(() => { throw new Error('mutacion p0b'); }));",
      },
    ],
    // /dj queda en el aviso de error: se cae todo lo que mira la página real (d1_1 y casi toda la suite). p0_2 y p0_3
    // siguen en pie (el chunk se pide una vez; abortado, avisa igual). Sin `esperados`: son decenas de casos.
  },
  {
    id: "P0C",
    que: "sin el ErrorDj alrededor del Suspense: un chunk que no llega tumba la app entera",
    cambios: [
      {
        archivo: "music-client/src/components/DjDiferido.jsx",
        ancla: "    <ErrorDj>\n      <Suspense",
        reemplazo: "    <>\n      <Suspense",
      },
      {
        archivo: "music-client/src/components/DjDiferido.jsx",
        ancla: "      </Suspense>\n    </ErrorDj>",
        reemplazo: "      </Suspense>\n    </>",
      },
    ],
    esperados: ["p0_3_si_el_chunk_falla_avisa_y_la_app_sigue", "p0_4_si_el_chunk_falla_pausa_lo_que_sonaba"],
  },
  {
    id: "P0D",
    que: "DjDiferido no le pasa ?diag=1 a DjPage (que lo lee tarde, cuando Layout ya borró la query)",
    cambios: [
      {
        archivo: "music-client/src/components/DjDiferido.jsx",
        ancla: "<DjPage {...props} diag={diag} />",
        reemplazo: "<DjPage {...props} />",
      },
    ],
    // Sin la puerta de diagnóstico no hay window.__djCue (cd1) ni window.__djMidi: el bloque k9 revienta (excepcion) y
    // el resto de la suite no corre.
    esperados: ["cd1_diag_expone_djCue"],   // además cae 'excepcion' (k9 sin __djMidi), que mutar no cuenta como caso
  },
  {
    id: "P0E",
    que: "sin PausaSinDj: con el chunk caído lo que sonaba sigue sonando con la barra oculta",
    cambios: [
      {
        archivo: "music-client/src/components/DjDiferido.jsx",
        ancla: "<PausaSinDj />",
        reemplazo: "",
      },
    ],
    esperados: ["p0_4_si_el_chunk_falla_pausa_lo_que_sonaba"],
  },
  {
    id: "Q1",
    que: "DjPage ignora el diag que le pasa DjDiferido y lo lee tarde (propuesta de dj-qa)",
    cambios: [
      {
        archivo: "music-client/src/dj/DjPage.jsx",
        ancla: "const [diag] = useState(() => diagDiferido ?? leerDiag());",
        reemplazo: "const [diag] = useState(leerDiag);",
      },
    ],
    esperados: ["cd1_diag_expone_djCue"],   // además cae 'excepcion' (k9 sin __djMidi), que mutar no cuenta como caso
  },
  {
    id: "Q3",
    que: "la puerta de diagnóstico queda abierta sin ?diag=1 (propuesta de dj-qa)",
    cambios: [
      {
        archivo: "music-client/src/components/DjDiferido.jsx",
        ancla: "const [diag] = useState(leerDiag);",
        reemplazo: "const [diag] = useState(() => true);",
      },
    ],
    esperados: ["cd0_sin_diag_no_hay_djCue", "k9b_sin_diag_no_hay_djMidi"],
  },
];
