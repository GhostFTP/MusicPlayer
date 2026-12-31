import { EFECTOS, TIEMPOS_EFECTO } from './motor/efectos.js';
import { textoTiempos } from './tiempos.js';

// MODO DJ - la fila de efectos al ritmo (rebanada 7, 7c): cual, de cuantos tiempos, sobre que y cuanto. Un solo efecto a la vez. Elegir
// no enciende. La intensidad va sin React: el numero lo guarda la consola en un ref. La DDJ entra por el mismo onCambiar.
const NOMBRES = { eco: 'Eco', reverb: 'Reverb', flanger: 'Flanger', corte: 'Corte', filtro: 'Filtro' };
const DESTINOS = [['A', 'A'], ['B', 'B'], ['master', 'Master']];
const tapar = (e) => { if (e.key === ' ' || (e.key === 'Enter' && e.repeat)) e.preventDefault(); };

export default function EfectosDj({ efecto, onCambiar, onIntensidad, rango }) {
  const { tipo, tiempos, destino, encendido, intensidad } = efecto, i = TIEMPOS_EFECTO.indexOf(tiempos);
  const boton = (id, texto, si, cambio, aria) => (
    <button key={id} type="button" className="dj-btn dj-fx-btn" aria-pressed={si ? 'true' : 'false'} aria-label={aria} onKeyDown={tapar} onKeyUp={tapar} onClick={() => onCambiar(cambio)}>{texto}</button>
  );
  const paso = (n, texto, aria) => (
    <button type="button" className="dj-btn dj-fx-btn" disabled={!TIEMPOS_EFECTO[i + n]} aria-label={aria} onKeyDown={tapar} onKeyUp={tapar} onClick={() => onCambiar({ tiempos: TIEMPOS_EFECTO[i + n] })}>{texto}</button>
  );
  return (
    <section className="dj-fx" aria-label="Efectos">
      <h3 className="dj-fx-titulo">Efectos</h3>
      <div className="dj-fx-fila">
        <div className="dj-fx-grupo" role="group" aria-label="Efecto"><span className="dj-fx-nombre">Efecto</span><div className="dj-fx-botones">{EFECTOS.map((t) => boton(t, NOMBRES[t], t === tipo, { tipo: t }))}</div></div>
        <div className="dj-fx-grupo" role="group" aria-label="Tiempos del efecto"><span className="dj-fx-nombre">Tiempos</span>
          <div className="dj-fx-botones">{paso(-1, '◀', 'Menos tiempos')}<output className="dj-fx-tiempos">{textoTiempos(tiempos)}</output>{paso(1, '▶', 'Más tiempos')}</div></div>
        <div className="dj-fx-grupo" role="group" aria-label="Se aplica a"><span className="dj-fx-nombre">Se aplica a</span><div className="dj-fx-botones">{DESTINOS.map(([id, texto]) => boton(id, texto, id === destino, { destino: id }, id === 'master' ? 'Toda la mezcla' : `Deck ${texto}`))}</div></div>
        <label className="dj-fx-grupo dj-fx-cuanto"><span className="dj-fx-nombre">Intensidad</span>
          <input ref={rango} className="dj-control-rango" type="range" min="0" max="1" step="0.01" defaultValue={intensidad} onInput={(e) => onIntensidad(Number(e.currentTarget.value))} /></label>
        <button type="button" className="dj-btn dj-fx-encender" aria-pressed={encendido ? 'true' : 'false'} onKeyDown={tapar} onKeyUp={tapar} onClick={() => onCambiar({ encendido: !encendido })}>{encendido ? 'Encendido' : 'Apagado'}</button>
      </div>
    </section>
  );
}
