import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useListFilter } from './util/useListFilter.js';
import { useWindowedRows } from './util/useWindowedRows.js';
import { mmss } from './formato.js';

// DJRev / la Biblioteca de la consola (DJ-V2 0c2: sale de dj/DjPage.jsx tal cual). La lista y su aviso de cambios
// son los de proveedor.biblioteca (PistaDj: titulo, artista, album, duracionSeg) y el chip de calidad es la insignia.

// ── Biblioteca: buscador local + lista con ventana de filas ──────────────────────────────────────

const CAMPOS_BUSQUEDA = ['titulo', 'artista', 'album'];
// listar() del proveedor como promesa aunque lance al llamarlo.
function pedirLista(biblioteca) {
  try { return Promise.resolve(biblioteca.listar()); } catch (e) { return Promise.reject(e); }
}

// La SELECCION (DJ-TREN-3, bloque 3): la mueve BROWSE en la DDJ y la carga LOAD. Es el id de una pista; se marca sobre el DOM
// (aria-current), sin un render por paso, y se vuelve a marcar en cada render, porque la ventana de filas monta y desmonta.
// `mando` (un ref de la consola) recibe { mover(pasos), elegida(), revelar() }. Cambiar la busqueda la olvida: nunca se carga una que no se ve.
const BibliotecaDj = memo(function BibliotecaDj({ onCargar, biblioteca, Insignia, mando }) {
  const [lista, setLista] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let vivo = true;
    const leer = () => pedirLista(biblioteca).then((l) => { if (vivo) { setLista(l); setError(false); } }).catch(() => { if (vivo) setError(true); });
    leer();
    const quitar = typeof biblioteca.suscribir === 'function' ? biblioteca.suscribir(leer) : null;
    return () => { vivo = false; if (typeof quitar === 'function') quitar(); };
  }, [biblioteca]);

  const { query, setQuery, filtered } = useListFilter(lista, CAMPOS_BUSQUEDA);
  const { listRef, segments, pitch } = useWindowedRows(filtered.length, { overscan: 8, scroller: '.dj-lista-scroll' });

  const sel = useRef(null);
  const datos = useRef(null);
  datos.current = { filtered, pitch };
  const marcar = () => {
    for (const f of listRef.current?.querySelectorAll('.dj-fila') ?? []) {
      if (sel.current !== null && f.dataset.id === String(sel.current)) f.setAttribute('aria-current', 'true');
      else if (f.hasAttribute('aria-current')) f.removeAttribute('aria-current');
    }
  };
  useLayoutEffect(() => { sel.current = null; }, [query]);
  useLayoutEffect(marcar);
  useEffect(() => {
    if (!mando) return undefined;
    const cual = () => (sel.current === null ? -1 : datos.current.filtered.findIndex((t) => t.id === sel.current));
    // La fila n, a la vista dentro de la lista.
    const revelar = (n) => {
      const p = datos.current.pitch, caja = listRef.current?.closest('.dj-lista-scroll');
      if (!caja || !p || n < 0) return;
      if (n * p < caja.scrollTop) caja.scrollTop = n * p;
      else if ((n + 1) * p > caja.scrollTop + caja.clientHeight) caja.scrollTop = (n + 1) * p - caja.clientHeight;
    };
    const mio = {
      revelar: () => revelar(cual()),
      elegida: () => datos.current.filtered[cual()] ?? null,
      mover(pasos) {
        const { filtered: l, pitch: p } = datos.current, caja = listRef.current?.closest('.dj-lista-scroll');
        if (!l.length || !caja) return false;
        const i = cual();
        // El primer giro elige la primera fila que se ve entera; los siguientes, desde la elegida. En las puntas se queda.
        const n = i < 0 ? (p ? Math.min(l.length - 1, Math.ceil(caja.scrollTop / p)) : 0) : Math.min(l.length - 1, Math.max(0, i + pasos));
        sel.current = l[n].id;
        revelar(n);
        caja.scrollIntoView({ block: 'nearest' });   // la pagina, si la lista quedo abajo
        marcar();
        return true;
      },
    };
    mando.current = mio;
    return () => { if (mando.current === mio) mando.current = null; };
  }, [mando, listRef]);

  const filas = [];
  for (const seg of segments) {
    if (seg.type === 'gap') {
      filas.push(<li key={`gap-${seg.from}`} className="dj-gap" aria-hidden="true" style={{ height: (seg.to - seg.from) * pitch }} />);
      continue;
    }
    for (let i = seg.from; i < seg.to; i++) {
      const t = filtered[i];
      filas.push(
        <li key={t.id} className="dj-fila" data-index={i} data-id={t.id}>
          <div className="dj-fila-texto">
            <span className="dj-fila-titulo">{t.titulo}</span>
            <span className="dj-fila-sub">{t.artista ?? ''}{t.album ? ` · ${t.album}` : ''}</span>
          </div>
          {Insignia && <Insignia pista={t} />}
          <span className="dj-fila-dur">{mmss(t.duracionSeg)}</span>
          <button type="button" className="dj-cargar dj-cargar-a" onClick={() => onCargar('A', t)} aria-label={`Cargar «${t.titulo}» en el deck A`}>A</button>
          <button type="button" className="dj-cargar dj-cargar-b" onClick={() => onCargar('B', t)} aria-label={`Cargar «${t.titulo}» en el deck B`}>B</button>
        </li>,
      );
    }
  }

  return (
    <section className="dj-biblioteca" aria-label="Biblioteca">
      <input type="search" className="dj-buscar" placeholder="Buscar en la biblioteca" aria-label="Buscar en la biblioteca"
        value={query} onChange={(e) => setQuery(e.target.value)} />
      {error && <p className="dj-aviso">No se pudo cargar la biblioteca.</p>}
      {lista === null && !error && <p className="dj-biblioteca-nota">Cargando la biblioteca…</p>}
      {lista !== null && filtered.length === 0 && <p className="dj-biblioteca-nota">Nada coincide con la búsqueda.</p>}
      <div className="dj-lista-scroll">
        <ul className="dj-lista" ref={listRef}>{filas}</ul>
      </div>
    </section>
  );
});

export default BibliotecaDj;
