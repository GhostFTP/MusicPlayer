// DJRev - API PUBLICA (DJ-V2 0c2). Lo que un anfitrion usa para montar la consola:
//   <ConsolaDjRev proveedor={...} diag={false} ocupado={false} />
//     - proveedor: el contrato de djrev/proveedor.js (validarProveedor dice que le falta).
//     - ocupado: con true NO se monta la consola (no se crea ningun AudioContext) ni se llama alActivar; el anfitrion
//       muestra su propio aviso. Al pasar a false se monta y se llama alActivar; al desmontarse, alDesactivar.
//     - diag: expone las puertas de diagnostico (window.__djMidi, window.__djCue).
// proveedor.js es puro (node lo importa sin React); este indice tambien trae el componente.
export { default as ConsolaDjRev } from './ConsolaDj.jsx';
export { validarProveedor, almacenSeguro, llamarGancho, crearAlmacen } from './proveedor.js';

// DJ-V2 0a C4: LA hoja de DJRev (djrev/dj.css). Viaja como TEXTO dentro de este chunk (?inline: sin <link> ni peticion
// propia) y se inyecta al evaluar este modulo, que es antes de que React monte la consola (sin parpadeo), como
// <style data-djrev> al final del <head>: despues del CSS del anfitrion. Una sola etiqueta: si el modulo se evalua otra
// vez (HMR, o un segundo import), se reusa la que hay y solo se actualiza su texto si cambio.
import hojaDj from './dj.css?inline';

if (typeof document !== 'undefined') {
  let estilo = document.head.querySelector('style[data-djrev]');
  if (!estilo) {
    estilo = document.createElement('style');
    estilo.setAttribute('data-djrev', '');
    document.head.appendChild(estilo);
  }
  if (estilo.textContent !== hojaDj) estilo.textContent = hojaDj;
}
