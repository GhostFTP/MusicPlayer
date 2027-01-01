import { useEffect } from 'react';

// MODO DJ - lo que la DDJ no pudo hacer (DJ-TREN-3, bloque 3), dicho en pantalla y al lector. La region vive siempre montada (una
// que nace con su texto puede no anunciarse). Se va sola; el mismo aviso otra vez vuelve a contar desde cero.
export const AVISO_DDJ_MS = 6000;
export const TEXTOS_DDJ = Object.freeze({
  sonando: (lado) => `El deck ${lado} está sonando. Páusalo para cargar otra canción.`,
  otraVez: (lado) => `Esta canción pesa más de lo normal. Pulsa LOAD ${lado} otra vez para cargarla igual.`,
  sinElegida: 'Gira BROWSE para elegir una canción y vuelve a pulsar LOAD.',
  sinAudio: 'La primera canción se carga en pantalla: pulsa A o B en la biblioteca. Después ya puedes usar LOAD.',
  sinAudifonos: (lado) => `La primera vez, pulsa «Audífonos ${lado}» en pantalla. Después ya puedes usar el botón de la controladora.`,
});

export default function AvisoDdj({ aviso, onFin }) {
  useEffect(() => {
    if (!aviso) return undefined;
    const t = setTimeout(() => onFin(null), AVISO_DDJ_MS);
    return () => clearTimeout(t);
  }, [aviso, onFin]);
  return <div className="dj-ddj-aviso" role="status">{aviso && <span>{aviso.texto}</span>}</div>;
}
