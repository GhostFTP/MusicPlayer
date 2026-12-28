// Los niveles de punta a punta: el comando (src/niveles/index.js) sobre audio REAL generado con
// ffmpeg, y la ruta GET /api/tracks/:id/niveles con un servidor propio.
//   npm run smoke:niveles        (necesita ffmpeg en el PATH, o FFMPEG=<ruta>)
// Base, música y niveles en una carpeta temporal que se borra al final. Puerto libre. Nunca habla
// con sonorarev.com, con :3000 ni con la base de desarrollo.
import { execFile, execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, truncateSync, writeFileSync } from 'node:fs';
import { get } from 'node:http';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const dir = mkdtempSync(join(tmpdir(), 'sonorarev-niveles-'));
const SECRETO = 'smoke-niveles';
process.env.MUSIC_DB_PATH = join(dir, 'test.db');
process.env.JWT_SECRET = SECRETO;
let servidor = null;
process.on('exit', () => {
  if (servidor?.exitCode === null) servidor.kill();
  rmSync(dir, { recursive: true, force: true });
});

let pass = 0;
let fail = 0;
function check(ok, label, detalle = '') {
  if (ok) { pass++; console.log(`  ok    ${label}`); }
  else { fail++; console.log(`  FALLA ${label}${detalle !== '' ? `  → ${detalle}` : ''}`); }
}

// ---- la música ----
const en = (n) => join(dir, n);
const ff = (args) => execFileSync(FFMPEG, ['-loglevel', 'error', '-y', ...args], { stdio: ['ignore', 'ignore', 'inherit'] });
const tono = (nombre, seg, ...mas) => ff(['-f', 'lavfi', '-i', `sine=frequency=1000:duration=${seg}`, ...mas, en(nombre)]);
tono('uno.flac', 5, '-ac', '2');
copyFileSync(en('uno.flac'), en('copia de uno.flac'));
tono('mono, 96k: raro.flac'.replace(':', ' '), 3, '-ac', '1', '-ar', '96000', '-sample_fmt', 's32');
// Un segundo de silencio y después el tono: comprueba que decodificar no corre el tiempo.
ff(['-f', 'lavfi', '-i', 'sine=frequency=1000:duration=3', '-af', "volume='if(lt(t,1),0,1)':eval=frame:precision=double,aresample=44100", '-ac', '2', en('tarde.flac')]);
tono('sin huella.mp3', 4, '-ac', '2');
tono('cortado.flac', 20, '-ac', '2');
truncateSync(en('cortado.flac'), Math.floor(statSync(en('cortado.flac')).size / 2));
writeFileSync(en('basura.flac'), Buffer.alloc(20_000, 'no soy audio '));

const { default: db } = await import('../src/db/database.js');
const { signToken } = await import('../src/auth/jwt.js');
const { huellaDeArchivo } = await import('../src/scanner/huella.js');
const { cabeceraValida } = await import('../src/niveles/formato.js');
const CARPETA = join(dir, 'niveles');

const alta = db.prepare('INSERT INTO tracks (id, title, file_path, mime_type, duration, lossless, audio_md5) VALUES (?, ?, ?, ?, ?, ?, ?)');
const PISTAS = [
  [1, 'uno.flac', 5], [2, 'copia de uno.flac', 5], [3, 'mono, 96k  raro.flac', 3], [4, 'tarde.flac', 3],
  [5, 'sin huella.mp3', 4], [6, 'cortado.flac', 20], [7, 'basura.flac', 9], [8, 'no existe.flac', 9],
];
for (const [id, archivo, seg] of PISTAS) {
  const flac = archivo.endsWith('.flac');
  alta.run(id, archivo, en(archivo), flac ? 'audio/flac' : 'audio/mpeg', seg, flac ? 1 : 0, flac ? huellaDeArchivo(en(archivo)) : null);
}
const usuario = db.prepare('INSERT INTO users (id, username, password_hash) VALUES (?, ?, ?)');
usuario.run(1, 'smoke', 'x');
usuario.run(2, 'borrada', 'x');
const token = signToken({ id: 1, username: 'smoke' });
const tokenBorrada = signToken({ id: 2, username: 'borrada' });
db.prepare('DELETE FROM users WHERE id = 2').run();
const huellaBase = () => createHash('sha256').update(JSON.stringify([
  db.prepare('SELECT * FROM tracks ORDER BY id').all(),
  db.prepare("SELECT name, sql FROM sqlite_master ORDER BY name").all(),
])).digest('hex');
const baseAntes = huellaBase();

// ---- el comando ----
function comando(args = [], env = {}) {
  return new Promise((bien) => {
    execFile(process.execPath, ['src/niveles/index.js', '--pausa=0', ...args], { cwd: RAIZ, env: { ...process.env, ...env }, windowsHide: true },
      (e, out, err) => bien({ codigo: e ? e.code : 0, out: out + err }));
  });
}
const listos = () => (existsSync(CARPETA) ? readdirSync(CARPETA).filter((f) => f.endsWith('.sniv')).sort() : []);
const fallidas = () => JSON.parse(readFileSync(join(CARPETA, 'fallidas.json'), 'utf8'));

try {
  console.log('[comando]');
  let r = await comando([], { FFMPEG: en('no-hay-ffmpeg') });
  check(r.codigo === 1 && listos().length === 0 && !existsSync(join(CARPETA, 'fallidas.json')), 'sin ffmpeg sale con 1 y no culpa a ninguna canción', r.out);
  r = await comando(['--loquesea']);
  check(r.codigo === 1, 'una opción que no existe sale con 1', r.codigo);

  r = await comando(['--limite=1']);
  check(r.codigo === 0 && listos().length === 1, '--limite=1 calcula una y se detiene', r.out);
  const primero = join(CARPETA, listos()[0]);
  const marca = statSync(primero).mtimeMs;

  r = await comando();
  check(r.codigo === 0, 'con canciones dañadas llega al final y sale con 0', `${r.codigo} ${r.out}`);
  check(/3 nuevas .* 2 ya estaban · 2 dañadas · 0 dañadas de antes · 1 sin archivo/.test(r.out), 'retoma: 3 nuevas, 2 ya estaban (la copia comparte), 2 dañadas y 1 sin archivo', r.out);
  check(statSync(primero).mtimeMs === marca, 'lo ya hecho no se vuelve a escribir');
  check(listos().length === 4 && readdirSync(CARPETA).length === 5, 'cuatro archivos y ningún temporal', readdirSync(CARPETA).join());
  check(listos().every((f) => { const b = readFileSync(join(CARPETA, f)); return cabeceraValida(b, b.length); }), 'todos válidos');
  const f = fallidas();
  check(/audio incompleto/.test(f[en('cortado.flac')]?.motivo) && /ffmpeg salió/.test(f[en('basura.flac')]?.motivo), 'las dañadas quedan anotadas con su motivo', JSON.stringify(f));

  r = await comando();
  check(/ 0 nuevas .* 5 ya estaban · 0 dañadas · 2 dañadas de antes · 1 sin archivo/.test(r.out), 'otra corrida no hace nada y no reintenta las dañadas', r.out);
  copyFileSync(en('tarde.flac'), en('basura.flac'));   // la reemplazan por una buena
  db.prepare('UPDATE tracks SET audio_md5 = NULL WHERE id = 7').run();
  r = await comando();
  check(/ 0 nuevas .* 1 dañadas · 1 dañadas de antes/.test(r.out), 'una dañada que se reemplaza se intenta otra vez (la base todavía dice 9 s)', r.out);
  db.prepare('UPDATE tracks SET duration = 3 WHERE id = 7').run();   // lo que hace el escaneo
  r = await comando();
  check(/ 1 nuevas .* 0 dañadas · 1 dañadas de antes/.test(r.out) && Object.keys(fallidas()).join() === en('cortado.flac'), 'tras el escaneo se calcula sola y sale de la lista', r.out);
  r = await comando(['--reintentar']);
  check(/ 0 nuevas .* 1 dañadas · 0 dañadas de antes/.test(r.out), '--reintentar vuelve a probar las dañadas', r.out);
  db.prepare('UPDATE tracks SET duration = 9 WHERE id = 7').run();
  check(huellaBase() === baseAntes, 'la base no cambió: ni filas ni tablas');

  // ---- la ruta ----
  console.log('[ruta]');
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
  const pedir = async (id, { t = token, query = false, headers = {} } = {}) => {
    const res = await fetch(`${base}/api/tracks/${id}/niveles${query ? `?token=${t}` : ''}`,
      { headers: { ...(t && !query ? { Authorization: `Bearer ${t}` } : {}), ...headers } });
    return { status: res.status, h: res.headers, body: Buffer.from(await res.arrayBuffer()) };
  };

  let p = await pedir(1);
  check(p.status === 200 && p.h.get('content-type') === 'application/octet-stream' && cabeceraValida(p.body, p.body.length), 'con sesión da el archivo', `${p.status} ${p.h.get('content-type')} ${p.body.length}`);
  check(p.body.readUInt32LE(8) === 100, '5 s son 100 cuadros', p.body.readUInt32LE(8));
  check(p.h.get('cache-control') === 'private, max-age=86400', 'se guarda un día, solo en el teléfono', p.h.get('cache-control'));
  const etag = p.h.get('etag');
  // Con node:http y no con fetch: fetch agrega `Cache-Control: no-cache` y eso apaga el 304.
  const conEtag = await new Promise((bien, mal) => get(`${base}/api/tracks/1/niveles`,
    { headers: { Authorization: `Bearer ${token}`, 'If-None-Match': etag } }, (x) => { x.resume(); bien(x.statusCode); }).on('error', mal));
  check(conEtag === 304, 'con su ETag da 304', conEtag);
  check((await pedir(2)).body.equals(p.body), 'la copia de la canción da los mismos niveles');
  check((await pedir(1, { query: true })).status === 200, 'también con ?token=, como el audio');
  // El tono de ffmpeg va a 1/8 (−21,07 dBFS) y pasarlo a estéreo le quita 3: (60 − 24,08) / 60 · 255 = 153.
  check(Math.abs(p.body[16 + 80] - 153) <= 1 && p.body[16 + 80] === p.body[17 + 80], 'el volumen es el del tono', `${p.body[96]} ${p.body[97]}`);
  p = await pedir(4);
  check(p.body[16 + 18 * 8] === 0 && p.body[16 + 22 * 8] > 150, 'el tono que empieza en el segundo 1 empieza en el cuadro 20', [17, 18, 19, 20, 21, 22].map((n) => p.body[16 + n * 8]).join());
  p = await pedir(3);
  check(p.status === 200 && p.body.readUInt32LE(8) === 60 && p.body[56] === p.body[57] && p.body[56] > 140, 'mono a 96 kHz: los dos canales iguales', `${p.status} ${p.body[56]} ${p.body[57]}`);
  check((await pedir(5)).status === 200, 'un MP3 sin huella también tiene');

  p = await pedir(6);
  check(p.status === 404 && p.h.get('cache-control') === 'no-store' && JSON.parse(p.body).error === 'No levels', 'sin niveles, 404 que no se guarda', `${p.status} ${p.body}`);
  check((await pedir(8)).status === 404 && (await pedir(999)).status === 404, 'sin archivo o sin canción, 404');
  check((await pedir('1e3')).status === 400 && (await pedir('..%2f1')).status === 400, 'un id que no es número, 400');
  const sin = await pedir(1, { t: null });
  const mala = await pedir(1, { t: 'x.y.z' });
  const borrada = await pedir(1, { t: tokenBorrada });
  check(sin.status === 401 && mala.status === 401 && borrada.status === 401, 'sin sesión, con una inválida o de una cuenta borrada, 401', `${sin.status} ${mala.status} ${borrada.status}`);
  check((await fetch(`${base}/stream/1`)).status === 401 && (await fetch(`${base}/stream/1?token=${tokenBorrada}`)).status === 401, 'igual que el audio');
  const audio = await fetch(`${base}/stream/1`, { headers: { Authorization: `Bearer ${token}` } });
  check(Buffer.from(await audio.arrayBuffer()).equals(readFileSync(en('uno.flac'))), 'el audio se sigue mandando igual');
  const bueno = readFileSync(primero);
  writeFileSync(primero, bueno.subarray(0, 100));
  check((await pedir(1)).status === 404, 'un archivo de niveles dañado es como si no hubiera');
  r = await comando();
  check(/ 1 nuevas /.test(r.out) && (await pedir(1)).body.equals(bueno), 'y la próxima corrida lo rehace, con el servidor prendido', r.out);
  check((await fetch(`${base}/api/health`)).ok, 'el servidor sigue vivo');
} catch (e) {
  fail++;
  console.error('[SMOKE-NIVELES] se cortó:', e);
} finally {
  if (servidor?.exitCode === null) { servidor.kill(); await new Promise((x) => servidor.on('exit', x)); }
  db.close();
}
console.log(`\nsmoke-niveles: ${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
