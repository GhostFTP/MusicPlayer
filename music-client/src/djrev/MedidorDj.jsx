import { useCallback } from 'react';
import { SUELO_DB, SATURA_MS, bajarNivel, fraccion, satura } from './motor/medidor.js';

// MODO DJ - los medidores de nivel (DJ-TREN-3, bloque 1): una barra por canal, pegada a su fader, y el master estereo.
// React las monta una vez; el rAF de la consola las escribe con pintarMedidores, sin estado ni renders. Decorativas
// (aria-hidden); el aviso SATURA es texto y va en una region viva.
// La barra es el color entero (el del deck, inline; ambar desde -12 dB y rojo desde -3, dj.css) y encima una TAPA que se
// achica con transform: subir o bajar no cambia ninguna medida de la pagina.

const BARRAS = ['A', 'B', 'L', 'R'];
export const crearMedidores = () => ({
  tapas: {}, escrito: {}, db: { A: SUELO_DB, B: SUELO_DB, L: SUELO_DB, R: SUELO_DB }, t: 0, vertical: null,
  aviso: null, hasta: 0, saturando: false,
});

// Un cuadro. `t` = la hora del rAF (ms). Solo escribe lo que cambio.
export function pintarMedidores(reg, motor, t, vertical) {
  const ms = t - reg.t;
  reg.t = t;
  const n = motor?.niveles() ?? null;
  const pico = n ? { A: Math.max(...n.A), B: Math.max(...n.B), L: n.master[0], R: n.master[1] } : null;
  if (vertical !== reg.vertical) { reg.vertical = vertical; reg.escrito = {}; }
  for (const b of BARRAS) {
    reg.db[b] = bajarNivel(reg.db[b], pico ? pico[b] : 0, ms);
    const k = Math.max(0.002, Math.round((1 - fraccion(reg.db[b])) * 250) / 250);
    if (!reg.tapas[b] || reg.escrito[b] === k) continue;
    reg.tapas[b].style.transform = `${vertical ? 'scaleY' : 'scaleX'}(${k})`;
    reg.escrito[b] = k;
  }
  if (n && satura(n.master)) reg.hasta = t + SATURA_MS;
  const ahora = t < reg.hasta;
  if (ahora !== reg.saturando && reg.aviso) {
    reg.saturando = ahora;
    reg.aviso.textContent = ahora ? 'SATURA' : '';
    if (ahora) reg.aviso.parentNode.dataset.satura = '1'; else delete reg.aviso.parentNode.dataset.satura;
  }
}

export function BarraNivel({ cual, reg, color }) {
  const ref = useCallback((el) => { reg.tapas[cual] = el; reg.escrito[cual] = null; }, [reg, cual]);
  return (
    <span className="dj-medidor" data-cual={cual} aria-hidden="true" style={color ? { backgroundColor: color } : undefined}>
      <span className="dj-medidor-tapa" ref={ref} />
    </span>
  );
}

export function MasterDj({ reg }) {
  const ref = useCallback((el) => { reg.aviso = el; reg.saturando = false; }, [reg]);
  return (
    <div className="dj-master">
      <div className="dj-master-barras" aria-hidden="true">
        <BarraNivel cual="L" reg={reg} />
        <BarraNivel cual="R" reg={reg} />
      </div>
      <div className="dj-master-texto" title="Nivel del master. SATURA: llegó al tope (0 dBFS); baja los volúmenes o el trim">
        <span className="dj-master-nombre" aria-hidden="true">Master</span>
        <span className="dj-satura" role="status" ref={ref} />
      </div>
    </div>
  );
}
