// Mutaciones de control del sub-paso DJ-V2 1a T3 (la tira de canal replicada en el cue: motor.js). Se corren con:
//   node mutar.mjs mutaciones/1a-t3.mjs
// Suites: dj-unit (directo), dj-func (por el runner, con build) y dj-render (el render offline, directo; mide armarCanal
// a dos tasas, no el motor: no deberia ver ninguna de estas).
// SOLO DATOS LITERALES (sin logica), con el formato de mutar.mjs. Archivo en ASCII.
// M1 = cue sin canal: la fuente de cue va directo a cueA/cueB (el cue de antes de T3).
// M2 = el canal del cue DESPUES de cueA/cueB: fuente -> cueX -> canal -> cueVol.
// M3 = los setters de la tira llevan solo el master (el cue se queda con lo que tenia al nacer).
// M4 = el cue calcula sus objetivos con la tasa del MASTER (no la de su contexto).
// M5 = el canal del cue nace con CANAL_INICIAL en lugar del estado.
// M6 = lados cruzados en el cue: la fuente de cue de A entra al canal B del cue (y la de B al A).
// M7 = .value en lugar de rampa en el cue (rampaCue).
// M8 = (1a T6, reescrita: fijarFiltro ya no existe) fijarFiltroCanal mueve solo el CFX del master (el cue no lo sigue).
// M9 = el canal del cue recibe las rampas con el reloj del MASTER (rampa en vez de rampaCue).
export const suites = ['dj-unit', 'dj-func', 'dj-render'];
export const mutaciones = [
  {
    id: 'M1',
    que: 'cue sin canal (fuente directo a cueX)',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/motor.js',
      ancla: '      f.connect(cue.nodos.canal[lado].entrada);\n',
      reemplazo: '      f.connect(cue.nodos[lado]);\n',
    }],
  },
  {
    id: 'M2',
    que: 'canal del cue despues de cueX',
    cambios: [
      {
        archivo: 'music-client/src/djrev/motor/motor.js',
        ancla: '      f.connect(cue.nodos.canal[lado].entrada);\n',
        reemplazo: '      f.connect(cue.nodos[lado]);\n',
      },
      {
        archivo: 'music-client/src/djrev/motor/motor.js',
        ancla: '      A.connect(vol);\n      B.connect(vol);\n',
        reemplazo: '',
      },
      {
        archivo: 'music-client/src/djrev/motor/motor.js',
        ancla: '      canal.A.salida.connect(A);\n      canal.B.salida.connect(B);\n',
        reemplazo: '      A.connect(canal.A.entrada);\n      B.connect(canal.B.entrada);\n      canal.A.salida.connect(vol);\n      canal.B.salida.connect(vol);\n',
      },
    ],
  },
  {
    id: 'M3',
    que: 'los setters de la tira llevan solo el master',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/motor.js',
      ancla: '    if (cue.nodos && cue.ctx) llevar(cue.nodos.canal[lado], cue.ctx.sampleRate, rampaCue);\n',
      reemplazo: '',
    }],
  },
  {
    id: 'M4',
    que: 'el cue usa la tasa del master',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/motor.js',
      ancla: 'llevar(cue.nodos.canal[lado], cue.ctx.sampleRate, rampaCue);',
      reemplazo: 'llevar(cue.nodos.canal[lado], ctx?.sampleRate ?? cue.ctx.sampleRate, rampaCue);',
    }],
  },
  {
    id: 'M5',
    que: 'el canal del cue nace con CANAL_INICIAL',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/motor.js',
      ancla: 'const canal = { A: armarCanal(c, mezcla.canal.A), B: armarCanal(c, mezcla.canal.B) };',
      reemplazo: 'const canal = { A: armarCanal(c, CANAL_INICIAL), B: armarCanal(c, CANAL_INICIAL) };',
    }],
  },
  {
    id: 'M6',
    que: 'lados cruzados en el cue (la fuente de A al canal B)',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/motor.js',
      ancla: '      f.connect(cue.nodos.canal[lado].entrada);\n',
      reemplazo: "      f.connect(cue.nodos.canal[lado === 'A' ? 'B' : 'A'].entrada);\n",
    }],
  },
  {
    id: 'M7',
    que: '.value en lugar de rampa en el cue',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/motor.js',
      ancla: '    try { param.setTargetAtTime(v, cue.ctx.currentTime, TAU); } catch',
      reemplazo: '    try { param.value = v; } catch',
    }],
  },
  {
    id: 'M8',
    que: 'fijarFiltroCanal mueve solo el CFX del master',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/motor.js',
      ancla: "      mezcla.canal[lado].cfx = recortar(v, 0, 1);\n      rampaCanal(lado, ['lp', 'hp']);\n",
      reemplazo: "      mezcla.canal[lado].cfx = recortar(v, 0, 1);\n      if (vivo()) { const o = objetivosCanal(mezcla.canal[lado], ctx.sampleRate); rampa(nodos[lado].canal.lp.frequency, o.lp); rampa(nodos[lado].canal.hp.frequency, o.hp); }\n",
    }],
    esperados: ['motor_cue_canal_sigue_setters'],
  },
  {
    id: 'M9',
    que: 'el canal del cue con el reloj del master',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/motor.js',
      ancla: 'llevar(cue.nodos.canal[lado], cue.ctx.sampleRate, rampaCue);',
      reemplazo: 'llevar(cue.nodos.canal[lado], cue.ctx.sampleRate, rampa);',
    }],
  },
];
