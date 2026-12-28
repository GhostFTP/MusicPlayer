// dj-textos.mjs: DJ-TREN-2, bloque 1: ningun texto visible de /dj en gris neutro, de menos de 12 px ni con contraste menor de
// 4.5:1. medirTextos corre DENTRO de la pagina (p.evaluate) y devuelve { n, malos }. Lo usa dj-matriz (texto_con_color).
//   · Mira cada nodo de texto visible de .dj-page, lo elegido en los select y el placeholder de los campos vacios. No mira la
//     region para lectores (.dj-lector) ni lo que tiene opacity 0.
//   · El color y el fondo son los COMPUESTOS: los fondos de los ancestros uno sobre otro, con la opacity de cada uno.
//   · Gris neutro = los tres canales a 14 o menos entre si y alguno por debajo de 224 (el casi blanco pasa).
export const medirTextos = () => {
  const pg = document.querySelector('.dj-page');
  if (!pg) return null;
  const rgba = (s) => { const m = (s.match(/[\d.]+/g) ?? []).map(Number); return m.length < 3 ? null : [m[0], m[1], m[2], m[3] ?? 1]; };
  const sobre = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3]));
  const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const razon = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const malos = [];
  let n = 0;
  const mirar = (e, texto, pseudo) => {
    const cadena = [];
    for (let x = e; x; x = x.parentElement) cadena.unshift(x);
    let fondo = [255, 255, 255], op = 1;
    for (const x of cadena) { const cs = getComputedStyle(x); op *= Number(cs.opacity); const b = rgba(cs.backgroundColor); if (b) fondo = sobre([b[0], b[1], b[2], b[3] * op], fondo); }
    if (op === 0) return;
    const cs = getComputedStyle(e, pseudo), c = rgba(cs.color);
    if (!c) return;
    n++;
    const f = sobre([c[0], c[1], c[2], c[3] * op * (pseudo ? Number(cs.opacity) : 1)], fondo), r = razon(f, fondo), px = parseFloat(cs.fontSize);
    const gris = Math.max(...f) - Math.min(...f) <= 14 && Math.min(...f) < 224;
    if (gris || r < 4.5 || px < 12) malos.push(`${gris ? 'GRIS ' : ''}«${texto.trim().slice(0, 30)}» ${typeof e.className === 'string' ? e.className : e.tagName} rgb(${f.map(Math.round)}) ${r.toFixed(2)}:1 ${px}px`);
  };
  const visible = (e) => e.checkVisibility({ checkVisibilityCSS: true }) && e.getBoundingClientRect().width > 0 && !e.closest('.dj-lector, option, select');
  const w = document.createTreeWalker(pg, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const t = w.currentNode, e = t.parentElement; if (t.data.trim() && visible(e)) mirar(e, t.data, null); }
  for (const s of pg.querySelectorAll('select')) if (s.getBoundingClientRect().width > 0) mirar(s, s.selectedOptions[0]?.textContent ?? '', null);
  for (const i of pg.querySelectorAll('input[placeholder]')) mirar(i, i.value || i.placeholder, i.value ? null : '::placeholder');
  return { n, malos: [...new Set(malos)] };
};
