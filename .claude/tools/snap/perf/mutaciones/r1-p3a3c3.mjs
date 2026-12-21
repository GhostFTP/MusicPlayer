// Mutaciones de control del sub-sub-paso 3a-3c-3 de la rebanada 1 del Modo DJ web (la letra del deck como boton del menu
// de colores, el menu SelectorColor, su teclado y su ARIA; D32 y D33). Se corren con:
//   node mutar.mjs mutaciones/r1-p3a3c3.mjs
// ConsolaDj.jsx y dj.css SI los sirve Vite (van en el chunk DjPage): avisar a Oscar antes de correrlas para que cierre /dj.
// Corre solo dj-func. SOLO DATOS LITERALES (sin logica), con el formato de mutar.mjs. Archivo en ASCII.
// Q1  = la letra no tapa el Espacio (sin onKeyDown/onKeyUp propios: el keyup de Espacio la activaria).
// Q2  = las muestras no tapan el Espacio.
// Q3  = Escape cierra sin devolver el foco a la letra.
// Q4  = sin el pointerdown de fuera (clic afuera no cierra).
// Q5  = aria-expanded fijo en "false".
// Q6  = aria-pressed="true" en todas las muestras.
// Q7  = las muestras sin aria-label ni title (sin nombre accesible).
// Q8  = elegir no cierra el menu.
// Q9  = dos menus abiertos a la vez (abrir B deja abierto el de A).
// Q10 = la letra vuelve a ser aria-hidden.
// Q11 = Tab fuera del menu no lo cierra.
// Q12 = el menu sin z-index (el plato lo tapa).
// Q13 = la letra conserva aria-haspopup="true" (anunciaria un menu que no es).
// Q14 = aria-controls apunta a un id que no existe.
export const suites = ['dj-func'];
const CONSOLA = 'music-client/src/djrev/ConsolaDj.jsx';
const CSS = 'music-client/src/djrev/dj.css';
export const mutaciones = [
  {
    id: 'Q1',
    que: 'la letra no tapa el Espacio',
    cambios: [{
      archivo: CONSOLA,
      ancla: 'onPointerCancel={() => { punteroEnLetra.current = false; }}\n          onKeyDown={tapaEspacio} onKeyUp={tapaEspacio}\n',
      reemplazo: 'onPointerCancel={() => { punteroEnLetra.current = false; }}\n',
    }],
  },
  {
    id: 'Q2',
    que: 'las muestras no tapan el Espacio',
    cambios: [{
      archivo: CONSOLA,
      ancla: 'onKeyDown={tapaEspacio} onKeyUp={tapaEspacio} onClick={() => elegir(c.hex)}',
      reemplazo: 'onClick={() => elegir(c.hex)}',
    }],
  },
  {
    id: 'Q3',
    que: 'Escape cierra sin devolver el foco',
    cambios: [{
      archivo: CONSOLA,
      ancla: 'e.preventDefault(); e.stopPropagation();\n        onCerrar(true);',
      reemplazo: 'e.preventDefault(); e.stopPropagation();\n        onCerrar(false);',
    }],
  },
  {
    id: 'Q4',
    que: 'sin el pointerdown de fuera',
    cambios: [{ archivo: CONSOLA, ancla: "    document.addEventListener('pointerdown', fuera, true);\n", reemplazo: '' }],
  },
  {
    id: 'Q5',
    que: 'aria-expanded fijo en false',
    cambios: [{ archivo: CONSOLA, ancla: "aria-expanded={menuAbierto ? 'true' : 'false'}", reemplazo: 'aria-expanded="false"' }],
  },
  {
    id: 'Q6',
    que: 'aria-pressed true en todas las muestras',
    cambios: [{ archivo: CONSOLA, ancla: "aria-pressed={elegida ? 'true' : 'false'}", reemplazo: 'aria-pressed="true"' }],
  },
  {
    id: 'Q7',
    que: 'muestras sin aria-label ni title',
    cambios: [{ archivo: CONSOLA, ancla: 'aria-label={texto} title={texto} ', reemplazo: '' }],
  },
  {
    id: 'Q8',
    que: 'elegir no cierra el menu',
    cambios: [{
      archivo: CONSOLA,
      ancla: 'const elegir = (valor) => { onElegir(lado, valor); onCerrar(true); };',
      reemplazo: 'const elegir = (valor) => { onElegir(lado, valor); };',
    }],
  },
  {
    id: 'Q9',
    que: 'dos menus abiertos a la vez',
    cambios: [{
      archivo: CONSOLA,
      ancla: 'menuAbierto={menuColor === lado}',
      reemplazo: "menuAbierto={menuColor === lado || (menuColor !== null && lado === 'A')}",
    }],
  },
  {
    id: 'Q10',
    que: 'la letra vuelve a ser aria-hidden',
    cambios: [{
      archivo: CONSOLA,
      ancla: 'className="dj-deck-lado" style={{ color, background: fondoLetra(color) }}',
      reemplazo: 'className="dj-deck-lado" aria-hidden="true" style={{ color, background: fondoLetra(color) }}',
    }],
  },
  {
    id: 'Q11',
    que: 'Tab fuera no cierra el menu',
    cambios: [{
      archivo: CONSOLA,
      ancla: 'punteroEnLetra.current) return;   // el clic en la letra lo cierra ella\n        onCerrar(false);\n',
      reemplazo: 'punteroEnLetra.current) return;   // el clic en la letra lo cierra ella\n',
    }],
  },
  {
    id: 'Q12',
    que: 'el menu sin z-index',
    cambios: [{ archivo: CSS, ancla: 'left: 0; z-index: 2;', reemplazo: 'left: 0;' }],
  },
  {
    id: 'Q13',
    que: 'la letra conserva aria-haspopup true',
    cambios: [{
      archivo: CONSOLA,
      ancla: 'aria-label={`Color del deck ${lado}`} aria-expanded=',
      reemplazo: 'aria-label={`Color del deck ${lado}`} aria-haspopup="true" aria-expanded=',
    }],
  },
  {
    id: 'Q14',
    que: 'aria-controls apunta a un id que no existe',
    cambios: [{
      archivo: CONSOLA,
      ancla: 'aria-controls={menuAbierto ? `dj-colores-${lado}` : undefined}',
      reemplazo: 'aria-controls={menuAbierto ? `dj-colores-x${lado}` : undefined}',
    }],
  },
];
