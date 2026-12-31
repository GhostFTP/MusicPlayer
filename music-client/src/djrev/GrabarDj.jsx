import { useEffect, useRef, useState } from 'react';
import { mmss } from './formato.js';
import { nombreGrabacion } from './motor/grabacion.js';

// MODO DJ - «Grabar la mezcla» (rebanada 7, 7e): un boton, el tiempo y el tamano. Al detener se descarga el WAV; el enlace queda para bajarlo
// otra vez hasta la proxima grabacion. Los numeros van sin React, dos veces por segundo. Grabando, cerrar o recargar la pagina
// pregunta; salir del Modo DJ (la consola se desmonta) baja lo grabado hasta ahi.
const tapar = (e) => { if (e.key === ' ' || (e.key === 'Enter' && e.repeat)) e.preventDefault(); };
export const textoGrabado = ({ segundos, bytes }) => `${mmss(segundos)} · ${Math.round(bytes / 1e6)} MB`;

function bajarSuelto(blob) {
  const a = document.createElement('a'), url = URL.createObjectURL(blob);
  a.href = url; a.download = nombreGrabacion(new Date()); a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export default function GrabarDj({ motor, onError }) {
  const [archivo, setArchivo] = useState(null);   // { url, nombre, texto }
  const [ocupado, setOcupado] = useState(false);
  const numeros = useRef(null), enlace = useRef(null), url = useRef(null), bajar = useRef(false), motorRef = useRef(motor), tocarRef = useRef(null);
  motorRef.current = motor;
  const va = !!motor?.grabacion().grabando;
  useEffect(() => {
    if (!va) return undefined;
    const pintar = () => {
      if (motor.grabacion().llena) { tocarRef.current?.(); return; }   // el tope de un WAV
      if (numeros.current) numeros.current.textContent = textoGrabado(motor.grabacion());
    };
    const avisar = (e) => { e.preventDefault(); e.returnValue = ''; };
    pintar();
    const id = setInterval(pintar, 500);
    window.addEventListener('beforeunload', avisar);
    return () => { clearInterval(id); window.removeEventListener('beforeunload', avisar); };
  }, [va, motor]);
  const soltar = () => { if (url.current) URL.revokeObjectURL(url.current); url.current = null; };
  useEffect(() => () => { const r = motorRef.current?.rescatarGrabacion(); if (r) bajarSuelto(r.blob); soltar(); }, []);
  useEffect(() => { if (archivo && bajar.current) { bajar.current = false; enlace.current?.click(); } }, [archivo]);
  const tocar = async () => {
    if (ocupado || !motor) return;
    setOcupado(true);
    if (!va) {
      motor.asegurarContexto();   // dentro del clic
      const si = await motor.grabar();
      setOcupado(false);
      if (si) { soltar(); setArchivo(null); } else onError('No se pudo empezar a grabar en este navegador.');
      return;
    }
    const r = await motor.dejarDeGrabar();
    setOcupado(false);
    if (!r) return;
    url.current = URL.createObjectURL(r.blob); bajar.current = true;
    setArchivo({ url: url.current, nombre: nombreGrabacion(new Date()), texto: textoGrabado({ segundos: r.segundos, bytes: r.blob.size }) });
  };
  tocarRef.current = tocar;
  return (
    <section className="dj-grabar" aria-label="Grabar la mezcla">
      <h3 className="dj-fx-titulo">Grabar la mezcla</h3>
      <p className="dj-grabar-datos">{va ? <span ref={numeros} /> : archivo ? <a ref={enlace} href={archivo.url} download={archivo.nombre}>Bajar otra vez ({archivo.texto})</a> : 'Se guarda en WAV'}</p>
      <button type="button" className="dj-btn dj-fx-btn dj-grabar-btn" data-va={va ? '1' : undefined} disabled={ocupado} onKeyDown={tapar} onKeyUp={tapar} onClick={tocar}>{va ? '● Detener' : 'Grabar'}</button>
    </section>
  );
}
