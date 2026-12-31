import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { textoTempo } from './motor/tempo.js';
import { PASO_REJILLA_S, PAUSA_TOQUES_MS, TOQUES_MIN, correr, deToques, entreDos, porDos, textosBpm, unoAqui } from './rejilla.js';
import { fondoLetra } from './colores.js';

// MODO DJ - el BPM de un deck, a la izquierda de su onda, y los botones que lo corrigen (rebanada 6, 6b). Tocar el BPM los abre debajo de
// las ondas (un disclosure, como el menu de colores): NO se cierran al tocar otra cosa, porque se corrige mirando la onda, con Play y la
// barra a mano. Los cierran el mismo BPM, Escape o abrir los del otro deck.
// El numero y su nota los escribe el rAF de la consola (pintarBpm): el fader de tempo mueve el motor sin renders.

const tapar = (e) => { if (e.key === ' ' || (e.key === 'Enter' && e.repeat)) e.preventDefault(); };

// `reg` = { numero, nota, hecho } de un lado. Escribe solo si cambio la rejilla, la velocidad o si hay pista.
export function pintarBpm(reg, { cargado, rejilla, tasa, corregida }) {
  const h = reg.hecho;
  if (!reg.numero || !reg.nota || (h && h.cargado === cargado && h.rejilla === rejilla && h.tasa === tasa && h.corregida === corregida)) return;
  const t = textosBpm({ cargado, r: rejilla, tasa, corregida, pct: textoTempo(tasa) });
  reg.numero.textContent = t.numero;
  reg.nota.textContent = t.nota;
  reg.hecho = { cargado, rejilla, tasa, corregida };
}

// Tocar el ritmo: cada toque anota la POSICION de la pista. Al dejar de tocar, pausar o cerrar los botones, onRitmo recibe los toques con la
// pista en la que se dieron. El primero es el 1. Un salto en la pista, la vuelta de un bucle o un toque fuera de lugar empiezan de nuevo.
function BotonToques({ lado, clave, sonando, afinando, posicion, onRitmo }) {
  const [texto, setTexto] = useState(null);
  const t = useRef({ ps: [], timer: 0 });
  const entregar = useRef(null);
  entregar.current = () => {
    const { ps, timer } = t.current;
    clearTimeout(timer);
    t.current.ps = [];
    if (ps.length >= TOQUES_MIN) onRitmo(lado, ps, clave);
  };
  useEffect(() => () => entregar.current(), []);
  useEffect(() => { if (!sonando) { entregar.current(); setTexto(null); } }, [sonando]);
  const tocar = () => {
    const x = t.current, p = posicion(), ult = x.ps.at(-1);
    clearTimeout(x.timer);
    if (ult !== undefined && (p <= ult || p - ult > (1.2 * PAUSA_TOQUES_MS) / 1000)) x.ps = [];
    x.ps.push(p);
    const r = deToques(x.ps), mal = x.ps.length >= TOQUES_MIN && !r;
    if (mal) x.ps = [p];
    setTexto(mal ? 'Otra vez' : r ? `${textosBpm({ cargado: true, r }).numero} · sigue` : `Toque ${x.ps.length} de ${TOQUES_MIN}`);
    x.timer = setTimeout(() => { entregar.current(); setTexto(null); }, PAUSA_TOQUES_MS);
  };
  return (
    <button type="button" className="dj-btn dj-ritmo-toques" disabled={!sonando}
      title={sonando ? 'Toca al ritmo, empezando en el 1, cuatro veces o más' : 'Dale play para tocar el ritmo'}
      onPointerDown={(e) => { if (e.button === 0) tocar(); }}
      onKeyDown={tapar} onKeyUp={tapar} onClick={(e) => { if (e.detail === 0) tocar(); }}>
      {texto ?? (afinando ? 'Afinando…' : 'Tocar el ritmo')}
    </button>
  );
}

function CorrectorDj({ lado, color, clave, afinando, rejilla, corregida, cargado, sonando, posicion, onCorregir, onRitmo }) {
  const r = cargado && rejilla?.bpm ? rejilla : null;
  const boton = (texto, title, nueva) => (
    <button type="button" className="dj-btn" title={title} disabled={!nueva} onKeyDown={tapar} onKeyUp={tapar} onClick={() => onCorregir(lado, nueva)}>{texto}</button>
  );
  return (
    <div className="dj-ritmo-menu" id={`dj-ritmo-${lado}`} role="group" aria-label={`Corregir el ritmo del deck ${lado}`} data-lado={lado}>
      <span className="dj-ritmo-de" style={{ color }}>{`Deck ${lado}`}</span>
      {boton('÷2', 'La mitad de BPM', r && entreDos(r))}
      {boton('×2', 'El doble de BPM', r && porDos(r))}
      {boton('◀ Rejilla', 'Mover las rayas 10 ms antes', r && correr(r, -PASO_REJILLA_S))}
      {boton('Rejilla ▶', 'Mover las rayas 10 ms después', r && correr(r, PASO_REJILLA_S))}
      <button type="button" className="dj-btn" title="El tiempo que está en la línea del centro es el 1 del compás" disabled={!r}
        onKeyDown={tapar} onKeyUp={tapar} onClick={() => onCorregir(lado, unoAqui(r, posicion()))}>El 1 va aquí</button>
      <BotonToques lado={lado} clave={clave} afinando={afinando} sonando={cargado && sonando} posicion={posicion} onRitmo={onRitmo} />
      <button type="button" className="dj-btn" title="Quitar las correcciones de esta canción" disabled={!cargado || !corregida}
        onKeyDown={tapar} onKeyUp={tapar} onClick={() => onCorregir(lado, null)}>Automático</button>
    </div>
  );
}

export default function RitmoDj({ lado, color, reg, clave, abierto, onAbrir, ...corrector }) {
  const refBoton = useRef(null);
  // Un boton que se apaga al usarlo (Automatico, el tope de ×2) suelta el foco y Escape dejaria de llegar: el foco vuelve al BPM.
  const refFoco = useRef(null);
  useLayoutEffect(() => { if (refFoco.current?.disabled) { refFoco.current = null; refBoton.current?.focus(); } });
  const refNumero = useCallback((el) => { reg.numero = el; reg.hecho = null; }, [reg]);
  const refNota = useCallback((el) => { reg.nota = el; reg.hecho = null; }, [reg]);
  return (
    <div className="dj-ritmo" data-lado={lado} onFocus={(e) => { refFoco.current = e.target; }} onBlur={(e) => { if (!e.target.disabled) refFoco.current = null; }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !abierto) return;
        e.preventDefault(); e.stopPropagation();
        onAbrir(null);
        refBoton.current?.focus();
      }}>
      <button type="button" ref={refBoton} className="dj-ritmo-bpm" aria-expanded={abierto ? 'true' : 'false'} aria-controls={abierto ? `dj-ritmo-${lado}` : undefined}
        style={abierto ? { background: fondoLetra(color) } : undefined} title={`Corregir el ritmo del deck ${lado}`}
        onKeyDown={tapar} onKeyUp={tapar} onClick={() => onAbrir(abierto ? null : lado)}>
        <span className="dj-ritmo-letra" style={{ color }}>{lado}</span>
        <span className="dj-ritmo-datos">
          <span className="dj-ritmo-numero" ref={refNumero} />
          <span className="dj-ritmo-nota" ref={refNota} />
        </span>
      </button>
      {abierto && <CorrectorDj key={clave ?? ''} clave={clave} lado={lado} color={color} {...corrector} />}
    </div>
  );
}
