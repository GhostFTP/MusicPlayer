// Mutaciones de control del sub-paso 0c3 (frontera de DJRev: la guarda de dj-unit y el arnes de dj-func). Se corren con:
//   node mutar.mjs mutaciones/c3.mjs --suites dj-unit,dj-func
// SOLO DATOS LITERALES (sin logica), con el formato de mutar.mjs: cada `ancla` tiene que aparecer EXACTAMENTE una vez en
// su archivo. Archivo en ASCII.
export const suites = ['dj-unit', 'dj-func'];
export const mutaciones = [
  {
    id: 'F1',
    que: 'BibliotecaDj importa el useListFilter de SonoraRev (../utils/) en vez de su copia de djrev/util/',
    cambios: [{ archivo: 'music-client/src/djrev/BibliotecaDj.jsx', ancla: "import { useListFilter } from './util/useListFilter.js';", reemplazo: "import { useListFilter } from '../utils/useListFilter.js';" }],
  },
  {
    id: 'F2',
    que: "carga.js baja por su cuenta con fetch('/stream/' + id) en vez de proveedor.bajar",
    cambios: [{
      archivo: 'music-client/src/djrev/motor/carga.js',
      ancla: '    r = await bajar(pista, { signal, onProgreso });',
      reemplazo: "    r = await fetch('/stream/' + pista.id, { signal }).then(async (x) => ({ ok: true, bytes: await x.arrayBuffer() }));",
    }],
  },
  {
    id: 'F3',
    que: 'ConsolaDj importa AuthContext de SonoraRev',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: "import { validarProveedor, almacenSeguro, llamarGancho } from './proveedor.js';\n",
      reemplazo: "import { validarProveedor, almacenSeguro, llamarGancho } from './proveedor.js';\nimport { useAuth } from '../context/AuthContext.jsx';\nexport const _auth = useAuth;\n",
    }],
  },
  {
    id: 'F4',
    que: 'un import() con template literal en ConsolaDj: la guarda no lo puede clasificar y tiene que fallar CERRADA',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: "const LADOS = ['A', 'B'];\n",
      reemplazo: "const LADOS = ['A', 'B'];\nexport const cargarModulo = (n) => import(`./motor/${n}.js`);\n",
    }],
  },
  {
    id: 'F5',
    que: 'DjPage importa djrev/motor/motor.js directo, saltandose el indice',
    cambios: [{
      archivo: 'music-client/src/dj/DjPage.jsx',
      ancla: "import { ConsolaDjRev } from '../djrev/index.js';\n",
      reemplazo: "import { ConsolaDjRev } from '../djrev/index.js';\nimport { TASA_DJ } from '../djrev/motor/motor.js';\nexport const _tasa = TASA_DJ;\n",
    }],
  },
  {
    id: 'F6',
    que: 'la consola ignora proveedor.bajar y busca la pista por su cuenta (fetch a una ruta propia por id)',
    cambios: [{
      archivo: 'music-client/src/djrev/ConsolaDj.jsx',
      ancla: '      contexto, bajar: (p, o) => proveedorRef.current.bajar(p, o), signal: ctrl.signal,\n',
      reemplazo: '      contexto, bajar: async (p, o) => { const x = await fetch(`../pistas/${p.id}`, { signal: o.signal }); return { ok: true, bytes: await x.arrayBuffer() }; }, signal: ctrl.signal,\n',
    }],
  },
];
