import { useEffect, useState } from 'react';
import { api } from '../api/client.js';

// Ajustes → App para Android: la versión que tiene el servidor y su descarga. Sin APK (404), sin red o
// con una respuesta rara, la tarjeta no aparece.
export default function AppAndroid() {
  const [app, setApp] = useState(null);
  const [estado, setEstado] = useState('listo');   // 'listo' | 'pidiendo' | 'error'

  useEffect(() => {
    let vivo = true;
    api.appAndroid().then(a => { if (vivo && a?.versionCode && a?.descarga) setApp(a); }).catch(() => {});
    return () => { vivo = false; };
  }, []);
  if (!app) return null;

  // El enlace se pide al tocar: el de cuando se abrió Ajustes pudo vencer. El archivo viene como adjunto,
  // así que el navegador lo descarga sin salir de la página y la música sigue.
  async function descargar() {
    setEstado('pidiendo');
    try {
      const { descarga } = await api.appAndroid();
      const a = document.createElement('a');
      a.href = descarga;
      document.body.append(a);
      a.click();
      a.remove();
      setEstado('listo');
    } catch {
      setEstado('error');
    }
  }

  return (
    <section className="settings-section">
      <h2 className="settings-section-title">App para Android</h2>
      <dl className="settings-card">
        <div className="settings-row">
          <dt>Versión {app.version} ({app.versionCode})</dt>
          <dd>{Math.max(1, Math.round(app.bytes / 1e6))} MB</dd>
        </div>
      </dl>
      <button className="settings-logout" onClick={descargar} disabled={estado === 'pidiendo'}>
        <DescargaIcon />
        Descargar
      </button>
      {estado === 'error' && (
        <p className="settings-note" role="alert">
          <span className="settings-note-dot" aria-hidden="true" />
          No se pudo descargar. Revisa tu conexión e intenta de nuevo.
        </p>
      )}
    </section>
  );
}

// Flecha hacia una bandeja: mismo trazo que los demás íconos de Ajustes.
function DescargaIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
         strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3v12" />
      <polyline points="7 10 12 15 17 10" />
      <path d="M5 21h14" />
    </svg>
  );
}
