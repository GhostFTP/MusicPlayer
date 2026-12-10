import { createContext, useContext, useState, useCallback, useRef } from 'react';

const ToastCtx = createContext(() => {});

// Aviso central reutilizable. Cualquier componente hace `const toast = useToast()`
// y luego `toast('mensaje', { icon, duration, variant, action })`. Glass, entrada
// scale+fade, se auto-cierra. Respeta prefers-reduced-motion (sin animar).
// Variantes: 'default' (confirmación, ✓ verde, ~2s) y 'warning' (aviso, ⚠️
// ámbar, más grande, ~3.5s) — claramente distinguibles entre sí.
// `action` = { label, onClick } (PAPELERA-P2: «Deshacer» tras borrar una playlist): un botón dentro
// del aviso, el ÚNICO punto que recibe el puntero (la capa sigue sin bloquear la UI). Tocarlo cierra
// el aviso y corre onClick una sola vez. Sin `action`, todo exactamente como antes.
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);   // [{ id, text, icon, variant, action }]
  const idRef = useRef(0);

  const close = useCallback((id) => setToasts(list => list.filter(t => t.id !== id)), []);

  const toast = useCallback((text, { icon, duration, variant = 'default', action } = {}) => {
    const warning = variant === 'warning';
    const id = ++idRef.current;
    setToasts(list => [...list, { id, text, icon: icon ?? (warning ? '⚠️' : '✓'), variant, action: action ?? null }]);
    setTimeout(() => close(id), duration ?? (warning ? 3500 : 2000));
  }, [close]);

  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className="toast-layer" aria-live="polite" aria-atomic="true">
        {toasts.map(t => (
          <div key={t.id} className={`toast${t.variant === 'warning' ? ' warning' : ''}`} role="status">
            {t.icon && <span className="toast-icon" aria-hidden="true">{t.icon}</span>}
            <span className="toast-text">{t.text}</span>
            {t.action && (
              <button type="button" className="toast-action" onClick={() => { close(t.id); t.action.onClick(); }}>
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  return useContext(ToastCtx);
}
