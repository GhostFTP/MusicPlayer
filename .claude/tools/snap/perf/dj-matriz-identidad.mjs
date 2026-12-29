// dj-matriz-identidad.mjs - DJ-V2 0a C2: capturas DETERMINISTAS de /dj para la prueba de IDENTIDAD (dj-identico.mjs).
//
// Todo esto vive SOLO en el modo capturas de dj-matriz (DJ_MATRIZ_CAPTURAS=1, apagado por defecto). Sin esa variable
// dj-matriz no pasa flags, no toca el DOM y no vuelca nada: la corrida es la de siempre (739/739).
//
// 1. FLAGS_CAPTURA: flags de Chromium que dejan el raster determinista. Sin ellos, en dos corridas iguales el borde
//    suavizado de las esquinas redondeadas salia +-1 por canal en 6 de 110 capturas (0a C2, 2026-12-13): el repintado
//    parcial deja el pixel del borde dependiendo del orden de los repintados. dj-matriz se los pasa a preparar()
//    (tablet-util.mjs) solo en modo capturas; las demas suites llaman preparar() sin nada y lanzan igual que antes.
// 2. congelarRegistro / restaurarRegistro: el registro del deck (p.dj-deck-registro) escribe los ms MEDIDOS de bajada y
//    decodificacion (djrev/motor/carga.js), distintos en cada corrida. Antes de capturar se SUSTITUYEN solo los digitos
//    de esos dos numeros por MS_FIJO (mismo formato: "Bajada N ms", "decodificacion N ms"); el elemento NO se oculta ni
//    se tapa, y su estilo y su caja se siguen comparando. Si el texto no tiene ese formato, la captura FALLA (no se
//    captura un numero variable en silencio). Despues de la captura se devuelven los nodos ORIGINALES (los mismos
//    objetos, asi React sigue apuntando a ellos) para que la medicion de las celdas siguientes no cambie.
// 3. crearEstilos (solo con DJ_MATRIZ_ESTILOS=1 y junto con DJ_MATRIZ_CAPTURAS=1; sin capturas corta con exit 2): en
//    las MISMAS celdas que se capturan, despues de la captura y con el registro todavia congelado, vuelca de cada
//    elemento de .dj-page (ella incluida, en orden de documento) su ruta (tag.clases:indice desde .dj-page), su caja
//    (getBoundingClientRect, 2 decimales) y su estilo computado RESUELTO completo (color, background, etc., los valores
//    que da getComputedStyle) salvo las propiedades --* (los tokens son entradas, no resultado: en C5 cambian a
//    proposito sin cambiar nada en pantalla). Va a estilos.json, deduplicado:
//      { props: [nombres], estilos: [[valores]], capturas: { '<estado>_<ventana>.png': [[ruta, caja, indice]] } }
// dj-matriz.mjs usa este modulo sin agregar lineas (sus citas en dj-lab no se corren).

export const ESTILOS = process.env.DJ_MATRIZ_ESTILOS === '1';
export const FLAGS_CAPTURA = Object.freeze(['--disable-partial-raster', '--disable-gpu', '--disable-gpu-rasterization', '--disable-lcd-text', '--force-color-profile=srgb']);
export const MS_FIJO = 100;

// Corre DENTRO de la pagina: congela los dos numeros de cada registro. -> cuantos registros congelo, o lanza.
const congelarEnPagina = (fijo) => {
  const ps = [...document.querySelectorAll('p.dj-deck-registro')];
  const re = /^(Bajada )\d+( ms \S+ decodificaci\S+ )\d+( ms )/;
  window.__capturaRegistro = ps.map((p) => {
    const texto = p.textContent;
    if (!re.test(texto)) throw new Error(`registro con formato inesperado: ${texto.slice(0, 80)}`);
    const nodos = [...p.childNodes];
    p.textContent = texto.replace(re, `$1${fijo}$2${fijo}$3`);
    return [p, nodos];
  });
  return ps.length;
};
const restaurarEnPagina = () => {
  for (const [p, nodos] of window.__capturaRegistro ?? []) p.replaceChildren(...nodos);
  const n = (window.__capturaRegistro ?? []).length;
  delete window.__capturaRegistro;
  return n;
};
export const congelarRegistro = (p) => p.evaluate(congelarEnPagina, MS_FIJO);
export const restaurarRegistro = (p) => p.evaluate(restaurarEnPagina);

// Corre DENTRO de la pagina (p.evaluate): no puede usar nada de este modulo.
export const volcarEstilos = () => {
  const raiz = document.querySelector('.dj-page');
  if (!raiz) return null;
  const props = [...getComputedStyle(raiz)].filter((n) => !n.startsWith('--')).sort();
  const ruta = (e) => {
    const r = [];
    for (let x = e; x && x !== raiz.parentElement; x = x.parentElement) {
      const i = x.parentElement ? [...x.parentElement.children].indexOf(x) : 0;
      const c = typeof x.className === 'string' && x.className.trim() ? '.' + x.className.trim().split(/\s+/).join('.') : '';
      r.unshift(`${x.tagName.toLowerCase()}${c}:${i}`);
    }
    return r.join('>');
  };
  return {
    props,
    els: [raiz, ...raiz.querySelectorAll('*')].map((e) => {
      const q = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      return [ruta(e), [q.left, q.top, q.width, q.height].map((v) => Math.round(v * 100) / 100), props.map((n) => cs.getPropertyValue(n))];
    }),
  };
};

/** null sin DJ_MATRIZ_ESTILOS=1. Con la variable y sin capturas: corta (exit 2). */
export function crearEstilos(capt) {
  if (!ESTILOS) return null;
  if (!capt) { console.log('DJ_MATRIZ_ESTILOS=1 solo junto con DJ_MATRIZ_CAPTURAS=1: corto aca'); process.exit(2); }
  const tabla = { props: null, estilos: [], capturas: {} };
  const indice = new Map();
  return {
    async guardar(p, nombreArchivo) {
      const v = await p.evaluate(volcarEstilos);
      if (!v) throw new Error(`estilos: sin .dj-page en ${nombreArchivo}`);
      if (!tabla.props) tabla.props = v.props;
      else if (JSON.stringify(tabla.props) !== JSON.stringify(v.props)) throw new Error(`estilos: la lista de propiedades cambio en ${nombreArchivo}`);
      tabla.capturas[nombreArchivo] = v.els.map(([r, caja, vals]) => {
        const k = JSON.stringify(vals);
        if (!indice.has(k)) { indice.set(k, tabla.estilos.length); tabla.estilos.push(vals); }
        return [r, caja, indice.get(k)];
      });
    },
    escribir(dir, writeFileSync, join) {
      writeFileSync(join(dir, 'estilos.json'), JSON.stringify(tabla));
    },
  };
}
