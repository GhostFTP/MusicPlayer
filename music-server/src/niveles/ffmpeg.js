// De un archivo de audio a sus niveles, con ffmpeg como decodificador: escribe PCM a su salida y
// calculo.js lo va leyendo. Nada pasa por disco y la memoria no crece con la canción (el pipe
// frena a ffmpeg si el cálculo va atrás).
import { spawn } from 'node:child_process';
import { crearAcumulador, TASA } from './calculo.js';

/** No hay ffmpeg: no es culpa de la canción, y quien llama tiene que parar. */
export class SinFfmpeg extends Error {}

const TOPE_MS = 10 * 60_000;   // una canción que tarda más que esto se da por atorada
const binario = () => process.env.FFMPEG || 'ffmpeg';

/** ¿Hay ffmpeg? Lanza SinFfmpeg si no. */
export function comprobarFfmpeg() {
  return new Promise((bien, mal) => {
    const p = spawn(binario(), ['-version'], { stdio: 'ignore', windowsHide: true });
    p.on('error', () => mal(new SinFfmpeg(`no se pudo ejecutar «${binario()}»`)));
    p.on('close', (codigo) => (codigo === 0 ? bien() : mal(new SinFfmpeg(`ffmpeg -version salió con ${codigo}`))));
  });
}

/**
 * Los niveles de un archivo: { cuadros, segundos, datos }. Lanza si está dañado: ffmpeg falla, no
 * sale audio, o sale más corto que `duracion` (los segundos que dice la base; null = no se compara).
 * Un FLAC truncado hace justo eso: ffmpeg decodifica lo que hay y sale con 0.
 */
export function nivelesDeArchivo(ruta, duracion = null, { senal } = {}) {
  return new Promise((bien, mal) => {
    const ac = crearAcumulador();
    let error = '';
    let falla = null;
    // -threads 1: un núcleo y no los que haya. `file:` para que un nombre con «:» no parezca una URL.
    const p = spawn(binario(), [
      '-nostdin', '-v', 'error', '-threads', '1', '-i', `file:${ruta}`,
      '-map', '0:a:0', '-ac', '2', '-ar', String(TASA), '-f', 'f32le', 'pipe:1',
    ], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    const parar = (motivo) => { falla ??= motivo; p.kill('SIGKILL'); };
    const reloj = setTimeout(() => parar(new Error(`ffmpeg tardó más de ${TOPE_MS / 60_000} min`)), TOPE_MS);
    const cancelar = () => parar(senal.reason ?? new Error('cancelado'));
    senal?.addEventListener('abort', cancelar, { once: true });

    p.stdout.on('data', (d) => ac.agregar(d));
    p.stderr.on('data', (d) => { if (error.length < 2000) error += d; });
    p.on('error', (e) => { falla ??= e.code === 'ENOENT' ? new SinFfmpeg(e.message) : e; });
    p.on('close', (codigo) => {
      clearTimeout(reloj);
      senal?.removeEventListener('abort', cancelar);
      if (falla) return mal(falla);
      const linea = error.trim().split('\n')[0].slice(0, 200);
      if (codigo !== 0) return mal(new Error(`ffmpeg salió con ${codigo}: ${linea}`));
      const r = ac.terminar();
      const segundos = r.muestras / TASA;
      if (r.cuadros === 0) return mal(new Error(`sin audio${linea ? `: ${linea}` : ''}`));
      if (duracion !== null && segundos < duracion - Math.max(1, duracion * 0.01)) {
        return mal(new Error(`audio incompleto: ${segundos.toFixed(1)} s de ${duracion.toFixed(1)} s`));
      }
      bien({ cuadros: r.cuadros, segundos, datos: r.datos });
    });
  });
}
