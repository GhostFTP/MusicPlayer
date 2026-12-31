// MODO DJ · cargar un AudioWorklet cuyo codigo viaja como texto, en una URL de Blob: va en el mismo trozo diferido y no hace falta otro
// archivo. Una vez por contexto y por nombre; si falla, se puede volver a intentar.
const listos = new WeakMap();   // contexto → Map(nombre → promesa)
export function cargarModulo(ctx, nombre, texto) {
  if (!listos.has(ctx)) listos.set(ctx, new Map());
  const m = listos.get(ctx);
  if (!m.has(nombre)) {
    const url = URL.createObjectURL(new Blob([texto], { type: 'text/javascript' }));
    const p = ctx.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url));
    p.catch(() => m.delete(nombre));
    m.set(nombre, p);
  }
  return m.get(nombre);
}
