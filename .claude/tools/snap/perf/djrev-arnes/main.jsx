// DJRev / ARNES (DJ-V2 0c3): monta SOLO la API publica de DJRev (djrev/index.js) con un proveedor FALSO, sin nada de
// SonoraRev. Lo construye construir.mjs y lo sirve dj-func (caso ar*) desde un origen falso, sin abrir puertos.
import { createRoot } from 'react-dom/client';
import { ConsolaDjRev, validarProveedor } from '../../../../../music-client/src/djrev/index.js';
import { crearProveedorFalso } from './proveedorFalso.js';

const proveedor = crearProveedorFalso();
// Para dj-func: lo que el proveedor vio (bajadas, ganchos, almacen) y si el contrato lo acepta.
window.__arnes = { registro: proveedor.registro, valido: validarProveedor(proveedor) };
createRoot(document.getElementById('root')).render(<ConsolaDjRev proveedor={proveedor} diag={false} ocupado={false} />);
