// regresion-informe-test.mjs — prueba lo que regresion.mjs INFORMA (no lo que decide): los segundos de cada script en
// la consola y en el .md, la tabla de las 10 más lentas y el MENSAJE de cada caso que falla. Corre el runner de verdad
// (--sin-build, los puertos que elige y su bloqueo, su copia de la base) con un baseline temporal de tres scripts fixture que se
// escriben en un directorio temporal: uno lento que pasa, uno rápido que pasa y uno que falla a propósito (un caso
// con detalle, uno que sólo guarda false y uno tolerado), y uno que anota qué le llega en SNAP_DB_COPIA (la ruta de la
// copia de la base, PAPELERA-P1b). Necesita que ningun otro runner tenga el bloqueo y, si no hay base,
// MUSIC_DB_PATH (como regresion.mjs). Uso: node regresion-informe-test.mjs   (última línea «regresion-informe-test: n/m»)
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const R = {};
const ok = (k, v, extra) => { R[k] = extra === undefined ? !!v : { ok: !!v, ...extra }; };

const dir = mkdtempSync(join(tmpdir(), 'informe-test-'));
const fixture = (nombre, cuerpo) => { const f = join(dir, `${nombre}.mjs`); writeFileSync(f, cuerpo); return f; };
const LENTA = fixture('fx-lenta', `await new Promise((r) => setTimeout(r, 1600));
console.log(JSON.stringify({ a: true }, null, 1)); console.log('\\nfx-lenta: 1/1');\n`);
const RAPIDA = fixture('fx-rapida', `console.log(JSON.stringify({ a: true }, null, 1)); console.log('\\nfx-rapida: 1/1');\n`);
const FALLA = fixture('fx-falla', `console.log('sin_detalle: la consola dice SIN-DETALLE-456');
const R = { bien: true, con_detalle: { ok: false, error: 'MENSAJE-DE-PRUEBA-123', esperado: 2 }, sin_detalle: false, tolerada: { ok: false, motivo: 'TOLERADO-XYZ' } };
console.log(JSON.stringify(R, null, 1)); console.log('\\nfx-falla: 1/4'); process.exitCode = 1;\n`);
// Se cae entera (NO CORRIÓ): 60 líneas numeradas, un token de mentira y una excepción sin atrapar.
const CAE = fixture('fx-cae', `for (let i = 1; i <= 60; i++) console.log('LINEA-' + String(i).padStart(2, '0'));
console.log('auth eyJhbGciOiJIUzI1NiJ9.eyJpZCI6MX0.firmaDeMentira');
throw new Error('CAIDA-DE-PRUEBA');
`);
// Anota lo que recibe en SNAP_DB_COPIA (y si ese archivo existe MIENTRAS corre la suite) en un JSON del temporal.
const COPIA_JSON = join(dir, 'copia.json');
const COPIA = fixture('fx-copia', `import { existsSync, writeFileSync } from 'node:fs';
const v = process.env.SNAP_DB_COPIA ?? null;
writeFileSync(${JSON.stringify(COPIA_JSON)}, JSON.stringify({ v, existe: !!v && existsSync(v) }));
console.log(JSON.stringify({ a: !!v }, null, 1)); console.log('\\nfx-copia: ' + (v ? 1 : 0) + '/1');
`);
const base = join(dir, 'baseline.json');
writeFileSync(base, JSON.stringify({ build: { exit: 0 }, scripts: [
  { nombre: 'fx-rapida', archivo: RAPIDA, modo: 'name-line', esperado: { ok: 1, total: 1 } },
  { nombre: 'fx-lenta', archivo: LENTA, modo: 'name-line', esperado: { ok: 1, total: 1 } },
  { nombre: 'fx-copia', archivo: COPIA, modo: 'name-line', esperado: { ok: 1, total: 1 } },
  { nombre: 'fx-cae', archivo: CAE, modo: 'name-line', esperado: { ok: 1, total: 1 } },
  { nombre: 'fx-falla', archivo: FALLA, modo: 'name-line', esperado: { ok: 4, total: 4 }, tolerados: ['tolerada'] },
] }, null, 1));

try {
  const r = spawnSync(process.execPath, [join(HERE, 'regresion.mjs'), '--sin-build', '--baseline', base], { cwd: HERE, encoding: 'utf8', timeout: 180_000, windowsHide: true });
  const out = `${r.stdout}\n${r.stderr}`;
  const s = (re) => { const m = out.match(re); return m ? +m[1] : null; };
  ok('runner_codigo_2_por_la_caida', r.status === 2, { status: r.status, cola: out.split(/\r?\n/).filter(Boolean).slice(-4) });
  // Veredicto: el mismo que antes del cambio (los tolerados no cuentan, el resto sí).
  ok('veredicto_igual', /fx-falla\s+FALLA\(con_detalle, sin_detalle\)/.test(out) && /fx-lenta\s+PASA/.test(out) && /fx-rapida\s+PASA/.test(out));
  // Consola: segundos por script en la línea de cada uno y en la tabla final.
  const lentaConsola = s(/\[regresion\] fx-lenta\s+PASA · (\d+\.\d) s/);
  ok('consola_segundos_por_script', lentaConsola != null && lentaConsola >= 1.5 && lentaConsola < 30, { fx_lenta_s: lentaConsola });
  ok('consola_tabla_con_columna_s', /^script\s+· esperado\s+· obtenido\s+· s\s+· estado/m.test(out));
  // Reporte .md
  const rep = out.match(/^reporte: (.+\.md)\s*$/m)?.[1];
  const md = rep && existsSync(rep) ? readFileSync(rep, 'utf8') : '';
  ok('reporte_escrito', md.length > 0, { reporte: rep ?? null });
  ok('md_tabla_con_columna_s', md.includes('| script | esperado | obtenido | s | estado | notas |'));
  const sMd = (n) => { const m = md.match(new RegExp(`^\\| ${n} \\| [^|]+ \\| [^|]+ \\| (\\d+\\.\\d) \\|`, 'm')); return m ? +m[1] : null; };
  ok('md_segundos_por_script', sMd('fx-lenta') >= 1.5 && sMd('fx-rapida') != null && sMd('fx-rapida') < sMd('fx-lenta'), { lenta: sMd('fx-lenta'), rapida: sMd('fx-rapida') });
  const lentas = md.split('## Las 10 más lentas')[1]?.split('##')[0] ?? '';
  ok('md_10_mas_lentas_ordenada', /^\| 1 \| fx-lenta \| \d+\.\d \|/m.test(lentas) && /^\| 3 \| /m.test(lentas), { seccion: lentas.trim().slice(0, 300) });
  const fallos = md.split('## Casos que fallaron')[1] ?? '';
  ok('md_mensaje_con_detalle', /`con_detalle`: .*MENSAJE-DE-PRUEBA-123/.test(fallos), { seccion: fallos.trim().slice(0, 500) });
  ok('md_mensaje_sin_detalle_desde_la_consola', /`sin_detalle`: .*SIN-DETALLE-456/.test(fallos));
  ok('md_tolerado_marcado', /`tolerada` \(tolerado\): .*TOLERADO-XYZ/.test(fallos));
  // La suite que se cae: las últimas ~40 líneas de su salida en el .md (no sólo 2), con el token tapado.
  const salida = md.split('## Salida de los scripts que no corrieron')[1] ?? '';
  const bloque = salida.split('### fx-cae')[1]?.split('```text')[1]?.split('```')[0] ?? '';
  const lineasBloque = bloque.split(/\r?\n/).filter((l) => l.trim());
  ok('md_cae_40_lineas_de_salida', lineasBloque.length >= 35 && lineasBloque.length <= 40 && bloque.includes('LINEA-50') && bloque.includes('CAIDA-DE-PRUEBA') && !bloque.includes('LINEA-01'),
    { lineas: lineasBloque.length, primeras: lineasBloque.slice(0, 3) });
  ok('md_cae_token_tapado', bloque.includes('‹token›') && !bloque.includes('eyJhbGciOiJIUzI1NiJ9'));
  ok('md_salida_solo_de_las_que_cayeron', !/### fx-(falla|lenta|rapida)/.test(salida) && /fx-cae\s+NO CORRIÓ/.test(out));
  // SNAP_DB_COPIA: la suite recibe la ruta EXACTA de la copia que el runner anunció («base COPIA:»), el archivo existe
  // mientras corre, y no es la base de origen («base ORIGEN:»).
  const anunciada = out.match(/base COPIA:\s+(.+?) \(se borra al cerrar\)/)?.[1] ?? null;
  const origen = out.match(/base ORIGEN:\s+(.+?) \(\d+ bytes\)/)?.[1] ?? null;
  const recibida = existsSync(COPIA_JSON) ? JSON.parse(readFileSync(COPIA_JSON, 'utf8')) : null;
  ok('suite_recibe_snap_db_copia', !!recibida?.v && recibida.v === anunciada && recibida.existe && !!origen && recibida.v.toLowerCase() !== origen.toLowerCase() && /fx-copia\s+PASA/.test(out),
    { recibida, anunciada, origen });
  ok('md_solo_los_que_fallan', !/fx-lenta|fx-rapida/.test(fallos) && /### fx-falla/.test(fallos));
} finally {
  rmSync(dir, { recursive: true, force: true });
}

console.log(JSON.stringify(R, null, 1));
const fallan = Object.entries(R).filter(([, v]) => !(v === true || v?.ok === true)).map(([k]) => k);
if (fallan.length) console.log(`fallan: ${fallan.join(', ')}`);
console.log(`\nregresion-informe-test: ${Object.keys(R).length - fallan.length}/${Object.keys(R).length}`);
process.exitCode = fallan.length ? 1 : 0;
