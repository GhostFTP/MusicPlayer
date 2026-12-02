import { contarBusy, esBusy } from './contadores.js';

// BASE OCUPADA: otra conexión —el escáner— tiene el lock de escritura. Nació en
// api/playlists.js (1.46.2) y salió acá cuando api/plays.js necesitó lo mismo.
//
// `intento` es SÍNCRONO, se llama entero cada vez y, si la base está ocupada, LANZA el
// SQLITE_BUSY con su transacción ya deshecha. Lo demás que lance sale tal cual: quien llama
// tiene que atraparlo (`.catch(next)`), porque Express 4 no mira la promesa de un handler.
//
// Se reintenta SIN BLOQUEAR: node:sqlite es síncrono y un busy_timeout detendría el proceso
// entero (música incluida) en cada espera, y las esperas de varias peticiones se suman (medido:
// más de 1 s). Acá cada intento falla al instante y entre uno y otro corre lo demás. Las
// escrituras del escáner duran milisegundos, así que lo normal es que el segundo intento entre.
//
// Si no, 500 y NO 503: la app de iOS toma el 503 por "no llegué al servidor" y se marca sin
// conexión entera (lib/shared.ts, isUnreachableStatus). Con 500 guarda lo pendiente igual y lo
// reintenta. Nada quedó escrito: se puede repetir.
const OCUPADA_TOPE_MS = 250;
const OCUPADA_PASO_MS = 15;

export async function reintentarSiOcupada(intento, res) {
  const t0 = performance.now();
  for (;;) {
    try {
      return intento();
    } catch (e) {
      if (!esBusy(e)) throw e;
      if (performance.now() - t0 >= OCUPADA_TOPE_MS) {
        contarBusy(e);
        return res.status(500).set('Retry-After', '1').json({ error: 'Database busy' });
      }
    }
    await new Promise((r) => setTimeout(r, OCUPADA_PASO_MS));
  }
}
