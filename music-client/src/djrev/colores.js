// MODO DJ · el color de cada deck (DJ-V2 rebanada 1, 3a-3c-1). PURO: no importa nada; sin DOM, sin almacén y sin reloj
// (lo prueba dj-unit con node). Lo usa ConsolaDj.jsx desde 3a-3c-2: el estado de colores, el almacén y el estilo inline.
//   · PALETA: los 12 colores que se pueden elegir (D28), todos con contraste suficiente como anillo del plato y como
//     letra del deck (dj-unit lo calcula con la fórmula WCAG). POR_DEFECTO: los de fábrica (D24).
//   · elegirColor: el color nuevo de un lado. Si el otro lado ya lo tiene, los dos se intercambian; 'predeterminado'
//     vuelve el lado a su color de fábrica con la misma regla (D30). Nunca muta su entrada.
//   · leerColores / serializarColores: lo que se recuerda entre recargas, bajo la clave lógica CLAVE_COLORES (el almacén
//     del proveedor decide el nombre real). Lo que no se puede leer es «nada guardado»: vuelven los de fábrica.
//   · fondoLetra: el fondo de la letra del deck, su color al 14 % (en JS: sin color-mix, que deja afuera navegadores
//     viejos).
//   · nombreMuestra (3a-3c-3): el nombre accesible y el title de una muestra del menu de colores (o de
//     «Predeterminado»): avisa cuando el color lo usa el otro deck y elegirlo los intercambia.
// El color viaja como estilo inline desde JS (D26): una variable CSS en dj.css rompería la guarda frontera-djrev.

export const PALETA = Object.freeze([
  Object.freeze({ hex: '#ff6347', nombre: 'Rojo tomate' }),
  Object.freeze({ hex: '#fb923c', nombre: 'Naranja' }),
  Object.freeze({ hex: '#d4a373', nombre: 'Arena' }),
  Object.freeze({ hex: '#a3e635', nombre: 'Lima' }),
  Object.freeze({ hex: '#22c55e', nombre: 'Verde' }),
  Object.freeze({ hex: '#2dd4bf', nombre: 'Turquesa' }),
  Object.freeze({ hex: '#38bdf8', nombre: 'Celeste' }),
  Object.freeze({ hex: '#60a5fa', nombre: 'Azul' }),
  Object.freeze({ hex: '#e879f9', nombre: 'Fucsia' }),
  Object.freeze({ hex: '#f472b6', nombre: 'Rosa' }),
  Object.freeze({ hex: '#f9a8d4', nombre: 'Rosa claro' }),
  Object.freeze({ hex: '#94a3b8', nombre: 'Pizarra' }),
]);

export const POR_DEFECTO = Object.freeze({ A: '#22c55e', B: '#60a5fa' });
export const CLAVE_COLORES = 'colores';
export const PREDETERMINADO = 'predeterminado';
export const VERSION_COLORES = 1;

const OTRO = Object.freeze({ A: 'B', B: 'A' });
const HEX_PALETA = new Set(PALETA.map((c) => c.hex));

// El hex normalizado (minúsculas) si es de PALETA; si no, null.
const dePaleta = (v) => {
  if (typeof v !== 'string') return null;
  const h = v.toLowerCase();
  return HEX_PALETA.has(h) ? h : null;
};

// actual: { A, B }. lado: 'A' | 'B'. valor: un hex de PALETA o PREDETERMINADO. Devuelve un { A, B } NUEVO, o el MISMO
// `actual` si el lado o el valor no valen o si el lado ya tiene ese color.
export function elegirColor(actual, lado, valor) {
  if (!actual || typeof actual !== 'object' || (lado !== 'A' && lado !== 'B')) return actual;
  const nuevo = valor === PREDETERMINADO ? POR_DEFECTO[lado] : dePaleta(valor);
  if (!nuevo || nuevo === actual[lado]) return actual;
  const otro = OTRO[lado];
  if (actual[otro] === nuevo) return { ...actual, [lado]: nuevo, [otro]: actual[lado] };   // intercambio
  return { ...actual, [lado]: nuevo };
}

// texto: lo guardado (string o null). Devuelve SIEMPRE un { A, B } válido y nuevo. Nunca lanza.
export function leerColores(texto) {
  const fabrica = () => ({ A: POR_DEFECTO.A, B: POR_DEFECTO.B });
  if (typeof texto !== 'string' || texto === '') return fabrica();
  let o;
  try { o = JSON.parse(texto); } catch { return fabrica(); }
  if (!o || typeof o !== 'object' || Array.isArray(o) || o.v !== VERSION_COLORES) return fabrica();
  const A = dePaleta(o.A) ?? POR_DEFECTO.A;
  const B = dePaleta(o.B) ?? POR_DEFECTO.B;
  return A === B ? fabrica() : { A, B };
}

// Las llaves en este orden exacto: v, A, B.
export function serializarColores(c) {
  return JSON.stringify({ v: VERSION_COLORES, A: c?.A, B: c?.B });
}

// colores: { A, B }. lado: 'A' | 'B'. valor: un hex de PALETA o PREDETERMINADO. El nombre de la muestra (el de PALETA,
// o 'Predeterminado'); si elegirla en `lado` intercambiaria con el otro deck, «<nombre>, lo usa el deck <otro>: se
// intercambian». Un lado o un valor que no valen → ''.
export function nombreMuestra(colores, lado, valor) {
  if (!colores || typeof colores !== 'object' || (lado !== 'A' && lado !== 'B')) return '';
  const hex = valor === PREDETERMINADO ? POR_DEFECTO[lado] : dePaleta(valor);
  if (!hex) return '';
  const nombre = valor === PREDETERMINADO ? 'Predeterminado' : PALETA.find((c) => c.hex === hex).nombre;
  const otro = OTRO[lado];
  return hex !== colores[lado] && colores[otro] === hex ? `${nombre}, lo usa el deck ${otro}: se intercambian` : nombre;
}

// '#rrggbb' → 'rgba(r, g, b, .14)'. Un hex que no sea de 7 caracteres válidos → ''.
export function fondoLetra(hex) {
  if (typeof hex !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(hex)) return '';
  const n = (i) => parseInt(hex.slice(i, i + 2), 16);
  return `rgba(${n(1)}, ${n(3)}, ${n(5)}, .14)`;
}
