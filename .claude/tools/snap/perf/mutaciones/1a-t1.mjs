// Mutaciones de control del sub-paso DJ-V2 1a T1 (lo puro de la tira de canal: djrev/motor/canal.js). Se corren con:
//   node mutar.mjs mutaciones/1a-t1.mjs
// canal.js todavia no lo importa nadie (ni el motor, ni la UI, ni index.js), asi que solo dj-unit puede verlas: dj-func
// no corre (cada mutacion le costaria un build sin poder detectar nada).
// SOLO DATOS LITERALES (sin logica), con el formato de mutar.mjs. Archivo en ASCII.
// M1 = el kill deja pasar algo (1e-3 = -60 dB) en vez de 0 exacto.
// M2 = sin zona muerta: el centro del DDJ-400 (8192/16383) ya no es 1 exacto.
// M3 = el rango del trim cambia (-10 en vez de -12 dB).
// M4 = el limite del LP queda fijo en 22 050 en vez de salir de la tasa del contexto (a 48 000 deberia ser 24 000).
// M5 = el HP del bypass en 20 Hz (el neutro de V1) en vez de 0: el centro deja de ser bypass real.
// M5b = lo mismo, pero solo en la linea de la zona muerta (la constante HP_BYPASS queda en 0).
// M6 = una bandera de invertir en true.
export const suites = ['dj-unit'];
export const mutaciones = [
  {
    id: 'M1',
    que: 'kill de la banda = 1e-3 en vez de 0',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/canal.js',
      ancla: '  if (d === 1) return 0;\n',
      reemplazo: '  if (d === 1) return 1e-3;\n',
    }],
    esperados: ['canal_eq_kill_cero_exacto'],
  },
  {
    id: 'M2',
    que: 'sin zona muerta (ZONA_MUERTA_CANAL = 0)',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/canal.js',
      ancla: 'export const ZONA_MUERTA_CANAL = 0.02;\n',
      reemplazo: 'export const ZONA_MUERTA_CANAL = 0;\n',
    }],
  },
  {
    id: 'M3',
    que: 'rango del trim -10..+6 dB en vez de -12..+6',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/canal.js',
      ancla: 'export const TRIM_DB = Object.freeze({ min: -12, max: 6 });\n',
      reemplazo: 'export const TRIM_DB = Object.freeze({ min: -10, max: 6 });\n',
    }],
  },
  {
    id: 'M4',
    que: 'limite del LP fijo en 22050 (no sale de la tasa recibida)',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/canal.js',
      ancla: '  const lpBypass = nyquist(frecuenciaMuestreo);\n',
      reemplazo: '  const lpBypass = 22050;\n',
    }],
  },
  {
    id: 'M5',
    que: 'HP del bypass en 20 Hz (constante HP_BYPASS)',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/canal.js',
      ancla: 'export const HP_BYPASS = 0;\n',
      reemplazo: 'export const HP_BYPASS = 20;\n',
    }],
  },
  {
    id: 'M5b',
    que: 'HP del bypass en 20 Hz solo en la zona muerta (HP_BYPASS sigue en 0)',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/canal.js',
      ancla: '  if (lado === 0) return { lp: lpBypass, hp: HP_BYPASS, bypass: true };\n',
      reemplazo: '  if (lado === 0) return { lp: lpBypass, hp: 20, bypass: true };\n',
    }],
  },
  {
    id: 'M6',
    que: 'invertir en true para el trim',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/canal.js',
      ancla: 'export const INVERTIR = Object.freeze({ trim: false, agudos: false, medios: false, graves: false, cfx: false });\n',
      reemplazo: 'export const INVERTIR = Object.freeze({ trim: true, agudos: false, medios: false, graves: false, cfx: false });\n',
    }],
    esperados: ['canal_invertir_todo_false'],
  },
];
