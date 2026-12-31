// seis-c.mjs: mutaciones de la rebanada 6, 6c (SYNC: sincro.js, motor.js y midi.js).
const D = 'music-client/src/djrev/';
export const suites = ['dj-unit', 'dj-func'];
export const mutaciones = [
  {
    id: 'S1',
    que: 'el salto mide el otro deck ahora y no en el instante en que empieza a sonar la fuente nueva',
    cambios: [{ archivo: D + 'motor/motor.js', ancla: 'cuenta(pos, otro._posicionEn(t))', reemplazo: 'cuenta(pos, otro.posicion())' }],
    esperados: ['motor_acomodar_en_el_mismo_instante'],
  },
  {
    id: 'S2',
    que: 'el fader fisico manda enseguida despues de SYNC',
    cambios: [{ archivo: D + 'motor/midi.js', ancla: 'espera[lado] = fisico[lado] === null ||', reemplazo: 'espera[lado] = false &&' }],
    esperados: ['midi_tempo_toma_suave_tras_sync', 'sy4_el_fader_fisico_no_brinca_tras_sync'],
  },
  {
    id: 'S3',
    que: 'SYNC no junta los golpes: solo iguala el tempo',
    cambios: [{ archivo: D + 'sincro.js', ancla: '(falta - Math.round(falta / paso) * paso)', reemplazo: '0 * (falta - Math.round(falta / paso) * paso)' }],
    esperados: ['sincro_los_golpes_juntos_a_lo_sumo_medio', 'sy3_sonando_junta_los_golpes_y_no_se_corren'],
  },
];
