import { Component, lazy, Suspense, useEffect, useState } from 'react';
import { usePlayer } from '../context/PlayerContext.jsx';
import { useRadio } from '../context/RadioContext.jsx';

// ── Modo DJ cargado aparte (p0) ──
// DjPage y todo lo que importa (el motor, el MIDI, el cue, ControlDj y CueDj) van en su propio chunk: se descargan la
// primera vez que se abre /dj y no antes. Lo que tiene que funcionar SIN el chunk se queda en Layout y no cambia: la
// barra oculta (.layout--dj sale de djActivo, antes de pintar), el freno del reproductor normal (FrenoDj) y HayRadio.
// El CSS de la consola viaja en ese chunk (djrev/dj.css, que djrev/index.js inyecta como <style data-djrev>, 0a C4); en main.css solo queda el del anfitrion.
// Layout lo importa con el mismo nombre de siempre (DjPage): las props pasan tal cual.
const DjPage = lazy(() => import('../dj/DjPage.jsx'));

export default function DjDiferido(props) {
  // ?diag=1 (la puerta de diagnóstico del MIDI y del cue) se lee ACÁ, en el primer render de /dj: Layout la borra de la
  // barra con un replaceState en su efecto, y el primer render de DjPage llega con el chunk, ya después.
  const [diag] = useState(leerDiag);
  return (
    <ErrorDj>
      <Suspense fallback={<CargandoDj />}>
        <DjPage {...props} diag={diag} />
      </Suspense>
    </ErrorDj>
  );
}

// La misma lectura que leerDiag de DjPage, copiada: importarla de allá metería el DJ en el bundle de entrada.
function leerDiag() {
  try { return new URLSearchParams(window.location.search).get('diag') === '1'; } catch { return false; }
}

// Mientras llega el chunk. El texto aparece a los 300 ms (main.css, .dj-cargando): con el chunk en caché o una red
// rápida no se ve nada y no parpadea. Clase propia y NO .dj-page: las suites esperan .dj-page como señal de la página real.
function CargandoDj() {
  return <div className="spinner dj-cargando" role="status">Cargando el Modo DJ…</div>;
}

// Si el chunk no llega (sin red, o una pestaña abierta desde antes de un despliegue que ya no tiene ese archivo), React
// lanza el error de la carga. Sin esto se desmontaba la app entera; con esto falla sólo /dj y la barra lateral sigue.
// lazy() recuerda el fallo, así que reintentar sin recargar daría el mismo error: el botón recarga la página.
class ErrorDj extends Component {
  constructor(props) {
    super(props);
    this.state = { fallo: false };
  }

  static getDerivedStateFromError() {
    return { fallo: true };
  }

  render() {
    if (!this.state.fallo) return this.props.children;
    return (
      <div className="empty-state dj-error-carga" role="alert">
        <div className="empty-icon">⚠️</div>
        <div className="empty-title">No se pudo abrir el Modo DJ</div>
        <div className="empty-sub">Puede que haya una versión nueva. Recarga la página.</div>
        <button className="btn-primary" onClick={() => window.location.reload()}>Recargar</button>
        <PausaSinDj />
      </div>
    );
  }
}

// Con el chunk caído no hay DJ que pause lo que sonaba (eso lo hace DjPage al montar), pero la barra sigue oculta
// (.layout--dj): sin esto, la música seguía sonando sin ningún botón a la vista para pararla. Pausa lo que suene mientras
// se vea el aviso. Con radio no hace nada: ahí el reproductor normal ES la radio y la barra está visible. Usa sólo lo que
// PlayerContext ya expone (isPlaying y pause), como FrenoDj.
function PausaSinDj() {
  const { isPlaying, pause } = usePlayer();
  const { fase } = useRadio();
  const conRadio = fase !== 'sin-radio';
  useEffect(() => {
    if (isPlaying && !conRadio) pause();
  }, [isPlaying, conRadio, pause]);
  return null;
}
