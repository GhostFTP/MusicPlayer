// MODO DJ · la forma de onda de un deck (DJ-TREN-1, bloque 4). Sin React. calcularPicos no toca el navegador salvo el
// `ceder` que recibe (lo prueba dj-unit con node); dibujarOnda escribe en un contexto 2D.
//
// PICOS: el maximo absoluto de todos los canales en tramos de 1/PICOS_POR_S segundos, del AudioBuffer que el deck YA tiene
// decodificado (no se vuelve a bajar ni a decodificar nada). Un byte por tramo: 15 minutos son 135 KB. Se calculan por
// PARTES de a lo sumo PARTE_MS y entre parte y parte se cede el hilo, asi la interfaz no se congela; `vigente()` en false
// (otra pista, consola cerrada) corta el calculo.

export const PICOS_POR_S = 150;
export const SEGUNDOS_VISTA = 8;      // lo que se ve a todo el ancho: 4 s a cada lado de la linea
const PARTE_MS = 6;
const POR_REVISION = 200;             // tramos entre dos miradas al reloj

export async function calcularPicos(buffer, { vigente = () => true, ceder = () => new Promise((r) => setTimeout(r, 0)), ahora = () => performance.now() } = {}) {
  const canales = [];
  for (let c = 0; c < buffer.numberOfChannels; c++) canales.push(buffer.getChannelData(c));
  const paso = buffer.sampleRate / PICOS_POR_S;
  const n = Math.ceil(buffer.length / paso);
  const picos = new Uint8Array(n);
  let i = 0;
  while (i < n) {
    if (!vigente()) return null;
    const t0 = ahora();
    do {
      const tope = Math.min(n, i + POR_REVISION);
      for (; i < tope; i++) {
        const a = Math.floor(i * paso), b = Math.min(buffer.length, Math.floor((i + 1) * paso));
        let max = 0;
        for (const datos of canales) for (let k = a; k < b; k++) { const x = datos[k]; if (x > max) max = x; else if (-x > max) max = -x; }
        picos[i] = max >= 1 ? 255 : Math.round(max * 255);
      }
    } while (i < n && ahora() - t0 < PARTE_MS);
    if (i < n) await ceder();
  }
  return vigente() ? picos : null;
}

// Dibuja la onda con `pos` (s) en el centro. ancho y alto en pixeles del canvas. Antes del inicio y despues del final, nada.
// Cada columna toma el mayor de los picos que cubre: al desplazarse, un golpe no parpadea ni desaparece.
export function dibujarOnda(g, { picos, pos, ancho, alto, color, segundos = SEGUNDOS_VISTA }) {
  g.clearRect(0, 0, ancho, alto);
  if (!picos || !(ancho > 0)) return;
  const porCol = (segundos * PICOS_POR_S) / ancho;
  const medio = alto / 2;
  // La rejilla de columnas va pegada a la PISTA y no a la pantalla (primera columna entera): asi la forma no tiembla.
  const c0 = Math.floor((pos * PICOS_POR_S) / porCol - ancho / 2);
  const corrido = (pos * PICOS_POR_S) / porCol - ancho / 2 - c0;
  g.fillStyle = color;
  g.beginPath();
  for (let x = 0; x <= ancho; x++) {
    const a = Math.floor((c0 + x) * porCol), b = Math.max(a + 1, Math.floor((c0 + x + 1) * porCol));
    if (b <= 0 || a >= picos.length) continue;
    let max = 0;
    for (let k = Math.max(0, a); k < b && k < picos.length; k++) if (picos[k] > max) max = picos[k];
    const h = Math.max(1, (max / 255) * (alto - 2));
    g.rect(x - corrido, medio - h / 2, 1, h);
  }
  g.fill();
}
