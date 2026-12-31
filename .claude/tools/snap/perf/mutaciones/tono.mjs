// tono.mjs: mutaciones de TONO (rebanada 7, 7g). Son los fallos que encontro su revision.
const M = 'music-client/src/djrev/motor/motor.js';
export const suites = ['dj-render'];
export const mutaciones = [
  {
    id: 'T1',
    que: 'tomar el plato con la pista ya terminada no vuelve al camino directo: el deck queda mudo',
    cambios: [{ archivo: M, ancla: '      cortarViejas(false, t);\n      alSeco(t);', reemplazo: '      cortarViejas(false, t);\n      if (v) alSeco(t);' }],
    esperados: ['tono_tras_llegar_al_final_vuelve_a_oirse'],
  },
  {
    id: 'T2',
    que: 'la fuente directa sigue sonando debajo de lo que la reemplaza a medio paso al nodo',
    cambios: [{ archivo: M, ancla: 'if (d.alNodo === alNodo && d.hasta > t) {', reemplazo: 'if (false) {' }],
    esperados: ['tono_tocar_a_medio_paso_no_dobla'],
  },
  {
    id: 'T3',
    que: 'en pausa, los audifonos siguen con la fuente relevada',
    cambios: [{ archivo: M, ancla: '    if (!enRampa || !cue.ctx) callarViejasCue(lado);\n', reemplazo: '' }],
    esperados: ['tono_tocar_a_medio_paso_no_dobla'],
  },
];
