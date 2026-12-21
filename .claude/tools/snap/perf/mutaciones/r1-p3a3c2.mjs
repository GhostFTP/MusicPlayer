// Mutaciones de control del sub-sub-paso 3a-3c-2 de la rebanada 1 del Modo DJ web (el estado de colores en ConsolaDj, el
// almacen y el estilo inline del anillo y la letra; la puerta window.__djColores con ?diag=1). Se corren con:
//   node mutar.mjs mutaciones/r1-p3a3c2.mjs
// ConsolaDj.jsx y colores.js SI los sirve Vite (van en el chunk DjPage): avisar a Oscar antes de correrlas para que cierre /dj.
// Corre solo dj-func. SOLO DATOS LITERALES (sin logica), con el formato de mutar.mjs. Archivo en ASCII.
// P1  = el anillo ignora el estado (sin style: queda sin color).
// P2  = la letra ignora el estado (sin style: vuelve al acento del anfitrion).
// P3  = elegir no escribe en el almacen.
// P4  = el inicializador ignora lo guardado (siempre de fabrica).
// P5  = la clave guardada tiene otro nombre ('color' en vez de 'colores').
// P6  = el inicializador usa JSON.parse sin proteccion (un valor roto tira la pagina).
// P7  = el estado cambia sin intercambio (aunque colores.js lo haga bien): solo se copia el lado elegido.
// P8  = cableado cruzado: los dos decks reciben el color de A (elegir en A cambia tambien el anillo de B).
// P9  = el style del anillo pisa stroke-dashoffset (el anillo deja de avanzar aunque el atributo cambie).
// P10 = la puerta __djColores existe sin ?diag=1.
export const suites = ['dj-func'];
const CONSOLA = 'music-client/src/djrev/ConsolaDj.jsx';
export const mutaciones = [
  {
    id: 'P1',
    que: 'el anillo ignora el estado',
    cambios: [{ archivo: CONSOLA, ancla: 'ref={refAnillo} style={{ stroke: color }}', reemplazo: 'ref={refAnillo}' }],
  },
  {
    id: 'P2',
    que: 'la letra ignora el estado',
    cambios: [{
      archivo: CONSOLA,
      ancla: '<span className="dj-deck-lado" aria-hidden="true" style={{ color, background: fondoLetra(color) }}>',
      reemplazo: '<span className="dj-deck-lado" aria-hidden="true">',
    }],
  },
  {
    id: 'P3',
    que: 'elegir no escribe en el almacen',
    cambios: [{ archivo: CONSOLA, ancla: '    almacen.escribir(CLAVE_COLORES, serializarColores(nuevo));\n', reemplazo: '' }],
  },
  {
    id: 'P4',
    que: 'el inicializador ignora lo guardado',
    cambios: [{
      archivo: CONSOLA,
      ancla: 'useState(() => leerColores(almacen.leer(CLAVE_COLORES)))',
      reemplazo: 'useState(() => leerColores(null))',
    }],
  },
  {
    id: 'P5',
    que: 'la clave guardada tiene otro nombre',
    cambios: [{ archivo: 'music-client/src/djrev/colores.js', ancla: "export const CLAVE_COLORES = 'colores';", reemplazo: "export const CLAVE_COLORES = 'color';" }],
  },
  {
    id: 'P6',
    que: 'el inicializador usa JSON.parse sin proteccion',
    cambios: [{
      archivo: CONSOLA,
      ancla: 'useState(() => leerColores(almacen.leer(CLAVE_COLORES)))',
      reemplazo: 'useState(() => { const t = almacen.leer(CLAVE_COLORES); return t ? JSON.parse(t) : leerColores(null); })',
    }],
  },
  {
    id: 'P7',
    que: 'el estado cambia sin intercambio',
    cambios: [{
      archivo: CONSOLA,
      ancla: '    const nuevo = elegirColor(antes, lado, valor);\n',
      reemplazo: '    const elegido = elegirColor(antes, lado, valor);\n    const nuevo = elegido === antes ? antes : { ...antes, [lado]: elegido[lado] };\n',
    }],
  },
  {
    id: 'P8',
    que: 'cableado cruzado: los dos decks con el color de A',
    cambios: [{ archivo: CONSOLA, ancla: 'color={colores[lado]}', reemplazo: 'color={colores.A}' }],
  },
  {
    id: 'P9',
    que: 'el style del anillo pisa stroke-dashoffset',
    cambios: [{
      archivo: CONSOLA,
      ancla: 'ref={refAnillo} style={{ stroke: color }}',
      reemplazo: 'ref={refAnillo} style={{ stroke: color, strokeDashoffset: PLATO_CIRC.toFixed(2) }}',
    }],
  },
  {
    id: 'P10',
    que: 'la puerta __djColores existe sin ?diag=1',
    cambios: [{ archivo: CONSOLA, ancla: 'const expuestoColores = diag ? {', reemplazo: 'const expuestoColores = true ? {' }],
  },
];
