// SUBE UN APK DE EAS AL SERVIDOR: lo baja de EAS, lo manda al volumen de datos por SSH, comprueba que
// llegó igual y borra la copia de esta PC. Desde ese momento la app de Android avisa que hay versión nueva.
//
//   node music-server/scripts/subir-apk.mjs --build <id de EAS> --app <carpeta de sonorarev-ios>
//        --ssh <usuario@servidor> --contenedor <nombre del contenedor>
//
// No toca la base, no reinicia nada y no necesita un deploy: solo escribe en data/apk/. El archivo entra
// con otro nombre y se renombra al final, así que nadie puede bajar uno a medias.
//
// ⚠️ El APK lleva el secreto de la app adentro: por eso la copia local se borra SIEMPRE, también si algo
// falla. Usa la sesión de EAS y la llave SSH que ya están en la PC; nunca pide ni imprime contraseñas.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const DESTINO = '/app/music-server/data/apk';

export function leerArgs(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i += 2) {
    const m = /^--(build|app|ssh|contenedor)$/.exec(argv[i]);
    if (!m) throw new Error(`opción desconocida: ${argv[i]}`);
    a[m[1]] = argv[i + 1];
  }
  // Van a una línea de comandos remota: solo caracteres que no significan nada para un shell.
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/.test(a.build ?? '')) throw new Error('--build: el id del build de EAS');
  if (!a.app) throw new Error('--app: la carpeta de sonorarev-ios');
  if (!/^[\w.]+[\w.-]*@[\w.]+[\w.-]*$/.test(a.ssh ?? '')) throw new Error('--ssh: usuario@servidor');
  if (!/^\w[\w.-]*$/.test(a.contenedor ?? '')) throw new Error('--contenedor: el nombre del contenedor');
  return a;
}

/** Lo que hace falta del build, o lanza si no es un APK terminado. */
export function leerBuild(b) {
  if (b?.platform !== 'ANDROID' || b?.status !== 'FINISHED') throw new Error('ese build no es de Android o no terminó');
  const url = b.artifacts?.buildUrl ?? b.artifacts?.applicationArchiveUrl;
  if (typeof url !== 'string' || !/^https:\/\/[^/]+\/.*\.apk$/.test(url)) throw new Error('ese build no dejó un APK');
  if (!/^\d+(\.\d+){0,3}$/.test(b.appVersion ?? '') || !/^\d{1,9}$/.test(b.appBuildVersion ?? '')) throw new Error('el build no trae su versión');
  return { url, nombre: `sonorarev-${b.appVersion}-${b.appBuildVersion}.apk` };
}

export async function sha256(ruta) {
  const h = createHash('sha256');
  for await (const t of createReadStream(ruta)) h.update(t);
  return h.digest('hex');
}

async function esApk(ruta) {
  for await (const t of createReadStream(ruta, { end: 3 })) return t.length === 4 && t.readUInt32BE(0) === 0x504b0304;
  return false;
}

/** Todo el recorrido, con lo de afuera inyectado (scripts/smoke-app-android.mjs lo prueba sin EAS ni SSH).
 *    verBuild(id) → el JSON de EAS · bajar(url, ruta) · remoto(script, archivo?) → lo que imprimió. */
export async function subir({ build, verBuild, bajar, remoto, decir = console.log, base = tmpdir() }) {
  const { url, nombre } = leerBuild(await verBuild(build));
  const dir = mkdtempSync(join(base, 'sonorarev-apk-'));
  const local = join(dir, nombre), parcial = `${DESTINO}/.subiendo-${nombre}`;
  try {
    decir(`bajando ${nombre} de EAS`);
    await bajar(url, local);
    if (!await esApk(local)) throw new Error('lo que bajó no es un APK');
    const huella = await sha256(local);
    decir('subiendo al servidor');
    await remoto(`mkdir -p ${DESTINO} && cat > ${parcial}`, local);
    const alla = (await remoto(`sha256sum ${parcial}`)).trim().split(/\s+/)[0];
    if (alla !== huella) {
      await remoto(`rm -f ${parcial}`).catch(() => {});
      throw new Error('el archivo llegó distinto: no se publicó');
    }
    await remoto(`mv ${parcial} ${DESTINO}/${nombre}`);
    decir(`listo: ${nombre} (sha256 ${huella.slice(0, 12)}…)`);
    return nombre;
  } finally {
    rmSync(dir, { recursive: true, force: true });
    decir('copia local borrada');
  }
}

function correr(cmd, args, { cwd, archivo, shell } = {}) {
  return new Promise((bien, mal) => {
    const p = spawn(cmd, args, { cwd, shell, windowsHide: true, stdio: [archivo ? 'pipe' : 'ignore', 'pipe', 'inherit'] });
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.on('error', mal);
    p.on('close', (c) => (c === 0 ? bien(out) : mal(new Error(`${cmd} salió con ${c}`))));
    // Si el otro lado corta, manda el código de salida; el error de la tubería no dice más.
    if (archivo) pipeline(createReadStream(archivo), p.stdin).catch(() => {});
  });
}

async function main() {
  const a = leerArgs(process.argv.slice(2));
  const win = process.platform === 'win32';
  // El ssh de Windows usa la llave que ya funciona en PowerShell; el de Git Bash, otra.
  const deWindows = 'C:/Windows/System32/OpenSSH/ssh.exe';
  const ssh = win && existsSync(deWindows) ? deWindows : 'ssh';
  await subir({
    build: a.build,
    verBuild: async (id) => JSON.parse(await correr('npx', ['eas-cli', 'build:view', id, '--json'], { cwd: resolve(a.app), shell: win })),
    bajar: async (url, ruta) => {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`EAS contestó ${r.status}`);
      await pipeline(Readable.fromWeb(r.body), createWriteStream(ruta));
    },
    remoto: (script, archivo) => correr(ssh, ['-o', 'BatchMode=yes', a.ssh, `docker exec ${archivo ? '-i ' : ''}${a.contenedor} sh -c '${script}'`], { archivo }),
  });
}

if (process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  main().catch((e) => { console.error(`✗ ${e.message}`); process.exit(1); });
}
