import { fondoLetra } from './colores.js';

// MODO DJ - los botones del bucle manual (DJ-TREN-3, bloque 2), en la fila de CUE y Play. IN marca la entrada, OUT marca la
// salida y repite, RELOOP sale o vuelve a entrar. El que esta puesto lleva el color del deck, inline (D26). Espacio no hace
// nada, como en CUE (D15), y Enter sostenido no repite. La DDJ entra por el mismo onBucle.
const tapar = (e) => { if (e.key === ' ' || (e.key === 'Enter' && e.repeat)) e.preventDefault(); };

export default function BucleDj({ lado, bucle, cargado, color, onBucle }) {
  const hayIn = cargado && !!bucle, hayOut = hayIn && bucle.b !== null, activo = hayOut && bucle.activo;
  const puesto = { color, borderColor: color, background: fondoLetra(color) };
  const boton = (accion, texto, que, si, estilo, extra) => (
    <button type="button" className={`dj-btn dj-bucle dj-bucle-${accion}`} disabled={!si} style={si ? estilo : undefined}
      aria-label={`${texto}: ${que} del deck ${lado}`} title={`${texto}: ${que}`}
      onKeyDown={tapar} onKeyUp={tapar} onClick={() => onBucle(lado, accion)} {...extra}>
      {texto}
    </button>
  );
  return (
    <>
      {boton('in', 'IN', 'marcar la entrada del bucle', cargado, hayIn ? { color, borderColor: color } : { color })}
      {boton('out', 'OUT', 'marcar la salida del bucle y repetir', hayIn, hayOut ? { color, borderColor: color } : { color })}
      {boton('reloop', 'RELOOP', activo ? 'salir del bucle' : 'volver a entrar al bucle', hayOut, activo ? puesto : { color }, { 'aria-pressed': activo ? 'true' : 'false' })}
    </>
  );
}
