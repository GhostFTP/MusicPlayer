// Mutaciones de control del sub-paso DJ-V2 1a T6 (pieza 6: sin el getter por defecto de crearAlmacen en cue.js y sin
// excepciones en la frontera; sin la perilla unica de V1, fijarFiltro / mezcla.filtro, en motor.js). Se corren con:
//   node mutar.mjs mutaciones/1a-t6.mjs
// SOLO DATOS LITERALES (sin logica), con el formato de mutar.mjs. Archivo en ASCII.
// G1 = vuelve el getter por defecto de crearAlmacen (localStorage en djrev/) -> frontera_djrev_sin_cadenas_del_anfitrion
// F1 = vuelve filtro: 0 a MEZCLA_INICIAL                                     -> motor_sin_perilla_unica_de_v1
// G2 (volver la fila de EXCEPCIONES en frontera-djrev.mjs) NO esta aca: mutar.mjs solo muta music-client/src/ (nunca
// las suites ni sus guardas). Esa regla la cubre el control excepcion_sin_uso de frontera_controles_djrev_falla_cerrada.
// Las dos son reglas de modulo puro: dj-func no deberia verlas (SOLO UNIT es lo esperado).
export const suites = ['dj-unit', 'dj-func'];
export const mutaciones = [
  {
    id: 'G1',
    que: 'vuelve el getter por defecto de crearAlmacen en cue.js',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/cue.js',
      ancla: 'export function crearAlmacen(obtener) {\n',
      reemplazo: 'export function crearAlmacen(obtener = () => globalThis.localStorage) {\n',
    }],
    esperados: ['frontera_djrev_sin_cadenas_del_anfitrion'],
  },
  {
    id: 'F1',
    que: 'vuelve filtro: 0 a MEZCLA_INICIAL',
    cambios: [{
      archivo: 'music-client/src/djrev/motor/motor.js',
      ancla: 'crossfader: 0.5, canal: Object.freeze({ A: CANAL_INICIAL, B: CANAL_INICIAL }) });\n',
      reemplazo: 'crossfader: 0.5, filtro: 0, canal: Object.freeze({ A: CANAL_INICIAL, B: CANAL_INICIAL }) });\n',
    }],
    esperados: ['motor_sin_perilla_unica_de_v1'],
  },
];
