// EL COMANDO DE NIVELES: npm run niveles [-- --limite=N --pausa=MS --reintentar]
//
// Calcula los niveles (formato.js) de cada canción de la base que todavía no los tenga. Se corre a
// mano, después de `npm run scan`, igual que él: en la terminal del contenedor.
//
//   · Va en SU PROCESO, nunca dentro del servidor: el event loop del servidor no se entera.
//   · De a una canción, con la prioridad más baja del sistema (ffmpeg la hereda) y una pausa entre
//     canciones para que el disco atienda primero a quien está escuchando.
//   · Se puede cortar cuando sea (Ctrl+C) y volver a correr: salta lo que ya está hecho.
//   · Una canción dañada se anota (fallidas.json) y se sigue con la próxima.
//   · La base se abre de SOLO LECTURA y se cierra antes de empezar.
//
//   --limite=N     se detiene después de calcular N (para probar)
//   --pausa=MS     la pausa entre canciones; 250 si no se dice
//   --reintentar   vuelve a intentar las anotadas como dañadas
//
// Sale con 0 si llegó al final (haya o no dañadas), 1 si no pudo trabajar (sin ffmpeg, sin base, sin
// espacio) y 130 si lo cortaron.
import { constants, setPriority } from 'node:os';
import { setTimeout as dormir } from 'node:timers/promises';
import { DatabaseSync } from 'node:sqlite';
import {
  CARPETA, claveDe, guardarFallidas, guardarNiveles, hayNiveles, leerFallidas, RUTA_BASE, selloDe,
} from './almacen.js';
import { comprobarFfmpeg, nivelesDeArchivo, SinFfmpeg } from './ffmpeg.js';
import { empacar } from './formato.js';

const AVISO_MS = 30_000;

function leerOpciones(args) {
  const op = { limite: Infinity, pausa: 250, reintentar: false };
  for (const a of args) {
    const m = /^--(limite|pausa)=(\d{1,9})$/.exec(a);
    if (m) op[m[1]] = Number(m[2]);
    else if (a === '--reintentar') op.reintentar = true;
    else throw new Error(`no entiendo «${a}» (valen --limite=N, --pausa=MS y --reintentar)`);
  }
  return op;
}

function leerCanciones() {
  const db = new DatabaseSync(RUTA_BASE, { readOnly: true });
  try {
    db.exec('PRAGMA busy_timeout = 5000');
    return db.prepare('SELECT id, file_path, audio_md5, duration, lossless FROM tracks ORDER BY id').all();
  } finally {
    db.close();
  }
}

const minutos = (ms) => (ms < 90_000 ? `${Math.round(ms / 1000)} s` : `${Math.round(ms / 60_000)} min`);

async function correr() {
  const op = leerOpciones(process.argv.slice(2));
  try { setPriority(0, constants.priority.PRIORITY_LOW); }
  catch (e) { console.warn(`[niveles] sin prioridad baja: ${e.message}`); }
  await comprobarFfmpeg();

  const corte = new AbortController();
  for (const s of ['SIGINT', 'SIGTERM']) process.once(s, () => corte.abort(new Error('cortado')));

  const canciones = leerCanciones();
  const fallidas = leerFallidas();
  const n = { hechas: 0, estaban: 0, danadas: 0, conocidas: 0, ausentes: 0, bytes: 0 };
  const inicio = Date.now();
  let aviso = inicio;
  console.log(`[niveles] ${canciones.length} canciones en la base · se guardan en ${CARPETA}`);

  for (const [i, c] of canciones.entries()) {
    if (corte.signal.aborted || n.hechas >= op.limite) break;
    const clave = await claveDe(c);
    if (clave && await hayNiveles(clave)) { n.estaban++; continue; }
    const archivoSello = await selloDe(c.file_path);
    if (!clave || !archivoSello) { n.ausentes++; continue; }
    // Con la duración: si un escaneo la corrige, la canción se intenta otra vez.
    const sello = `${archivoSello}-${c.duration}`;
    if (!op.reintentar && fallidas.get(c.file_path)?.sello === sello) { n.conocidas++; continue; }

    let r;
    try {
      // La duración de la base solo sirve de comparación en lo que no tiene pérdida: la de un MP3
      // puede ser una estimación.
      r = await nivelesDeArchivo(c.file_path, c.lossless === 1 ? c.duration : null, { senal: corte.signal });
    } catch (e) {
      if (corte.signal.aborted) break;
      if (e instanceof SinFfmpeg) throw e;
      n.danadas++;
      fallidas.set(c.file_path, { sello, motivo: e.message, fecha: new Date().toISOString() });
      guardarFallidas(fallidas);
      console.warn(`[niveles] dañada, sigo: ${c.id} ${c.file_path} — ${e.message}`);
      continue;
    }
    const archivo = empacar(r.datos);
    guardarNiveles(clave, archivo);
    if (fallidas.delete(c.file_path)) guardarFallidas(fallidas);
    n.hechas++;
    n.bytes += archivo.length;

    if (Date.now() - aviso >= AVISO_MS) {
      aviso = Date.now();
      const porUna = (aviso - inicio) / (n.hechas + n.danadas);
      console.log(`[niveles] ${i + 1}/${canciones.length} · ${n.hechas} nuevas · faltan como mucho ${minutos(porUna * (canciones.length - i - 1))}`);
    }
    await dormir(op.pausa, undefined, { signal: corte.signal }).catch(() => {});
  }

  console.log(`[niveles] ${corte.signal.aborted ? 'cortado; corre el comando otra vez para seguir' : 'listo'} en ${minutos(Date.now() - inicio)}: `
    + `${n.hechas} nuevas (${(n.bytes / 1e6).toFixed(1)} MB) · ${n.estaban} ya estaban · ${n.danadas} dañadas · `
    + `${n.conocidas} dañadas de antes · ${n.ausentes} sin archivo`);
  return corte.signal.aborted ? 130 : 0;
}

correr().then((codigo) => { process.exitCode = codigo; }, (e) => {
  console.error(`[niveles] no se pudo seguir: ${e.message}`);
  process.exitCode = 1;
});
