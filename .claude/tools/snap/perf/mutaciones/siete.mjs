// siete.mjs: mutaciones de la rebanada 7 (bucles por tiempos, efectos, grabacion, sampler y scratch).
const D = 'music-client/src/djrev/';
export const suites = ['dj-unit', 'dj-render'];
export const mutaciones = [
  {
    id: 'R1',
    que: 'al soltar el plato, la fuente arranca donde estaba la aguja al avisar y no donde va a estar en ese instante',
    cambios: [{ archivo: D + 'motor/motor.js', ancla: 'p = rasco.pos + (t - rasco.t) * m.vel;', reemplazo: 'p = rasco.pos;' }],
    esperados: ['scratch_entra_y_sale_sin_salto'],
  },
  {
    id: 'R2',
    que: 'tomar el plato en pleno relevo pisa a la aguja que todavia suena',
    cambios: [{ archivo: D + 'motor/aguja.js', ancla: "if (m.que === 'tomar') { prox = { ...m, luego: [] }; return; }", reemplazo: "if (m.que === 'tomar') { empezar({ ...m, luego: [] }); return; }" }],
    esperados: ['aguja_del_scratch', 'scratch_en_los_bordes'],
  },
  {
    id: 'R3',
    que: 'el efecto no va con el tempo del deck',
    cambios: [{ archivo: D + 'motor/efectos.js', ancla: '((rejilla?.bpm || 120) * tasa)', reemplazo: '(rejilla?.bpm || 120)' }],
    esperados: ['efectos_el_ritmo'],
  },
  {
    id: 'R4',
    que: 'el final de un sonido del sampler apaga el que lo reemplazo',
    cambios: [{ archivo: D + 'motor/sampler.js', ancla: 'if (voces[i] === voz) {', reemplazo: 'if (voces[i]) {' }],
    esperados: ['sampler_pads'],
  },
];
