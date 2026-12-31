import { useEffect, useLayoutEffect, useRef } from 'react';
import { VISTAS, dibujarMuestra } from './onda.js';

// MODO DJ - el boton «Onda» y su menu (rebanada 6, 6b): una muestra por vista, dibujada con el mismo codigo que la onda (onda.js), y el
// color del deck A. Elegir cambia las dos ondas al momento y NO lo cierra, para probar varias; lo cierran el boton, Escape o un clic afuera.
const tapar = (e) => { if (e.key === ' ' || (e.key === 'Enter' && e.repeat)) e.preventDefault(); };

function MenuVistas({ vista, color, onElegir }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const k = Math.min(2, window.devicePixelRatio || 1);
    for (const c of ref.current.querySelectorAll('canvas')) {
      c.width = Math.round(c.clientWidth * k); c.height = Math.round(c.clientHeight * k);
      dibujarMuestra(c.getContext('2d'), { vista: c.dataset.vista, color, ancho: c.width, alto: c.height, k });
    }
  }, [color]);
  return (
    <div className="dj-vistas" id="dj-vistas" ref={ref} role="group" aria-label="Vistas de las ondas">
      {VISTAS.map((v) => (
        <button key={v.id} type="button" className="dj-vistas-una" data-vista={v.id} aria-pressed={v.id === vista ? 'true' : 'false'}
          onKeyDown={tapar} onKeyUp={tapar} onClick={() => onElegir(v.id)}>
          <canvas className="dj-vistas-muestra" data-vista={v.id} aria-hidden="true" />
          <span>{v.nombre}</span>
        </button>
      ))}
    </div>
  );
}

export default function VistasDj({ vista, color, abierto, onAbrir, onElegir }) {
  const refCaja = useRef(null), refBoton = useRef(null);
  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => { if (!refCaja.current?.contains(e.target)) onAbrir((m) => (m === 'onda' ? null : m)); };
    document.addEventListener('pointerdown', fuera, true);
    return () => document.removeEventListener('pointerdown', fuera, true);
  }, [abierto, onAbrir]);
  return (
    <div className="dj-vistas-caja" ref={refCaja}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !abierto) return;
        e.preventDefault(); e.stopPropagation();
        onAbrir(null);
        refBoton.current?.focus();
      }}>
      <button type="button" ref={refBoton} className="dj-onda-vista" title="Elegir la vista de las ondas" data-vista={vista}
        aria-expanded={abierto ? 'true' : 'false'} aria-controls={abierto ? 'dj-vistas' : undefined}
        onKeyDown={tapar} onKeyUp={tapar} onClick={() => onAbrir(abierto ? null : 'onda')}>
        <span className="dj-onda-vista-rotulo">Onda</span>
        <span>{VISTAS.find((v) => v.id === vista).nombre}</span>
      </button>
      {abierto && <MenuVistas vista={vista} color={color} onElegir={onElegir} />}
    </div>
  );
}
