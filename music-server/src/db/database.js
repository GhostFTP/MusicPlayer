import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));

// La base es SIEMPRE data/music.db salvo que MUSIC_DB_PATH diga otra cosa. El
// override existe para UNA cosa: que un script de prueba pueda importar este módulo
// —y con él el resto del servidor— contra una base temporal, sin tocar la de
// desarrollo. Sin esto, cualquier prueba de algo que importe `db` escribe en la base
// real, que es como un test termina borrándole las playlists a alguien.
//
// No se documenta como variable de despliegue a propósito: en producción no hay que
// ponerla, y el default es el de siempre.
//
// Se exporta SOLO para estado/base.js, que mide el tamaño del archivo cuando el node:sqlite
// no trae db.location(). Es una ruta del disco: no sale por ninguna respuesta.
export const DB_PATH = process.env.MUSIC_DB_PATH ?? join(__dir, '../../data/music.db');

mkdirSync(dirname(DB_PATH), { recursive: true });

const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT    UNIQUE NOT NULL,
    password_hash TEXT    NOT NULL,
    created_at    TEXT    DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS tracks (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    title         TEXT,
    artist        TEXT,
    album         TEXT,
    album_artist  TEXT,
    genre         TEXT,
    year          INTEGER,
    track_number  INTEGER,
    duration      REAL,
    file_path     TEXT UNIQUE NOT NULL,
    cover_path    TEXT,
    lrc_path      TEXT,
    vocals        TEXT,
    mime_type     TEXT DEFAULT 'audio/mpeg',
    codec           TEXT,
    bits_per_sample INTEGER,
    sample_rate     INTEGER,
    bitrate         INTEGER,
    lossless        INTEGER,
    scanned_at    TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS playlists (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT    NOT NULL,
    emoji      TEXT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT    DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS playlist_tracks (
    playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
    track_id    INTEGER NOT NULL REFERENCES tracks(id)    ON DELETE CASCADE,
    position    INTEGER NOT NULL,
    PRIMARY KEY (playlist_id, track_id)
  );

  -- Registro de reproducciones. Es una TABLA de eventos y no un contador en
  -- 'tracks' a proposito: un play_count no se puede desagregar despues, y sin
  -- played_at no hay "lo mas escuchado este anio" ni resumen anual.
  --
  -- played_at lo pone el DISPOSITIVO, no el servidor: la app se usa sin senial y
  -- encola en disco, asi que una semana de escucha offline llegaria toda junta y
  -- con la fecha del insert quedaria registrada el dia que hubo wifi.
  --
  -- client_id es la idempotencia del reintento: si un envio se corta a mitad y se
  -- reintenta, el UNIQUE + INSERT OR IGNORE evita duplicar. Sin esto los conteos
  -- se inflan y nadie se entera.
  --
  -- ms_played es cuanto se escucho DE VERDAD. Va desde el dia uno porque no se
  -- puede backfillear: el dia que se quiera "escuchaste 412 horas", los registros
  -- viejos no lo tendrian.
  --
  -- OJO: nada de acentos ni backticks en estos comentarios. Todo este bloque vive
  -- dentro de un template literal de JS, asi que un backtick lo cierra antes de
  -- tiempo y el archivo deja de parsear.
  CREATE TABLE IF NOT EXISTS plays (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
    track_id   INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
    played_at  INTEGER NOT NULL,
    ms_played  INTEGER,
    client_id  TEXT    NOT NULL UNIQUE
  );

  CREATE INDEX IF NOT EXISTS idx_tracks_artist ON tracks(artist);
  CREATE INDEX IF NOT EXISTS idx_tracks_album  ON tracks(album);
  -- Los dos ejes por los que se consulta: que se escucho en tal periodo, y
  -- cuantas veces se escucho una pista.
  CREATE INDEX IF NOT EXISTS idx_plays_user_time  ON plays(user_id, played_at);
  CREATE INDEX IF NOT EXISTS idx_plays_user_track ON plays(user_id, track_id);
`);

// Migración: añade a bases ya existentes las columnas agregadas después del
// esquema inicial (CREATE TABLE IF NOT EXISTS no modifica tablas ya creadas).
const trackCols = new Set(db.prepare('PRAGMA table_info(tracks)').all().map(c => c.name));
const ADDED_COLUMNS = {
  codec:           'TEXT',
  bits_per_sample: 'INTEGER',
  sample_rate:     'INTEGER',
  bitrate:         'INTEGER',
  lossless:        'INTEGER',
  genre:           'TEXT',
  lrc_path:        'TEXT',
  vocals:          'TEXT',
  disc_number:     'INTEGER',
  disc_total:      'INTEGER',
  // 1.25.0: el MD5 del AUDIO que trae la cabecera STREAMINFO del FLAC (scanner/huella.js),
  // en hex. Sobrevive a mover, renombrar y retaguear el archivo: es lo que deja reasignar
  // las escuchas y las playlists de una pista movida (scanner/reasignar.js). null si el
  // archivo no es FLAC o trae el MD5 en ceros.
  audio_md5:       'TEXT',
};
for (const [col, type] of Object.entries(ADDED_COLUMNS)) {
  if (!trackCols.has(col)) db.exec(`ALTER TABLE tracks ADD COLUMN ${col} ${type}`);
}

db.exec('CREATE INDEX IF NOT EXISTS idx_tracks_genre ON tracks(genre);');

// Índice por album_artist: lo que filtran la foto de un artista (api/browse.js, una consulta por
// cada /image que pide la vista Artistas), su detalle, sus álbumes y sus pistas. Sin él, cada una
// recorre `tracks` entera. Medido con ~8000 pistas (Windows, base sintética): se crea en ~7 ms,
// ocupa ~190 KB y no cambia el costo de las escrituras del escáner por encima del ruido.
//
// ⚠️ EN UN TRY, a diferencia de los de arriba, y no por gusto: los de arriba ya existen en toda
// base y son un no-op, pero éste se CREA en el primer arranque, y crear un índice necesita el
// lock de escritura. Si justo en ese momento el escáner está escribiendo (busy_timeout es 0 en
// esta conexión), falla con "database is locked", y sin el try el servidor no arrancaría. Sin
// índice las consultas dan exactamente lo mismo, solo más lentas; el próximo arranque lo crea.
try {
  db.exec('CREATE INDEX IF NOT EXISTS idx_tracks_album_artist ON tracks(album_artist)');
} catch (e) {
  console.warn(`[migración] no se pudo crear idx_tracks_album_artist (${e.message}): se sigue sin él y se reintenta en el próximo arranque.`);
}

// Migración de playlists: emoji opcional por playlist (bases ya existentes).
const playlistCols = new Set(db.prepare('PRAGMA table_info(playlists)').all().map(c => c.name));
if (!playlistCols.has('emoji')) db.exec('ALTER TABLE playlists ADD COLUMN emoji TEXT');

// Migración de playlists: PAPELERA y «Mis favoritos» marcada por el servidor (src/playlists/papelera.js).
//   · deleted_at: NULL = viva; con fecha = en la papelera desde entonces (UTC, el formato de
//     created_at). TODA lectura de playlists filtra `deleted_at IS NULL`.
//   · es_favoritos: 1 = es «Mis favoritos» de esa cuenta, que no se borra ni se renombra.
//
// MARCADO INICIAL, una sola vez (va dentro del if, como el backfill del email): de cada cuenta, la
// más vieja viva (created_at, id) cuyo nombre recortado es «Mis favoritos». Es el mismo criterio con
// que la eligen la web (utils/favorites.js) y la app iOS, así que la marcada es la que ya usan. Una
// por cuenta como máximo, por construcción: el índice único de abajo no puede fallar por esto.
// ALTER y UPDATE en UNA transacción: si el UPDATE fallara con la columna ya agregada, el próximo
// arranque no volvería a entrar acá y nadie quedaría marcado.
if (!playlistCols.has('deleted_at')) db.exec('ALTER TABLE playlists ADD COLUMN deleted_at TEXT');
if (!playlistCols.has('es_favoritos')) {
  db.exec('BEGIN');
  try {
    db.exec('ALTER TABLE playlists ADD COLUMN es_favoritos INTEGER DEFAULT 0');
    const info = db.prepare(`
      UPDATE playlists SET es_favoritos = 1
      WHERE id IN (
        SELECT (SELECT p2.id FROM playlists p2
                WHERE p2.user_id = c.user_id AND trim(p2.name) = 'Mis favoritos' AND p2.deleted_at IS NULL
                ORDER BY p2.created_at, p2.id
                LIMIT 1)
        FROM (SELECT DISTINCT user_id FROM playlists
              WHERE trim(name) = 'Mis favoritos' AND deleted_at IS NULL) c
      )
    `).run();
    db.exec('COMMIT');
    console.log(`[migración] es_favoritos: ${info.changes} «Mis favoritos» marcada(s).`);
  } catch (e) {
    try { db.exec('ROLLBACK'); } catch { /* el error que importa es el de arriba */ }
    throw e;
  }
}
// Como mucho UNA «Mis favoritos» viva por cuenta. Parcial: las de la papelera y las demás no cuentan.
db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS playlists_favoritos_viva
         ON playlists(user_id) WHERE es_favoritos = 1 AND deleted_at IS NULL`);

// Migración de usuarios: ROL, para separar quién puede administrar (bases ya existentes).
//
// Valores válidos: 'user' y 'admin'. Se validan EN CÓDIGO, no con un CHECK, y no es
// pereza: SQLite no tiene enum, y un CHECK no se puede agregar con ALTER TABLE — habría
// que recrear la tabla entera y copiar las filas. Para dos valores no lo vale, y recrear
// la tabla de usuarios en una migración automática es exactamente donde se pierden filas.
//
// El DEFAULT 'user' es lo que hace que la migración sea segura sobre una base con datos:
// cada fila existente queda como usuario normal y nadie gana privilegios por el hecho de
// que la columna aparezca. Admin se marca después, a mano y de a uno.
const userCols = new Set(db.prepare('PRAGMA table_info(users)').all().map(c => c.name));
if (!userCols.has('role')) db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'");

// Migración de usuarios: EMAIL, separado del username.
//
// POR QUÉ. Las cuentas que entran por Cloudflare Access guardaban el correo EN el
// username, y upsertUserByEmail lo buscaba por ahí (api/auth.js). Mientras nadie
// pudiera cambiarse el nombre, funcionaba. El día que alguien se renombra, el
// siguiente login por Google no encuentra su fila y le crea OTRA cuenta — con sus
// playlists y su historial en la vieja, y sin ninguna forma de notarlo salvo que la
// persona diga "se me borró todo". El email es el identificador que no cambia; el
// username pasa a ser un nombre y nada más.
//
// Nullable a propósito: las cuentas de contraseña no tienen por qué tener uno, y las
// técnicas (app-ios) no deberían.
if (!userCols.has('email')) {
  db.exec('ALTER TABLE users ADD COLUMN email TEXT');

  // BACKFILL, y corre UNA sola vez: va dentro de este if, o sea solo en el arranque
  // que agrega la columna. En los siguientes no se ejecuta ni se mira.
  //
  // El heurístico es "el username parece un correo", y es el ÚNICO que hay: una
  // cuenta de SSO y una de contraseña se ven idénticas en la tabla (las dos tienen un
  // bcrypt de 60 caracteres, porque a las de SSO se les guarda el hash de un UUID
  // aleatorio para cumplir el NOT NULL). Se pasa de largo a propósito: darle un email
  // a una cuenta de contraseña cuyo nombre tiene arroba no rompe nada —nadie va a
  // autenticarse con Google como "snap@local"—, mientras que NO dárselo a una cuenta
  // de SSO de verdad es justamente el bug que esto viene a cerrar.
  //
  // ⚠️ SALTEA LAS AMBIGUAS en vez de arriesgarse a que el índice de abajo falle. Dos
  // filas cuyo lower(username) coincide —"A@x.com" y "a@x.com"— no pueden tener las
  // dos el mismo email, y si el UPDATE las escribiera igual, el CREATE INDEX de
  // después tiraría y el servidor NO ARRANCARÍA. Un arranque caído por una condición
  // de datos es mucho peor que dos filas sin email, que se arreglan a mano.
  const info = db.prepare(`
    UPDATE users SET email = lower(username)
    WHERE email IS NULL
      AND username LIKE '%@%'
      AND (SELECT COUNT(*) FROM users u2 WHERE lower(u2.username) = lower(users.username)) = 1
  `).run();
  console.log(`[migración] email: ${info.changes} usuario(s) con el correo copiado del nombre.`);
}

// UNIQUE no se puede agregar con ALTER TABLE —habría que recrear la tabla entera, que
// es donde se pierden filas—, así que la unicidad vive en un ÍNDICE.
//
// PARCIAL (`WHERE email IS NOT NULL`), y no un único normal: en SQLite los NULL no
// chocan entre sí ni en un índice común, así que para ESTO los dos servirían. Se
// declara parcial igual porque dice lo que se quiere decir —"los correos son únicos,
// las cuentas sin correo no son un caso"— y porque el índice no carga las filas sin
// email. Comprobado que el SQLite de node lo soporta: 3.50.2 en node 22, índice
// creado, tres NULL conviviendo y el duplicado rechazado.
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS users_email ON users(email) WHERE email IS NOT NULL');

// Migración de usuarios: AVATAR. Dos columnas y un invariante.
//
// LA FOTO NO VA EN LA BASE. Va a disco, en data/avatars/<id>.jpg, que es el mismo
// volumen nombrado `musicplayer-data` donde ya viven music.db, data/covers/ y
// data/thumbs/ (docker-compose.yml), o sea que sobrevive redeploys. Meter binarios en
// SQLite haría que cada backup de la base cargue con ellos y que un SELECT descuidado
// los traiga por la red; el disco ya está resuelto y es donde el repo guarda imágenes.
//
// ⚠️ EL INVARIANTE, y de él dependen la lectura y los tres endpoints: COMO MUCHO UNA
// de las dos columnas es no-nula.
//   · `avatar_emoji` no-nulo  → hay emoji, y NO hay archivo en disco.
//   · `avatar_updated_at` no-nulo → hay foto en disco, y NO hay emoji.
//   · las dos nulas → no hay avatar, y la app dibuja la inicial.
// Por eso `avatar_updated_at` NO es "cuándo se tocó el avatar" a secas: es la versión
// DE LA FOTO, y es lo que arma el `?v=` de la URL y el ETag. Ponerle fecha también al
// emoji dejaría al lector sin forma de saber si hay archivo que servir.
const AVATAR_COLUMNS = {
  avatar_emoji:      'TEXT',
  avatar_updated_at: 'TEXT',
};
for (const [col, type] of Object.entries(AVATAR_COLUMNS)) {
  if (!userCols.has(col)) db.exec(`ALTER TABLE users ADD COLUMN ${col} ${type}`);
}

// Migración de usuarios: PASSWORD_VIEW (1.23.0), la copia CIFRADA de la contraseña que un admin
// puede volver a ver (src/users/password-view.js explica el esquema y por qué es aceptable).
//
// Nullable y sin backfill: las contraseñas que ya existen solo están como hash, que no se
// puede revertir, así que esas cuentas quedan en NULL —"no disponible"— hasta su próximo
// cambio de contraseña. `password_hash` no se toca.
//
// ⚠️ NUNCA SALE POR LA API salvo por GET /api/admin/users/:id/password: los SELECT de
// usuarios nombran sus columnas (users/service.js, api/auth.js) para que esta no viaje.
if (!userCols.has('password_view')) db.exec('ALTER TABLE users ADD COLUMN password_view TEXT');

// VIDEOS EN PLAYLISTS (1.21.0). Una tabla APARTE de playlist_tracks a proposito: un video
// no es una fila de tracks (vive en un indice en memoria, no en music.db), asi que no hay
// clave foranea posible hacia el video. Va solo la de la playlist, para que borrarla se
// lleve sus videos. CREATE IF NOT EXISTS y nada de ALTER: las tablas viejas no se tocan.
//   - video_id: los 16 hex del indice de videos. El CHECK frena cualquier otra cosa.
//   - title / artist: una COPIA de cuando se agrego. Si el archivo se renombra o se borra,
//     el id deja de existir en el indice, y la fila todavia sabe que era.
//   - position: MAX(position) + 1, como playlist_tracks; tampoco se recompacta.
db.exec(`
  CREATE TABLE IF NOT EXISTS playlist_videos (
    playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
    video_id    TEXT    NOT NULL CHECK (length(video_id) = 16 AND video_id NOT GLOB '*[^0-9a-f]*'),
    position    INTEGER NOT NULL,
    title       TEXT,
    artist      TEXT,
    added_at    TEXT    DEFAULT (datetime('now')),
    PRIMARY KEY (playlist_id, video_id)
  );
`);

// 1.25.0 — CONSERVAR LAS ESCUCHAS AL MOVER ARCHIVOS. El scanner identifica una pista por su
// ruta, asi que mover o renombrar un archivo deja la fila vieja huerfana, y al borrarla el
// CASCADE se llevaba sus escuchas y sus filas de playlist (y con ellas "Mis favoritos").
// Ahora el barrido primero REASIGNA lo que es el mismo audio (scanner/reasignar.js) y lo que
// no tiene pareja segura lo COPIA aca antes de borrar.
//
// plays_archivo es la red de seguridad: nadie la lee todavia (ni la app, ni el web, ni el
// resumen). Lleva una copia de los datos de la pista porque la fila de tracks ya no va a
// existir. Sin FK a tracks a proposito; la de users si, para que borrar una cuenta se lleve
// tambien lo suyo. client_id UNIQUE: archivar dos veces la misma escucha no la duplica.
db.exec('CREATE INDEX IF NOT EXISTS idx_tracks_audio_md5 ON tracks(audio_md5)');
db.exec(`
  CREATE TABLE IF NOT EXISTS plays_archivo (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    track_id_viejo INTEGER NOT NULL,
    played_at      INTEGER NOT NULL,
    ms_played      INTEGER,
    client_id      TEXT    NOT NULL UNIQUE,
    title          TEXT,
    artist         TEXT,
    album          TEXT,
    album_artist   TEXT,
    duration       REAL,
    audio_md5      TEXT,
    archivado_at   INTEGER NOT NULL
  );
`);

export default db;
