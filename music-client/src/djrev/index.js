// DJRev - API PUBLICA (DJ-V2 0c2). Lo que un anfitrion usa para montar la consola:
//   <ConsolaDjRev proveedor={...} diag={false} ocupado={false} />
//     - proveedor: el contrato de djrev/proveedor.js (validarProveedor dice que le falta).
//     - ocupado: con true NO se monta la consola (no se crea ningun AudioContext) ni se llama alActivar; el anfitrion
//       muestra su propio aviso. Al pasar a false se monta y se llama alActivar; al desmontarse, alDesactivar.
//     - diag: expone las puertas de diagnostico (window.__djMidi, window.__djCue).
// proveedor.js es puro (node lo importa sin React); este indice tambien trae el componente.
export { default as ConsolaDjRev } from './ConsolaDj.jsx';
export { validarProveedor, almacenSeguro, llamarGancho, crearAlmacen } from './proveedor.js';
