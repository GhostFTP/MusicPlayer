import { memo, useEffect, useState } from 'react';
import { useListFilter } from './util/useListFilter.js';
import { useWindowedRows } from './util/useWindowedRows.js';
import { mmss } from './formato.js';

// DJRev / la Biblioteca de la consola (DJ-V2 0c2: sale de dj/DjPage.jsx tal cual). La lista y su aviso de cambios
// llegan por props (listar, suscribir) y el chip de calidad tambien (Insignia).

// ── Biblioteca: buscador local + lista con ventana de filas ──────────────────────────────────────

const CAMPOS_BUSQUEDA = ['title', 'artist', 'album'];

const BibliotecaDj = memo(function BibliotecaDj({ onCargar, listar, suscribir, Insignia }) {
  const [lista, setLista] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let vivo = true;
    const leer = () => listar().then((l) => { if (vivo) { setLista(l); setError(false); } }).catch(() => { if (vivo) setError(true); });
    leer();
    const quitar = suscribir(leer);
    return () => { vivo = false; quitar(); };
  }, [listar, suscribir]);

  const { query, setQuery, filtered } = useListFilter(lista, CAMPOS_BUSQUEDA);
  const { listRef, segments, pitch } = useWindowedRows(filtered.length, { overscan: 8, scroller: '.dj-lista-scroll' });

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
            <span className="dj-fila-titulo">{t.title}</span>
            <span className="dj-fila-sub">{t.artist ?? ''}{t.album ? ` · ${t.album}` : ''}</span>
          </div>
          {Insignia && <Insignia track={t} />}
          <span className="dj-fila-dur">{mmss(t.duration)}</span>
          <button type="button" className="dj-cargar dj-cargar-a" onClick={() => onCargar('A', t)} aria-label={`Cargar «${t.title}» en el deck A`}>A</button>
          <button type="button" className="dj-cargar dj-cargar-b" onClick={() => onCargar('B', t)} aria-label={`Cargar «${t.title}» en el deck B`}>B</button>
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
