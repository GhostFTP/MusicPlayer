// DJRev / CONTRATO DEL PROVEEDOR (DJ-V2 0c2). Puro: sin React y sin nada del navegador al importar (lo importa dj-unit
// con node). DJRev es el producto; quien lo monta (SonoraRev hoy, otro anfitrion manana) le da un PROVEEDOR con todo
// lo que la consola necesita de afuera, y djrev/ no importa nada mas de su anfitrion.
//
//   proveedor = {
//     nombre: string,                                    quien es (para mensajes; no vacio)
//     biblioteca: {
//       listar(): Promise<PistaDj[]>,                    la lista entera (la consola filtra en el cliente)
//       suscribir?(alCambiar): () => void,               aviso de que la lista cambio; devuelve como dejar de escuchar
//     },
//     bajar(pista, { signal, onProgreso }) -> Promise<{ ok: true, bytes: ArrayBuffer } | { ok: false, error }>,
//                                                        el archivo de audio ENTERO (error = { tipo, mensaje, status? },
//                                                        con mensaje listo para mostrar; onProgreso({ recibidos, total }))
//     almacen: { leer(clave) -> string|null, escribir(clave, valor) -> bool, borrar(clave) -> bool },
//                                                        lo que la consola recuerda (claves logicas de DJRev: 'cue', ...;
//                                                        el proveedor decide donde y con que nombre real lo guarda)
//     anfitrion?: {
//       alActivar?(), alDesactivar?(),                   la consola se monto / se desmonto (p. ej. pausar lo que sonaba)
//       insignia?: Componente({ pista }),                algo que pintar junto a cada pista (el chip de calidad)
//       portada?(pista) -> string|null,                  URL de la caratula (reservado: la consola aun no la usa)
//     },
//   }
//   PistaDj = { id, titulo, artista, album, duracionSeg, tasaHz, clave, datos }
//     clave = identidad estable de la pista para lo que se recuerde de ella; datos = la fila original del anfitrion
//     (la consola no la mira: es para la insignia).
//
// La consola NO confia en el proveedor: el almacen se envuelve con almacenSeguro (un almacen que lanza no rompe nada) y
// los ganchos del anfitrion con llamarGancho.
export { crearAlmacen } from './motor/cue.js';

const esFn = (f) => typeof f === 'function';

// -> { ok: true } / { ok: false, faltan: ['bajar', 'almacen.borrar', ...] }. Nunca lanza.
export function validarProveedor(p) {
  if (!p || typeof p !== 'object') return { ok: false, faltan: ['proveedor'] };
  const faltan = [];
  if (typeof p.nombre !== 'string' || !p.nombre.trim()) faltan.push('nombre');
  const b = p.biblioteca;
  if (!b || typeof b !== 'object' || !esFn(b.listar)) faltan.push('biblioteca.listar');
  if (b && typeof b === 'object' && b.suscribir !== undefined && !esFn(b.suscribir)) faltan.push('biblioteca.suscribir');
  if (!esFn(p.bajar)) faltan.push('bajar');
  for (const k of ['leer', 'escribir', 'borrar']) if (!p.almacen || typeof p.almacen !== 'object' || !esFn(p.almacen[k])) faltan.push(`almacen.${k}`);
  if (p.anfitrion !== undefined) {
    if (!p.anfitrion || typeof p.anfitrion !== 'object') faltan.push('anfitrion');
    else for (const k of ['alActivar', 'alDesactivar', 'insignia', 'portada']) if (p.anfitrion[k] !== undefined && !esFn(p.anfitrion[k])) faltan.push(`anfitrion.${k}`);
  }
  return faltan.length ? { ok: false, faltan } : { ok: true };
}

// El almacen del proveedor, sin riesgos: leer -> string|null, escribir/borrar -> true|false. NUNCA lanza (ni si el
// almacen lanza, ni si devuelve otra cosa, ni si falta).
export function almacenSeguro(almacen) {
  return {
    leer(clave) {
      try {
        const v = almacen.leer(clave);
        return typeof v === 'string' ? v : null;
      } catch { return null; }
    },
    escribir(clave, valor) {
      try { return almacen.escribir(clave, valor) === true; } catch { return false; }
    },
    borrar(clave) {
      try { return almacen.borrar(clave) === true; } catch { return false; }
    },
  };
}

// Llama un gancho del anfitrion si existe; si lanza, la consola sigue.
export function llamarGancho(anfitrion, nombre) {
  try {
    const f = anfitrion?.[nombre];
    if (esFn(f)) f();
  } catch { /* el anfitrion no rompe la consola */ }
}
