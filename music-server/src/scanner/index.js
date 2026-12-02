import { readdirSync, statSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as mm from 'music-metadata';
import { getThumb } from '../covers/thumbs.js';
import db from '../db/database.js';
import { huellaDeArchivo } from './huella.js';
import { emparejar } from './reasignar.js';

const __dir = dirname(fileURLToPath(import.meta.url));
const COVERS_DIR = resolve(__dir, '../../data/covers');
const AUDIO_EXTS = new Set(['.mp3', '.flac', '.ogg', '.m4a', '.aac', '.wav', '.opus', '.wma']);

const MIME = {
  '.mp3': 'audio/mpeg',
  '.flac': 'audio/flac',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.wav': 'audio/wav',
  '.opus': 'audio/opus',
  '.wma': 'audio/x-ms-wma',
};

mkdirSync(COVERS_DIR, { recursive: true });

// Carpetas excluidas del escaneo (además de cualquier carpeta oculta ".*")
const IGNORED_DIRS = new Set(['_curador', '.claude']);

// Barrido de huérfanas — límites de seguridad (ver el pruneo al final de scanLibrary):
//  - GUARD 1: nunca barrer si el walk no encontró NINGÚN archivo (mount caído/vacío).
//  - GUARD 2: aun con archivos, si el barrido borraría más de PRUNE_MAX_RATIO de la
//    tabla Y más de PRUNE_MIN_ABS filas, abortar (probable mount PARCIAL). Override: --force-prune.
const PRUNE_MAX_RATIO = 0.5;   // no borrar de una si supera el 50% de las filas
const PRUNE_MIN_ABS   = 10;    // por debajo de esto, un % alto igual es poquitas filas → seguro

function* walkDir(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name.startsWith('.') || IGNORED_DIRS.has(entry.name)) continue;
      yield* walkDir(full);
    }
    else if (AUDIO_EXTS.has(extname(entry.name).toLowerCase())) yield full;
  }
}

function saveCover(picture, trackId) {
  if (!picture?.length) return null;
  const pic = picture[0];
  const ext = pic.format.split('/')[1] ?? 'jpg';
  const path = join(COVERS_DIR, `${trackId}.${ext}`);
  writeFileSync(path, pic.data);
  return path;
}

const upsert = db.prepare(`
  INSERT INTO tracks (title, artist, album, album_artist, genre, year, track_number, disc_number, disc_total, duration, file_path, cover_path, lrc_path, vocals, mime_type,
                      codec, bits_per_sample, sample_rate, bitrate, lossless, audio_md5)
  VALUES (@title, @artist, @album, @album_artist, @genre, @year, @track_number, @disc_number, @disc_total, @duration, @file_path, @cover_path, @lrc_path, @vocals, @mime_type,
          @codec, @bits_per_sample, @sample_rate, @bitrate, @lossless, @audio_md5)
  ON CONFLICT(file_path) DO UPDATE SET
    title        = excluded.title,
    artist       = excluded.artist,
    album        = excluded.album,
    album_artist = excluded.album_artist,
    genre        = excluded.genre,
    year         = excluded.year,
    track_number = excluded.track_number,
    disc_number  = excluded.disc_number,
    disc_total   = excluded.disc_total,
    duration     = excluded.duration,
    cover_path   = excluded.cover_path,
    lrc_path     = excluded.lrc_path,
    vocals       = excluded.vocals,
    codec           = excluded.codec,
    bits_per_sample = excluded.bits_per_sample,
    sample_rate     = excluded.sample_rate,
    bitrate         = excluded.bitrate,
    lossless        = excluded.lossless,
    audio_md5       = excluded.audio_md5,
    scanned_at   = datetime('now')
`);

// SONORAREV_VOCALS vive como comentario Vorbis (vocal|instrumental|review). music-metadata
// lo expone en meta.native; lo buscamos por id sin depender del formato.
function readVocals(meta) {
  for (const tags of Object.values(meta.native ?? {})) {
    for (const t of tags) {
      if (t.id && t.id.toUpperCase() === 'SONORAREV_VOCALS') {
        return String(t.value).toLowerCase().trim() || null;
      }
    }
  }
  return null;
}

// Encuentra las filas huérfanas (archivo inexistente en disco). Solo lectura.
function findOrphans() {
  const rows = db.prepare('SELECT id, file_path FROM tracks').all();
  const orphanIds = rows.filter(r => !r.file_path || !existsSync(r.file_path)).map(r => r.id);
  return { orphanIds, total: rows.length };
}

// Borra las filas huérfanas dadas, en una transacción. FK ON → el CASCADE limpia
// solas las filas de playlist_tracks y de plays que QUEDEN apuntando a ellas.
//
// 1.25.0 — ANTES de borrar, dentro de la MISMA transacción:
//   1. REASIGNA lo que es el mismo audio en otra ruta (scanner/reasignar.js): las escuchas y
//      las filas de playlist pasan a la fila viva. En playlist_tracks va `UPDATE OR IGNORE`:
//      si la viva ya estaba en esa playlist, la fila de la huérfana se queda y la borra el
//      CASCADE (la PK (playlist_id, track_id) no admite el duplicado).
//   2. ARCHIVA en plays_archivo las escuchas de las huérfanas que NO tuvieron pareja, con los
//      datos de la pista (que va a dejar de existir).
// Si algo falla, ROLLBACK: no se reasigna, no se archiva y no se borra nada.
// Devuelve los números para el log [PRUNE].
function deleteOrphans(orphanIds) {
  db.exec('PRAGMA foreign_keys = ON');   // defensivo: el CASCADE a playlist_tracks depende de esto

  const huerfanasSet = new Set(orphanIds);
  const filas = db.prepare(
    'SELECT id, audio_md5, duration, sample_rate, bits_per_sample, title, album, track_number FROM tracks'
  ).all();
  const huerfanas = filas.filter((f) => huerfanasSet.has(f.id));
  const vivas = filas.filter((f) => !huerfanasSet.has(f.id));
  const { pares, llave } = emparejar(huerfanas, vivas);
  const sinPareja = orphanIds.filter((id) => !pares.has(id));

  const movPlays = db.prepare('UPDATE plays SET track_id = ? WHERE track_id = ?');
  const movPl = db.prepare('UPDATE OR IGNORE playlist_tracks SET track_id = ? WHERE track_id = ?');
  const archivar = db.prepare(`
    INSERT OR IGNORE INTO plays_archivo
      (user_id, track_id_viejo, played_at, ms_played, client_id, title, artist, album, album_artist, duration, audio_md5, archivado_at)
    SELECT p.user_id, p.track_id, p.played_at, p.ms_played, p.client_id, t.title, t.artist, t.album, t.album_artist, t.duration, t.audio_md5, ?
    FROM plays p JOIN tracks t ON t.id = p.track_id
    WHERE p.track_id = ?
  `);
  const contarPl = db.prepare('SELECT COUNT(*) c FROM playlist_tracks WHERE track_id = ?');
  const del = db.prepare('DELETE FROM tracks WHERE id = ?');

  const r = {
    deleted: orphanIds.length,
    reasignadas: pares.size,
    porMd5: [...llave.values()].filter((l) => l === 'md5').length,
    porRespaldo: [...llave.values()].filter((l) => l === 'respaldo').length,
    playsMovidas: 0,
    playlistMovidas: 0,
    playsArchivadas: 0,
    playlistRows: 0,   // las que se van por CASCADE (sin pareja, o ya estaban en la playlist)
  };
  const ahora = Date.now();
  db.exec('BEGIN');
  try {
    for (const [vieja, nueva] of pares) {
      r.playsMovidas += Number(movPlays.run(nueva, vieja).changes);
      r.playlistMovidas += Number(movPl.run(nueva, vieja).changes);
    }
    for (const id of sinPareja) r.playsArchivadas += Number(archivar.run(ahora, id).changes);
    for (const id of orphanIds) r.playlistRows += contarPl.get(id).c;
    for (const id of orphanIds) del.run(id);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return r;
}

export async function scanLibrary(musicDir, { prune = true, forcePrune = false, thumbs = true } = {}) {
  const files = [...walkDir(resolve(musicDir))];
  // Tolera escrituras concurrentes de la app (WAL) sin SQLITE_BUSY, en TODO el escaneo y no sólo
  // en el barrido (1.46.2): sin esto, una pista cuyo upsert chocaba se saltaba ([SKIP] database
  // is locked) y una nueva no entraba hasta el próximo escaneo. Puede esperar así de largo porque
  // corre en su propio proceso (npm run scan): acá nadie espera una respuesta.
  db.exec('PRAGMA busy_timeout = 5000');
  console.log(`Found ${files.length} audio files in ${musicDir}`);

  let added = 0, updated = 0, failed = 0;

  for (const filePath of files) {
    try {
      const meta = await mm.parseFile(filePath, { skipCovers: false });
      const { common, format } = meta;

      // Sidecar .lrc: mismo nombre base que la pista, junto a ella.
      const lrcPath = filePath.slice(0, -extname(filePath).length) + '.lrc';

      // We need the row ID to name the cover file, so insert first without cover
      const result = upsert.run({
        title:        common.title  ?? null,
        artist:       common.artist ?? null,
        album:        common.album  ?? null,
        album_artist: common.albumartist ?? null,
        // common.genre es un array; tomamos el primero (género principal) para
        // que la agrupación quede limpia. Vacío → null.
        genre:        common.genre?.[0]?.trim() || null,
        year:         common.year   ?? null,
        track_number: common.track?.no ?? null,
        disc_number:  common.disk?.no ?? null,
        disc_total:   common.disk?.of ?? null,
        duration:     format.duration ?? null,
        file_path:    filePath,
        cover_path:   null,
        lrc_path:     existsSync(lrcPath) ? lrcPath : null,
        vocals:       readVocals(meta),
        mime_type:    MIME[extname(filePath).toLowerCase()] ?? 'audio/mpeg',
        // Calidad de audio. node:sqlite no acepta booleanos → lossless como 1/0.
        codec:           format.codec ?? format.container ?? null,
        bits_per_sample: format.bitsPerSample ?? null,
        sample_rate:     format.sampleRate ?? null,
        bitrate:         format.bitrate != null ? Math.round(format.bitrate) : null,
        lossless:        format.lossless == null ? null : (format.lossless ? 1 : 0),
        // 1.25.0: la huella del audio (MD5 de STREAMINFO), para reasignar si el archivo se mueve.
        audio_md5:       huellaDeArchivo(filePath),
      });

      // node:sqlite devuelve lastInsertRowid=0 en conflictos DO UPDATE,
      // así que siempre resolvemos el id por file_path.
      const { id } = db.prepare('SELECT id FROM tracks WHERE file_path = ?').get(filePath);

      const coverPath = saveCover(common.picture, id);
      if (coverPath) {
        db.prepare('UPDATE tracks SET cover_path = ? WHERE id = ?').run(coverPath, id);
      }

      if (result.lastInsertRowid) added++;
      else updated++;

      process.stdout.write(`\r  Scanned: ${added + updated + failed}/${files.length}`);
    } catch (err) {
      failed++;
      console.error(`\n  [SKIP] ${filePath}: ${err.message}`);
    }
  }

  console.log(`\nDone. Added: ${added}, Updated: ${updated}, Failed: ${failed}`);

  // --- Calentador de miniaturas ---
  // Va ANTES del barrido a proposito: el bloque de abajo sale por `return` en sus
  // dos guards (--no-prune y mount caido), asi que colgarlo del final lo dejaria sin
  // correr justo en esos casos. El precio es regenerar el thumb de alguna fila que el
  // barrido va a borrar despues: un punado de resizes en el peor caso, porque un
  // barrido normal es de pocas filas (y si fuera de muchas, aborta por el Guard 2).
  //
  // No es un mecanismo aparte: llama al MISMO getThumb() que el endpoint, asi que
  // hereda el vencimiento por mtime. Tras retaguear un album solo se regenera ese
  // album; el resto se saltea con dos statSync.
  if (thumbs) {
    const rows = db.prepare('SELECT id, cover_path FROM tracks WHERE cover_path IS NOT NULL').all();
    const t0 = Date.now();
    // Se encolan las ~1000 promesas de una: el tope de concurrencia lo pone el
    // semaforo de thumbs.js, que deja trabajar a 3 por vez.
    const made = await Promise.all(rows.map(r => getThumb(r.id, r.cover_path)));
    const bad = made.filter(r => r === null).length;
    console.log(
      `  [THUMBS] ${rows.length - bad}/${rows.length} listas en ${((Date.now() - t0) / 1000).toFixed(1)}s` +
      (bad ? ` — ${bad} sin generar (arte ilegible; se sirve el original)` : '')
    );
  } else {
    console.log('  [THUMBS] Desactivado (--no-thumbs).');
  }
  // --- Barrido de huérfanas (filas cuyo archivo ya no existe en disco) ---
  if (!prune) {
    console.log('  [PRUNE] Desactivado (--no-prune).');
    return;
  }
  // GUARD 1 — mount caído/vacío: si el walk no halló NINGÚN archivo, barrer
  // vaciaría la biblioteca entera de la DB. Jamás barrer con files.length === 0.
  if (files.length === 0) {
    console.warn('  [PRUNE] 0 archivos hallados: barrido OMITIDO (¿mount caído/vacío?). No se borró nada.');
    return;
  }

  const { orphanIds, total } = findOrphans();
  const n = orphanIds.length;
  const ratio = total > 0 ? n / total : 0;

  if (n === 0) {
    console.log('  [PRUNE] Sin huérfanas.');
    return;
  }
  // GUARD 2 — barrido masivo: un mount PARCIAL (pocos archivos, pero no cero) burlaría
  // el Guard 1 y borraría filas válidas en masa. Si el barrido tocaría más de
  // PRUNE_MAX_RATIO de la tabla Y más de PRUNE_MIN_ABS filas, abortar y pedir revisión.
  if (!forcePrune && n > PRUNE_MIN_ABS && ratio > PRUNE_MAX_RATIO) {
    console.warn(
      `\n  ⚠️  [PRUNE] ABORTADO: el barrido quería borrar ${n}/${total} filas ` +
      `(${(ratio * 100).toFixed(0)}% > ${PRUNE_MAX_RATIO * 100}%).\n` +
      `      Un borrado normal de huérfanas es de pocas filas; esto sugiere un mount PARCIAL\n` +
      `      o un problema, no una limpieza normal. NO se borró nada.\n` +
      `      Revisá /music. Si el borrado es intencional, re-corré con --force-prune.`
    );
    return;
  }

  const r = deleteOrphans(orphanIds);
  // 1.25.0: lo reasignado (y por qué llave), lo movido y lo archivado, en UNA línea más.
  console.log(`  [PRUNE] Huérfanas borradas: ${r.deleted}` +
              (r.playlistRows ? ` (+${r.playlistRows} filas de playlist por CASCADE)` : ''));
  console.log(`  [PRUNE] Reasignadas: ${r.reasignadas} (md5 ${r.porMd5} · respaldo ${r.porRespaldo})` +
              ` · escuchas movidas ${r.playsMovidas} · filas de playlist movidas ${r.playlistMovidas}` +
              ` · escuchas archivadas ${r.playsArchivadas}`);
  // Lo que hizo el barrido, para quien llama desde código (scripts/smoke-rescan.mjs). La CLI
  // lo ignora.
  return r;
}

// Si se ejecuta directamente: node src/scanner/index.js [ruta] [--no-prune] [--force-prune] [--no-thumbs]
// Ruta: 1º arg no-flag, 2º env MUSIC_DIR (.env), 3º fallback local ../../music.
//   --no-prune    : no barrer huérfanas (solo agregar/actualizar).
//   --force-prune : barrer aunque supere el guard de borrado masivo (Guard 2).
//   --no-thumbs   : no generar las miniaturas al terminar (solo escanear).
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const prune = !args.includes('--no-prune');
  const forcePrune = args.includes('--force-prune');
  const thumbs = !args.includes('--no-thumbs');
  // 1º arg que no sea flag = ruta; luego env MUSIC_DIR; luego fallback local.
  const musicPath = args.find(a => !a.startsWith('--')) ?? process.env.MUSIC_DIR ?? resolve(__dir, '../../music');
  scanLibrary(musicPath, { prune, forcePrune, thumbs }).catch(console.error);
}
