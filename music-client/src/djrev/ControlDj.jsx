// MODO DJ · un control deslizante con su nombre, su valor y (opcional) los extremos. Salió TAL CUAL de
// DjPage.jsx (era ControlMezcla, sub-paso c) en el sub-paso e3b, para que el panel «Audífonos» (CueDj.jsx) use
// el mismo: la Mezcla lo usa sin ninguna de las props nuevas y su DOM no cambia.
//  · El <input> es CONTROLADO (value = valor): el setter y el render van en el mismo evento.
//  · Doble clic: onCambio(porDefecto); con `onPorDefecto`, ésa en su lugar (el desfase la aplica al instante).
//  · Props nuevas (e3b, opcionales): `base` (la clase del contenedor; por defecto 'dj-control'), `paso` (el
//    step; por defecto '0.01') y `entrada` (props extra del <input>, p. ej. onPointerDown).

// num (dos decimales, coma decimal, signo menos tipográfico) vive en formato.js desde 1a T4a; se sigue exportando
// desde acá para que CueDj y ConsolaDj lo importen igual que antes.
//  · DJ-TREN-2: `color` (el del nombre) y `coloresExtremos` (uno por extremo), opcionales: el color del deck, inline (D26).
//  · DJ-TREN-3: `extra` = lo que va pegado al <input> (el medidor de su canal); sin él, el DOM es el de siempre.
export { num } from './formato.js';

export default function ControlDj({ clase, etiqueta, min, max, valor, porDefecto, texto, extremos, extra, onCambio, onPorDefecto, base = 'dj-control', paso = '0.01', entrada, color, coloresExtremos }) {
  const rango = (
    <input
      type="range" className="dj-control-rango" min={min} max={max} step={paso} value={valor}
      aria-label={etiqueta} aria-valuetext={texto} title="Doble clic: valor por defecto"
      onChange={(e) => onCambio(Number(e.target.value))}
      onDoubleClick={() => (onPorDefecto ? onPorDefecto() : onCambio(porDefecto))}
      {...entrada}
    />
  );
  return (
    <div className={`${base} ${clase}`}>
      <div className="dj-control-cabeza">
        <span className="dj-control-nombre" style={color ? { color } : undefined}>{etiqueta}</span>
        <output className="dj-control-valor" data-valor={valor}>{texto}</output>
      </div>
      {extra ? <div className="dj-control-fila">{rango}{extra}</div> : rango}
      {extremos && (
        <div className="dj-control-extremos" aria-hidden="true">{extremos.map((x, i) => <span key={x} style={coloresExtremos ? { color: coloresExtremos[i] } : undefined}>{x}</span>)}</div>
      )}
    </div>
  );
}
