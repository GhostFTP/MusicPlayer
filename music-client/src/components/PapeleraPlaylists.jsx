import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { useToast } from './Toast.jsx';
import { contadorDeLista } from '../utils/playlistVideos.js';
import { RETENCION_DIAS, avisoDeFallo, avisoRestaurada, fechaLarga } from '../utils/papelera.js';

// La tarjeta «Playlists borradas» de Ajustes (PAPELERA-P2): lo que hay en la papelera de la cuenta
// (GET /api/playlists/papelera), la más recién borrada primero. Cada fila: emoji, nombre, cuántas
// canciones, cuándo se borró y cuándo se borra para siempre (purga_at), con «Restaurar» y «Borrar para
// siempre» (éste pregunta antes, nombrando la playlist y diciendo que no se puede deshacer).
//
// Ningún fallo es silencioso: si restaurar o borrar para siempre fallan, aviso ámbar y la lista NO
// cambia. Un 404 (ya no está: la restauró otra pestaña, o la limpieza ya pasó) vuelve a pedir la lista.
// La lista de Playlists no vive acá: Layout monta sólo la vista actual, así que al ir a Playlists se
// monta de cero y pide la suya, con la restaurada en su lugar (el servidor ordena por created_at).
export default function PapeleraPlaylists() {
  const toast = useToast();
  const [estado, setEstado] = useState('cargando');   // 'cargando' | 'ok' | 'error'
  const [lista, setLista] = useState([]);
  const [dias, setDias] = useState(RETENCION_DIAS);
  const [confirmando, setConfirmando] = useState(null);   // id de la fila que pregunta antes de borrar para siempre
  const [ocupadas, setOcupadas] = useState(() => new Set());   // filas con una acción en vuelo

  const cargar = useCallback(() => {
    setEstado((e) => (e === 'ok' ? e : 'cargando'));
    api.papelera().then((d) => {
      setLista(Array.isArray(d?.playlists) ? d.playlists : []);
      if (Number.isInteger(d?.retencion_dias) && d.retencion_dias > 0) setDias(d.retencion_dias);
      setEstado('ok');
    }, () => setEstado('error'));
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const ocupar = (id, si) => setOcupadas((s) => { const n = new Set(s); if (si) n.add(id); else n.delete(id); return n; });
  const quitar = (id) => setLista((l) => l.filter((p) => p.id !== id));

  async function restaurar(pl) {
    if (ocupadas.has(pl.id)) return;
    ocupar(pl.id, true);
    try {
      const vuelta = await api.restaurarPlaylist(pl.id);
      quitar(pl.id);
      toast(avisoRestaurada(vuelta), vuelta?.renombrada ? { variant: 'warning' } : undefined);
    } catch (err) {
      toast(avisoDeFallo(err, 'restaurar', pl.name), { variant: 'warning' });
      if (err?.status === 404) cargar();
    } finally {
      ocupar(pl.id, false);
    }
  }

  async function borrarParaSiempre(pl) {
    if (ocupadas.has(pl.id)) return;
    ocupar(pl.id, true);
    setConfirmando(null);
    try {
      await api.borrarParaSiempre(pl.id);
      quitar(pl.id);
      toast(`«${pl.name}» se borró para siempre`);
    } catch (err) {
      toast(avisoDeFallo(err, 'borrar para siempre', pl.name), { variant: 'warning' });
      if (err?.status === 404) cargar();
    } finally {
      ocupar(pl.id, false);
    }
  }

  return (
    <section className="settings-section papelera" aria-labelledby="papelera-titulo">
      <h2 className="settings-section-title" id="papelera-titulo">Playlists borradas</h2>
      {estado === 'cargando' ? (
        <div className="settings-card"><p className="papelera-nota">Cargando…</p></div>
      ) : estado === 'error' ? (
        <div className="settings-card papelera-error">
          <p className="papelera-nota">No se pudieron cargar las playlists borradas.</p>
          <button type="button" className="papelera-btn" onClick={cargar}>Reintentar</button>
        </div>
      ) : lista.length === 0 ? (
        <div className="settings-card">
          <p className="papelera-vacia">
            No hay playlists borradas. Las que borres se guardan aquí {dias} días y después se borran para siempre.
          </p>
        </div>
      ) : (
        <ul className="settings-card papelera-lista">
          {lista.map((pl) => {
            const pregunta = confirmando === pl.id;
            const ocupada = ocupadas.has(pl.id);
            return (
              <li key={pl.id} className="papelera-fila" data-id={pl.id}>
                <span className="papelera-emoji" aria-hidden="true">{pl.emoji || '🎵'}</span>
                <div className="papelera-texto">
                  <div className="papelera-nombre">{pl.name}</div>
                  <div className="papelera-meta">{contadorDeLista(pl.track_count, pl.video_count)}</div>
                  <div className="papelera-fechas">
                    <span className="papelera-borrada">Borrada el {fechaLarga(pl.deleted_at)}</span>
                    <span className="papelera-purga">Se borra para siempre el {fechaLarga(pl.purga_at)}</span>
                  </div>
                </div>
                {pregunta ? (
                  <div className="papelera-confirm" role="alertdialog" aria-label={`Confirmar borrar para siempre ${pl.name}`}>
                    <span className="papelera-confirm-text">¿Borrar «{pl.name}» para siempre? No se puede deshacer.</span>
                    <div className="papelera-acciones">
                      <button type="button" className="pl-del-cancel" onClick={() => setConfirmando(null)}>Cancelar</button>
                      <button type="button" className="pl-del-confirm-btn" onClick={() => borrarParaSiempre(pl)}>Borrar para siempre</button>
                    </div>
                  </div>
                ) : (
                  <div className="papelera-acciones">
                    <button type="button" className="papelera-btn" disabled={ocupada} onClick={() => restaurar(pl)}>Restaurar</button>
                    <button type="button" className="papelera-btn papelera-btn--peligro" disabled={ocupada} onClick={() => setConfirmando(pl.id)}>
                      Borrar para siempre
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
