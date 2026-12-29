// DJRev / ARNES (DJ-V2 0c3): monta SOLO la API publica de DJRev (djrev/index.js) con un proveedor FALSO, sin nada de
// SonoraRev. Lo construye construir.mjs y lo sirve dj-func (caso ar*) desde un origen falso, sin abrir puertos.
import { createRoot } from 'react-dom/client';
import { ConsolaDjRev, validarProveedor } from '../../../../../music-client/src/djrev/index.js';
import { crearProveedorFalso } from './proveedorFalso.js';

const proveedor = crearProveedorFalso();
// Para dj-func: lo que el proveedor vio (bajadas, ganchos, almacen) y si el contrato lo acepta.
window.__arnes = { registro: proveedor.registro, valido: validarProveedor(proveedor) };
// 0a C6: dentro de un .dj-page, como la monta el anfitrion (la consola es un fragmento): ar4 mide el desborde contra el.
// Es solo el contenedor: sin el CSS del anfitrion ni ningun mapeo --dj-* (la hoja usa sus respaldos).
createRoot(document.getElementById('root')).render(<div className="dj-page"><ConsolaDjRev proveedor={proveedor} diag={false} ocupado={false} /></div>);
