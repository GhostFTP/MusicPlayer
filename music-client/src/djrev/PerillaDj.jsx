import { useRef } from 'react';
import { anguloPerilla, textoPerilla, valorTrasArrastre, valorTrasTeclado } from './perilla.js';

// MODO DJ · una perilla de la tira de canal (DJ-V2 1a T4b). Lo puro (ángulo, teclado, arrastre, texto) vive en
// perilla.js; acá sólo el DOM y los eventos.
//  · role="slider" con aria-valuemin/max/now (0..1) y aria-valuetext (textoPerilla: lo que hace el grafo, con las curvas de
//    canal.js y la tasa del contexto). El nombre visible va aria-hidden: el aria-label ya lo dice, con el lado.
//  · Teclado (valorTrasTeclado): flechas ±0,01, Mayús+flecha y RePág/AvPág ±0,1, Inicio/Fin. Espacio y Enter NO hacen nada
//    (dj-lab: Espacio no activa nada en /dj); Espacio lleva preventDefault para que no scrollee.
//  · Arrastre VERTICAL (valorTrasArrastre): 200 px = el rango entero, hacia arriba sube, Mayús fino ×0,1. Incremental (cada
//    movimiento suma su dy), así soltar o apretar Mayús a mitad del gesto no salta. SIN REACT POR CUADRO: durante el
//    arrastre el giro, aria-valuenow/valuetext y el setter del motor (onArrastre, que la consola llama EN SILENCIO) se
//    escriben sobre el nodo, a lo sumo una vez por cuadro (rAF); React se entera UNA vez, al soltar (onSoltar).
//  · Doble clic: al centro (0,5). Sin rueda: pelearía con el scroll de la página.
export const NOMBRES_PERILLA = Object.freeze({ trim: 'Trim', agudos: 'Agudos', medios: 'Medios', graves: 'Graves', filtro: 'Filtro' });

export default function PerillaDj({ tipo, lado, valor, tasa, onCambio, onArrastre, onSoltar }) {
  const dialRef = useRef(null);
  const marcaRef = useRef(null);
  const arrRef = useRef(null);   // { id, y, v, cuadro } mientras se arrastra
  const nombre = NOMBRES_PERILLA[tipo];

  // Pinta v sobre los nodos y se lo pasa al motor (en silencio): lo que hace un cuadro del arrastre.
  const pintar = (v) => {
    const d = dialRef.current, m = marcaRef.current;
    if (m) m.style.transform = `rotate(${anguloPerilla(v)}deg)`;
    if (d) {
      d.setAttribute('aria-valuenow', String(v));
      d.setAttribute('aria-valuetext', textoPerilla(tipo, lado, v, tasa));
      d.dataset.valor = String(v);
    }
    onArrastre(v);
  };
  const terminar = (e) => {
    const a = arrRef.current;
    if (!a || (e && e.pointerId !== a.id)) return;
    arrRef.current = null;
    if (a.cuadro) { cancelAnimationFrame(a.cuadro); pintar(a.v); }
    onSoltar();
  };

  return (
    <div className={`dj-perilla dj-perilla-${tipo}`}>
      <span className="dj-perilla-nombre" aria-hidden="true">{nombre}</span>
      <div
        ref={dialRef} className="dj-perilla-dial" role="slider" tabIndex={0}
        aria-label={`${nombre} ${lado}`} aria-valuemin={0} aria-valuemax={1} aria-valuenow={valor}
        aria-valuetext={textoPerilla(tipo, lado, valor, tasa)} data-valor={valor}
        title="Arrastra arriba o abajo (Mayús: fino). Doble clic: al centro"
        onKeyDown={(e) => {
          const v = valorTrasTeclado(valor, e.key, e.shiftKey);
          if (v === null) { if (e.key === ' ') e.preventDefault(); return; }
          e.preventDefault();
          if (v !== valor) onCambio(v);
        }}
        onPointerDown={(e) => {
          if (e.button !== 0 || arrRef.current) return;
          e.preventDefault();
          e.currentTarget.focus();
          e.currentTarget.setPointerCapture?.(e.pointerId);
          arrRef.current = { id: e.pointerId, y: e.clientY, v: valor, cuadro: 0 };
        }}
        onPointerMove={(e) => {
          const a = arrRef.current;
          if (!a || e.pointerId !== a.id) return;
          const v = valorTrasArrastre(a.v, e.clientY - a.y, e.shiftKey);
          a.y = e.clientY;
          if (v === a.v) return;
          a.v = v;
          if (!a.cuadro) a.cuadro = requestAnimationFrame(() => { a.cuadro = 0; pintar(a.v); });
        }}
        onPointerUp={terminar} onPointerCancel={terminar} onLostPointerCapture={terminar}
        onDoubleClick={() => onCambio(0.5)}
      >
        <span ref={marcaRef} className="dj-perilla-marca" style={{ transform: `rotate(${anguloPerilla(valor)}deg)` }} />
      </div>
    </div>
  );
}
