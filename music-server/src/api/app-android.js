import { readdir, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { Router } from 'express';
import { authMiddleware, cuentaExiste, firmarPase, leerPase } from '../auth/jwt.js';
import { RUTA_BASE } from '../niveles/almacen.js';
import { enviarConRange } from '../stream/stream.js';
import { handle } from './handle.js';

// LA APP DE ANDROID, repartida por este servidor (no hay tienda).
//   GET /api/app/android      → { versionCode, version, bytes, descarga } del APK más nuevo
//   GET /api/app/android/apk  → el archivo
//
// ⚠️ LAS DOS SOLO CON SESIÓN: el APK lleva adentro el secreto con el que la app pasa Cloudflare Access.
//
// EL PASE. Una descarga la hace el navegador, que no puede mandar el encabezado Authorization, y poner
// el token de sesión (90 días) en la URL lo dejaría en el historial de descargas. Por eso `descarga`
// trae un pase firmado que dura 15 minutos y solo sirve para bajar el APK: no es una sesión (no lleva
// `id`, y el portero de todo lo demás lo rechaza).
//
// Los archivos están en data/apk/, el volumen que sobrevive a los deploys. Los sube
// scripts/subir-apk.mjs. La versión sale del NOMBRE: sonorarev-<versión>-<versionCode>.apk.
const CARPETA = join(dirname(RUTA_BASE), 'apk');
const NOMBRE = /^sonorarev-(\d+(?:\.\d+){0,3})-(\d{1,9})\.apk$/;
const USO = 'apk';

/** El APK de versionCode más alto, o null si no hay ninguno. */
async function masNuevo() {
  let nombres;
  try { nombres = await readdir(CARPETA); }
  catch (e) { if (e.code === 'ENOENT') return null; throw e; }
  const lista = nombres.flatMap((n) => {
    const m = NOMBRE.exec(n);
    return m ? [{ nombre: n, version: m[1], versionCode: Number(m[2]) }] : [];
  }).sort((a, b) => b.versionCode - a.versionCode);
  for (const a of lista) {
    const s = await stat(join(CARPETA, a.nombre)).catch(() => null);
    if (s?.isFile() && s.size > 0) return { ...a, bytes: s.size };
  }
  return null;
}

const router = Router();

router.get('/', authMiddleware, handle(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const a = await masNuevo();
  if (!a) return res.status(404).json({ error: 'No hay una versión para descargar' });
  const pase = firmarPase({ uso: USO, cuenta: req.user.id }, '15m');
  res.json({
    versionCode: a.versionCode, version: a.version, bytes: a.bytes,
    descarga: `/api/app/android/apk?pase=${encodeURIComponent(pase)}`,
  });
}));

function conPaseOSesion(req, res, next) {
  if (req.query.pase === undefined) return authMiddleware(req, res, next);
  const p = leerPase(req.query.pase, USO);
  if (!p || !cuentaExiste(p.cuenta)) return res.status(401).json({ error: 'El enlace ya venció. Vuelve a tocar Descargar.' });
  next();
}

router.get('/apk', conPaseOSesion, handle(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const a = await masNuevo();
  if (!a) return res.status(404).json({ error: 'No hay una versión para descargar' });
  res.set('Content-Disposition', `attachment; filename="${a.nombre}"`);
  enviarConRange(req, res, join(CARPETA, a.nombre), 'application/vnd.android.package-archive', a.bytes);
}));

export default router;
