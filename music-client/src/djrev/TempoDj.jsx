import { useCallback } from 'react';
import { textoTempo } from './motor/tempo.js';
import { fondoLetra } from './colores.js';

// MODO DJ · el tempo de un deck (DJ-TREN-2, bloque 3): un fader vertical del lado de afuera del plato y, debajo, el rango. BAJAR es
// mas rapido, como en la DDJ; doble clic vuelve a 0. El input NO es controlado: arrastrarlo y el fader de la DDJ cambian el motor
// en silencio y pintarTempo escribe su valor y el texto del centro del plato, sin un render (por eso va defaultValue). Arriba, SYNC (6c,
// sincro.js): una vez por toque; Espacio no hace nada y Enter sostenido no repite. Abajo, TONO (7g, tono.js): la nota no cambia con el tempo.
const TECLAS = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, PageDown: 10, PageUp: -10 };
const PASO = 0.005;   // 0,1 % con el rango de 10

// Lleva el tempo del motor ({ pos, rango, tasa }) al fader y al texto de ese deck. `vista` = la de Deck.
export function pintarTempo(vista, t) {
  if (!vista || !t) return;
  const txt = textoTempo(t.tasa), f = vista.tempo;
  if (f) { f.value = String(t.pos); f.setAttribute('aria-valuetext', txt); f.dataset.tasa = String(t.tasa); }
  if (vista.tempoTxt) vista.tempoTxt.textContent = txt;
}

const tapar = (e) => { if (e.key === ' ' || (e.key === 'Enter' && e.repeat)) e.preventDefault(); };

export default function TempoDj({ lado, vista, rango, color, hayDos, onTempo, onRango, onSync, tono, onTono }) {
  const ref = useCallback((el) => { vista.tempo = el; }, [vista]);
  return (
    <div className="dj-tempo">
      <button type="button" className="dj-btn dj-sync" disabled={!hayDos} style={hayDos ? { color } : undefined}
        aria-label={`SYNC del deck ${lado}`} title={hayDos ? `Igualar el BPM y los golpes con el deck ${lado === 'A' ? 'B' : 'A'}` : 'SYNC necesita una canción en cada deck'}
        onKeyDown={tapar} onKeyUp={tapar} onClick={() => onSync(lado)}>
        SYNC
      </button>
      <input type="range" className="dj-tempo-rango" ref={ref} min="0" max="1" step="any" defaultValue="0.5"
        aria-label={`Tempo del deck ${lado}`} aria-orientation="vertical" title="Tempo: abajo, más rápido. Doble clic: 0 %"
        onInput={(e) => onTempo(lado, Number(e.currentTarget.value))}
        onDoubleClick={() => onTempo(lado, 0.5)}
        onKeyDown={(e) => {
          const s = TECLAS[e.key];
          if (!s) return;
          e.preventDefault();
          onTempo(lado, Math.min(1, Math.max(0, Number(e.currentTarget.value) + s * PASO)));
        }} />
      <button type="button" className="dj-btn dj-tempo-boton" title="Cambiar el rango del tempo: 6, 10 o 16 %"
        aria-label={`Rango del tempo del deck ${lado}: ${rango} %`}
        onKeyDown={(e) => { if (e.key === ' ') e.preventDefault(); }} onKeyUp={(e) => { if (e.key === ' ') e.preventDefault(); }}
        onClick={() => onRango(lado)}>
        {`±${rango}`}
      </button>
      <button type="button" className="dj-btn dj-tono" aria-pressed={tono ? 'true' : 'false'} style={tono ? { color, borderColor: color, background: fondoLetra(color) } : { color }}
        aria-label={`TONO del deck ${lado}`} title={tono ? 'La nota de la canción no cambia con el tempo. Tócalo para apagarlo' : 'Cambiar el tempo sin que cambie la nota de la canción'}
        onKeyDown={tapar} onKeyUp={tapar} onClick={() => onTono(lado)}>
        TONO
      </button>
    </div>
  );
}
