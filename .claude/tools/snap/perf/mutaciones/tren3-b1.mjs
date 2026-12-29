// tren3-b1.mjs: mutaciones de DJ-TREN-3, bloque 1 (los medidores). Las corre mutar.mjs.
const MOTOR = 'music-client/src/djrev/motor/motor.js', MED = 'music-client/src/djrev/motor/medidor.js';
export const suites = ['dj-unit'];
export const mutaciones = [
  {
    id: 'N1',
    que: 'el medidor del canal escucha despues del volumen',
    cambios: [{ archivo: MOTOR, ancla: 'armarMedidor(ctx, canal.salida)', reemplazo: 'armarMedidor(ctx, vol)' }],
    esperados: ['medidores_ramas_laterales_en_su_punto', 'motor_bloque_sin_excepcion'],
  },
  {
    id: 'N2',
    que: 'la rama del medidor llega al destination',
    cambios: [{ archivo: MED, ancla: '  entrada.connect(lados);', reemplazo: '  entrada.connect(lados); entrada.connect(ctx.destination);' }],
    esperados: ['medidores_ramas_laterales_en_su_punto'],
  },
  {
    id: 'N3',
    que: 'una pista mono solo mueve el lado izquierdo',
    cambios: [{ archivo: MED, ancla: "  entrada.channelCountMode = 'explicit';\n", reemplazo: '' }],
    esperados: ['medidores_ramas_laterales_en_su_punto'],
  },
  {
    id: 'N4',
    que: 'el tope de 16 bits no cuenta como saturacion',
    cambios: [{ archivo: MED, ancla: 'export const TOPE = 0.9999;', reemplazo: 'export const TOPE = 1;' }],
    esperados: ['medidor_cuenta'],
  },
];
