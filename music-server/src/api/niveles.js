import { Router } from 'express';
import db from '../db/database.js';
import { authMiddleware } from '../auth/jwt.js';
import { claveDe, leerNiveles } from '../niveles/almacen.js';
import { handle } from './handle.js';

// GET /api/tracks/:id/niveles → el archivo binario de niveles (src/niveles/formato.js).
//
// La misma llave que el audio: el JWT en el encabezado o en ?token=, y la cuenta tiene que existir.
// 404 si la canción no existe o si todavía no tiene niveles; la app dibuja las agujas en reposo.
//
// Aquí NO se calcula nada: eso es de `npm run niveles`, en otro proceso. Esto lee un archivo de
// unas decenas de KB sin bloquear.
//
// Router aparte, montado en /api/tracks después de tracks.js, como el del locutor.
const router = Router();

const PISTA = db.prepare('SELECT file_path, audio_md5 FROM tracks WHERE id = ?');

router.get('/:id/niveles', authMiddleware, handle(async (req, res) => {
  // El 404 no se guarda en ningún lado: los niveles pueden aparecer en la próxima corrida.
  res.set('Cache-Control', 'no-store');
  if (!/^\d{1,9}$/.test(req.params.id)) return res.status(400).json({ error: 'invalid id' });

  const pista = PISTA.get(Number(req.params.id));
  if (!pista) return res.status(404).json({ error: 'Track not found' });
  const clave = await claveDe(pista);
  const archivo = clave && await leerNiveles(clave);
  if (!archivo) return res.status(404).json({ error: 'No levels' });

  // Un día, como las portadas de video. El ETag lo pone Express.
  res.set('Cache-Control', 'private, max-age=86400');
  res.type('application/octet-stream').send(archivo);
}));

export default router;
