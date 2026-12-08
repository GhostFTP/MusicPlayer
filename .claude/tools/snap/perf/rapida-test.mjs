// rapida-test.mjs — pruebas del PLAN de la regresión rápida (rapida.mjs + mapa-suites.mjs), sin navegador ni servidor:
// diffs simulados → qué suites elige y cuándo pide la completa, y la validación del mapa contra el baseline.
// Uso: node rapida-test.mjs   (última línea «rapida-test: n/m»; código 0 sólo si pasan todas)
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { planear, validar } from './rapida.mjs';
import * as mapaReal from './mapa-suites.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, '..', '..', '..', '..');
const baseline = JSON.parse(readFileSync(join(HERE, 'baseline.json'), 'utf8'));
const mapa = { compartidos: mapaReal.compartidos, humo: mapaReal.humo, grupos: mapaReal.grupos };
const R = {};
const ok = (k, v, extra) => { R[k] = extra === undefined ? !!v : { ok: !!v, ...extra }; };

const HUMO = new Set(mapa.humo);
const elegidas = (p) => [...p.suites.keys()];
const igual = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const union = (...ls) => [...new Set(ls.flat())];

// 0. El mapa real valida contra el baseline real.
{ const e = validar(mapa, baseline); ok('mapa_real_valida', e.length === 0, { errores: e }); }

// 1. Sólo Playlists.jsx → humo + grupo playlists, sin completa.
{
  const p = planear(['music-client/src/components/Playlists.jsx'], mapa, baseline);
  const esperado = union(mapa.humo, mapa.grupos.playlists.suites);
  ok('playlists_humo_mas_playlists', !p.completa && igual(elegidas(p), esperado), { completa: p.completa, sobran: elegidas(p).filter((n) => !esperado.includes(n)), faltan: esperado.filter((n) => !p.suites.has(n)) });
  ok('playlists_no_trae_radio', !elegidas(p).some((n) => n.startsWith('radio-') && !HUMO.has(n)));
  ok('playlists_motivo_nombra_el_archivo', [...p.suites.get('playlist-404-func')].some((m) => m.includes('Playlists.jsx') && m.includes('playlists')));
}
// 2. Un archivo de radio → humo + grupo radio.
{
  const p = planear(['music-client/src/components/RadioOyente.jsx'], mapa, baseline);
  const esperado = union(mapa.humo, mapa.grupos.radio.suites);
  ok('radio_humo_mas_radio', !p.completa && igual(elegidas(p), esperado), { completa: p.completa, sobran: elegidas(p).filter((n) => !esperado.includes(n)), faltan: esperado.filter((n) => !p.suites.has(n)) });
  const pS = planear(['music-server/src/radio/reglas.js'], mapa, baseline);
  ok('radio_servidor_carpeta', !pS.completa && igual(elegidas(pS), esperado));
}
// 3. main.css (compartido) → completa, con el motivo.
{
  const p = planear(['music-client/src/styles/main.css'], mapa, baseline);
  ok('main_css_completa', p.completa && p.motivosCompleta.some((m) => m.includes('main.css') && m.includes('COMPARTIDO')), { completa: p.completa, motivos: p.motivosCompleta });
  for (const f of ['music-client/src/context/PlayerContext.jsx', 'music-client/src/context/RadioContext.jsx', 'music-client/src/App.jsx',
    'music-client/src/components/Layout.jsx', 'music-client/src/api/client.js', 'music-server/server.js']) {
    ok(`compartido_${f.split('/').pop()}`, planear([f], mapa, baseline).completa);
  }
  ok('compartido_gana_aunque_haya_otros', planear(['music-client/src/components/Playlists.jsx', 'music-client/src/styles/main.css'], mapa, baseline).completa);
}
// 4. Una suite del baseline sin grupo → error de validación.
{
  const b2 = { ...baseline, scripts: [...baseline.scripts, { nombre: 'suite-fantasma', archivo: 'suite-fantasma.mjs', modo: 'name-line', esperado: { ok: 1, total: 1 } }] };
  const e = validar(mapa, b2);
  ok('suite_sin_grupo_falla', e.some((x) => x.includes('suite-fantasma') && x.includes('ningún grupo')), { errores: e });
  ok('suite_sin_grupo_lo_dice_planear', planear(['README.md'], mapa, b2).errores.length > 0);
  // el humo NO cuenta como grupo
  const m2 = { ...mapa, humo: [...mapa.humo, 'suite-fantasma'] };
  ok('humo_no_cuenta_como_grupo', validar(m2, b2).some((x) => x.includes('suite-fantasma') && x.includes('ningún grupo')));
}
// 5. El mapa nombra una suite que no existe → error.
{
  const m2 = { ...mapa, grupos: { ...mapa.grupos, radio: { ...mapa.grupos.radio, suites: [...mapa.grupos.radio.suites, 'radio-que-no-existe'] } } };
  ok('suite_inexistente_falla', validar(m2, baseline).some((x) => x.includes('radio-que-no-existe') && x.includes('no existe')));
  const m3 = { ...mapa, humo: [...mapa.humo, 'humo-que-no-existe'] };
  ok('suite_inexistente_en_humo_falla', validar(m3, baseline).some((x) => x.includes('humo-que-no-existe')));
}
// 6. Código de la app sin grupo → completa; fuera de la app → sólo humo.
{
  const p = planear(['music-client/src/components/ComponenteNuevo.jsx'], mapa, baseline);
  ok('codigo_sin_grupo_completa', p.completa && p.motivosCompleta.some((m) => m.includes('SIN GRUPO')));
  const d = planear(['CLAUDE.md', 'docs/algo.md', '.claude/skills/nav-lab/SKILL.md'], mapa, baseline);
  ok('docs_solo_humo', !d.completa && igual(elegidas(d), mapa.humo));
  // todo el código trackeado de la app cae en algún grupo o en compartidos (nada se va a "completa por sin grupo")
  const tracked = spawnSync('git', ['ls-files', 'music-client', 'music-server'], { cwd: REPO, encoding: 'utf8' }).stdout.split(/\r?\n/).filter(Boolean);
  const sin = tracked.filter((f) => planear([f], mapa, baseline).motivosCompleta.some((m) => m.includes('SIN GRUPO')));
  ok('todo_el_codigo_trackeado_mapeado', tracked.length > 50 && sin.length === 0, { archivos: tracked.length, sinGrupo: sin });
}
// 7. Tooling: suite tocada → ella (y quien la importa); ayudante → las suites que lo importan; runner → completa.
{
  const p = planear(['.claude/tools/snap/perf/recientes-vistas-func.mjs'], mapa, baseline);
  ok('tooling_suite_y_quien_la_importa', p.suites.has('recientes-vistas-func') && p.suites.has('recientes-vistas-carga-func') && !p.completa);
  const h = planear(['.claude/tools/snap/perf/radio-oyente-comun.mjs'], mapa, baseline);
  const oyentes = baseline.scripts.map((s) => s.nombre).filter((n) => /^radio-oyente-(func|sondeo|aleatorio|avisos)/.test(n));
  ok('tooling_ayudante_trae_sus_suites', oyentes.length >= 4 && oyentes.every((n) => h.suites.has(n)), { oyentes, elegidas: elegidas(h) });
  ok('tooling_runner_completa', planear(['.claude/tools/snap/perf/regresion.mjs'], mapa, baseline).completa);
}
// 8. baseline.json se compara contra el de la base: sumar o cambiar conteos corre esas suites; borrar o renombrar → completa.
{
  const BL = '.claude/tools/snap/perf/baseline.json';
  const sin = (b, n) => ({ ...b, scripts: b.scripts.filter((s) => s.nombre !== n) });
  const conCambio = (b, n, f) => ({ ...b, scripts: b.scripts.map((s) => (s.nombre === n ? f(structuredClone(s)) : s)) });
  const P = (opc, archivos = [BL]) => planear(archivos, mapa, baseline, undefined, opc);
  // sólo suma: la base no tenía radio-e2e-func
  const suma = P({ baselineBase: sin(baseline, 'radio-e2e-func') });
  ok('baseline_suma_sin_completa', !suma.completa && igual(elegidas(suma), union(mapa.humo, ['radio-e2e-func']))
    && [...suma.suites.get('radio-e2e-func')].some((m) => m.includes('la agrega')), { completa: suma.completa, motivos: suma.motivosCompleta, elegidas: elegidas(suma) });
  // cambia el conteo (y los tolerados) de una suite
  const conteo = P({ baselineBase: conCambio(baseline, 'radio-func', (s) => ({ ...s, esperado: { ok: s.esperado.ok - 1, total: s.esperado.total - 1 } })) });
  ok('baseline_cambia_conteo_sin_completa', !conteo.completa && igual(elegidas(conteo), union(mapa.humo, ['radio-func'])), { completa: conteo.completa, elegidas: elegidas(conteo) });
  const tol = P({ baselineBase: conCambio(baseline, 'func2', (s) => ({ ...s, tolerados: [] })) });
  ok('baseline_cambia_tolerados_sin_completa', !tol.completa && tol.suites.has('func2') && elegidas(tol).length === mapa.humo.length);
  // borra una suite
  const borra = P({ baselineBase: baseline, baselineNuevo: sin(baseline, 'radio-e2e-func') });
  ok('baseline_borra_completa', borra.completa && borra.motivosCompleta.some((m) => m.includes('borra') && m.includes('radio-e2e-func')), { motivos: borra.motivosCompleta });
  // renombra una suite (mismo archivo, otro nombre)
  const ren = P({ baselineBase: baseline, baselineNuevo: { ...baseline, scripts: baseline.scripts.map((s) => (s.nombre === 'radio-e2e-func' ? { ...s, nombre: 'radio-e2e-nueva' } : s)) } });
  ok('baseline_renombra_completa', ren.completa && ren.motivosCompleta.some((m) => m.includes('renombra: radio-e2e-func → radio-e2e-nueva')), { motivos: ren.motivosCompleta });
  // sin cambios en las suites (sólo la nota) → sólo humo; el orden de las claves no cuenta como cambio
  const nota = P({ baselineBase: { ...baseline, _nota: 'otra nota', scripts: baseline.scripts.map((s) => Object.fromEntries(Object.entries(s).reverse())) } });
  ok('baseline_solo_nota_solo_humo', !nota.completa && igual(elegidas(nota), mapa.humo) && nota.avisos.some((a) => a.includes('sin cambios')));
  // cambiar el build de arriba (fuera de las suites) → completa; sin baseline de la base → completa
  ok('baseline_cambia_build_completa', P({ baselineBase: { ...baseline, build: { exit: 1 } } }).completa);
  ok('baseline_sin_base_completa', P({ baselineBase: null }).completa);
  // main.css junto con un baseline que sólo suma: sigue la completa por main.css
  const css = P({ baselineBase: sin(baseline, 'radio-e2e-func') }, [BL, 'music-client/src/styles/main.css']);
  ok('baseline_suma_mas_main_css_completa', css.completa && css.motivosCompleta.some((m) => m.includes('main.css')) && !css.motivosCompleta.some((m) => m.includes('baseline')));
}

console.log(JSON.stringify(R, null, 1));
const fallan = Object.entries(R).filter(([, v]) => !(v === true || v?.ok === true)).map(([k]) => k);
if (fallan.length) console.log(`fallan: ${fallan.join(', ')}`);
console.log(`\nrapida-test: ${Object.keys(R).length - fallan.length}/${Object.keys(R).length}`);
process.exitCode = fallan.length ? 1 : 0;
