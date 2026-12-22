// puertos-runner-test.mjs -- A3 (2026-12-22): prueba puertos-runner.mjs SIN el runner. Nunca usa 3100 ni 4173: los
// puertos ocupados son servidores ficticios propios en listen(0) (efimeros), los rangos van como parametro y el bloqueo
// vive en un archivo de un directorio temporal propio (nunca el de os.tmpdir() que usa el runner de verdad). Los
// servidores ficticios se cierran en finally; el unico hijo que lanza es un node que termina solo.
// Fragilidad conocida: Windows reparte efimeros consecutivos y otros procesos los usan, asi que P+1..P+5 pueden estar
// tomados. ficticio() solo acepta un P con esos cinco vecinos libres (si no, prueba otro).
// Uso: node puertos-runner-test.mjs   (ultima linea "puertos-runner-test: n/m")
import net from 'node:net';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { AbortoRunner, elegirPuerto, elegirPuertos, puertoLibre, soltarBloqueo, tomarBloqueo } from './puertos-runner.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const R = {};
const ok = (k, v, extra) => { R[k] = extra === undefined ? !!v : { ok: !!v, ...extra }; };
const dir = mkdtempSync(join(tmpdir(), 'puertos-runner-test-'));
const abiertos = [];
// Un servidor ficticio en listen(0) sobre `host`, con margen arriba para armar un rango (P..P+5 <= 65535) y con
// P+1..P+5 LIBRES. puertoLibre del modulo se usa solo para ARMAR el escenario: lo que cada caso afirma sigue siendo
// contra servidores reales ocupados.
async function ficticio(host, opts = {}) {
  for (let i = 0; i < 40; i++) {
    const s = net.createServer();
    const p = await new Promise((ok2, mal) => { s.once('error', mal); s.listen({ port: 0, host, ...opts }, () => ok2(s.address().port)); });
    let vecinosLibres = p <= 65530;
    for (let k = 1; vecinosLibres && k <= 5; k++) vecinosLibres = await puertoLibre(p + k);
    if (vecinosLibres) { abiertos.push(s); return p; }
    await new Promise((r) => s.close(r));
  }
  throw new Error('no consegui un puerto efimero con margen y vecinos libres');
}
const cerrar = (s) => new Promise((r) => s.close(() => r()));
const falla = async (fn) => { try { await fn(); return null; } catch (e) { return e; } };
const SIN = [];   // sin reservados: los rangos de prueba son efimeros

try {
  // pr1: un ocupado DENTRO del rango se salta, en cada direccion concreta (127.0.0.1, 0.0.0.0, ::1). Es lo que A3 midio:
  // en Windows un enlace en '::' no ve a estos tres; la prueba en las cinco direcciones si.
  {
    const res = {};
    for (const host of ['127.0.0.1', '0.0.0.0', '::1']) {
      const P = await ficticio(host);
      const r = await elegirPuerto('web', { defecto: P, rango: [P, P + 5], reservados: SIN });
      res[host] = { P, libre: await puertoLibre(P), elegido: r.puerto, como: r.como };
    }
    ok('pr1_ocupado_en_el_rango_se_salta', Object.values(res).every((x) => !x.libre && x.elegido > x.P && x.elegido <= x.P + 5 && x.como === 'rango'), res);
  }
  // pr2: uno escuchando en '::' doble pila (como el vite de otro proyecto con --host) se salta.
  {
    const Q = await ficticio('::');
    const r = await elegirPuerto('web', { defecto: Q, rango: [Q, Q + 5], reservados: SIN });
    ok('pr2_ocupado_en_doble_pila_se_salta', !(await puertoLibre(Q)) && r.puerto !== Q && r.como === 'rango', { Q, elegido: r.puerto, como: r.como });
  }
  // pr3: forzado por variable y ocupado -> error SIN alternativa; forzado y libre -> 'forzado'. Tambien un forzado reservado.
  {
    const Q = await ficticio('127.0.0.1');
    const e = await falla(() => elegirPuertos({ RUNNER_PUERTO_WEB: String(Q) }, { defecto: { api: Q + 1, web: Q + 2 }, rango: { api: [Q + 1, Q + 1], web: [Q + 2, Q + 5] }, reservados: SIN }));
    const libre = await elegirPuerto('api', { defecto: Q + 3, rango: [Q + 3, Q + 3], reservados: SIN, forzado: String(Q + 4) });
    const res = await falla(() => elegirPuerto('api', { defecto: Q + 3, rango: [Q + 3, Q + 3], reservados: [Q + 4], forzado: String(Q + 4) }));
    ok('pr3_forzado_ocupado_falla_sin_alternativa', e instanceof AbortoRunner && /forzado/.test(e.message) && new RegExp(String(Q)).test(e.message)
      && libre.como === 'forzado' && libre.puerto === Q + 4 && res instanceof AbortoRunner && /reservado/.test(res.message),
    { error: e?.message, libre, reservado: res?.message });
  }
  // pr4: rango agotado -> error claro. Un rango de un solo puerto ocupado, y otro de un solo puerto reservado.
  {
    const P = await ficticio('127.0.0.1');
    const e1 = await falla(() => elegirPuerto('web', { defecto: P, rango: [P, P], reservados: SIN }));
    const e2 = await falla(() => elegirPuerto('web', { defecto: P + 1, rango: [P + 1, P + 1], reservados: [P + 1] }));
    ok('pr4_rango_agotado_falla_claro', [e1, e2].every((e) => e instanceof AbortoRunner && /no hay puerto para el runner/.test(e.message)), { e1: e1?.message, e2: e2?.message });
  }
  // pr5: con un bloqueo vivo (de este proceso), el segundo falla y dice el PID y el worktree; el archivo no se toca.
  {
    const archivo = join(dir, 'pr5.lock');
    const b = tomarBloqueo({ archivo, worktree: 'C:/wt-prueba-pr5', heredada: null });
    const antes = readFileSync(archivo, 'utf8');
    const e = await falla(() => tomarBloqueo({ archivo, worktree: 'C:/otro', heredada: null }));
    const intacto = readFileSync(archivo, 'utf8') === antes;
    soltarBloqueo(b);
    ok('pr5_segundo_bloqueo_falla_con_pid_y_worktree', b.propio && e instanceof AbortoRunner && e.message.includes(`pid ${process.pid}`) && e.message.includes('C:/wt-prueba-pr5') && intacto,
      { error: e?.message, intacto });
  }
  // pr6: un bloqueo viejo con el PID de un hijo que YA termino se toma, y lo informa.
  {
    const archivo = join(dir, 'pr6.lock');
    const h = spawnSync(process.execPath, ['-e', ''], { windowsHide: true });
    writeFileSync(archivo, JSON.stringify({ pid: h.pid, worktree: 'C:/wt-muerto', inicio: '2026-01-01T00:00:00.000Z', puertos: null, ficha: 'vieja' }));
    const b = tomarBloqueo({ archivo, worktree: 'C:/wt-nuevo', heredada: null });
    const d = JSON.parse(readFileSync(archivo, 'utf8'));
    soltarBloqueo(b);
    ok('pr6_bloqueo_de_pid_muerto_se_toma', b.propio && b.viejo?.pid === h.pid && d.pid === process.pid && d.ficha === b.ficha && d.ficha !== 'vieja',
      { pidMuerto: h.pid, viejo: b.viejo?.worktree });
  }
  // pr7: reentrante. Con la ficha del duenio se corre sin tomarlo ni soltarlo; con otra ficha, falla cerrado.
  {
    const archivo = join(dir, 'pr7.lock');
    const b = tomarBloqueo({ archivo, worktree: 'C:/wt-pr7', heredada: null });
    const h = tomarBloqueo({ archivo, heredada: b.ficha });
    const soltoHijo = soltarBloqueo(h);
    const sigue = existsSync(archivo);
    const e = await falla(() => tomarBloqueo({ archivo, heredada: 'otra-ficha' }));
    soltarBloqueo(b);
    ok('pr7_ficha_heredada_es_reentrante', b.propio && !h.propio && h.datos.pid === process.pid && !soltoHijo && sigue && e instanceof AbortoRunner && !existsSync(archivo),
      { soltoHijo, sigue, error: e?.message });
  }
  // pr8: se suelta en finally aunque algo tire; no se suelta el de OTRO (otra ficha); y un proceso que sale con
  // process.exit lo suelta por el evento 'exit' (como regresion y mutar).
  {
    const archivo = join(dir, 'pr8.lock');
    let b = null;
    try { b = tomarBloqueo({ archivo, worktree: 'C:/wt-pr8', heredada: null }); throw new Error('a proposito'); } catch { /* esperado */ } finally { soltarBloqueo(b); }
    const suelto = !existsSync(archivo);
    const b2 = tomarBloqueo({ archivo, worktree: 'C:/wt-pr8', heredada: null });
    writeFileSync(archivo, JSON.stringify({ ...b2.datos, ficha: 'de-otro' }));
    const noAjeno = !soltarBloqueo(b2) && existsSync(archivo);
    rmSync(archivo, { force: true });
    const mod = pathToFileURL(join(HERE, 'puertos-runner.mjs')).href;
    const hijo = spawnSync(process.execPath, ['--input-type=module', '-e',
      `import { tomarBloqueo, soltarBloqueo } from ${JSON.stringify(mod)}; const b = tomarBloqueo({ archivo: ${JSON.stringify(archivo)}, worktree: 'hijo', heredada: null }); process.on('exit', () => soltarBloqueo(b)); process.exit(3);`],
    { windowsHide: true, encoding: 'utf8' });
    ok('pr8_bloqueo_se_suelta_en_finally', suelto && noAjeno && hijo.status === 3 && !existsSync(archivo), { suelto, noAjeno, salida: hijo.status, err: hijo.stderr.trim().slice(0, 200) });
  }
} catch (e) {
  ok('excepcion', false, { error: String(e?.stack ?? e).slice(0, 400) });
} finally {
  for (const s of abiertos) await cerrar(s);
  rmSync(dir, { recursive: true, force: true });
}

const fails = Object.entries(R).filter(([, v]) => !(v === true || v?.ok === true)).map(([k]) => k);
console.log(JSON.stringify(R, null, 1));
console.log(`\npuertos-runner-test: ${Object.keys(R).length - fails.length}/${Object.keys(R).length}`);
process.exit(fails.length ? 1 : 0);
