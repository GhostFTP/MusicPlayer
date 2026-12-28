import 'node:process';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';

import authRoutes      from './src/api/auth.js';
import tracksRoutes    from './src/api/tracks.js';
import locutorRoutes, { iniciarLocutor } from './src/api/locutor.js';
import nivelesRoutes   from './src/api/niveles.js';
import appAndroidRoutes from './src/api/app-android.js';
import albumsRoutes    from './src/api/albums.js';
import browseRoutes    from './src/api/browse.js';
import playlistRoutes  from './src/api/playlists.js';
import { iniciarLimpiezaPapelera } from './src/playlists/papelera.js';
import changelogRoutes from './src/api/changelog.js';
import infoRoutes      from './src/api/info.js';
import playsRoutes     from './src/api/plays.js';
import meRoutes        from './src/api/me.js';
import usersRoutes     from './src/api/users.js';
import adminUsersRoutes from './src/api/admin-users.js';
import servidorRoutes  from './src/api/servidor.js';
import adminServidorRoutes from './src/api/admin-servidor.js';
import { muestreador } from './src/estado/muestreo.js';
import { contarErrores500 } from './src/estado/contadores.js';
import radioRoutes     from './src/api/radio.js';
import streamRoutes    from './src/stream/stream.js';
import { videosApi, videosStream } from './src/videos/routes.js';

const __dir = dirname(fileURLToPath(import.meta.url));
const DIST  = join(__dir, 'public');

const app  = express();
const PORT = process.env.PORT ?? 3000;
const isDev = process.env.NODE_ENV !== 'production' && !existsSync(DIST);

// Primero de todo: cuenta las respuestas 500, vengan de la ruta que vengan (estado/contadores.js).
// Solo cuelga un listener de 'finish'; no toca la petición ni la respuesta.
app.use(contarErrores500);

// CORS solo en desarrollo (en prod el frontend viene del mismo origen)
if (isDev) app.use(cors());
// La radio va ANTES del `express.json()` global: trae el suyo, con un tope de cuerpo mucho
// más chico (src/api/radio.js). El global después ve el cuerpo ya leído y no lo toca.
app.use('/api/radio',     radioRoutes);
app.use(express.json());

// API routes
app.use('/api/auth',      authRoutes);
app.use('/api/tracks',    tracksRoutes);
// Después de tracks.js a propósito: /api/tracks/:id/locutor es de otro router y no pisa nada.
app.use('/api/tracks',    locutorRoutes);
app.use('/api/tracks',    nivelesRoutes);
app.use('/api/app/android', appAndroidRoutes);
app.use('/api/albums',    albumsRoutes);
app.use('/api/browse',    browseRoutes);
app.use('/api/playlists', playlistRoutes);
app.use('/api/changelog', changelogRoutes);
app.use('/api/info',      infoRoutes);
app.use('/api/plays',     playsRoutes);
app.use('/api/me',        meRoutes);
// Lo de OTRO usuario (hoy: su foto de avatar). Va antes de /api/admin/users porque
// son rutas distintas, no una anidada en la otra: esta no pide rol.
app.use('/api/users',     usersRoutes);
app.use('/api/admin/users', adminUsersRoutes);
// Estado del servidor: /api/servidor (cualquiera con sesión) y el detalle para admins.
app.use('/api/admin/servidor', adminServidorRoutes);
app.use('/api/servidor',  servidorRoutes);
app.use('/api/videos',    videosApi);
// Antes que /stream: /stream/video/:id es del video, no un track con id "video".
app.use('/stream/video',  videosStream);
app.use('/stream',        streamRoutes);
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

// Universal links de iOS: Apple baja /.well-known/apple-app-site-association SIN sesión y
// necesita el JSON, no el index.html con 200 que daría el fallback SPA de abajo. Va ANTES del
// static y del `*`. Se sirve a mano desde DIST, como JSON y sin redirecciones; si el archivo o
// DIST no existen (desarrollo), 404. Cualquier otra ruta bajo /.well-known/ también es 404.
app.get('/.well-known/apple-app-site-association', (_req, res) => {
  res.sendFile('.well-known/apple-app-site-association', {
    root: DIST,
    dotfiles: 'allow',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  }, (err) => { if (err && !res.headersSent) res.status(404).end(); });
});
app.use('/.well-known', (_req, res) => res.status(404).end());

// Frontend estático (producción)
if (existsSync(DIST)) {
  app.use(express.static(DIST));
  // SPA fallback: cualquier ruta no-API sirve index.html
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/stream')) return res.status(404).end();
    res.sendFile(join(DIST, 'index.html'));
  });
  console.log(`Serving frontend from ${DIST}`);
}

// El pulso del event loop (estado/muestreo.js): timer con unref, cada 10 s.
muestreador.iniciar();

app.listen(PORT, () => {
  console.log(`Music server running on http://localhost:${PORT}`);
  iniciarLocutor();
  // Papelera de playlists: borra para siempre las de más de 30 días (a los 60 s y cada día a las
  // 04:15 de México, en tandas que no detienen el event loop). Timers con unref.
  iniciarLimpiezaPapelera();
});
