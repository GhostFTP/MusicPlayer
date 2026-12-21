// Mutaciones de control del sub-paso DJ-V2 1a T4b (la UI de las 10 perillas: PerillaDj.jsx, las tiras de MezclaDj y
// dj.css). Se corren con:
//   node mutar.mjs mutaciones/1a-t4b.mjs
// SOLO DATOS LITERALES (sin logica), con el formato de mutar.mjs. Archivo en ASCII (las anclas tambien).
// Caso que tiene que detectar cada una (dj-func salvo P9, que es de dj-unit):
// P1 = Graves A llama a fijarEq('B')                         -> p1_cada_perilla_mueve_solo_su_parametro_y_su_lado_master
// P2 = el Filtro del canal mueve los DOS canales (1a T6: ya sin fijarFiltro) -> x6_filtro_de_cada_canal_mueve_solo_su_cfx
// P3 = aria-valuetext no se actualiza (escribir, :40)        -> k1b_aria_valuetext_de_cada_perilla_tras_midi + p3
// P4 = el doble clic manda 0 en vez del centro                -> x8_doble_clic_vuelve_al_valor_por_defecto
// P5 = Espacio mueve la perilla (como una flecha)             -> p2_perilla_teclado_completo_y_doble_clic
// P6 = un setState en cada pointermove (solo el import cambia) -> p3_perilla_arrastre_sin_react_por_cuadro
// P7 = el giro de la marca invertido (escribir, :37)          -> k1b_aria_valuetext_de_cada_perilla_tras_midi + p3
// P8 = la perilla arranca en 0,5 ignorando el estado          -> x0_mezcla_antes_de_cargar_no_crea_contexto
// P9 = var(--text) del anfitrion en dj.css                    -> frontera (dj-unit)
// P10 = la constante de alto de la lista sin recalcular (1074) -> cs12_biblioteca_llena_el_alto_sin_scroll_exterior
//       (A1, 2026-12-21: reanclada; la constante paso de 815 a 1082 con el plato y los audifonos: misma resta de 8 px)
export const suites = ['dj-unit', 'dj-func'];
export const mutaciones = [
  {
    id: 'P1',
    que: 'Graves A llama a fijarEq B',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: "  graves: (mo, lado, v) => mo.fijarEq(lado, 'graves', v),\n",
      reemplazo: "  graves: (mo, lado, v) => mo.fijarEq('B', 'graves', v),\n",
    }],
  },
  {
    id: 'P2',
    que: 'el Filtro del canal mueve los dos canales',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: '  filtro: (mo, lado, v) => mo.fijarFiltroCanal(lado, v),\n',
      reemplazo: "  filtro: (mo, lado, v) => (mo.fijarFiltroCanal('A', v), mo.fijarFiltroCanal('B', v)),\n",
    }],
  },
  {
    id: 'P3',
    que: 'aria-valuetext no se actualiza (siempre el texto del centro)',
    cambios: [{
      archivo: 'music-client/src/djrev/PerillaDj.jsx',
      ancla: "      d.setAttribute('aria-valuetext', textoAccesible(tipo, lado, v, tasa, sin));\n",
      reemplazo: "      d.setAttribute('aria-valuetext', textoAccesible(tipo, lado, 0.5, tasa, sin));\n",
    }],
  },
  {
    id: 'P4',
    que: 'el doble clic manda 0',
    cambios: [{
      archivo: 'music-client/src/djrev/PerillaDj.jsx',
      ancla: '        onDoubleClick={() => onCambio(0.5)}\n',
      reemplazo: '        onDoubleClick={() => onCambio(0)}\n',
    }],
  },
  {
    id: 'P5',
    que: 'Espacio mueve la perilla',
    cambios: [{
      archivo: 'music-client/src/djrev/PerillaDj.jsx',
      ancla: '          const v = valorTrasTeclado(v0, e.key, e.shiftKey);\n',
      reemplazo: "          const v = valorTrasTeclado(v0, e.key === ' ' ? 'ArrowUp' : e.key, e.shiftKey);\n",
    }],
  },
  {
    id: 'P6',
    que: 'setState en cada pointermove',
    cambios: [
      { archivo: 'music-client/src/djrev/PerillaDj.jsx', ancla: "import { useEffect, useLayoutEffect, useRef } from 'react';\n", reemplazo: "import { useEffect, useLayoutEffect, useRef, useState } from 'react';\n" },
      { archivo: 'music-client/src/djrev/PerillaDj.jsx', ancla: '  const arrRef = useRef(null);   // { id, y, v, cuadro } mientras se arrastra\n',
        reemplazo: '  const arrRef = useRef(null);   // { id, y, v, cuadro } mientras se arrastra\n  const [, setMovs] = useState(0);\n' },
      { archivo: 'music-client/src/djrev/PerillaDj.jsx', ancla: '          a.y = e.clientY;\n', reemplazo: '          a.y = e.clientY;\n          setMovs((n) => n + 1);\n' },
    ],
  },
  {
    id: 'P7',
    que: 'giro de la marca con el signo invertido',
    cambios: [{
      archivo: 'music-client/src/djrev/PerillaDj.jsx',
      ancla: '    if (m) m.style.transform = `rotate(${anguloPerilla(v)}deg)`;\n',
      reemplazo: '    if (m) m.style.transform = `rotate(${-anguloPerilla(v)}deg)`;\n',
    }],
  },
  {
    id: 'P8',
    que: 'la perilla arranca en 0,5 ignorando el estado',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: '<PerillaDj key={tipo} tipo={tipo} lado={lado} valor={m.canal[lado][CANAL_TIRA[tipo]]} tasa={tasa}',
      reemplazo: '<PerillaDj key={tipo} tipo={tipo} lado={lado} valor={0.5} tasa={tasa}',
    }],
  },
  {
    id: 'P9',
    que: 'var(--text) del anfitrion en dj.css',
    cambios: [{
      archivo: 'music-client/src/djrev/dj.css',
      ancla: '  background: var(--dj-surface-hover, #2a2a2a);\n  cursor: ns-resize;\n',
      reemplazo: '  background: var(--text, #2a2a2a);\n  cursor: ns-resize;\n',
    }],
  },
  {
    id: 'P10',
    que: 'la constante de alto de la lista sin recalcular (1074)',
    cambios: [{
      archivo: 'music-client/src/djrev/dj.css',
      ancla: '  height: max(240px, calc(100vh - 1082px));\n',
      reemplazo: '  height: max(240px, calc(100vh - 1074px));\n',
    }],
  },
];
