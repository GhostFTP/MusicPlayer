// Mutaciones de control del sub-paso DJ-V2 1a T2 (el grafo del canal sobre el master: cadena.js, motor.js, y las curvas
// de canal.js que el grafo ya usa). Se corren con:
//   node mutar.mjs mutaciones/1a-t2.mjs
// Suites: dj-unit (directo), dj-func (por el runner, con build) y dj-render (el render offline, directo).
// SOLO DATOS LITERALES (sin logica), con el formato de mutar.mjs. Archivo en ASCII.
// M1  = el HP del centro en 0 (el bypass exacto que daba clic al volver al centro).
// M2  = el HP del centro en 5.
// M3  = el barrido del HP arranca en 5 (no en el reposo de 2 Hz): escalon al salir de la zona muerta. Desde 1a T5 el HP
//       recorre d^0,5 (EXPONENTE_PASO_ALTO): la ancla no cambia y el escalon sigue (5 Hz en el borde, no 2).
// M4  = el LP del centro en 0,99999 * Nyquist (casi bypass, no bypass exacto).
// M5  = el limite del LP fijo en 22050 (no sale de la tasa del contexto).
// M6  = el fader (vol) antes del canal: fuente -> vol -> canal -> xf.
// M7  = la Q de los LR4 en 0,707 (la clasica, no la de -3,0103 dB que BiquadFilterNode espera).
// M8  = sin el allpass de la banda de graves.
// M9  = bandas cruzadas: medios y agudos intercambian su ganancia.
// M10 = (1a T6, reescrita: fijarFiltro ya no existe) fijarFiltroCanal mueve TAMBIEN el otro canal: la regla viva es que el
//       CFX de un canal no toca el del otro.
// M11 = .value en lugar de rampa en todos los setters del contexto principal.
// M12 = (1a T5) el HP ignora el exponente: vuelve a d lineal (20 Hz recien en v = 0,647, el 29 % de la mitad muerto).
export const suites = ['dj-unit', 'dj-func', 'dj-render'];
export const mutaciones = [
  {
    id: 'M1',
    que: 'HP del centro en 0 Hz',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/canal.js',
      ancla: '  if (lado === 0) return { lp: lpBypass, hp: HP_REPOSO, bypass: true };\n',
      reemplazo: '  if (lado === 0) return { lp: lpBypass, hp: 0, bypass: true };\n',
    }],
  },
  {
    id: 'M2',
    que: 'HP del centro en 5 Hz',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/canal.js',
      ancla: '  if (lado === 0) return { lp: lpBypass, hp: HP_REPOSO, bypass: true };\n',
      reemplazo: '  if (lado === 0) return { lp: lpBypass, hp: 5, bypass: true };\n',
    }],
  },
  {
    id: 'M3',
    que: 'el barrido del HP arranca en 5 Hz',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/canal.js',
      ancla: 'export const PASO_ALTO_CFX = Object.freeze({ desde: HP_REPOSO, hasta: 12000 });\n',
      reemplazo: 'export const PASO_ALTO_CFX = Object.freeze({ desde: 5, hasta: 12000 });\n',
    }],
    esperados: ['canal_constantes', 'canal_cfx_borde_44100_y_48000', 'render_44100_cruce_izq_der_sin_salto_de_nivel', 'render_48000_cruce_izq_der_sin_salto_de_nivel'],
  },
  {
    id: 'M4',
    que: 'LP del centro en 0,99999 * Nyquist',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/canal.js',
      ancla: '  if (lado === 0) return { lp: lpBypass, hp: HP_REPOSO, bypass: true };\n',
      reemplazo: '  if (lado === 0) return { lp: lpBypass * 0.99999, hp: HP_REPOSO, bypass: true };\n',
    }],
  },
  {
    id: 'M5',
    que: 'limite del LP fijo en 22050',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/canal.js',
      ancla: '  const lpBypass = nyquist(frecuenciaMuestreo);\n',
      reemplazo: '  const lpBypass = 22050;\n',
    }],
  },
  {
    id: 'M6',
    que: 'el fader antes del canal (fuente -> vol -> canal -> xf)',
    cambios: [
      {
        archivo: 'music-client/src/djrev/motor/motor.js',
        ancla: '        canal.salida.connect(vol);\n        vol.connect(cruce);\n',
        reemplazo: '        vol.connect(canal.entrada);\n        canal.salida.connect(cruce);\n',
      },
      {
        archivo: 'music-client/src/djrev/motor/motor.js',
        ancla: '        decks[lado]._conectar(ctx, canal.entrada);\n',
        reemplazo: '        decks[lado]._conectar(ctx, vol);\n',
      },
    ],
  },
  {
    id: 'M7',
    que: 'Q de los LR4 = 0,707',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/canal.js',
      ancla: 'export const Q_LR4 = 20 * Math.log10(Math.SQRT1_2);\n',
      reemplazo: 'export const Q_LR4 = 0.707;\n',
    }],
  },
  {
    id: 'M8',
    que: 'sin el allpass de la banda de graves',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/cadena.js',
      ancla: '  bajo2.connect(compensa);\n  compensa.connect(graves);\n',
      reemplazo: '  bajo2.connect(graves);\n',
    }],
  },
  {
    id: 'M9',
    que: 'bandas cruzadas (medios y agudos intercambian ganancia)',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/cadena.js',
      ancla: '  medio2.connect(medios);\n  agudo2.connect(agudos);\n',
      reemplazo: '  medio2.connect(agudos);\n  agudo2.connect(medios);\n',
    }],
  },
  {
    id: 'M10',
    que: 'fijarFiltroCanal mueve tambien el otro canal',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/motor.js',
      ancla: "      mezcla.canal[lado].cfx = recortar(v, 0, 1);\n      rampaCanal(lado, ['lp', 'hp']);\n",
      reemplazo: "      for (const l of ['A', 'B']) { mezcla.canal[l].cfx = recortar(v, 0, 1); rampaCanal(l, ['lp', 'hp']); }\n",
    }],
    esperados: ['motor_canal_cada_setter_su_param', 'x6_filtro_de_cada_canal_mueve_solo_su_cfx'],
  },
  {
    id: 'M11',
    que: '.value en lugar de rampa (setters del contexto principal)',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/motor.js',
      ancla: '    try { param.setTargetAtTime(v, ctx.currentTime, TAU); } catch { /* contexto cerr\u00e1ndose */ }\n',
      reemplazo: '    try { param.value = v; } catch { /* contexto cerr\u00e1ndose */ }\n',
    }],
  },
  {
    id: 'M12',
    que: 'el HP ignora el exponente (d lineal)',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/canal.js',
      ancla: 'exponencial(PASO_ALTO_CFX.desde, PASO_ALTO_CFX.hasta, Math.pow(d, EXPONENTE_PASO_ALTO))',
      reemplazo: 'exponencial(PASO_ALTO_CFX.desde, PASO_ALTO_CFX.hasta, d)',
    }],
    esperados: ['canal_cfx_zona_muerta_derecha_menor_15_44100_y_48000', 'canal_cfx_exponencial_44100_y_48000', 'perilla_texto_filtro_44100_y_48000'],
  },
];
