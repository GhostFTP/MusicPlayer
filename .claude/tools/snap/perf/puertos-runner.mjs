// puertos-runner.mjs -- A3 (2026-12-22): el runner ELIGE puertos libres y un BLOQUEO de toda la maquina reemplaza a la
// guarda por puerto ("un runner a la vez"). Modulo puro: importarlo no abre puertos ni escribe nada (lo importan
// regresion.mjs, mutar.mjs y puertos-runner-test.mjs).
//
// PUERTOS. Primero el DEFECTO (api 3100, web 4173); si esta ocupado, el primero libre del RANGO (api 3101-3120,
// web 4175-4199), saltando siempre los RESERVADOS: 3000 (otro proyecto), 3310 y 4310 (ambiente manual de Oscar),
// 4174 (SNAP_REF, la preview de referencia de varias suites) y 5173 (Vite de desarrollo). RUNNER_PUERTO_API y
// RUNNER_PUERTO_WEB fuerzan uno: si el forzado esta ocupado (o es reservado), error y SIN alternativa.
// "Libre" se decide con una prueba de ENLACE real (listen y close enseguida): nunca un sondeo HTTP ni una conexion,
// asi que nunca se toca lo ajeno. Medido en Windows (A3): un listen en '::' NO choca con quien escucha en 0.0.0.0,
// 127.0.0.1 o ::1 (cada direccion choca solo consigo misma), y el vite de otro proyecto en 4173 escucha en 0.0.0.0 y
// [::]. Por eso se prueban las cinco DIRECCIONES y el puerto es libre solo si enlaza en todas; una direccion que la
// maquina no tiene (EADDRNOTAVAIL, EAFNOSUPPORT) no cuenta, y cualquier otro error cuenta como ocupado.
//
// BLOQUEO. Un archivo en os.tmpdir() (toda la maquina: todos los worktrees) creado de forma atomica con 'wx', con
// { pid, worktree, inicio, puertos, ficha }. Si ya existe: PID vivo -> aborto con el PID y el worktree; PID muerto ->
// se toma y se avisa; ilegible -> aborto. Ante la duda falla cerrado: nunca se roba un bloqueo vivo ni uno que no se
// entiende. REENTRANTE: quien trae la ficha en RUNNER_FICHA (mutar -> sus regresion.mjs hijas) corre sin tomarlo ni
// soltarlo. Se suelta solo si la ficha del archivo es la propia.
import net from 'node:net';
import { lookup } from 'node:dns/promises';
import { randomBytes } from 'node:crypto';
import { closeSync, existsSync, linkSync, openSync, readFileSync, renameSync, rmSync, writeFileSync, writeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const DEFECTO = { api: 3100, web: 4173 };
export const RANGO = { api: [3101, 3120], web: [4175, 4199] };
export const RESERVADOS = [3000, 3310, 4174, 4310, 5173];
export const VARIABLE = { api: 'RUNNER_PUERTO_API', web: 'RUNNER_PUERTO_WEB' };
export const ARCHIVO_BLOQUEO = join(tmpdir(), 'sonorarev-runner.lock');
export const DIRECCIONES = [
  { host: '::', ipv6Only: false }, { host: '::', ipv6Only: true }, { host: '0.0.0.0' }, { host: '127.0.0.1' }, { host: '::1' },
];
const NO_APLICA = new Set(['EADDRNOTAVAIL', 'EAFNOSUPPORT']);

// Un error de ESTE modulo: el llamador lo convierte en NO CORRIO / Aborto, nunca en un fallo de suite.
export class AbortoRunner extends Error {}

// -- puertos --
// 'libre' | 'ocupado' | 'no-aplica' para UNA direccion.
export function enlazable(puerto, { host, ipv6Only = false }) {
  return new Promise((ok) => {
    const s = net.createServer();
    s.once('error', (e) => ok(NO_APLICA.has(e.code) ? 'no-aplica' : 'ocupado'));
    s.listen({ port: puerto, host, ipv6Only, exclusive: true }, () => s.close(() => ok('libre')));
  });
}
export async function puertoLibre(puerto, direcciones = DIRECCIONES) {
  let alguna = false;
  for (const d of direcciones) {
    const r = await enlazable(puerto, d);
    if (r === 'ocupado') return false;
    if (r === 'libre') alguna = true;
  }
  return alguna;
}
// -> { puerto, como: 'defecto' | 'rango' | 'forzado' }
export async function elegirPuerto(cual, { defecto, rango, reservados = RESERVADOS, forzado = null, direcciones = DIRECCIONES }) {
  if (forzado != null && forzado !== '') {
    const p = Number(forzado);
    if (!Number.isInteger(p) || p < 1 || p > 65535) throw new AbortoRunner(`${cual}: el puerto forzado "${forzado}" no es un puerto valido`);
    if (reservados.includes(p)) throw new AbortoRunner(`${cual}: el puerto forzado ${p} esta reservado (${reservados.join(', ')}): no lo uso`);
    if (!(await puertoLibre(p, direcciones))) throw new AbortoRunner(`${cual}: el puerto forzado ${p} esta ocupado; sin alternativa (forzado = ese o nada)`);
    return { puerto: p, como: 'forzado' };
  }
  if (!reservados.includes(defecto) && await puertoLibre(defecto, direcciones)) return { puerto: defecto, como: 'defecto' };
  for (let p = rango[0]; p <= rango[1]; p++) {
    if (p === defecto || reservados.includes(p)) continue;
    if (await puertoLibre(p, direcciones)) return { puerto: p, como: 'rango' };
  }
  throw new AbortoRunner(`${cual}: el defecto ${defecto} y todo el rango ${rango[0]}-${rango[1]} estan ocupados o reservados; no hay puerto para el runner`);
}
export async function elegirPuertos(env = process.env, { defecto = DEFECTO, rango = RANGO, reservados = RESERVADOS, direcciones = DIRECCIONES } = {}) {
  const api = await elegirPuerto('api', { defecto: defecto.api, rango: rango.api, reservados, forzado: env[VARIABLE.api], direcciones });
  const web = await elegirPuerto('web', { defecto: defecto.web, rango: rango.web, reservados: [...reservados, api.puerto], forzado: env[VARIABLE.web], direcciones });
  return { api, web };
}
export const textoPuertos = (p) => `puertos: api ${p.api.puerto} (${p.api.como}) - web ${p.web.puerto} (${p.web.como})`;
// Donde resuelve localhost en ESTA maquina (medido en A3: ::1 primero). La preview escucha ahi y BASE sigue siendo
// http://localhost:<web>, como siempre: ninguna suite cambia de origen.
export async function hostLocal() { return (await lookup('localhost')).address; }

// -- bloqueo --
export function pidVivo(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return true; } catch (e) { return e.code !== 'ESRCH'; }   // EPERM u otro: vivo (falla cerrado)
}
const leer = (archivo) => { try { return readFileSync(archivo, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };
const quien = (d) => `pid ${d.pid}, worktree ${d.worktree}, desde ${d.inicio}`;
// -> { propio, ficha, archivo, datos, viejo? }. o.heredada: la ficha heredada; si no viene, RUNNER_FICHA del entorno
// (los tests pasan heredada: null para no mirar el entorno).
export function tomarBloqueo(o = {}) {
  const archivo = o.archivo ?? ARCHIVO_BLOQUEO;
  const heredada = 'heredada' in o ? o.heredada : process.env.RUNNER_FICHA;
  const pid = o.pid ?? process.pid;
  if (heredada) {
    const t = leer(archivo);
    let d = null; try { d = t && JSON.parse(t); } catch { /* ilegible */ }
    if (d && d.ficha === heredada && pidVivo(d.pid)) return { propio: false, ficha: heredada, archivo, datos: d };
    throw new AbortoRunner(`RUNNER_FICHA no coincide con ningun bloqueo vivo en ${archivo}: no corro (si la variable quedo en la consola, borrala)`);
  }
  let viejo = null;
  for (let intento = 0; intento < 2; intento++) {
    const datos = { pid, worktree: o.worktree ?? null, inicio: new Date().toISOString(), puertos: null, ficha: randomBytes(12).toString('hex') };
    let fd = null;
    try { fd = openSync(archivo, 'wx'); }
    catch (e) { if (e.code !== 'EEXIST') throw e; }
    if (fd !== null) {
      try { writeSync(fd, JSON.stringify(datos)); } finally { closeSync(fd); }
      return { propio: true, ficha: datos.ficha, archivo, datos, viejo };
    }
    const visto = leer(archivo);
    if (visto === null) continue;   // lo soltaron entre el open y la lectura: otra vuelta
    let d = null; try { d = JSON.parse(visto); } catch { /* ilegible */ }
    if (!d || !Number.isInteger(d.pid)) throw new AbortoRunner(`hay un bloqueo ilegible en ${archivo} (otro runner arrancando, o roto): no corro; si no corre ningun runner, borralo a mano`);
    if (pidVivo(d.pid)) throw new AbortoRunner(`otro runner tiene el bloqueo (${quien(d)}): un runner a la vez, no toco nada`);
    // PID muerto: se aparta con un rename y se comprueba que lo apartado sea EXACTAMENTE lo que se leyo; si no (otro lo
    // tomo en el medio), se devuelve a su lugar y se aborta.
    const aparte = `${archivo}.viejo-${pid}-${randomBytes(4).toString('hex')}`;
    try { renameSync(archivo, aparte); } catch (e) { if (e.code === 'ENOENT') continue; throw e; }
    if (leer(aparte) !== visto) {
      try { linkSync(aparte, archivo); } catch { /* ya hay otro: queda el suyo */ }
      rmSync(aparte, { force: true });
      throw new AbortoRunner(`carrera al tomar un bloqueo viejo en ${archivo}: no corro, reintenta`);
    }
    rmSync(aparte, { force: true });
    viejo = d;
  }
  throw new AbortoRunner(`no pude tomar el bloqueo ${archivo} (cambio dos veces mientras lo miraba): no corro`);
}
// Anota los puertos elegidos en el bloqueo propio (reemplazo atomico con rename). Informativo: si falla, no aborta.
export function anotarPuertos(b, puertos) {
  if (!b?.propio) return false;
  try {
    const d = JSON.parse(leer(b.archivo));
    if (d.ficha !== b.ficha) return false;
    const tmp = `${b.archivo}.${b.ficha}.tmp`;
    writeFileSync(tmp, JSON.stringify({ ...d, puertos }));
    renameSync(tmp, b.archivo);
    return true;
  } catch { return false; }
}
// Suelta el bloqueo SOLO si es propio y el archivo sigue teniendo su ficha. Idempotente.
export function soltarBloqueo(b) {
  if (!b?.propio) return false;
  try {
    const t = leer(b.archivo);
    if (t === null || JSON.parse(t).ficha !== b.ficha) return false;
    rmSync(b.archivo, { force: true });
    return !existsSync(b.archivo);
  } catch { return false; }
}
export const textoBloqueo = (b) => (b.propio
  ? `bloqueo tomado: ${b.archivo}${b.viejo ? ` (era de ${quien(b.viejo)}, ya muerto: lo tome)` : ''}`
  : `bloqueo heredado por RUNNER_FICHA (lo tiene ${quien(b.datos)})`);
