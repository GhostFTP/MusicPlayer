// Mutaciones de control del sub-paso 0c2 (frontera DJRev: el proveedor de SonoraRev, el almacen con la traduccion de
// claves, los ganchos alActivar/alDesactivar y la prop ocupado). Se corren con:
//   node mutar.mjs mutaciones/c2.mjs --suites dj-unit,dj-func
// SOLO DATOS LITERALES (sin logica), con el formato de mutar.mjs: cada `ancla` tiene que aparecer EXACTAMENTE una vez en
// su archivo. Archivo en ASCII: los acentos de las anclas van como escapes \u.
export const suites = ['dj-unit', 'dj-func'];
export const mutaciones = [
  {
    id: 'C1',
    que: 'la traduccion de la clave guardada cue -> djCue mal escrita (djcue): se perderia la salida de audifonos guardada',
    cambios: [{ archivo: 'music-client/src/dj/proveedorSonoraRev.js', ancla: "Object.freeze({ cue: 'djCue' })", reemplazo: "Object.freeze({ cue: 'djcue' })" }],
  },
  {
    id: 'C2',
    que: 'ocupado (radio activa) que igual monta la consola',
    cambios: [{ archivo: 'music-client/src/djrev/ConsolaDj.jsx', ancla: '  if (ocupado) return null;\n', reemplazo: '' }],
  },
  {
    id: 'C3',
    que: 'alDesactivar que no se llama al desmontar la consola',
    cambios: [{ archivo: 'music-client/src/djrev/ConsolaDj.jsx', ancla: "    return () => llamarGancho(anfitrionRef.current, 'alDesactivar');\n", reemplazo: '    return () => {};\n' }],
  },
  {
    id: 'C4',
    que: 'almacenSeguro sin try/catch en leer: un almacen que lanza rompe la consola',
    cambios: [{
      archivo: 'music-client/src/djrev/proveedor.js',
      ancla: "    leer(clave) {\n      try {\n        const v = almacen.leer(clave);\n        return typeof v === 'string' ? v : null;\n      } catch { return null; }\n    },\n",
      reemplazo: "    leer(clave) { const v = almacen.leer(clave); return typeof v === 'string' ? v : null; },\n",
    }],
  },
  {
    id: 'C4b',
    que: 'INFORMATIVA: la consola usa el almacen del proveedor sin envolverlo con almacenSeguro (el de SonoraRev ya no lanza: se espera que SOBREVIVA)',
    cambios: [{ archivo: 'music-client/src/djrev/ConsolaDj.jsx', ancla: 'useMemo(() => almacenSeguro(proveedor.almacen), [proveedor.almacen])', reemplazo: 'useMemo(() => proveedor.almacen, [proveedor.almacen])' }],
  },
  {
    id: 'C5',
    que: 'un 401 (sesion vencida) mapeado al aviso generico de HTTP',
    cambios: [{
      archivo: 'music-client/src/dj/proveedorSonoraRev.js',
      ancla: "if (status === 401) return fallo('sesion', ",
      reemplazo: "if (status === 401) return fallo('http', 'El servidor respondi\u00f3 401 al pedir el audio.', 401); if (status === -1) return fallo('sesion', ",
    }],
  },
  {
    id: 'C6',
    que: 'validarProveedor acepta un almacen sin borrar',
    cambios: [{ archivo: 'music-client/src/djrev/proveedor.js', ancla: "for (const k of ['leer', 'escribir', 'borrar'])", reemplazo: "for (const k of ['leer', 'escribir'])" }],
  },
];
