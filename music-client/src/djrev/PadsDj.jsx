import { LETRAS_PADS } from './hotcues.js';
import { BUCLES_T, SALTOS_T, cualGira, textoSalto, textoTiempos } from './tiempos.js';
import { mmss } from './formato.js';
import { fondoLetra } from './colores.js';

// MODO DJ · los 8 pads de un deck (DJ-TREN-2, bloque 2), 4 x 2 bajo el transporte, con sus modos arriba (rebanada 7, 7a; los mismos que
// los botones de modo de la DDJ). Hot cue: vacio, guarda la posicion actual; lleno, salta ahi y suena; Shift+clic (o Supr con el foco)
// lo borra. Bucles: gira esos tiempos; el que esta girando, sale. Saltos: adelanta o atrasa esos tiempos. Sampler: los mismos 8 sonidos en los dos decks, haya o no cancion; vacio, «+» elige uno. El que esta puesto lleva el
// color del deck, inline (D26). Espacio no hace nada, como en CUE (D15), y Enter sostenido no repite.
const tapar = (e) => { if (e.key === ' ' || (e.key === 'Enter' && e.repeat)) e.preventDefault(); };
export const MODOS_PADS = Object.freeze([['hotcue', 'Hot cue'], ['bucles', 'Bucles'], ['saltos', 'Saltos'], ['sampler', 'Sampler']]);
const tiempos = (n) => `${textoTiempos(n)} ${n > 1 ? 'tiempos' : 'tiempo'}`;

export default function PadsDj({ lado, puntos, color, cargado, onPad, modo, onModo, bucle, rejilla, sonidos }) {
  const gira = modo === 'bucles' && cargado ? cualGira({ rejilla, bucle }) : -1;
  // Cada pad: [que dice, segunda linea o null, puesto, para el lector de pantalla, ayuda].
  const pad = (letra, i) => {
    if (modo === 'bucles') { const si = gira === i; return [textoTiempos(BUCLES_T[i]), si ? 'girando' : null, si, `Bucle de ${tiempos(BUCLES_T[i])} del deck ${lado}`, si ? 'Salir del bucle' : `Repetir ${tiempos(BUCLES_T[i])}`]; }
    if (modo === 'saltos') { const n = SALTOS_T[i], q = `${n < 0 ? 'Atrasar' : 'Adelantar'} ${tiempos(Math.abs(n))}`; return [textoSalto(n), null, false, `${q}, deck ${lado}`, q]; }
    if (modo === 'sampler') { const s = sonidos?.[i];
      if (s?.cargando) return ['…', 'cargando', false, `Sonido ${i + 1}: cargando`, 'Cargando el sonido'];
      if (s?.roto) return [s.nombre, 'no se lee', false, `Sonido ${i + 1}: ${s.nombre}, no se puede leer`, 'Shift+clic o Supr: quitarlo del pad'];
      return s ? [s.nombre, s.suena ? 'sonando' : null, s.suena, `Sonido ${i + 1}: ${s.nombre}${s.suena ? ', sonando' : ''}`, `${s.suena && s.largo ? 'Parar' : 'Tocar'} «${s.nombre}». Shift+clic o Supr: quitarlo del pad`] : ['+', null, false, `Sonido ${i + 1}: vacío`, 'Elegir un sonido de esta computadora']; }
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
          const [texto, abajo, puesto, aria, ayuda] = pad(letra, i), borrable = (modo === 'hotcue' && puesto) || (modo === 'sampler' && !!sonidos?.[i]?.nombre), vale = cargado || modo === 'sampler';
          return (
            <button key={letra} type="button" className="dj-btn dj-pad" data-pad={letra} data-lleno={puesto ? '1' : undefined} disabled={!vale}
              style={vale && puesto ? { borderColor: color, background: fondoLetra(color) } : undefined}
              aria-label={aria} aria-pressed={modo === 'bucles' || modo === 'sampler' ? (puesto ? 'true' : 'false') : undefined} title={vale ? ayuda : undefined}
              onKeyDown={(e) => { if (e.key === 'Delete' && borrable) { e.preventDefault(); onPad(lado, i, true, modo); } else tapar(e); }} onKeyUp={tapar}
              onClick={(e) => onPad(lado, i, (modo === 'hotcue' || borrable) && e.shiftKey, modo)}>
              <span className="dj-pad-letra" style={vale ? { color } : undefined}>{texto}</span>
              {abajo && <span className="dj-pad-tiempo">{abajo}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
