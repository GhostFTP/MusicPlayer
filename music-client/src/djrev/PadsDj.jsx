import { LETRAS_PADS } from './hotcues.js';
import { BUCLES_T, SALTOS_T, cualGira, textoSalto, textoTiempos } from './tiempos.js';
import { mmss } from './formato.js';
import { fondoLetra } from './colores.js';

// MODO DJ · los 8 pads de un deck (DJ-TREN-2, bloque 2), 4 x 2 bajo el transporte, con sus modos arriba (rebanada 7, 7a; los mismos que
// los botones de modo de la DDJ). Hot cue: vacio, guarda la posicion actual; lleno, salta ahi y suena; Shift+clic (o Supr con el foco)
// lo borra. Bucles: gira esos tiempos; el que esta girando, sale. Saltos: adelanta o atrasa esos tiempos. El que esta puesto lleva el
// color del deck, inline (D26). Espacio no hace nada, como en CUE (D15), y Enter sostenido no repite.
const tapar = (e) => { if (e.key === ' ' || (e.key === 'Enter' && e.repeat)) e.preventDefault(); };
export const MODOS_PADS = Object.freeze([['hotcue', 'Hot cue'], ['bucles', 'Bucles'], ['saltos', 'Saltos']]);
const tiempos = (n) => `${textoTiempos(n)} ${n > 1 ? 'tiempos' : 'tiempo'}`;

export default function PadsDj({ lado, puntos, color, cargado, onPad, modo, onModo, bucle, rejilla }) {
  const gira = modo === 'bucles' && cargado ? cualGira({ rejilla, bucle }) : -1;
  // Cada pad: [que dice, segunda linea o null, puesto, para el lector de pantalla, ayuda].
  const pad = (letra, i) => {
    if (modo === 'bucles') { const si = gira === i; return [textoTiempos(BUCLES_T[i]), si ? 'girando' : null, si, `Bucle de ${tiempos(BUCLES_T[i])} del deck ${lado}`, si ? 'Salir del bucle' : `Repetir ${tiempos(BUCLES_T[i])}`]; }
    if (modo === 'saltos') { const n = SALTOS_T[i], q = `${n < 0 ? 'Atrasar' : 'Adelantar'} ${tiempos(Math.abs(n))}`; return [textoSalto(n), null, false, `${q}, deck ${lado}`, q]; }
    const s = cargado ? puntos[i] : null, lleno = s !== null;
    return [letra, lleno ? mmss(s) : null, lleno, `Pad ${letra} del deck ${lado}: ${lleno ? mmss(s) : 'vacío'}`, lleno ? `Ir a ${mmss(s)} y reproducir. Shift+clic o Supr: borrar` : 'Guardar aquí la posición actual'];
  };
  return (
    <div className="dj-pads-caja">
      <div className="dj-modos" role="group" aria-label={`Modo de los pads del deck ${lado}`}>
        {MODOS_PADS.map(([id, texto]) => (
          <button key={id} type="button" className="dj-modo" data-modo={id} aria-pressed={modo === id ? 'true' : 'false'} style={modo === id ? { color, borderBottomColor: color, background: fondoLetra(color) } : undefined}
            onKeyDown={tapar} onKeyUp={tapar} onClick={() => onModo(lado, id)}>{texto}</button>
        ))}
      </div>
      <div className="dj-pads" role="group" aria-label={`Pads del deck ${lado}`}>
        {LETRAS_PADS.map((letra, i) => {
          const [texto, abajo, puesto, aria, ayuda] = pad(letra, i), borrable = modo === 'hotcue' && puesto;
          return (
            <button key={letra} type="button" className="dj-btn dj-pad" data-pad={letra} data-lleno={puesto ? '1' : undefined} disabled={!cargado}
              style={cargado && puesto ? { borderColor: color, background: fondoLetra(color) } : undefined}
              aria-label={aria} aria-pressed={modo === 'bucles' ? (puesto ? 'true' : 'false') : undefined} title={cargado ? ayuda : undefined}
              onKeyDown={(e) => { if (e.key === 'Delete' && borrable) { e.preventDefault(); onPad(lado, i, true, modo); } else tapar(e); }} onKeyUp={tapar}
              onClick={(e) => onPad(lado, i, modo === 'hotcue' && e.shiftKey, modo)}>
              <span className="dj-pad-letra" style={cargado ? { color } : undefined}>{texto}</span>
              {abajo && <span className="dj-pad-tiempo">{abajo}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
