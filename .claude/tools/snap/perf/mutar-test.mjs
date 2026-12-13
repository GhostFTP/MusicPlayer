// mutar-test.mjs - pruebas de mutar.mjs sin navegador, sin servidor y sin tocar el repo (DJ-V2 0a C1):
// la regla de fin de linea de las anclas (CRLF puro aplica, LF como siempre, mixto NO APLICA, ancla ausente o repetida
// NO APLICA) y el respaldo por bytes crudos (restaurado = mismo sha256; un respaldo corrupto da false). El respaldo se
// prueba en una carpeta temporal del sistema, nunca en shots/mutar ni en music-client/.
// Uso: node mutar-test.mjs   (ultima linea "mutar-test: n/m"; codigo 0 solo si pasan todas)
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const antesExit = process.exitCode;
const M = await import('./mutar.mjs');
const R = {};
const ok = (k, v, extra) => { R[k] = extra === undefined ? !!v : { ok: !!v, ...extra }; };
const sha = (b) => createHash('sha256').update(b).digest('hex');
const A = 'music-client/src/x.css';
const mut = (...cambios) => ({ id: 'T', que: 't', cambios: cambios.map(([ancla, reemplazo]) => ({ archivo: A, ancla, reemplazo })) });
const aplicar = (texto, ...cambios) => M.aplicarEnMemoria(mut(...cambios), { [A]: texto });

// 0. Importar mutar.mjs no corre nada (ni el uso, ni un codigo de salida).
ok('importar_no_corre_el_principal', process.exitCode === antesExit, { exitCode: process.exitCode });

// 1. finDeLinea
ok('fin_crlf', M.finDeLinea('a\r\nb\r\n') === 'crlf');
ok('fin_lf', M.finDeLinea('a\nb\n') === 'lf');
ok('fin_sin_saltos_es_lf', M.finDeLinea('abc') === 'lf');
ok('fin_mixto', M.finDeLinea('a\r\nb\n') === 'mixto' && M.finDeLinea('a\nb\r\n') === 'mixto');

// 2. CRLF puro: ancla y reemplazo escritos con \n aplican, y el resultado sigue siendo todo CRLF.
{
  const r = aplicar('.a { x: 1; }\r\n.b { y: 2; }\r\n.c {}\r\n', ['.b { y: 2; }\n', '.b { y: 3; }\n.z {}\n']);
  ok('crlf_puro_aplica', !r.malas && r.txt[A] === '.a { x: 1; }\r\n.b { y: 3; }\r\n.z {}\r\n.c {}\r\n' && M.finDeLinea(r.txt[A]) === 'crlf', { r });
}
// 2b. CRLF con un ancla multilinea (como D3 de h5).
{
  const r = aplicar('.s {\r\n  flex: 1;\r\n  min-width: 0;\r\n}\r\n', ['.s {\n  flex: 1;\n  min-width: 0;\n', '.s {\n  flex: 1;\n  min-width: 900px;\n']);
  ok('crlf_multilinea_aplica', !r.malas && r.txt[A] === '.s {\r\n  flex: 1;\r\n  min-width: 900px;\r\n}\r\n', { r });
}
// 2c. CRLF con dos cambios encadenados: el segundo se cuenta sobre el texto ya cambiado por el primero.
{
  const r = aplicar('a\r\nb\r\nc\r\n', ['b\n', 'B\nB2\n'], ['B2\nc\n', 'C\n']);
  ok('crlf_cambios_encadenados', !r.malas && r.txt[A] === 'a\r\nB\r\nC\r\n', { r });
}
// 2d. Un ancla que ya trae \r se cuenta tal cual (no se duplica el \r).
{
  const r = aplicar('a\r\nb\r\n', ['b\r\n', 'q\r\n']);
  ok('crlf_ancla_con_cr_tal_cual', !r.malas && r.txt[A] === 'a\r\nq\r\n', { r });
}
// 3. LF: igual que antes de C1.
{
  const r = aplicar('a\nb\nc\n', ['b\n', 'x\n']);
  ok('lf_aplica_igual_que_antes', !r.malas && r.txt[A] === 'a\nx\nc\n', { r });
}
// 4. Mixto: NO APLICA, aunque el ancla sea de una sola linea o aparezca una vez.
{
  const r1 = aplicar('a\r\nb\nc\r\n', ['b', 'x']);
  const r2 = aplicar('a\r\nb\nc\r\n', ['b\n', 'x\n']);
  ok('mixto_no_aplica', !!r1.malas && !!r2.malas && r1.malas.every((m) => /mixto/.test(m)) && !r1.txt && !r2.txt, { r1, r2 });
}
// 5. Ancla ausente: NO APLICA, en CRLF y en LF (y el texto no se devuelve).
{
  const r1 = aplicar('a\r\nb\r\n', ['zz\n', 'x\n']);
  const r2 = aplicar('a\nb\n', ['zz\n', 'x\n']);
  ok('ancla_ausente_no_aplica', !!r1.malas && !!r2.malas && /0 veces/.test(r1.malas[0]) && /0 veces/.test(r2.malas[0]) && !r1.txt && !r2.txt, { r1, r2 });
}
// 6. Ancla repetida: NO APLICA.
{
  const r = aplicar('b\r\nb\r\n', ['b\n', 'x\n']);
  ok('ancla_repetida_no_aplica', !!r.malas && /2 veces/.test(r.malas[0]), { r });
}
// 7. Un ancla LF sobre CRLF ya no cae por accidente en "0 veces" (el bug de h5), pero un ancla de OTRO texto sigue sin aplicar.
{
  const r = aplicar('.x { a: 1; }\r\n', ['.x { a: 2; }\n', '.x { a: 3; }\n']);
  ok('crlf_no_afloja_el_texto', !!r.malas && /0 veces/.test(r.malas[0]), { r });
}

// 8. Respaldo por bytes crudos, en una carpeta temporal fuera del repo.
const tmp = mkdtempSync(join(tmpdir(), 'mutar-test-'));
try {
  const dirs = { repo: join(tmp, 'repo'), respaldo: join(tmp, 'respaldo') };
  mkdirSync(join(dirs.repo, 'music-client', 'src'), { recursive: true });
  // CRLF con BOM y un byte no ASCII: si se restaurara re-codificando texto, el sha cambiaria.
  const original = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('.a { content: "\u00f1"; }\r\n.b { y: 2; }\r\n', 'utf8')]);
  writeFileSync(join(dirs.repo, A), original);
  const shaOriginal = sha(original);
  const lista = M.crearRespaldo([A], 'mutar-test', dirs);
  ok('respaldo_guarda_el_sha_de_los_bytes', lista.length === 1 && lista[0].sha256 === shaOriginal, { lista });
  const r = M.aplicarEnMemoria(mut(['.b { y: 2; }\n', '.b { y: 9; }\n']), { [A]: original.toString('utf8') });
  // si aplicarEnMemoria no aplicara, se muta a mano igual: el caso de restaurar no depende de ese.
  writeFileSync(join(dirs.repo, A), r.txt?.[A] ?? 'mutado a mano\r\n');
  ok('mutado_no_coincide', !r.malas && M.coincide(lista, dirs) === false, { malas: r.malas });
  const restaurado = M.restaurar(lista, dirs);
  const bytes = readFileSync(join(dirs.repo, A));
  ok('restaurado_mismo_sha256', restaurado === true && sha(bytes) === shaOriginal && bytes.equals(original), { shaOriginal, despues: sha(bytes) });
  // Respaldo corrupto: restaurar devuelve false (falla cerrada; mutar.mjs deja el respaldo y sale con 4).
  writeFileSync(join(dirs.respaldo, 'archivos', lista[0].copia), Buffer.from('otro'));
  ok('respaldo_corrupto_da_false', M.restaurar(lista, dirs) === false);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

const fails = Object.entries(R).filter(([, v]) => (typeof v === 'object' ? !v.ok : !v));
console.log(JSON.stringify(R, null, 1));
console.log(`\nmutar-test: ${Object.keys(R).length - fails.length}/${Object.keys(R).length}`);
process.exit(fails.length ? 1 : 0);
