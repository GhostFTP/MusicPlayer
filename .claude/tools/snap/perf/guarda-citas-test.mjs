// guarda-citas-test.mjs -- pruebas del paso CITAS de guarda-commit.mjs (DJ-V2 0a C2b). Herramienta suelta, como
// rapida-test.mjs y mutar-test.mjs: fuera de baseline.json. node guarda-citas-test.mjs -> exit 0 solo si todo pasa.
// Los casos usan un ejecutor FALSO (ningun git, ningun archivo); el ultimo corre el citas-dj-lab REAL del worktree.
import { revisarCitas, correrCitas, CITAS } from './guarda-citas.mjs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const WT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const R = {};
let n = 0, bien = 0;
const ok = (k, v, extra) => { n++; if (v) bien++; R[k] = v ? true : { ok: false, ...extra }; };

const CITADOS = ['music-client/src/styles/main.css', '.claude/tools/snap/perf/dj-matriz.mjs', 'music-client/src/components/Layout.jsx'];
const RES_OK = 'x/SKILL.md: 238/238 coinciden \u00b7 0 fallan \u00b7 238 citas distintas en la skill \u00b7 0 sin texto esperado\n';
// ejecutor falso: registra las llamadas; `archivos` y `citas` son lo que devuelve cada modo
const falso = ({ archivos = { status: 0, stdout: JSON.stringify(CITADOS) + '\n' }, citas = { status: 0, stdout: RES_OK } } = {}) => {
  const llamadas = [];
  const correr = (args) => {
    llamadas.push(args.join(' ') || '(citas)');
    const r = args[0] === '--archivos' ? archivos : citas;
    if (r instanceof Error) throw r;
    return r;
  };
  return { correr, llamadas };
};
// corre: citas corrio y dio resultado (r.corrio); intento: se lo llamo (por defecto, igual que corre)
const caso = (k, rutas, op, espera, corre, intento = corre) => {
  const f = falso(op);
  const r = revisarCitas({ rutas, correr: f.correr });
  const llamoCitas = f.llamadas.includes('(citas)');
  ok(k, r.estado === espera && llamoCitas === intento && r.corrio === corre, { visto: r, llamadas: f.llamadas, espera, corre, intento });
  return r;
};

// relevancia
caso('sin_relevantes_no_corre_y_lo_dice', ['README.md', 'music-client/src/components/Sidebar.jsx'], {}, 'no-aplica', false);
const dice = revisarCitas({ rutas: ['README.md'], correr: falso().correr });
ok('sin_relevantes_el_detalle_lo_dice', /citas no corre/.test(dice.detalle), { detalle: dice.detalle });
caso('archivo_citado_corre', ['music-client/src/styles/main.css'], {}, 'ok', true);
caso('la_skill_corre', ['.claude/skills/dj-lab/SKILL.md'], {}, 'ok', true);
caso('citas_dj_lab_corre', [CITAS], {}, 'ok', true);
caso('djrev_corre', ['music-client/src/djrev/motor/nuevo.js'], {}, 'ok', true);
caso('src_dj_corre', ['music-client/src/dj/DjPage.jsx'], {}, 'ok', true);
caso('prefijo_parecido_no_cuenta', ['music-client/src/djx/a.js', 'music-client/src/dj-otro.js'], {}, 'no-aplica', false);

// citas rota o inutilizable -> FALLA
caso('citas_rotas_falla', ['music-client/src/dj/DjPage.jsx'], { citas: { status: 1, stdout: 'FALLA mutar.mjs:27 esperaba x\nx/SKILL.md: 231/238 coinciden \u00b7 7 fallan \u00b7 238 citas distintas en la skill \u00b7 0 sin texto esperado\n' } }, 'falla', true);
caso('sin_comprobar_falla', ['music-client/src/dj/DjPage.jsx'], { citas: { status: 1, stdout: 'x/SKILL.md: 238/238 coinciden \u00b7 0 fallan \u00b7 239 citas distintas en la skill \u00b7 1 sin texto esperado\n' } }, 'falla', true);
caso('citas_no_ejecutable_falla', ['music-client/src/dj/DjPage.jsx'], { citas: { status: null, error: Object.assign(new Error('spawn ENOENT'), { code: 'ENOENT' }), stdout: '' } }, 'falla', false, true);
caso('citas_lanza_falla', ['music-client/src/dj/DjPage.jsx'], { citas: new Error('EACCES') }, 'falla', false, true);
caso('citas_timeout_falla', ['music-client/src/dj/DjPage.jsx'], { citas: { status: null, error: Object.assign(new Error('ETIMEDOUT'), { code: 'ETIMEDOUT' }), stdout: '' } }, 'falla', false, true);
caso('exit0_sin_resumen_falla', ['music-client/src/dj/DjPage.jsx'], { citas: { status: 0, stdout: 'algo\n' } }, 'falla', true);
caso('exit0_con_fallas_en_el_resumen_falla', ['music-client/src/dj/DjPage.jsx'], { citas: { status: 0, stdout: 'x/SKILL.md: 237/238 coinciden \u00b7 1 fallan \u00b7 238 citas distintas en la skill \u00b7 0 sin texto esperado\n' } }, 'falla', true);
caso('exit0_sin_citas_falla', ['music-client/src/dj/DjPage.jsx'], { citas: { status: 0, stdout: 'x/SKILL.md: 0/0 coinciden \u00b7 0 fallan \u00b7 0 citas distintas en la skill \u00b7 0 sin texto esperado\n' } }, 'falla', true);

// no se puede decidir -> FALLA (aunque el indice no tenga nada relevante)
caso('archivos_no_corre_falla', ['README.md'], { archivos: { status: 1, stdout: '' } }, 'falla', false);
caso('archivos_lanza_falla', ['README.md'], { archivos: new Error('ENOENT') }, 'falla', false);
caso('archivos_no_json_falla', ['README.md'], { archivos: { status: 0, stdout: 'no soy json\n' } }, 'falla', false);
caso('archivos_lista_vacia_falla', ['README.md'], { archivos: { status: 0, stdout: '[]\n' } }, 'falla', false);
caso('archivos_con_null_falla', ['README.md'], { archivos: { status: 0, stdout: '["a.js", null]\n' } }, 'falla', false);
caso('sin_rutas_falla', [], {}, 'falla', false);

// el citas-dj-lab REAL del worktree (tiene que estar al dia: es la misma condicion que exige la guarda)
const real = revisarCitas({ rutas: ['.claude/skills/dj-lab/SKILL.md'], correr: correrCitas(WT) });
ok('real_citas_del_worktree_pasan', real.estado === 'ok' && real.corrio, { visto: real });
const archivosReal = correrCitas(WT)(['--archivos']);
let lista = null; try { lista = JSON.parse(archivosReal.stdout.trim()); } catch { /* queda null */ }
ok('real_archivos_lista_los_citados', archivosReal.status === 0 && Array.isArray(lista) && lista.includes('music-client/src/styles/main.css') && lista.includes('.claude/tools/snap/perf/dj-matriz.mjs'),
  { status: archivosReal.status, n: lista?.length });

console.log(JSON.stringify(R));
console.log(`guarda-citas-test: ${bien}/${n}`);
process.exit(bien === n ? 0 : 1);
