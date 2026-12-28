// Mutaciones de control del sub-paso 2 de la rebanada 1 del Modo DJ web (el MIDI lee NOTAS: PLAY y CUE de transporte
// en djrev/motor/midi.js, despachadas por alTransporte(lado, accion)). Se corren con:
//   node mutar.mjs mutaciones/r1-p2.mjs
// midi.js SI lo sirve Vite (va en el chunk DjPage): avisar a Oscar antes de correrlas para que cierre la pestana /dj.
// Nadie le pasa alTransporte todavia (el cableado es el sub-paso 4): corre solo dj-unit.
// SOLO DATOS LITERALES (sin logica), con el formato de mutar.mjs. Archivo en ASCII (las anclas tambien).
// P1  = note on con velocidad 0 se toma como apretar.
// P2  = note off (0x80-0x8F) se ignora.
// P3  = la clave de nota choca con la de CC (sin el prefijo "n": "1:11" = Medios A).
// P4  = desconectar con CUE apretado no suelta.
// P5  = el canal 2 despacha al lado A.
// P6  = el CC 11 del canal 1 dispara transporte (el rango de notas se traga los CC 0xB0-0xBF). Rompe dj-unit POR
//       EXCEPCION: sin CC, un caso de CC anterior (midi_conexion_desconecta_y_reconecta) lee orden.at(-2)[0] de undefined.
// P6b = el CC 11 tambien se busca en la tabla de notas, con el camino de CC intacto: la cae el caso propio.
// P7a = las notas limpian "sin sincronizar" (y avisan con alCambiar).
// P7b = las notas marcan "sin sincronizar" como sincronizado y pintan una perilla (alPerilla).
// P8  = cambiar de puerto con CUE apretado no suelta.
export const suites = ['dj-unit'];
export const mutaciones = [
  {
    id: 'P1',
    que: 'note on con velocidad 0 se toma como apretar',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/midi.js',
      ancla: "  return { canal: (st & 0x0f) + 1, nota, apretar: st >= 0x90 && vel > 0 };",
      reemplazo: "  return { canal: (st & 0x0f) + 1, nota, apretar: st >= 0x90 };",
    }],
    esperados: ['midi_nota_interpretar_on_off_y_vel_cero', 'midi_nota_on_vel_cero_suelta'],
  },
  {
    id: 'P2',
    que: 'note off (0x80) se ignora',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/midi.js',
      ancla: "  if (!(st >= 0x80 && st <= 0x9f)) return null;",
      reemplazo: "  if (!(st >= 0x90 && st <= 0x9f)) return null;",
    }],
    esperados: ['midi_nota_interpretar_on_off_y_vel_cero', 'midi_nota_off_suelta'],
  },
  {
    id: 'P3',
    que: 'la clave de nota choca con la de CC (sin prefijo)',
    cambios: [
      {
        archivo: 'music-client/src/djrev/motor/midi.js',
        ancla: "export const claveNota = (canal, nota) => `${canal}:n${nota}`;",
        reemplazo: "export const claveNota = (canal, nota) => `${canal}:${nota}`;",
      },
      {
        archivo: 'music-client/src/djrev/motor/midi.js',
        ancla: "  '1:n11': boton('transporte_play', 'A', true), '1:n12': boton('transporte_cue', 'A', true), '1:n72': boton('transporte_cue_soltar', 'A', true),\n  '2:n11': boton('transporte_play', 'B', true), '2:n12': boton('transporte_cue', 'B', true), ",
        reemplazo: "  '1:11': boton('transporte_play', 'A', true), '1:12': boton('transporte_cue', 'A', true), '1:n72': boton('transporte_cue_soltar', 'A', true),\n  '2:11': boton('transporte_play', 'B', true), '2:12': boton('transporte_cue', 'B', true), ",
      },
    ],
    esperados: ['midi_nota_mapa_datos_aparte_verificadas'],
  },
  {
    id: 'P4',
    que: 'desconectar con CUE apretado no suelta',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/midi.js',
      ancla: "    soltarCues();   // la entrada se fue: lo apretado ya no va a soltarse\n",
      reemplazo: "",
    }],
    esperados: ['midi_nota_desconectar_suelta_el_cue'],
  },
  {
    id: 'P5',
    que: 'el canal 2 despacha al lado A',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/midi.js',
      ancla: "  '2:n11': boton('transporte_play', 'B', true), '2:n12': boton('transporte_cue', 'B', true), ",
      reemplazo: "  '2:n11': boton('transporte_play', 'A', true), '2:n12': boton('transporte_cue', 'A', true), ",
    }],
    esperados: ['midi_nota_mapa_datos_aparte_verificadas', 'midi_nota_apretar_va_al_lado_correcto'],
  },
  {
    id: 'P6',
    que: 'el CC 11 del canal 1 dispara transporte',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/midi.js',
      ancla: "  if (!(st >= 0x80 && st <= 0x9f)) return null;",
      reemplazo: "  if (!(st >= 0x80 && st <= 0xbf)) return null;",
    }],
    esperados: ['midi_cc_11_canal_1_no_dispara_transporte'],
  },
  {
    id: 'P6b',
    que: 'el CC 11 tambien se busca en la tabla de notas (el CC sigue moviendo Medios A)',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/midi.js',
      ancla: "    if (nota) { alNota(nota); return; }\n    const m = interpretar(e.data);\n",
      reemplazo: "    if (nota) { alNota(nota); return; }\n    const m = interpretar(e.data);\n    if (m && m.cc === 11) alNota({ canal: m.canal, nota: m.cc, apretar: m.valor > 0 });\n",
    }],
    esperados: ['midi_cc_11_canal_1_no_dispara_transporte'],
  },
  {
    id: 'P7a',
    que: 'las notas limpian "sin sincronizar"',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/midi.js',
      ancla: "    if (!c || (c.lado !== 'A' && c.lado !== 'B')) return;\n",
      reemplazo: "    if (!c || (c.lado !== 'A' && c.lado !== 'B')) return;\n    if (sincronizadas.size) { sincronizadas.clear(); alCambiar(); }\n",
    }],
    esperados: ['midi_nota_no_toca_sin_sincronizar'],
  },
  {
    id: 'P7b',
    que: 'las notas marcan "sin sincronizar" y pintan una perilla',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/midi.js',
      ancla: "    if (!c || (c.lado !== 'A' && c.lado !== 'B')) return;\n",
      reemplazo: "    if (!c || (c.lado !== 'A' && c.lado !== 'B')) return;\n    sincronizadas.add(`${c.lado}:${c.funcion}`);\n    alPerilla(c.lado, c.funcion);\n",
    }],
    esperados: ['midi_nota_no_toca_sin_sincronizar'],
  },
  {
    id: 'P8',
    que: 'cambiar de puerto con CUE apretado no suelta',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/midi.js',
      ancla: "    soltarCues();   // cambio de puerto: lo apretado en la entrada vieja ya no va a soltarse\n",
      reemplazo: "",
    }],
    esperados: ['midi_nota_cambiar_de_puerto_suelta_el_cue'],
  },
];
