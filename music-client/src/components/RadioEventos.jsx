// «Lo que pasó» de la radio (1.46.1, V6), igual en la cara de quien transmite y en la de quien escucha:
//   · <LoQuePaso/>: la lista, con lo repetido seguido en una sola línea («5 veces») y cuándo pasó a la derecha. Es lo
//     ÚNICO que lleva un reloj: uno de 60 s, acá adentro y solo si hay algo que fechar. El resto de la vista no se entera.
//   · <LineaDeEvento/>: en el teléfono, una sola línea con lo último. Es para la vista (aria-hidden): lo que se ANUNCIA
//     sigue siendo la región viva .radio-evento de cada cara, siempre montada.
// Los textos son los de siempre (textoDeEvento).
import { memo, useEffect, useState } from 'react';
import { agruparEventos, cuandoPaso } from '../utils/radioSync.js';

/** Cuántas líneas de «Lo que pasó» se ven. */
const LINEAS_A_LA_VISTA = 8;
const RELOJ_MS = 60_000;

const Veces = ({ n }) => (n > 1 ? <span className="radio-veces">{`${n} veces`}</span> : null);

export const LoQuePaso = memo(function LoQuePaso({ eventos, yo }) {
  const [, tic] = useState(0);
  const grupos = agruparEventos(eventos, yo).slice(-LINEAS_A_LA_VISTA).reverse();
  const hay = grupos.length > 0;
  useEffect(() => {
    if (!hay) return undefined;
    const id = setInterval(() => tic((n) => n + 1), RELOJ_MS);
    return () => clearInterval(id);
  }, [hay]);
  if (!hay) return <p className="radio-nota">Todavía no pasó nada.</p>;
  const ahora = Date.now();
  return (
    <ul className="radio-eventos">
      {grupos.map((g) => (
        <li key={g.clave}>
          <span className="radio-suceso">{g.texto}</span>{' '}
          <Veces n={g.veces} />{' '}
          <span className="radio-cuando">{cuandoPaso(g.at, ahora)}</span>
        </li>
      ))}
    </ul>
  );
});

/** `ultimo`: lo último que se anunció (quien escucha: también los avisos de rol). Sin él, el último evento. */
export const LineaDeEvento = memo(function LineaDeEvento({ eventos, yo, ultimo }) {
  const grupos = agruparEventos(eventos, yo);
  const g = grupos.length ? grupos[grupos.length - 1] : null;
  const texto = ultimo === undefined ? g?.texto ?? null : ultimo;
  if (!texto) return null;
  return (
    <p className="radio-linea" aria-hidden="true">
      <span className="radio-linea-texto">{texto}</span>
      <Veces n={g && g.texto === texto ? g.veces : 1} />
    </p>
  );
});
