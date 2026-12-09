// radio-cierre-comun.mjs — el REGISTRO de la petición de cierre de la radio al cerrar la pestaña, para 10c (radio-func)
// y e2e_5 (radio-e2e-func). Al disparar pagehide la app manda `DELETE /api/radio/<código>` con keepalive
// (RadioContext.jsx → api.radioTerminar → fetch). Las dos intermitentes fallaban con la sala sin terminar y no se
// sabía si el DELETE NO SE ENVIÓ o si SE ENVIÓ Y NO SE APLICÓ.
//
// CÓMO SE REGISTRA, y por qué así: se envuelve window.fetch de la página y, cuando la app pide ESE DELETE, avisa al
// proceso de la prueba por un binding (exposeFunction), igual que el aviso de pagehide que estas pruebas ya usaban.
// Escuchar la RED no sirve: MEDIDO en TESTS-RAPIDOS-2, con la sala terminada por 'anfitrion' (o sea, el DELETE llegó y
// se aplicó) los eventos 'request' del contexto de Playwright NO mostraron el DELETE con keepalive que sale mientras la
// página se cierra. Lo de la red se anota igual (`red`), sólo como dato.
// LÍMITE: «se envió y la sala no terminó» junta dos casos que desde el navegador no se separan sin tocar el servidor:
// se perdió en el camino, o llegó y el servidor no lo aplicó.
export async function registrarCierre(ctx, pagina, codigo) {
  const reg = { enviado: false, keepalive: null, msDesdeElRegistro: null, red: { visto: false, status: null, fallo: null } };
  const t0 = Date.now();
  await pagina.exposeFunction('__cierreRadioEnviado', (info) => { reg.enviado = true; reg.keepalive = !!info?.keepalive; reg.msDesdeElRegistro = Date.now() - t0; });
  await pagina.evaluate((c) => {
    const original = window.fetch;
    window.fetch = function (input, init) {
      try {
        const url = typeof input === 'string' ? input : input?.url ?? String(input);
        const metodo = String(init?.method ?? input?.method ?? 'GET').toUpperCase();
        if (metodo === 'DELETE' && new URL(url, location.href).pathname === `/api/radio/${c}`) window.__cierreRadioEnviado({ keepalive: init?.keepalive === true });
      } catch { /* el registro nunca rompe el fetch de la app */ }
      return original.apply(this, arguments);
    };
  }, codigo);
  const esCierre = (rq) => { try { return rq.method() === 'DELETE' && new URL(rq.url()).pathname === `/api/radio/${codigo}`; } catch { return false; } };
  ctx.on('request', (rq) => { if (esCierre(rq)) reg.red.visto = true; });
  ctx.on('requestfinished', async (rq) => { if (esCierre(rq)) reg.red.status = (await rq.response().catch(() => null))?.status() ?? 'sin respuesta'; });
  ctx.on('requestfailed', (rq) => { if (esCierre(rq)) reg.red.fallo = rq.failure()?.errorText ?? 'falló'; });
  return reg;
}

/** Cuál de los dos pasó, en una frase para el mensaje de fallo. `terminada`: la sala quedó ended por 'anfitrion';
 *  `estado`: lo que dice el servidor de la sala al final (live, ended…). */
export function diagnosticoCierre(reg, terminada, estado = null) {
  if (terminada) return reg.enviado ? `se envió${reg.keepalive ? ' (keepalive)' : ''} y se aplicó` : 'la sala terminó pero el registro NO VIO el envío del DELETE (registro roto)';
  if (!reg.enviado) return `NO SE ENVIÓ: la app no pidió el DELETE de cierre (la sala sigue ${estado ?? '¿?'})`;
  const red = reg.red.status != null ? `; en la red se vio la respuesta HTTP ${reg.red.status}` : reg.red.fallo ? `; en la red se cortó (${reg.red.fallo})` : '';
  return `SE ENVIÓ${reg.keepalive ? ' (keepalive)' : ' (¡sin keepalive!)'} Y NO SE APLICÓ: la sala sigue ${estado ?? '¿?'}${red} (perdido en el camino o rechazado por el servidor: desde el navegador no se separa)`;
}
