import { useEffect, useMemo, useRef, useState } from 'react';
import { usePlayer } from '../context/PlayerContext.jsx';
import { useRadio } from '../context/RadioContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import QualityChip from '../components/QualityChip.jsx';
import { libraryTracks, onLibraryChange } from '../utils/viewTracks.js';
import { ConsolaDjRev } from '../djrev/index.js';
import { crearProveedorSonoraRev } from './proveedorSonoraRev.js';

// MODO DJ (V1). Sub-paso a: la página y la CONVIVENCIA con el reproductor normal. Sub-paso b: el motor
// de audio propio (motor/motor.js, un AudioContext con dos decks) y la carga de una pista en A o B
// (motor/carga.js). Sub-paso c: la sección «Mezcla» (volumen de cada deck, crossfader y filtro) con el
// ratón; los valores viven en el motor. Sub-paso d: el DDJ-400 por Web MIDI (motor/midi.js) mueve esos
// mismos valores, directo a los setters del motor, sin pasar por React. Sub-paso e3a: la sección
// «Audífonos» (hasta 3a-1b, «Audífonos (cue)»; CueDj.jsx) elige la salida de audífonos y sus canales. Sub-paso e3b: el
// botón de audífonos de cada lado (motor.fijarCue; desde 3a-1 es «Audífonos A/B», bajo la tira de su canal en la Mezcla;
// deshabilitado sin salida y en 'error'; con el deck vacío o en pausa, una nota: en V1 el cue sólo suena con el deck
// sonando) y, en «Audífonos», el volumen y el desfase. El CUE de transporte de cada deck (3a-2) es otra cosa. El control
// deslizante de la Mezcla y del cue es ControlDj.jsx. Sub-paso e4b: con ese botón deshabilitado, un renglón visible bajo
// él dice POR QUÉ (estadoBotonCue().motivo, unido al botón con aria-describedby): sin salida, la
// salida en 'error', o la que falta («conecta "X"»; CueDj avisa con alFaltar cuál es, el motor no lo sabe). Sale en
// lugar de la nota de V1, nunca las dos. Nada de esto toca PlayerContext.
//  · DJ-V2 0c2 (frontera DJRev): la consola, los decks, la Mezcla y la Biblioteca viven en djrev/ (ConsolaDj.jsx y
//    BibliotecaDj.jsx, movidos tal cual); aca queda la pagina de SonoraRev, que monta <ConsolaDjRev> con SU proveedor
//    (proveedorSonoraRev.js: /stream con el token, /api/tracks como PistaDj, localStorage y la insignia). La pausa de
//    abajo son los ganchos alActivar/alDesactivar del proveedor, y la radio es `ocupado` (sin montar la consola).
//  · La consola se re-renderiza con los avisos del motor AGRUPADOS por requestAnimationFrame: un fader
//    del DDJ-400 manda decenas de mensajes por segundo y cada uno llega en su propia tarea, así que sin
//    agrupar sería un render por mensaje. Con el ratón el render sigue siendo inmediato (el <input> es
//    controlado: si esperara al cuadro, el navegador lo devolvería a su valor anterior entre medio).
//  · ?diag=1 (/dj?diag=1): expone window.__djMidi = { stats(), reiniciar() } con el retraso MIDI →
//    AudioParam. Se lee en el PRIMER render: Layout, al montar, canoniza la URL con replaceState('/dj')
//    y la query desaparece de la barra (pathToState sólo mira el pathname). Sin ?diag=1 no se mide nada.
//    Con ?diag=1 también window.__djCue (sub-paso e2b): el cue a audífonos del motor, para probarlo con
//    el hardware desde la consola antes de que haya selector. Desde e2c, fijarSalidaCue(id, nombre,
//    { canales: '3-4' }) manda el cue a los canales 3-4 (el jack de audífonos de la DDJ-400); sin
//    opciones, por los 1-2 como siempre. Desde e3a, { abrir: true } (lo que usa el «Usar» de CueDj)
//    abre el contexto de cue al elegir la salida, sin activar ningún cue; sin `abrir`, perezoso como
//    antes (se abre al encender los audífonos de un lado). `abrir` que no es booleano → 'valor-invalido'.
//
//  · Radio activa (fase distinta de 'sin-radio'): la página sólo pide salir de la radio y NO toma
//    nada (no pausa, no tapa teclas, NO monta la consola → no crea AudioContext). La barra del
//    reproductor sigue visible (Layout no pone .layout--dj).
//  · Sin radio: al entrar (o cuando la radio termina estando acá) se guarda si sonaba y se llama a
//    pause(). Al salir NO se reanuda solo: si sonaba, sale el aviso «Reanuda con play».
//  · Mientras la página está montada y SIN radio, un keydown en window en fase de CAPTURA hace
//    preventDefault de Espacio, ←, → y M y F. Los atajos globales (Espacio y ←/→ en PlayerContext, la M en
//    useMixShortcut, la F en useVideoFullscreenShortcut) escuchan en burbuja y lo primero que miran es
//    e.defaultPrevented, así que se callan sin tocarlos. No se tapa nada con Ctrl, Alt o Meta (Ctrl+F
//    busca en la página, Alt+← es el atrás del navegador), ni con el foco en un campo de texto.
//    La barra de posición de un deck y los controles de «Mezcla» son <input type="range">: ahí
//    Espacio y las flechas son del control (los atajos ya ignoran los <input>), pero M y F se siguen
//    tapando, porque
//    useVideoFullscreenShortcut NO excluye los range y la F abriría la pantalla completa del
//    reproductor normal. Los botones (CUE y Play de cada deck, «Audífonos A/B», los ±1 del desfase) no son campos: con el
//    foco en uno, las cinco se tapan (Espacio incluido: no lo activa, lo mide dj-func ce10) y Enter sí lo
//    activa. No se les hace blur.
//  · Sin radio, si el reproductor normal EMPIEZA a sonar estando acá (una fila de la cola, la tecla multimedia), lo
//    pausa FrenoDj (Layout.jsx) y acá sale `frenado`: «El Modo DJ está abierto: el reproductor normal no suena aquí.»,
//    nota neutra (no ámbar) a la derecha del título, sin mover nada de la página. Layout lo borra al salir de /dj, y
//    también cierra la cola al entrar (f1).
//  · El tiempo de cada deck se pinta con requestAnimationFrame leyendo el reloj del AudioContext
//    (deck.posicion()), escribiendo directo en el DOM: React no se entera de cada frame.

export const TECLAS_TAPADAS = new Set(['Space', 'ArrowLeft', 'ArrowRight', 'KeyM', 'KeyF']);
const CAMPOS = 'input, textarea, select';
const TAPADAS_EN_RANGO = new Set(['KeyM', 'KeyF']);

export default function DjPage({ frenado = false, diag: diagDiferido }) {
  const { isPlaying, pause } = usePlayer();
  const { fase } = useRadio();
  const { token } = useAuth();
  const toast = useToast();
  const radioActiva = fase !== 'sin-radio';
  // ?diag=1 lo lee DjDiferido en el primer render de /dj, antes del replaceState de Layout que borra la query (p0: éste llega con el chunk, ya tarde).
  const [diag] = useState(() => diagDiferido ?? leerDiag());

  // Se lee por ref: el efecto de la pausa NO depende de isPlaying (si no, volvería a correr al pausar).
  const sonandoRef = useRef(isPlaying);
  sonandoRef.current = isPlaying;
  const sonabaRef = useRef(false);   // ¿sonaba algo cuando el Modo DJ lo pausó?
  const avisoRef  = useRef(null);    // temporizador del aviso al salir (ver alDesactivar)
  // pause y toast son estables (useCallback): por ref, el proveedor se crea UNA vez y nunca se recrea.
  const pauseRef = useRef(pause);
  pauseRef.current = pause;
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const tokenRef = useRef(token);
  tokenRef.current = token;

  // La pausa al entrar y el aviso al salir: ConsolaDjRev llama alActivar al montarse la consola (sin radio) y
  // alDesactivar al desmontarse (salir de /dj o empezar una radio), en el mismo momento que el efecto de antes.
  const proveedor = useMemo(() => crearProveedorSonoraRev({
    obtenerToken: () => tokenRef.current,
    listar: libraryTracks,
    suscribir: onLibraryChange,
    insignia: InsigniaSonoraRev,
    alActivar: () => {
      // En desarrollo, StrictMode desmonta y vuelve a montar los efectos una vez: el aviso de esa
      // limpieza simulada se cancela acá y no sale. En producción no hay remontaje.
      clearTimeout(avisoRef.current);
      if (sonandoRef.current) {
        sonabaRef.current = true;
        pauseRef.current();
      }
    },
    alDesactivar: () => {
      if (!sonabaRef.current) return;
      avisoRef.current = setTimeout(() => {
        sonabaRef.current = false;
        toastRef.current('Reanuda con play', { icon: '⏸' });
      }, 0);
    },
  }), []);

  // Con radio activa no se tapa nada: el reproductor normal es el que suena y sus atajos siguen vivos.
  useEffect(() => {
    if (radioActiva) return undefined;
    const onKey = (e) => {
      if (!TECLAS_TAPADAS.has(e.code)) return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const t = e.target;
      if (t?.tagName === 'INPUT' && t.type === 'range') {
        if (!TAPADAS_EN_RANGO.has(e.code)) return;
      } else if (t?.closest?.(CAMPOS) || t?.isContentEditable) {
        return;
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [radioActiva]);

  return (
    <div className="dj-page">
      <div className="section-header">
        <div className="lib-heading">
          <span className="lib-accent" aria-hidden="true"></span>
          <div className="lib-headtext">
            <h1 className="section-title">Modo DJ</h1>
          </div>
        </div>
        {frenado && <p className="dj-nota-normal" role="status" style={{ color: '#ddd6fe', fontSize: 14 }}>El Modo DJ está abierto: el reproductor normal no suena aquí.</p>}
      </div>

      {/* Sólo se ve por debajo de 900 px (main.css). */}
      <p className="dj-aviso dj-solo-escritorio" role="note">El Modo DJ es solo para escritorio</p>

      {radioActiva && <p className="dj-aviso dj-aviso-radio" role="status">Sal de la radio para usar el Modo DJ</p>}
      <ConsolaDjRev proveedor={proveedor} diag={diag} ocupado={radioActiva} />
    </div>
  );
}

// La insignia de cada pista de la consola: el chip de calidad de SonoraRev, con la fila original de /api/tracks.
function InsigniaSonoraRev({ pista }) {
  return <QualityChip track={pista.datos} />;
}

function leerDiag() {
  try { return new URLSearchParams(window.location.search).get('diag') === '1'; } catch { return false; }
}
