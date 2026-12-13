// guarda-citas.mjs -- paso CITAS de guarda-commit.mjs (DJ-V2 0a C2b). FALLA CERRADA.
//
// Si el indice toca algo que la skill dj-lab cita (la lista sale de `citas-dj-lab.mjs --archivos`), la propia skill,
// citas-dj-lab.mjs o cualquier archivo de music-client/src/djrev/ o music-client/src/dj/, corre citas-dj-lab y exige
// exit 0 Y un resumen legible con 0 fallan, 0 sin texto esperado, todas las filas coincidiendo y al menos una cita.
// Si no se puede decidir (--archivos no corre, no sale JSON o sale algo que no es una lista de rutas) es FALLA, y si
// citas no se puede ejecutar o su salida no se entiende tambien es FALLA. Sin archivos relevantes NO corre y lo dice.
// citas-dj-lab lee el WORKTREE: vale como chequeo del indice porque guarda-commit ya exige nada sin stagear ni sin
// trackear (paso 2).
// Probado en guarda-citas-test.mjs (ejecutor falso; ningun caso toca git).
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

export const CITAS = '.claude/tools/snap/perf/citas-dj-lab.mjs';
export const SIEMPRE = Object.freeze(['.claude/skills/dj-lab/SKILL.md', CITAS]);
export const PREFIJOS = Object.freeze(['music-client/src/djrev/', 'music-client/src/dj/']);
// "<skill>: 238/238 coinciden \u00b7 0 fallan \u00b7 238 citas distintas en la skill \u00b7 0 sin texto esperado"
const RESUMEN = /: (\d+)\/(\d+) coinciden \u00b7 (\d+) fallan \u00b7 (\d+) citas distintas en la skill \u00b7 (\d+) sin texto esperado\s*$/;

/** El ejecutor real: node citas-dj-lab.mjs [args] en el worktree. -> { status, stdout, stderr, error } de spawnSync. */
export const correrCitas = (wt) => (args) => spawnSync(process.execPath, [join(wt, CITAS), ...args], { cwd: wt, encoding: 'utf8', timeout: 120000, maxBuffer: 16 << 20 });

const ultima = (s) => String(s ?? '').trim().split(/\r?\n/).pop() ?? '';

/** -> { estado: 'ok' | 'falla' | 'no-aplica', detalle, corrio } */
export function revisarCitas({ rutas, correr }) {
  if (!Array.isArray(rutas) || !rutas.length) return { estado: 'falla', detalle: 'sin rutas del indice: no se puede decidir', corrio: false };
  let r1;
  try { r1 = correr(['--archivos']); } catch (e) { return { estado: 'falla', detalle: `no se pudo decidir: --archivos lanzo ${String(e?.message ?? e).slice(0, 120)}`, corrio: false }; }
  if (!r1 || r1.error || r1.status !== 0) return { estado: 'falla', detalle: `no se pudo decidir: --archivos salio ${r1?.error ? String(r1.error.code ?? r1.error.message) : `con ${r1?.status}`}`, corrio: false };
  let citados;
  try { citados = JSON.parse(ultima(r1.stdout)); } catch { return { estado: 'falla', detalle: 'no se pudo decidir: --archivos no dio JSON', corrio: false }; }
  if (!Array.isArray(citados) || !citados.length || !citados.every((x) => typeof x === 'string' && x)) return { estado: 'falla', detalle: 'no se pudo decidir: --archivos no dio una lista de rutas', corrio: false };
  const relevantes = rutas.filter((p) => citados.includes(p) || SIEMPRE.includes(p) || PREFIJOS.some((x) => p.startsWith(x)));
  if (!relevantes.length) return { estado: 'no-aplica', detalle: `el indice no toca nada citado por dj-lab, ni la skill, ni citas-dj-lab, ni djrev/ o src/dj/ (${citados.length} archivos citados): citas no corre`, corrio: false };
  let r2;
  try { r2 = correr([]); } catch (e) { return { estado: 'falla', detalle: `no se pudo ejecutar: ${String(e?.message ?? e).slice(0, 120)}`, corrio: false }; }
  if (!r2 || r2.error) return { estado: 'falla', detalle: `no se pudo ejecutar: ${String(r2?.error?.code ?? r2?.error?.message ?? 'sin resultado')}`, corrio: false };
  const m = ultima(r2.stdout).match(RESUMEN);
  const fallas = String(r2.stdout ?? '').split(/\r?\n/).filter((l) => /^(FALLA|SIN COMPROBAR)/.test(l)).slice(0, 5);
  if (r2.status !== 0) return { estado: 'falla', detalle: `exit ${r2.status} (por ${relevantes.join(', ')})${fallas.length ? ':\n  ' + fallas.join('\n  ') : ''}${m ? '' : ' | salida sin resumen'}`, corrio: true };
  if (!m) return { estado: 'falla', detalle: `salida ilegible (exit 0 sin la linea de resumen): ${ultima(r2.stdout).slice(0, 120)}`, corrio: true };
  const [bien, total, mal, distintas, sin] = m.slice(1).map(Number);
  if (mal !== 0 || sin !== 0 || bien !== total || distintas === 0) return { estado: 'falla', detalle: `resumen no limpio con exit 0: ${bien}/${total}, ${mal} fallan, ${distintas} citas, ${sin} sin texto`, corrio: true };
  return { estado: 'ok', detalle: `${bien}/${total} coinciden, 0 fallan, 0 sin texto esperado (corrio por ${relevantes.length} archivo(s): ${relevantes.slice(0, 3).join(', ')}${relevantes.length > 3 ? ', ...' : ''})`, corrio: true };
}
