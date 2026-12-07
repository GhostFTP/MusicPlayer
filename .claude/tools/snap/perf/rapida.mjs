// rapida.mjs — REGRESIÓN RÁPIDA por sub-paso: elige las suites según los archivos tocados y llama a
// regresion.mjs --solo con ellas (el runner, sus puertos 3100/4173 y su veredicto no cambian).
//
//   node rapida.mjs                     archivos tocados = árbol de trabajo (lo commiteado, lo sin commitear y lo
//                                       nuevo sin trackear) contra el merge-base con origin/main
//   node rapida.mjs --contra <commit>   lo mismo contra otro commit
//   node rapida.mjs --rango A..B        sólo lo que cambió entre dos commits (git diff --name-only A B)
//   node rapida.mjs --archivos a,b      lista a mano (para probar el mapa)
//   --plan          imprime qué correría y por qué, y sale (0) sin levantar nada
//   --sin-build     se le pasa tal cual a regresion.mjs
//
// El mapa vive en mapa-suites.mjs (reglas en su cabecera). Corre: el HUMO + las suites de los grupos tocados; si
// se tocó algo COMPARTIDO (o código de la app sin grupo) avisa en grande y corre la COMPLETA.
// Códigos: los de regresion.mjs (0/1/2) · 3 = el mapa no valida contra el baseline (no corre nada).
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, '..', '..', '..', '..');
const PERF = '.claude/tools/snap/perf/';

const coincide = (archivo, patron) => (patron.endsWith('/') ? archivo.startsWith(patron) : archivo === patron);
const esApp = (f) => f.startsWith('music-client/') || f.startsWith('music-server/');

/** Errores del mapa contra el baseline: suites sin grupo y suites que no existen. [] = válido. */
export function validar(mapa, baseline) {
  const existen = new Set(baseline.scripts.map((s) => s.nombre));
  const enGrupo = new Set(Object.values(mapa.grupos).flatMap((g) => g.suites));
  const errores = [];
  for (const n of existen) if (!enGrupo.has(n)) errores.push(`la suite «${n}» del baseline no está en ningún grupo de mapa-suites.mjs`);
  const nombradas = [...mapa.humo.map((n) => ['humo', n]), ...Object.entries(mapa.grupos).flatMap(([g, x]) => x.suites.map((n) => [g, n]))];
  for (const [g, n] of nombradas) if (!existen.has(n)) errores.push(`el mapa nombra «${n}» (${g}) y no existe en el baseline`);
  return errores;
}

/** Suites de perf/ (archivo → nombre) y quién importa a quién, para los ayudantes del tooling. */
function grafoPerf(baseline, leer) {
  const suiteDe = new Map(baseline.scripts.map((s) => [s.archivo, s.nombre]));
  const importa = new Map();   // archivo → [archivos de perf que importa]
  for (const f of leer.listar()) {
    const txt = leer.texto(f);
    importa.set(f, [...txt.matchAll(/(?:from\s+|import\s*\(\s*)['"]\.\/([\w.-]+\.mjs)['"]/g)].map((m) => m[1]));
  }
  // suites que dependen (directa o indirectamente) de `ayudante`
  const dependientes = (ayudante) => {
    const out = new Set(); const vistos = new Set();
    const visitar = (f) => { for (const [g, deps] of importa) if (deps.includes(f) && !vistos.has(g)) { vistos.add(g); if (suiteDe.has(g)) out.add(suiteDe.get(g)); visitar(g); } };
    visitar(ayudante);
    return [...out];
  };
  return { suiteDe, dependientes };
}

/**
 * El plan para una lista de archivos (rutas del repo con «/»). Pura: no toca git ni procesos.
 * → { errores[], completa, motivosCompleta[], suites: Map<suite, Set<motivo>>, avisos[] }
 */
export function planear(archivos, mapa, baseline, leer = leerPerf()) {
  const errores = validar(mapa, baseline);
  const suites = new Map();
  const sumar = (n, motivo) => { if (!suites.has(n)) suites.set(n, new Set()); suites.get(n).add(motivo); };
  for (const n of mapa.humo) sumar(n, 'humo');
  const motivosCompleta = []; const avisos = [];
  const { suiteDe, dependientes } = grafoPerf(baseline, leer);
  for (const f of archivos) {
    if (mapa.compartidos.some((p) => coincide(f, p))) { motivosCompleta.push(`${f} es COMPARTIDO`); continue; }
    const grupos = Object.entries(mapa.grupos).filter(([, g]) => g.archivos.some((p) => coincide(f, p)));
    if (grupos.length) {
      for (const [nombre, g] of grupos) {
        for (const n of g.suites) sumar(n, `${f} (grupo ${nombre})`);
        if (!g.suites.length) avisos.push(`${f}: ninguna suite lo ejercita (grupo ${nombre}) — sólo corre el humo`);
      }
      continue;
    }
    if (f.startsWith(PERF)) {
      const local = f.slice(PERF.length);
      if (suiteDe.has(local)) sumar(suiteDe.get(local), `${f} (es la suite)`);
      const deps = dependientes(local);   // también para una suite: otra puede importarla (recientes-vistas-carga)
      for (const n of deps) sumar(n, `${f} (la suite lo importa)`);
      if (!deps.length && !suiteDe.has(local)) avisos.push(`${f}: ninguna suite del baseline lo importa — sólo corre el humo`);
      continue;
    }
    if (esApp(f)) { motivosCompleta.push(`${f} es código de la app SIN GRUPO en mapa-suites.mjs`); continue; }
    avisos.push(`${f}: fuera de la app — sólo corre el humo`);
  }
  return { errores, completa: motivosCompleta.length > 0, motivosCompleta, suites, avisos };
}

export function leerPerf(dir = HERE) {
  return {
    listar: () => readdirSync(dir).filter((f) => f.endsWith('.mjs')),
    texto: (f) => readFileSync(join(dir, f), 'utf8'),
  };
}

const git = (...a) => {
  const r = spawnSync('git', a, { cwd: REPO, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${a.join(' ')}: ${(r.stderr || '').trim()}`);
  return r.stdout.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
};

/** Archivos tocados según los argumentos, y una línea que dice de dónde salen. */
export function archivosTocados(argv) {
  const arg = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
  if (arg('--archivos') != null) return { origen: 'lista a mano (--archivos)', archivos: arg('--archivos').split(',').map((s) => s.trim().replaceAll('\\', '/')).filter(Boolean) };
  if (arg('--rango')) {
    const [a, b] = arg('--rango').split('..');
    return { origen: `git diff --name-only ${a} ${b}`, archivos: git('diff', '--name-only', a, b) };
  }
  const contra = arg('--contra') ?? 'origin/main';
  const mb = git('merge-base', contra, 'HEAD')[0];
  const archivos = [...new Set([...git('diff', '--name-only', mb), ...git('ls-files', '--others', '--exclude-standard')])];
  return { origen: `árbol de trabajo contra el merge-base con ${contra} (${mb.slice(0, 7)}), con lo sin commitear y lo nuevo`, archivos };
}

function grande(lineas) {
  const w = Math.max(...lineas.map((l) => l.length)) + 6;
  const borde = '#'.repeat(w);
  return [borde, borde, ...lineas.map((l) => `## ${l.padEnd(w - 6)} ##`), borde, borde].join('\n');
}

// ── principal (sólo si se ejecuta directo; rapida-test.mjs importa las funciones) ──
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const argv = process.argv.slice(2);
  const mapa = await import('./mapa-suites.mjs');
  const baseline = JSON.parse(readFileSync(join(HERE, 'baseline.json'), 'utf8'));
  let tocados;
  try { tocados = archivosTocados(argv); } catch (e) { console.error(`[rapida] ${e.message}`); process.exit(3); }
  const plan = planear(tocados.archivos, mapa, baseline);
  console.log(`[rapida] archivos tocados: ${tocados.archivos.length} · ${tocados.origen}`);
  for (const f of tocados.archivos) console.log(`[rapida]   ${f}`);
  if (plan.errores.length) {
    console.error(grande(['EL MAPA NO VALIDA: no corro nada', ...plan.errores]));
    process.exit(3);
  }
  for (const a of plan.avisos) console.log(`[rapida] aviso: ${a}`);
  let args;
  if (plan.completa) {
    console.log(grande(['REGRESIÓN COMPLETA (no la rápida)', ...plan.motivosCompleta]));
    args = [];
  } else {
    const orden = baseline.scripts.map((s) => s.nombre).filter((n) => plan.suites.has(n));   // orden del baseline
    console.log(`[rapida] corre ${orden.length} de ${baseline.scripts.length} suites:`);
    for (const n of orden) console.log(`[rapida]   ${n.padEnd(30)} ← ${[...plan.suites.get(n)].join(' · ')}`);
    args = ['--solo', orden.join(',')];
  }
  if (argv.includes('--sin-build')) args.push('--sin-build');
  if (argv.includes('--plan')) { console.log(`[rapida] --plan: no corro nada (sería: node regresion.mjs ${args.join(' ')})`); process.exit(0); }
  const t0 = Date.now();
  const hijo = spawn(process.execPath, [join(HERE, 'regresion.mjs'), ...args], { cwd: HERE, stdio: 'inherit' });
  process.on('SIGINT', () => {});   // Ctrl+C le llega también al hijo, que apaga lo suyo
  hijo.on('close', (code) => {
    console.log(`[rapida] ${plan.completa ? 'completa' : 'rápida'} · código ${code} · ${Math.round((Date.now() - t0) / 1000)} s`);
    process.exit(code ?? 2);
  });
}
