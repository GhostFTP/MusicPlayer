// guarda-commit.mjs -- GUARDA DE COMMIT del Modo DJ (DJ-V2, nace en 0c1). FALLA CERRADA: cualquier comando que falle o
// dato que no se pueda comprobar cuenta como FALLA. Sin grep ni "||". Corre ANTES de git commit; exit 0 solo si todo pasa.
//   node .claude/tools/snap/perf/guarda-commit.mjs <worktree> <rama> <HEAD esperado (sha completo)> <mensaje.txt> <esperados.txt>
// esperados.txt: una linea por entrada de `git diff --cached --name-status --find-renames=100%`, con TAB
// (ej. "M\truta" o "R100\tvieja\tnueva"). Tiene que coincidir EXACTO (mismo conjunto).
// [numstat.txt] (opcional, 0c2): para los commits que MUEVEN bloques grandes. Una linea "agregadas\tborradas\truta" por
// cada entrada que pase de 120; tiene que coincidir EXACTO con el numstat real. Lo que no esta declarado sigue con el
// tope de 120, y una linea declarada que no aparece (o no coincide) es FALLA. No afloja el chequeo de EOL: el CR de los
// archivos nuevos y el index LF se siguen mirando aparte.
// 11 (0a C2b): si el indice toca algo que la skill dj-lab cita, la skill, citas-dj-lab.mjs o music-client/src/djrev/ o
// src/dj/, corre citas-dj-lab y FALLA si no da 0 fallas, si no se puede ejecutar o si no se puede decidir (guarda-citas.mjs).
// Reemplaza en la practica a la guarda.sh del scratchpad, que tenia un "|| true" (si git ls-files fallaba, pasaba) y no
// corria node --check ni miraba PlayerContext ni music-server. No lee config.ts ni ningun .env: solo nombres de archivo.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { revisarCitas, correrCitas } from './guarda-citas.mjs';

const [wt, rama, headEsperado, msgArchivo, esperadosArchivo, numstatArchivo] = process.argv.slice(2);
let fallos = 0;
const fallo = (m) => { console.log('FALLA', m); fallos++; };
const ok = (m) => console.log('ok', m);
const git = (...a) => execFileSync('git', ['-C', wt, ...a], { encoding: 'utf8', maxBuffer: 64 << 20, env: { ...process.env, MSYS_NO_PATHCONV: '1' } });

try {
  if (!wt || !rama || !headEsperado || !msgArchivo || !esperadosArchivo) throw new Error('faltan argumentos');
  // 1. Rama y HEAD
  const r = git('branch', '--show-current').trim();
  if (r !== rama) fallo(`rama ${r} != ${rama}`); else ok(`rama ${r}`);
  const h = git('rev-parse', 'HEAD').trim();
  if (h !== headEsperado) fallo(`HEAD ${h} != ${headEsperado}`); else ok(`HEAD ${h}`);
  // 2. Lo staged = lo esperado, y nada sin stagear ni sin trackear
  const staged = git('diff', '--cached', '--name-status', '--find-renames=100%').split('\n').filter(Boolean).sort();
  const esperados = fs.readFileSync(esperadosArchivo, 'utf8').split(/\r?\n/).filter(Boolean).sort();
  if (!esperados.length) fallo('lista de esperados vacia');
  if (JSON.stringify(staged) !== JSON.stringify(esperados)) fallo('staged distinto de lo esperado:\n  ' + staged.join('\n  '));
  else ok(`staged = esperados (${staged.length})`);
  const sinStage = git('status', '--porcelain', '--untracked-files=all').split('\n').filter(Boolean).filter((l) => l[1] !== ' ');
  if (sinStage.length) fallo('cambios sin stagear o sin trackear:\n  ' + sinStage.join('\n  ')); else ok('nada sin stagear ni sin trackear');
  // Rutas tocadas (las dos de un rename)
  const rutas = staged.flatMap((l) => l.split('\t').slice(1));
  // 3. Prohibidos
  const prohibido = /(^|\/)(config\.ts|\.env[^/]*|package-lock\.json|settings\.local\.json|PlayerContext\.jsx)$|^music-server\//;
  const malos = rutas.filter((p) => prohibido.test(p));
  if (malos.length) fallo('archivos prohibidos: ' + malos.join(', ')); else ok('sin config.ts, .env, package-lock, PlayerContext ni music-server');
  // 4. Index LF en lo que queda en el indice (rutas nuevas y modificadas)
  const enIndice = staged.map((l) => { const c = l.split('\t'); return c[c.length - 1]; }).filter((p, i) => !staged[i].startsWith('D'));
  if (enIndice.length) {
    const eol = git('ls-files', '--eol', '--', ...enIndice).split('\n').filter(Boolean);
    if (eol.length !== enIndice.length) fallo(`ls-files --eol devolvio ${eol.length} de ${enIndice.length}`);
    const noLf = eol.filter((l) => !l.startsWith('i/lf '));
    if (noLf.length) fallo('index no LF:\n  ' + noLf.join('\n  ')); else ok('index LF');
  }
  // 5. Archivos NUEVOS (A) sin CR
  for (const l of staged.filter((x) => x.startsWith('A'))) {
    const p = l.split('\t')[1];
    const b = fs.readFileSync(path.join(wt, p));
    if (b.includes(13)) fallo('archivo nuevo con CR: ' + p);
  }
  // 6. numstat (posible EOL roto): ninguna entrada > 120 lineas cambiadas, salvo las declaradas EXACTAS en numstat.txt
  const declaradas = new Set(numstatArchivo ? fs.readFileSync(numstatArchivo, 'utf8').split('\n').map((x) => x.replace(/\r$/, '')).filter(Boolean) : []);
  const vistas = new Set();
  for (const l of git('diff', '--cached', '--numstat', '--find-renames=100%').split('\n').filter(Boolean)) {
    const [a, d] = l.split('\t');
    if (a === '-') { fallo('numstat binario: ' + l); continue; }
    if (+a + +d <= 120) continue;
    if (declaradas.has(l)) { vistas.add(l); ok('numstat grande DECLARADO: ' + l); } else fallo('numstat grande sin declarar: ' + l);
  }
  for (const l of declaradas) if (!vistas.has(l)) fallo('numstat declarado que no coincide con el real: ' + l);
  ok('numstat revisado');
  // 7. node --check en .js/.mjs tocados que siguen existiendo
  for (const p of enIndice.filter((x) => /\.(m?js)$/.test(x))) {
    try { execFileSync(process.execPath, ['--check', path.join(wt, p)], { stdio: 'pipe' }); } catch (e) { fallo('node --check: ' + p); }
  }
  ok('node --check');
  // 8. baseline.json parsea
  JSON.parse(fs.readFileSync(path.join(wt, '.claude/tools/snap/perf/baseline.json'), 'utf8'));
  ok('baseline.json parsea');
  // 9. Posibles secretos en lineas agregadas
  const agregadas = git('diff', '--cached', '-U0', '--find-renames=100%').split('\n').filter((x) => x.startsWith('+') && !x.startsWith('+++'));
  const secreto = /(SNAP_PASS\s*=|password\s*[:=]\s*["'][^"']+|JWT_SECRET\s*=|BEGIN [A-Z ]*PRIVATE KEY|CLOUDFLARE_TUNNEL_TOKEN\s*=)/i;
  const sospechosas = agregadas.filter((x) => secreto.test(x));
  if (sospechosas.length) fallo('posible secreto:\n  ' + sospechosas.join('\n  ')); else ok('sin secretos en lo agregado');
  // 11. (0a C2b) citas-dj-lab sobre lo que toca el indice; sin poder decidir o sin poder correr = FALLA
  const cit = revisarCitas({ rutas, correr: correrCitas(wt) });
  if (cit.estado === 'falla') fallo('citas-dj-lab: ' + cit.detalle); else ok('citas-dj-lab: ' + cit.detalle);
  // 10. Mensaje ASCII, sin CR, termina con la atribucion
  const m = fs.readFileSync(msgArchivo);
  if (![...m].every((x) => x < 128)) fallo('mensaje no ASCII');
  if (m.includes(13)) fallo('mensaje con CR');
  if (!/Co-Authored-By: Claude Opus \d+\.\d+ <noreply@anthropic\.com>\n?$/.test(m.toString())) fallo('mensaje sin la linea de atribucion al final');
  ok('mensaje revisado');
} catch (e) {
  fallo('excepcion: ' + (e?.message ?? e));
}
console.log(fallos ? `GUARDA COMMIT FALLA (${fallos})` : 'GUARDA COMMIT OK');
process.exit(fallos ? 1 : 0);
