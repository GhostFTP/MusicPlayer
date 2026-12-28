// La app de Android de punta a punta: las dos rutas con un servidor propio, y scripts/subir-apk.mjs con
// EAS y SSH FALSOS (nunca los llama).
//   npm run smoke:app-android
// Base y APK en una carpeta temporal que se borra al final. Puerto libre. Nunca habla con sonorarev.com,
// con :3000 ni con la base de desarrollo.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { leerArgs, leerBuild, subir } from './subir-apk.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(join(tmpdir(), 'sonorarev-app-'));
process.env.MUSIC_DB_PATH = join(dir, 'test.db');
process.env.JWT_SECRET = 'smoke-app-android';
let servidor = null;
process.on('exit', () => {
  if (servidor?.exitCode === null) servidor.kill();
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* Windows suelta la base tarde */ }
});
let pass = 0, fail = 0;
function check(ok, label, detalle = '') {
  if (ok) { pass++; console.log(`  ok    ${label}`); }
  else { fail++; console.log(`  FALLA ${label}${detalle !== '' ? `  → ${detalle}` : ''}`); }
}

const { default: db } = await import('../src/db/database.js');
const { signToken, firmarPase } = await import('../src/auth/jwt.js');
const usuario = db.prepare('INSERT INTO users (id, username, password_hash) VALUES (?, ?, ?)');
usuario.run(1, 'smoke', 'x');
usuario.run(2, 'borrada', 'x');
const token = signToken({ id: 1, username: 'smoke' });
const tokenBorrada = signToken({ id: 2, username: 'borrada' });
db.prepare('DELETE FROM users WHERE id = 2').run();

const puerto = await new Promise((res) => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => res(port)); }); });
let salida = '';
servidor = spawn(process.execPath, ['server.js'], {
  cwd: RAIZ, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, NODE_ENV: 'development', PORT: String(puerto), OLLAMA_URL: '', VIDEO_DIR: '' },
});
for (const s of [servidor.stdout, servidor.stderr]) s.on('data', (d) => { salida += d; });
const base = `http://127.0.0.1:${puerto}`;
for (let i = 0; ; i++) {
  try { if ((await fetch(`${base}/api/health`)).ok) break; } catch { /* todavía no escucha */ }
  if (i > 100 || servidor.exitCode !== null) throw new Error(`el servidor no levantó:\n${salida}`);
  await new Promise((x) => setTimeout(x, 100));
}
const pedir = async (ruta, t, headers = {}) => {
  const r = await fetch(base + ruta, { headers: { ...(t ? { Authorization: `Bearer ${t}` } : {}), ...headers } });
  const cuerpo = Buffer.from(await r.arrayBuffer());
  let json = null;
  try { json = JSON.parse(cuerpo); } catch { /* es el APK */ }
  return { s: r.status, h: r.headers, cuerpo, json };
};
const V = '/api/app/android', A = '/api/app/android/apk';

console.log('[sin nada subido]');
check((await pedir(V)).s === 401 && (await pedir(A)).s === 401, 'sin sesión: 401 en las dos, aunque no haya APK');
check((await pedir(V, token)).s === 404 && (await pedir(A, token)).s === 404, 'con sesión y sin APK: 404');

const CARPETA = join(dir, 'apk');
mkdirSync(CARPETA);
const apk = (n) => Buffer.concat([Buffer.from('PK\x03\x04'), Buffer.alloc(5000 + n, n)]);
for (const [n, b] of [['sonorarev-1.1.0-9.apk', apk(9)], ['sonorarev-1.1.0-27.apk', apk(27)], ['sonorarev-1.0.9-26.apk', apk(26)],
  ['.subiendo-sonorarev-1.1.0-99.apk', apk(99)], ['sonorarev-1.1.0-98.apk.part', apk(98)], ['otra.apk', apk(1)], ['sonorarev-1.1.0-97.apk', Buffer.alloc(0)]]) writeFileSync(join(CARPETA, n), b);

console.log('[la sesión]');
for (const [ruta, n] of [[V, 'la versión'], [A, 'el APK']]) {
  check((await pedir(ruta)).s === 401, `${n}: sin sesión, 401`);
  check((await pedir(ruta, 'no.es.token')).s === 401, `${n}: con un token inventado, 401`);
  check((await pedir(ruta, tokenBorrada)).s === 401, `${n}: con una cuenta borrada, 401`);
  const r = await pedir(ruta);
  check(!r.cuerpo.includes('PK') && !/1\.1\.0/.test(r.cuerpo.toString()), `${n}: el 401 no cuenta nada`);
}

console.log('[la versión]');
const v = await pedir(V, token);
check(v.s === 200 && v.json.versionCode === 27 && v.json.version === '1.1.0' && v.json.bytes === 5031, 'la más nueva por número (27, no 9), sin las que están a medias, vacías o con otro nombre', JSON.stringify(v.json));
check(v.h.get('cache-control') === 'no-store', 'no se guarda en ningún caché');
check(v.json.descarga.startsWith(`${A}?pase=`) && !v.json.descarga.includes(token), 'el enlace no lleva la sesión');

console.log('[la descarga]');
let r = await pedir(v.json.descarga);
check(r.s === 200 && r.cuerpo.equals(apk(27)), 'con el pase, sin encabezados: el archivo entero', r.s);
check(r.h.get('content-type') === 'application/vnd.android.package-archive' && r.h.get('content-disposition') === 'attachment; filename="sonorarev-1.1.0-27.apk"', 'como adjunto de Android, con su nombre');
check(r.h.get('cache-control') === 'private, no-store', 'tampoco se guarda en cachés');
check((await pedir(A, token)).cuerpo.equals(apk(27)), 'con la sesión en el encabezado también baja');
r = await pedir(v.json.descarga, null, { Range: 'bytes=5000-' });
check(r.s === 206 && r.cuerpo.length === 31, 'una descarga cortada sigue desde donde iba', `${r.s} ${r.cuerpo.length}`);

console.log('[el pase no sirve para otra cosa]');
const pase = decodeURIComponent(v.json.descarga.split('pase=')[1]);
check((await pedir('/api/tracks?limit=1', pase)).s === 401 && (await pedir(V, pase)).s === 401 && (await pedir('/api/auth/renovar', pase)).s !== 200, 'no es una sesión');
check((await fetch(`${base}/api/auth/renovar`, { method: 'POST', headers: { Authorization: `Bearer ${pase}` } })).status === 401, 'no se puede renovar como sesión');
check((await pedir(`/stream/1?token=${pase}`)).s === 401, 'no abre el audio');
const con = (p) => pedir(`${A}?pase=${encodeURIComponent(p)}`);
check((await con(token)).s === 401, 'una sesión no sirve de pase');
check((await con(firmarPase({ uso: 'apk', cuenta: 1 }, '-1s'))).s === 401, 'vencido: 401');
check((await con(firmarPase({ uso: 'otro', cuenta: 1 }, '1m'))).s === 401, 'de otro uso: 401');
check((await con(firmarPase({ uso: 'apk', cuenta: 2 }, '1m'))).s === 401, 'de una cuenta borrada: 401');
check((await con('')).s === 401 && (await pedir(`${A}?pase=a&pase=b`)).s === 401 && (await pedir(`${A}?pase=x`, token)).s === 401, 'vacío, repetido o inventado: 401');
const { exp, iat } = JSON.parse(Buffer.from(pase.split('.')[1], 'base64url'));
check(exp - iat === 900, 'dura 15 minutos', exp - iat);
check((await fetch(`${base}/api/health`)).ok, 'el servidor sigue en pie');

console.log('[subir-apk, con EAS y SSH falsos]');
const ID = '12345678-1234-1234-1234-123456789abc';
const BUILD = { platform: 'ANDROID', status: 'FINISHED', appVersion: '1.1.0', appBuildVersion: '28', artifacts: { buildUrl: 'https://expo.dev/artifacts/eas/x.apk' } };
const BASE = ['--build', ID, '--app', 'x', '--ssh', 'yo@servidor', '--contenedor', 'musica-1'];
const lanza = (f) => { try { f(); return false; } catch { return true; } };
check(!lanza(() => leerArgs(BASE)), 'las opciones buenas pasan');
for (const [i, malo] of [[1, 'x'], [5, 'yo@servidor; rm'], [5, '-oProxyCommand=x@y'], [7, "a' b"], [7, '-it']]) {
  check(lanza(() => leerArgs(BASE.map((x, j) => (j === i ? malo : x)))), `no pasa ${BASE[i - 1]} ${malo}`);
}
check(lanza(() => leerArgs([...BASE, '--otra', '1'])) && lanza(() => leerArgs(BASE.slice(0, 6))), 'una opción de más o una que falta');
check(leerBuild(BUILD).nombre === 'sonorarev-1.1.0-28.apk', 'el nombre sale del build');
for (const [cambio, n] of [[{ platform: 'IOS' }, 'uno de iOS'], [{ status: 'ERRORED' }, 'uno que falló'], [{ artifacts: { buildUrl: 'https://x/y.aab' } }, 'un AAB'],
  [{ artifacts: { buildUrl: 'http://x/y.apk' } }, 'un enlace sin https'], [{ appBuildVersion: '2;8' }, 'una versión rara'], [{ artifacts: null }, 'uno sin archivo']]) check(lanza(() => leerBuild({ ...BUILD, ...cambio })), `no sube ${n}`);

async function correr({ contenido = apk(28), dañar = false, falla = null } = {}) {
  const pc = mkdtempSync(join(dir, 'pc-')), disco = new Map(), hechos = [];
  const remoto = async (script, archivo) => {
    hechos.push(script.split(' ')[0] === 'mkdir' ? 'subir' : script.split(' ')[0]);
    if (falla && script.includes(falla)) throw new Error('ssh cortado');
    if (archivo) { const b = readFileSync(archivo); disco.set(script.split('> ')[1], dañar ? b.subarray(1) : b); return ''; }
    const [cmd, ...x] = script.split(' ');
    if (cmd === 'sha256sum') return `${createHash('sha256').update(disco.get(x[0])).digest('hex')}  ${x[0]}\n`;
    if (cmd === 'mv') { disco.set(x[1], disco.get(x[0])); disco.delete(x[0]); }
    if (cmd === 'rm') disco.delete(x[1]);
    return '';
  };
  let error = null;
  try { await subir({ build: ID, verBuild: async () => BUILD, bajar: async (_, ruta) => writeFileSync(ruta, contenido), remoto, decir: () => {}, base: pc }); } catch (e) { error = e.message; }
  return { error, hechos: hechos.join(), publicados: [...disco.keys()].filter((k) => !k.includes('/.')), restos: [...disco.keys()].filter((k) => k.includes('/.')), pc: existsSync(pc) ? readdirSync(pc) : [] };
}
let c = await correr();
check(!c.error && c.publicados.join() === '/app/music-server/data/apk/sonorarev-1.1.0-28.apk' && c.hechos === 'subir,sha256sum,mv' && !c.restos.length, 'sube, compara y recién ahí publica', JSON.stringify(c));
check(c.pc.length === 0, 'la copia local se borra');
c = await correr({ dañar: true });
check(/distinto/.test(c.error) && !c.publicados.length && !c.restos.length && !c.pc.length, 'si llega dañado no se publica y no deja restos', JSON.stringify(c));
c = await correr({ contenido: Buffer.from('<html>login</html>') });
check(/no es un APK/.test(c.error) && c.hechos === '' && !c.pc.length, 'si EAS da otra cosa, no sube nada');
c = await correr({ falla: 'cat >' });
check(c.error === 'ssh cortado' && !c.publicados.length && !c.pc.length, 'si se corta SSH, no publica y borra la copia local');

console.log(`\n${pass} ok, ${fail} fallas`);
servidor.kill();
process.exit(fail ? 1 : 0);
