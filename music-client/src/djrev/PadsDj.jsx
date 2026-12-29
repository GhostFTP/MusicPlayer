import { LETRAS_PADS } from './hotcues.js';
import { mmss } from './formato.js';
import { fondoLetra } from './colores.js';

// MODO DJ · los 8 pads de un deck (DJ-TREN-2, bloque 2), 4 x 2 bajo el transporte. Vacio: guarda la posicion actual. Lleno:
// salta ahi y suena. Shift+clic (o Supr con el foco) lo borra. El lleno lleva el color del deck, inline (D26), y su tiempo; el
// vacio, solo su letra. Espacio no hace nada, como en CUE (D15), y Enter sostenido no repite.
const tapar = (e) => { if (e.key === ' ' || (e.key === 'Enter' && e.repeat)) e.preventDefault(); };

export default function PadsDj({ lado, puntos, color, cargado, onPad }) {
  return (
    <div className="dj-pads" role="group" aria-label={`Pads del deck ${lado}`}>
      {LETRAS_PADS.map((letra, i) => {
        const s = cargado ? puntos[i] : null, lleno = s !== null;
        return (
          <button key={letra} type="button" className="dj-btn dj-pad" data-pad={letra} data-lleno={lleno ? '1' : undefined} disabled={!cargado}
            style={!cargado ? undefined : lleno ? { borderColor: color, background: fondoLetra(color) } : undefined}
            aria-label={`Pad ${letra} del deck ${lado}: ${lleno ? mmss(s) : 'vacío'}`}
            title={!cargado ? undefined : lleno ? `Ir a ${mmss(s)} y reproducir. Shift+clic o Supr: borrar` : 'Guardar aquí la posición actual'}
            onKeyDown={(e) => { if (e.key === 'Delete' && lleno) { e.preventDefault(); onPad(lado, i, true); } else tapar(e); }} onKeyUp={tapar}
            onClick={(e) => onPad(lado, i, e.shiftKey)}>
            <span className="dj-pad-letra" style={cargado ? { color } : undefined}>{letra}</span>
            {lleno && <span className="dj-pad-tiempo">{mmss(s)}</span>}
          </button>
        );
      })}
    </div>
  );
}
