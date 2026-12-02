// Smoke test del endurecimiento de POST /api/auth/login (1.37.1): el límite de FALLOS por IP
// y por cuenta, y el bcrypt de relleno para que el tiempo no diga quién existe. Y de POST /cf
// y los datos mal formados de /login (1.46.2): un error ahí da 400 o 500 y no tumba el proceso.
//
// CÓMO SE CORRE
//   npm run smoke:login
// Levanta SU PROPIO servidor (node server.js) contra una base TEMPORAL, como smoke-google:
// MUSIC_DB_PATH va antes de importar nada, porque db/database.js abre el archivo al evaluarse.
//
// `ip` va como CF-Connecting-IP. Cada escenario usa IPs y cuentas propias, así los contadores
// de uno no contaminan al siguiente. Lo único que NO se puede probar acá con el servidor es que
// la ventana venza (son 15 minutos): eso lo prueba la primera parte, sobre limiteDeFallos con
// un reloj falso.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcrypt';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(join(tmpdir(), 'sonorarev-login-'));
process.env.MUSIC_DB_PATH = join(dir, 'test.db');
const SECRETO = 'smoke-login';
process.env.JWT_SECRET = SECRETO;

const { default: db } = await import('../src/db/database.js');
const { hashPassword } = await import('../src/users/service.js');
const { limiteDeFallos } = await import('../src/auth/rate-limit.js');

const PORT = 3191;
const BASE = `http://localhost:${PORT}`;
const PASS = 'correcta-123';

let pass = 0;
let fail = 0;
function check(ok, label, detalle = '') {
  if (ok) { pass++; console.log(`  ok    ${label}`); }
  else { fail++; console.log(`  FALLA ${label}${detalle ? `  → ${detalle}` : ''}`); }
}
const filas = [];   // la tabla de escenarios que se imprime al final
const fila = (nombre, codigos) => { filas.push({ nombre, codigos }); return codigos; };

// ---- 1. limiteDeFallos, con reloj falso ----
console.log('\n[1] limiteDeFallos (reloj falso)');
{
  const l = limiteDeFallos({ max: 3, ventanaMs: 1000 });
  for (let i = 0; i < 3; i++) l.intento('k', 0);
  check(l.bloqueado('k', 10) > 0, 'con max fallos queda bloqueada');
  check(l.bloqueado('k', 999) === 1, 'Retry-After redondea hacia arriba (1 ms → 1 s)');
  check(l.bloqueado('k', 1000) === 0, 'vence justo al cerrar la ventana');
  l.intento('k', 1000);
  check(l.bloqueado('k', 1001) === 0, 'tras vencer, la ventana arranca de cero');

  const m = limiteDeFallos({ max: 3, ventanaMs: 1000 });
  m.intento('a', 0); m.intento('a', 0);
  m.acierto('a');
  m.intento('a', 0); m.intento('a', 0);
  check(m.bloqueado('a', 0) === 0, 'un acierto borra la cuenta (2 + acierto + 2 no bloquea)');
  m.intento('b', 0); m.intento('b', 0); m.intento('b', 0);
  check(m.bloqueado('a', 0) === 0 && m.bloqueado('b', 0) > 0, 'las claves no se mezclan');
}

// ---- 2. El servidor ----
db.prepare('INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)')
  .run('familia', 'familia@example.com', await hashPassword(PASS));
for (const u of ['victima', 'rotada', 'sinip', 'paralelo', 'reinicio']) {
  db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run(u, await hashPassword(PASS));
}

function entorno(extra = {}) {
  const env = { ...process.env };
  for (const k of ['GOOGLE_IOS_CLIENT_ID', 'GOOGLE_FAKE', 'CF_ACCESS_TEAM_DOMAIN', 'CF_ACCESS_AUD', 'PASSWORD_VIEW_KEY']) delete env[k];
  return { ...env, NODE_ENV: 'development', PORT: String(PORT), JWT_SECRET: SECRETO, MUSIC_DB_PATH: process.env.MUSIC_DB_PATH, ...extra };
}

let srv = null;
let jwks = null;
async function levantar(extra) {
  const hijo = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: entorno(extra), stdio: ['ignore', 'pipe', 'pipe'] });
  let salida = '';
  hijo.stdout.on('data', (d) => { salida += d; });
  hijo.stderr.on('data', (d) => { salida += d; });
  srv = { hijo, salida: () => salida };
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(`${BASE}/api/health`)).ok) return; } catch { /* todavía no */ }
    if (hijo.exitCode !== null) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`el servidor no levantó:\n${salida}`);
}
function apagar() {
  if (!srv || srv.hijo.exitCode !== null) return Promise.resolve();
  return new Promise((r) => { srv.hijo.once('exit', r); srv.hijo.kill(); });
}

async function login(username, password, ip) {
  const t0 = performance.now();
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(ip ? { 'cf-connecting-ip': ip } : {}) },
    body: JSON.stringify({ username, password }),
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body, retry: res.headers.get('retry-after'), ms: performance.now() - t0 };
}
const codigos = (rs) => rs.map((r) => r.status).join(' ');
const veces = (rs, s) => rs.filter((r) => r.status === s).length;

try {
  await levantar();
  // El relleno se calcula al cargar: se espera a que esté antes de medir.
  await login('calentar', 'x', '9.9.9.9');

  // ---- 2a. Tiempos ----
  console.log('\n[2a] tiempo existente vs inexistente');
  const N = 25;
  const ex = [];
  const nx = [];
  for (let i = 0; i < N; i++) {
    // IPs y nombres distintos por intento: que el límite no entre en la medición. La cuenta
    // existente sí acumula fallos (25 > 20), así que se la limpia con un acierto a mitad.
    if (i === 12) await login('familia', PASS, '10.7.0.1');
    ex.push((await login('familia', 'mala', `10.9.${i}.1`)).ms);
    nx.push((await login(`nadie${i}`, 'mala', `10.8.${i}.1`)).ms);
  }
  await login('familia', PASS, '10.7.0.2');
  const ord = (a) => [...a].sort((x, y) => x - y);
  const med = (a) => ord(a)[Math.floor(a.length / 2)];
  const p90 = (a) => ord(a)[Math.floor(a.length * 0.9)];
  const tiempos = {
    existente: { mediana: med(ex), p90: p90(ex) },
    inexistente: { mediana: med(nx), p90: p90(nx) },
  };
  const ratio = tiempos.inexistente.mediana / tiempos.existente.mediana;
  // Tolerancia ancha a propósito: lo que se prueba es que ya no hay un orden de magnitud de
  // diferencia (antes: ~2 ms contra ~220 ms), no un empate al milisegundo.
  check(ratio > 0.75 && ratio < 1.33, `medianas parecidas (inexistente/existente = ${ratio.toFixed(2)})`);

  // ---- 2b. Escenarios ----
  console.log('\n[2b] escenarios');

  // A) 15 fallos seguidos desde una IP
  const a = [];
  for (let i = 0; i < 15; i++) a.push(await login('familia', 'mala', '1.1.1.1'));
  fila('15 fallos seguidos, misma IP (1.1.1.1)', codigos(a));
  check(veces(a.slice(0, 10), 401) === 10 && veces(a.slice(10), 429) === 5, 'A: 10 × 401 y después 5 × 429', codigos(a));
  check(a.slice(10).every((r) => Number(r.retry) > 0 && Number(r.retry) <= 900), 'A: los 429 traen Retry-After (1–900 s)');
  check(a.slice(10).every((r) => r.ms < 50), `A: los 429 no corren bcrypt (máx ${Math.max(...a.slice(10).map((r) => r.ms)).toFixed(1)} ms)`);

  // B) correcto desde la IP bloqueada
  const b = await login('familia', PASS, '1.1.1.1');
  fila('correcto tras esos 15, misma IP', String(b.status));
  check(b.status === 429, 'B: el acierto NO desbloquea: sigue en 429', String(b.status));

  // B2) 429 igual para una cuenta inexistente desde la IP bloqueada
  const b2 = await login('nadie-existe', 'mala', '1.1.1.1');
  check(b2.status === 429 && b2.body.error === b.body.error && b2.retry !== null,
    'B: inexistente desde la IP bloqueada → mismo 429, mismo mensaje, con Retry-After');

  // C) 4 fallos, correcto, 4 fallos
  const c = [];
  for (let i = 0; i < 4; i++) c.push(await login('familia', 'mala', '2.2.2.2'));
  c.push(await login('familia', PASS, '2.2.2.2'));
  for (let i = 0; i < 4; i++) c.push(await login('familia', 'mala', '2.2.2.2'));
  fila('4 fallos, correcto, 4 fallos (2.2.2.2)', codigos(c));
  check(codigos(c) === '401 401 401 401 200 401 401 401 401', 'C: el acierto reinicia', codigos(c));
  // Y ahora llega a 10 sin bloquear antes: 4 tras el acierto + 6 = 10 → el 11º es 429.
  const c2 = [];
  for (let i = 0; i < 7; i++) c2.push(await login('familia', 'mala', '2.2.2.2'));
  check(codigos(c2) === '401 401 401 401 401 401 429', 'C: tras el acierto cuenta desde cero (10 fallos nuevos → 429)', codigos(c2));
  await login('familia', PASS, '2.2.2.3');   // limpia la cuenta para lo que sigue

  // D) otra IP mientras 1.1.1.1 sigue bloqueada
  const d = [];
  for (let i = 0; i < 3; i++) d.push(await login('familia', 'mala', '3.3.3.3'));
  d.push(await login('familia', PASS, '3.3.3.3'));
  fila('otra IP (3.3.3.3) con 1.1.1.1 bloqueada: 3 fallos + correcto', codigos(d));
  check(codigos(d) === '401 401 401 200', 'D: el bloqueo es por IP, no general', codigos(d));

  // E) una cuenta atacada rotando IPs
  const e = [];
  for (let i = 0; i < 25; i++) e.push(await login('victima', 'mala', `4.4.4.${i}`));
  const e2 = await login('victima', PASS, '5.5.5.5');
  fila('25 fallos a una cuenta rotando IP, luego correcto desde IP limpia', `${codigos(e)} | ${e2.status}`);
  check(veces(e.slice(0, 20), 401) === 20 && veces(e.slice(20), 429) === 5, 'E: 20 × 401 y 5 × 429 (freno por cuenta)', codigos(e));
  check(e2.status === 429, 'E: el acierto desde una IP limpia también queda en 429', String(e2.status));

  // E2) por nombre y por correo suman al mismo contador
  const e3 = [];
  for (let i = 0; i < 10; i++) e3.push(await login('familia', 'mala', `6.6.6.${i}`));
  for (let i = 0; i < 10; i++) e3.push(await login('familia@example.com', 'mala', `6.6.7.${i}`));
  const e4 = await login('familia', 'mala', '6.6.8.1');
  check(e4.status === 429, 'E: 10 por nombre + 10 por correo = 20 sobre la misma cuenta → 429', String(e4.status));

  // E3) una cuenta inexistente se bloquea igual que una existente
  const e5 = [];
  for (let i = 0; i < 21; i++) e5.push(await login('fantasma', 'mala', `7.7.7.${i}`));
  check(veces(e5.slice(0, 20), 401) === 20 && e5[20].status === 429 && e5[20].body.error === e[24].body.error,
    'E: una inexistente también se bloquea a los 20, con el mismo 429', codigos(e5.slice(18)));

  // F) SIN CF-Connecting-IP: no hay contador por IP
  const f = [];
  for (let i = 0; i < 15; i++) f.push(await login(`sinip-otro${i}`, 'mala', null));
  const f2 = await login('sinip', PASS, null);
  fila('SIN CF-Connecting-IP: 15 fallos de cuentas distintas, luego correcto de otra', `${codigos(f)} | ${f2.status}`);
  check(veces(f, 401) === 15 && f2.status === 200, 'F: sin header nadie bloquea a nadie por IP', `${codigos(f)} | ${f2.status}`);
  const f3 = [];
  for (let i = 0; i < 21; i++) f3.push(await login('sinip', 'mala', null));
  fila('SIN CF-Connecting-IP: 21 fallos a una cuenta', codigos(f3.slice(18)));
  check(veces(f3.slice(0, 20), 401) === 20 && f3[20].status === 429, 'F: sin header queda el freno por cuenta (20 → 429)', codigos(f3.slice(18)));
  const avisos = srv.salida().split('\n').filter((l) => l.includes('sin CF-Connecting-IP'));
  check(avisos.length === 1, `F: el aviso sale UNA vez y no por petición (${avisos.length} línea/s)`);
  check(avisos.every((l) => !/sinip|mala|correcta/.test(l)), 'F: el aviso no trae usuario ni contraseña');

  // Con el header presente (cualquiera de los de arriba) no hay aviso nuevo
  const antes = srv.salida().split('\n').filter((l) => l.includes('sin CF-Connecting-IP')).length;
  await login('familia', 'mala', '8.8.8.8');
  const despues = srv.salida().split('\n').filter((l) => l.includes('sin CF-Connecting-IP')).length;
  fila('CON CF-Connecting-IP', 'cuenta por IP; sin aviso en el log');
  check(antes === despues, 'con CF-Connecting-IP no hay aviso');

  // G) Ráfaga en paralelo desde una IP: el contador se suma antes del bcrypt
  const g = await Promise.all(Array.from({ length: 30 }, () => login('paralelo', 'mala', '11.11.11.11')));
  fila('30 fallos EN PARALELO desde una IP', `${veces(g, 401)} × 401, ${veces(g, 429)} × 429`);
  check(veces(g, 401) === 10 && veces(g, 429) === 20, 'G: en paralelo también pasan sólo 10', `${veces(g, 401)} × 401, ${veces(g, 429)} × 429`);

  // H) Reinicio del servidor: el límite vive en memoria
  for (let i = 0; i < 10; i++) await login('reinicio', 'mala', '12.12.12.12');
  const h1 = await login('reinicio', 'mala', '12.12.12.12');
  await apagar();
  await levantar();
  await login('calentar', 'x', '9.9.9.8');
  const h2 = await login('reinicio', PASS, '12.12.12.12');
  fila('IP bloqueada, reinicio del servidor, correcto', `${h1.status} → reinicio → ${h2.status}`);
  check(h1.status === 429 && h2.status === 200, 'H: el reinicio vacía los contadores (se pierde, como está anotado)', `${h1.status} → ${h2.status}`);

  // I) POST /cf (1.46.2): un error ahí dentro era una promesa rechazada sin dueño y tumbaba el proceso.
  // Otro servidor, con las llaves de "Cloudflare Access" servidas acá mismo.
  console.log('\n[3] /cf: un error no tumba el servidor');
  await apagar();
  const { publicKey, privateKey } = await generateKeyPair('RS256', { extractable: true });
  const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
  jwks = createServer((_req, res) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ keys: [jwk] })); });
  await new Promise((r) => jwks.listen(0, '127.0.0.1', r));
  const TEAM = `http://127.0.0.1:${jwks.address().port}`;
  const ACCESS = { CF_ACCESS_TEAM_DOMAIN: TEAM, CF_ACCESS_AUD: 'aud-smoke' };
  await levantar(ACCESS);
  const cf = async (email) => {
    const firma = email && await new SignJWT({ email }).setProtectedHeader({ alg: 'RS256', kid: 'k1' })
      .setIssuer(TEAM).setAudience('aud-smoke').setIssuedAt().setExpirationTime('5m').sign(privateKey);
    try {
      const res = await fetch(`${BASE}/api/auth/cf`, {
        method: 'POST', headers: firma ? { 'cf-access-jwt-assertion': firma } : {}, signal: AbortSignal.timeout(8000),
      });
      return { status: res.status, texto: await res.text() };
    } catch (err) {
      return { status: 0, texto: `sin respuesta (${err.cause?.code ?? err.name})` };
    }
  };
  // Si un caso tumba el servidor, se vuelve a levantar para que los demás digan lo suyo.
  const sigueVivo = async (label) => {
    await new Promise((r) => setTimeout(r, 200));
    let ok = srv.hijo.exitCode === null;
    if (ok) ok = await fetch(`${BASE}/api/health`).then((r) => r.ok, () => false);
    check(ok, label, `exit ${srv.hijo.exitCode}`);
    if (!ok) { await apagar(); await levantar(ACCESS); }
  };
  const cuentaDe = (email) => db.prepare('SELECT id, username, email FROM users WHERE email = ?').get(email);
  const cuantas = (email) => db.prepare('SELECT COUNT(*) c FROM users WHERE lower(email) = ?').get(email).c;
  const ERROR500 = '{"error":"Internal error"}';

  // Lo de siempre no cambia.
  const i0 = await cf(null);
  check(i0.status === 401 && i0.texto === '{"error":"No Cloudflare identity"}', 'I: sin identidad → 401', `${i0.status} ${i0.texto}`);
  const i1 = await cf('Nueva@Example.com');
  check(i1.status === 200 && i1.texto.startsWith('{"token":"') && cuantas('nueva@example.com') === 1, 'I: primera vez → 200 y la cuenta existe', `${i1.status}`);
  const i2 = await cf('nueva@example.com');
  check(i2.status === 200 && cuantas('nueva@example.com') === 1, 'I: segunda vez → 200, la misma cuenta', `${i2.status}`);
  db.prepare("INSERT INTO users (username, email, password_hash) VALUES ('choca@example.com', 'otro@example.com', 'x')").run();
  const i3 = await cf('choca@example.com');
  check(i3.status === 409 && i3.texto.includes('coincide con el nombre de otra cuenta'), 'I: conflicto de identidad → 409', `${i3.status} ${i3.texto}`);

  // Base ocupada: la cuenta nueva (INSERT) y la vieja a la que se le escribe el correo (UPDATE).
  db.prepare("INSERT INTO users (username, password_hash) VALUES ('legado@example.com', 'x')").run();
  db.exec('BEGIN IMMEDIATE');
  const i4 = await cf('ocupada@example.com');
  const i5 = await cf('nueva@example.com');
  db.exec('ROLLBACK');
  check(i4.status === 500 && i4.texto === ERROR500 && cuantas('ocupada@example.com') === 0, 'I: cuenta nueva con la base ocupada → 500, sin texto de SQLite', `${i4.status} ${i4.texto}`);
  await sigueVivo('I: y el servidor sigue vivo (cuenta nueva)');
  check(i5.status === 200, 'I: la cuenta que ya existe no escribe: entra aun con la base ocupada', `${i5.status} ${i5.texto}`);
  db.exec('BEGIN IMMEDIATE');
  const i6 = await cf('legado@example.com');
  db.exec('ROLLBACK');
  check(i6.status === 500 && i6.texto === ERROR500, 'I: cuenta vieja sin correo con la base ocupada → 500', `${i6.status} ${i6.texto}`);
  await sigueVivo('I: y el servidor sigue vivo (cuenta vieja)');
  const i7 = [await cf('ocupada@example.com'), await cf('legado@example.com')];
  check(i7.every((r) => r.status === 200) && cuentaDe('legado@example.com')?.username === 'legado@example.com',
    'I: suelta la base, las dos entran (la vieja con su misma cuenta)', i7.map((r) => r.status).join(' '));

  // Falla forzada que no es base ocupada.
  db.exec("CREATE TRIGGER smoke_falla BEFORE INSERT ON users BEGIN SELECT RAISE(ABORT, 'falla forzada'); END");
  const i8 = await cf('forzada@example.com');
  db.exec('DROP TRIGGER smoke_falla');
  check(i8.status === 500 && i8.texto === ERROR500 && cuantas('forzada@example.com') === 0, 'I: falla forzada → 500, sin decir cuál', `${i8.status} ${i8.texto}`);
  await sigueVivo('I: y el servidor sigue vivo (falla forzada)');

  // Dos primeros logins a la vez del mismo correo: el segundo choca en el UNIQUE.
  const i9 = await Promise.all([cf('doble@example.com'), cf('doble@example.com')]);
  check(i9.some((r) => r.status === 200) && i9.every((r) => r.status === 200 || (r.status === 500 && r.texto === ERROR500)),
    'I: dos primeros logins a la vez → al menos uno entra y ninguno queda sin respuesta', i9.map((r) => r.status).join(' '));
  await sigueVivo('I: y el servidor sigue vivo (dos a la vez)');
  const i10 = await cf('doble@example.com');
  check(i10.status === 200 && cuantas('doble@example.com') === 1, 'I: quedó UNA cuenta, y entra', `${i10.status}`);

  // J) Datos mal formados en POST /login (1.46.2): 400 sin llegar a bcrypt, y el servidor en pie.
  console.log('\n[4] /login: datos mal formados → 400 y el servidor sigue vivo');
  const crudo = async (body, ip) => {
    const t0 = performance.now();
    try {
      const res = await fetch(`${BASE}/api/auth/login`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
        body: JSON.stringify(body), signal: AbortSignal.timeout(8000),
      });
      return { status: res.status, texto: await res.text(), ms: performance.now() - t0 };
    } catch (err) {
      return { status: 0, texto: `sin respuesta (${err.cause?.code ?? err.name})`, ms: performance.now() - t0 };
    }
  };
  const MALO = '{"error":"Invalid credentials"}';
  db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run('mal-formado', await hashPassword(PASS));
  // Sin `undefined`: JSON.stringify lo quita, y "falta" es un caso aparte.
  const RAROS = [
    ['número', 1], ['cero', 0], ['true', true], ['null', null], ['vacío', ''], ['objeto', {}], ['objeto con datos', { a: 1 }],
    ['objeto que no se puede convertir', { toString: 1 }], ['arreglo', []], ['arreglo con texto', ['x']],
    ['arreglo con un objeto que no se puede convertir', [{ toString: 1 }]], ['10 000 caracteres', 'x'.repeat(10_000)],
  ];
  // A cada uno se le exige lo mismo, y /api/health después de CADA petición.
  const exigir = async (label, body) => {
    const r = await crudo(body, '20.0.0.1');
    let salud = srv.hijo.exitCode === null;
    if (salud) salud = await fetch(`${BASE}/api/health`).then((x) => x.ok, () => false);
    check(r.status === 400 && r.texto === MALO && salud, `J: ${label} → 400 y /api/health responde`, `${r.status} ${r.texto.slice(0, 60)} · salud ${salud}`);
    if (!salud) { await apagar(); await levantar(ACCESS); }
    return r;
  };
  const tiemposJ = [];
  for (const [nombre, v] of RAROS) tiemposJ.push((await exigir(`password ${nombre}`, { username: 'mal-formado', password: v })).ms);
  for (const [nombre, v] of RAROS) tiemposJ.push((await exigir(`username ${nombre}`, { username: v, password: PASS })).ms);
  await exigir('username sólo espacios', { username: '   ', password: PASS });
  await exigir('falta password', { username: 'mal-formado' });
  await exigir('falta username', { password: PASS });
  await exigir('faltan los dos', {});
  await exigir('el cuerpo es un arreglo', []);
  await exigir('username de 255', { username: 'x'.repeat(255), password: PASS });
  await exigir('password de 1025', { username: 'mal-formado', password: 'x'.repeat(1025) });
  check(Math.max(...tiemposJ) < 100, 'J: ninguno corre bcrypt', `el más lento ${Math.max(...tiemposJ).toFixed(0)} ms`);
  const jOk = await crudo({ username: 'mal-formado', password: PASS }, '20.0.0.1');
  check(jOk.status === 200, 'J: 31 mal formados no cuentan como fallos: la misma IP y cuenta entran', `${jOk.status} ${jOk.texto.slice(0, 60)}`);

  // Los bordes que SÍ llegan a comparar, y lo de siempre.
  const jb = [
    await crudo({ username: 'x'.repeat(254), password: PASS }, '20.0.0.2'),
    await crudo({ username: 'mal-formado', password: 'x'.repeat(1024) }, '20.0.0.2'),
    await crudo({ username: 'mal-formado', password: ' ' }, '20.0.0.2'),
    await crudo({ username: 'mal-formado', password: 'mala' }, '20.0.0.2'),
  ];
  check(jb.every((r) => r.status === 401 && r.texto === MALO), 'J: 254 y 1024 caracteres, un espacio o la contraseña mala → 401 de siempre', jb.map((r) => r.status).join(' '));
  // Una contraseña vieja de más de 72 bytes (bcrypt la trunca) sigue entrando.
  const LARGA = 'a'.repeat(100);
  db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run('larga', await bcrypt.hash(LARGA, 4));
  const jl = await crudo({ username: '  larga ', password: LARGA }, '20.0.0.3');
  check(jl.status === 200, 'J: una contraseña de 100 caracteres sigue entrando (y el nombre se recorta)', `${jl.status}`);

  // Cualquier otro error de la ruta → 500, sin tumbar nada.
  db.exec('ALTER TABLE users RENAME COLUMN password_hash TO password_hash_x');
  const je = await crudo({ username: 'mal-formado', password: PASS }, '20.0.0.4');
  db.exec('ALTER TABLE users RENAME COLUMN password_hash_x TO password_hash');
  check(je.status === 500 && je.texto === ERROR500, 'J: falla forzada de la base en /login → 500', `${je.status} ${je.texto.slice(0, 60)}`);
  await sigueVivo('J: y el servidor sigue vivo (falla forzada en /login)');

  console.log('\n[tiempos, ms]');
  for (const [k, v] of Object.entries(tiempos)) console.log(`  ${k.padEnd(12)} mediana ${v.mediana.toFixed(1)} · p90 ${v.p90.toFixed(1)}`);
  console.log('\n[escenarios]');
  for (const r of filas) console.log(`  ${r.nombre}\n      ${r.codigos}`);
} catch (e) {
  fail++;
  console.error('[SMOKE-LOGIN] error:', e);
} finally {
  await apagar();
  jwks?.close();
  db.close();
  rmSync(dir, { recursive: true, force: true });
}

console.log(`\n[SMOKE-LOGIN] ${pass} ok · ${fail} fallas`);
process.exit(fail ? 1 : 0);
