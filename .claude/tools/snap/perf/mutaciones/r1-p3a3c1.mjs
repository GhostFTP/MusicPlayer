// Mutaciones de control del sub-sub-paso 3a-3c-1 de la rebanada 1 del Modo DJ web (djrev/colores.js: la paleta, los
// colores por defecto, elegirColor con intercambio, leer y serializar lo recordado y el fondo de la letra). Se corren con:
//   node mutar.mjs mutaciones/r1-p3a3c1.mjs
// colores.js todavia no lo importa nadie (no entra al grafo de Vite): no hace falta que Oscar cierre /dj.
// Corre solo dj-unit. SOLO DATOS LITERALES (sin logica), con el formato de mutar.mjs. Archivo en ASCII.
// C1 = elegirColor sin intercambio (pisa el color del otro lado y los dos quedan iguales).
// C2 = elegirColor (y leerColores) aceptan cualquier hex bien formado, aunque no sea de PALETA.
// C3 = 'predeterminado' usa siempre el color de fabrica de A.
// C4 = leerColores acepta A igual a B.
// C5 = serializarColores sin la v.
// C6 = fondoLetra con otro alfa (.2 en vez de .14).
// C7 = elegirColor muta su entrada.
// C8 = un color de la paleta que no pasa el contraste (#ff6347 -> #ef4444: como letra queda en 4.01:1).
// C9 = leerColores lanza con un JSON roto (sin el try).
export const suites = ['dj-unit'];
const ARCHIVO = 'music-client/src/djrev/colores.js';
export const mutaciones = [
  {
    id: 'C1',
    que: 'elegirColor sin intercambio',
    cambios: [{
      archivo: ARCHIVO,
      ancla: 'if (actual[otro] === nuevo) return { ...actual, [lado]: nuevo, [otro]: actual[lado] };',
      reemplazo: 'if (actual[otro] === nuevo) return { ...actual, [lado]: nuevo };',
    }],
  },
  {
    id: 'C2',
    que: 'acepta un hex fuera de PALETA',
    cambios: [{
      archivo: ARCHIVO,
      ancla: 'return HEX_PALETA.has(h) ? h : null;',
      reemplazo: 'return /^#[0-9a-f]{6}$/.test(h) ? h : null;',
    }],
  },
  {
    id: 'C3',
    que: "'predeterminado' usa siempre el de A",
    cambios: [{
      archivo: ARCHIVO,
      ancla: 'const nuevo = valor === PREDETERMINADO ? POR_DEFECTO[lado] : dePaleta(valor);',
      reemplazo: 'const nuevo = valor === PREDETERMINADO ? POR_DEFECTO.A : dePaleta(valor);',
    }],
  },
  {
    id: 'C4',
    que: 'leerColores acepta A igual a B',
    cambios: [{
      archivo: ARCHIVO,
      ancla: 'return A === B ? fabrica() : { A, B };',
      reemplazo: 'return { A, B };',
    }],
  },
  {
    id: 'C5',
    que: 'serializarColores sin la v',
    cambios: [{
      archivo: ARCHIVO,
      ancla: 'return JSON.stringify({ v: VERSION_COLORES, A: c?.A, B: c?.B });',
      reemplazo: 'return JSON.stringify({ A: c?.A, B: c?.B });',
    }],
  },
  {
    id: 'C6',
    que: 'fondoLetra con otro alfa',
    cambios: [{
      archivo: ARCHIVO,
      ancla: 'return `rgba(${n(1)}, ${n(3)}, ${n(5)}, .14)`;',
      reemplazo: 'return `rgba(${n(1)}, ${n(3)}, ${n(5)}, .2)`;',
    }],
  },
  {
    id: 'C7',
    que: 'elegirColor muta su entrada',
    cambios: [{
      archivo: ARCHIVO,
      ancla: '  return { ...actual, [lado]: nuevo };\n}',
      reemplazo: '  actual[lado] = nuevo; return { ...actual };\n}',
    }],
  },
  {
    id: 'C8',
    que: 'un color de la paleta que falla el contraste',
    cambios: [{
      archivo: ARCHIVO,
      ancla: "Object.freeze({ hex: '#ff6347', nombre: 'Rojo tomate' }),",
      reemplazo: "Object.freeze({ hex: '#ef4444', nombre: 'Rojo tomate' }),",
    }],
  },
  {
    id: 'C9',
    que: 'leerColores lanza con JSON roto',
    cambios: [{
      archivo: ARCHIVO,
      ancla: 'try { o = JSON.parse(texto); } catch { return fabrica(); }',
      reemplazo: 'o = JSON.parse(texto);',
    }],
  },
];
