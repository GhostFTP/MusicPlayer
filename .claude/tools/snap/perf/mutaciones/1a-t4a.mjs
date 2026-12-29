// Mutaciones de control del sub-paso DJ-V2 1a T4a (lo puro de una perilla: djrev/perilla.js). Se corren con:
//   node mutar.mjs mutaciones/1a-t4a.mjs
// En T4a ninguna perilla usa el modulo todavia (solo textoFiltro, el texto del Filtro de la Mezcla): corre dj-unit.
// SOLO DATOS LITERALES (sin logica), con el formato de mutar.mjs. Archivo en ASCII (las anclas tambien).
// M1 = el signo del angulo invertido (v = 0 a la derecha).
// M2 = el paso fino del teclado en 0,1 en vez de 0,01.
// M3 = el arrastre al reves (arrastrar hacia arriba baja).
// M4 = el kill de una banda dice "plano".
// M5 = Espacio mueve la perilla (en /dj Espacio no activa nada).
// M6 = el arrastre fino (Mayus) sin el x0,1.
// M7 = textoFiltro pierde el "+" del paso alto (la salida del Filtro de la Mezcla cambia).
// M8 = Mayus+flecha ignora el Mayus (paso fino siempre).
export const suites = ['dj-unit'];
export const mutaciones = [
  {
    id: 'M1',
    que: 'signo del angulo invertido',
    cambios: [{
      archivo: 'music-client/src/djrev/perilla.js',
      ancla: '  return (recortar(v) - 0.5) * 2 * ANGULO_MAX;\n',
      reemplazo: '  return (0.5 - recortar(v)) * 2 * ANGULO_MAX;\n',
    }],
    esperados: ['perilla_angulo_extremos_y_centro', 'perilla_angulo_lineal_y_con_signo', 'perilla_angulo_monotono', 'perilla_angulo_recorte_e_invalidos'],
  },
  {
    id: 'M2',
    que: 'paso fino del teclado 0,1 en vez de 0,01',
    cambios: [{
      archivo: 'music-client/src/djrev/perilla.js',
      ancla: 'export const PASO_FINO = 0.01;\n',
      reemplazo: 'export const PASO_FINO = 0.1;\n',
    }],
  },
  {
    id: 'M3',
    que: 'arrastre al reves (hacia arriba baja)',
    cambios: [{
      archivo: 'music-client/src/djrev/perilla.js',
      ancla: '  return recortar(limpio(recortar(v0) - (dy / PX_RANGO) * escala));\n',
      reemplazo: '  return recortar(limpio(recortar(v0) + (dy / PX_RANGO) * escala));\n',
    }],
  },
  {
    id: 'M4',
    que: 'el kill de una banda dice plano',
    cambios: [{
      archivo: 'music-client/src/djrev/perilla.js',
      ancla: '  if (g === 0) return `${nombre}: kill`;\n',
      reemplazo: '  if (g === 0) return `${nombre}: plano`;\n',
    }],
  },
  {
    id: 'M5',
    que: 'Espacio mueve la perilla (+0,1)',
    cambios: [{
      archivo: 'music-client/src/djrev/perilla.js',
      ancla: "  else if (tecla === 'PageUp') paso = PASO_GRUESO;\n",
      reemplazo: "  else if (tecla === 'PageUp' || tecla === ' ') paso = PASO_GRUESO;\n",
    }],
    esperados: ['perilla_teclado_espacio_y_enter_no_hacen_nada'],
  },
  {
    id: 'M6',
    que: 'arrastre fino sin el x0,1',
    cambios: [{
      archivo: 'music-client/src/djrev/perilla.js',
      ancla: '  const escala = fino === true ? FACTOR_FINO : 1;\n',
      reemplazo: '  const escala = 1;\n',
    }],
    esperados: ['perilla_arrastre_fino_por_un_decimo'],
  },
  {
    id: 'M7',
    que: 'textoFiltro sin el + del paso alto',
    cambios: [{
      archivo: 'music-client/src/djrev/perilla.js',
      ancla: "  return `${d.alto ? '+' : ''}${num(f)} ",
      reemplazo: "  return `${num(f)} ",
    }],
    esperados: ['perilla_texto_filtro_mezcla_identico_a_2073938'],
  },
  {
    id: 'M8',
    que: 'Mayus+flecha ignora el Mayus',
    cambios: [{
      archivo: 'music-client/src/djrev/perilla.js',
      ancla: '  if (SUBE.has(tecla)) paso = shift === true ? PASO_GRUESO : PASO_FINO;\n',
      reemplazo: '  if (SUBE.has(tecla)) paso = PASO_FINO;\n',
    }],
    esperados: ['perilla_teclado_shift_y_repag_un_decimo'],
  },
];
