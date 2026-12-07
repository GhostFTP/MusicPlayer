# Contrato social · Fase 1: fan global, perfiles y privacidad

**Estado:** contrato para implementar. Todavía no hay código: ni servidor, ni web, ni app.
**Base revisada:** `main` = `ab4d3b7` (1.46.2). La app se revisó en `C:\Dev\sonorarev-ios` (`master` = `fb0ff11`), solo leyendo.
**Origen:** DIAG-DOBLE-0 (reporte B-social, sección B6). Oscar aceptó las 12 recomendaciones. Las que valen para esta fase:

| # | Decisión |
|---|---|
| B6.1 | El fan global va dentro de `GET /api/plays/resumen` y solo se pide con `?cap=fans`. |
| B6.2 | `compararme` está **activado** por defecto, con opción de salirse. `perfil_visible` está **desactivado** hasta que la persona lo active. |
| B6.3 | **Reciprocidad:** quien se sale de las comparaciones tampoco ve su propio lugar. |
| B6.4 | El lugar se muestra con **≥ 3 fans** y el percentil con **≥ 5 fans**. |
| B6.5 | Es **fan** quien tiene **≥ 3 escuchas** del artista en el periodo. |
| B6.6 | «Various Artists» y los soundtracks se excluyen **solo del fan global**. `/top` y `/resumen` no cambian. |
| B6.7 | Las cuentas de servicio se marcan con una **columna que pone el admin**, no por nombre. |
| — | El **año** del fan global se corta **en hora de México**. |

Lo que este documento decide por su cuenta, porque B6 no lo cubría, va marcado como **[duda N]** y está listado en la sección 9. Hasta que Oscar diga otra cosa, el contrato vale como está escrito.

---

## 0. Reglas comunes a todo el contrato

- **Sesión obligatoria.** Todas las rutas nuevas pasan por `authMiddleware` (`music-server/src/auth/jwt.js:47-67`).
  - Sin token o con token inválido: `401 { "error": "No token" | "Invalid token" }`.
  - Con la cuenta borrada: `401 { "error": "User not found" }` (`jwt.js:63`).
- **Ninguna de estas rutas devuelve 401 ni 503 por motivos propios.**
  - La app toma cualquier 401 como «quizá venció la sesión» y va a preguntar a `/api/me` (`sonorarev-ios/lib/shared.ts:240, 277`).
  - Toma 502, 503, 504 y 520-530 como «no llegué al servidor» (`lib/shared.ts:198-201`).
  - Por eso un perfil oculto da 404 o 403, y la base ocupada da **500** (como `estado/ocupada.js:15-17, 30`).
- **Nunca viajan** el correo, el rol, `created_at`, la hora de una escucha ni cuántas veces escuchó otra persona.
  - De otra persona solo salen: `id`, el **nombre público** (`nombrePublico`, que corta el correo en la arroba, `music-server/src/radio/reglas.js:268-273`) y el `avatar` (forma de `avatarDe`, `music-server/src/users/avatars.js:118-128`).
- **Errores en JSON** `{ "error": "<texto en español>" }`, como el resto de la API (`api/handle.js:20-26`). Algunos 403 agregan `motivo` (ver cada ruta).
- **`Cache-Control: no-store`** en `/api/perfiles*` y `/api/me/privacidad`, como la radio (`api/radio.js:59`). Un perfil que se oculta tiene que desaparecer ya, no cuando venza una caché.
- **Booleanos de verdad** (`true`/`false`) en el JSON, aunque la base guarde 0/1.
- **Versionado:** cada respuesta nueva lleva `"version": 1`. Si un día cambia la forma, sube el número.
- **El año de México:** UTC−6 fijo.
  - `inicioMX(Y) = Date.UTC(Y, 0, 1) + 21 600 000`. Por ejemplo, 2026 → `1767247200000` = `2026-01-01T06:00:00Z`; 2027 → `1798783200000`.
  - En SQL: `CAST(strftime('%Y', played_at / 1000 - 21600, 'unixepoch') AS INTEGER)`.
  - México quitó el horario de verano en 2022, y el 1 de enero siempre cayó en horario de invierno, así que el corte es exacto también para años anteriores.

---

## 1. Cambio de base (especificación, no código)

Va en `music-server/src/db/database.js` con el mismo patrón de migración que ya usa el archivo: `PRAGMA table_info` + `ALTER TABLE … ADD COLUMN` solo si falta (`database.js:166-167, 240-242`).

### 1.1 Columnas nuevas en `users`

| Columna | Tipo | Default | Quién la cambia |
|---|---|---|---|
| `compararme` | `INTEGER NOT NULL` | `1` | La persona, con `PUT /api/me/privacidad` (B6.2) |
| `perfil_visible` | `INTEGER NOT NULL` | `0` | La persona, con `PUT /api/me/privacidad` (B6.2) |
| `cuenta_servicio` | `INTEGER NOT NULL` | `0` | Solo un admin: `PATCH /api/admin/users/:id` o el CLI (B6.7) |

- **Sin CHECK**, por lo mismo que `role` (`database.js:158-162`): no se puede agregar con ALTER. Los valores 0/1 se validan en código.
- **Marcado inicial de cuentas de servicio:** una sola vez, dentro del `if` que agrega `cuenta_servicio`, como el backfill de `email` (`database.js:181-207`).
  ```sql
  UPDATE users SET cuenta_servicio = 1
  WHERE lower(username) = 'snap@local'
     OR lower(username) GLOB 'smoke-*'
     OR lower(username) GLOB 'regresion*'
     OR lower(username) GLOB 'dj-prueba*'
     OR lower(username) GLOB 'bench*';
  ```
  - Es **`GLOB` y no `LIKE`**: en `LIKE` el `_` es comodín.
  - Se loguea cuántas marcó, sin nombres.
  - Después la marca **solo** la pone o la quita un admin. La regla de nombres no se vuelve a correr.
  - En producción quedan solo cuentas reales por SSO (CLAUDE.md), así que lo normal es que marque 0. Si hay una cuenta técnica (`database.js:180` menciona «las técnicas (app-ios)»), la marca el admin a mano.

### 1.2 Tabla nueva `fan_conteo`

```sql
CREATE TABLE IF NOT EXISTS fan_conteo (
  periodo  INTEGER NOT NULL,   -- ano en hora de Mexico (2026), o 0 = desde que hay registros
  artista  TEXT    NOT NULL,   -- tracks.album_artist (plays_archivo.album_artist si la pista ya no existe)
  user_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plays    INTEGER NOT NULL,
  PRIMARY KEY (periodo, artista, user_id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_fan_conteo_user ON fan_conteo(user_id, periodo);
```

- **Sin acentos ni backticks en los comentarios SQL**: viven dentro de un template literal (`database.js:90-92`).
- **El índice por `user_id`** cubre tres cosas: el `CASCADE` al borrar una cuenta, la reconstrucción por (usuario, año) y la lista de años de un perfil.
- **El índice se crea en un `try`**, como `idx_tracks_album_artist` (`database.js:146-150`). Si el escáner tiene el lock en el primer arranque, el servidor arranca igual: el índice no cambia resultados, solo costo.
- **Guarda TODOS los artistas, también los colectivos.** La exclusión de B6.6 se aplica **al leer**. Cambiar la lista de colectivos no obliga a reconstruir.
- **No se toca `plays`, `plays_archivo` ni `tracks`.** Tampoco hay índices nuevos sobre ellas: el diagnóstico midió que la variante con índices nuevos no mejoraba (B-social, B1).

### 1.3 Alta incremental en `POST /api/plays`

- **Dónde:** dentro de la **misma transacción** del lote (`api/plays.js:46-77`), justo después de `insert.run(...)`, y **solo si `r.changes`**. Un reintento (`already`) no suma.
- **Qué:** dos upserts, uno para el año y otro para el periodo 0.
  ```sql
  INSERT INTO fan_conteo (periodo, artista, user_id, plays)
  SELECT ?, t.album_artist, ?, 1 FROM tracks t
  WHERE t.id = ? AND t.album_artist IS NOT NULL AND t.album_artist <> ''
  ON CONFLICT (periodo, artista, user_id) DO UPDATE SET plays = plays + 1;
  ```
  - El año sale de `played_at` con el corte de México. Lo calcula JS o SQL; tiene que dar lo mismo.
- **La respuesta de `POST /api/plays` no cambia:** `201 { added, already, skipped }`.
- **Base ocupada:** el upsert vive en la transacción del lote. Un `SQLITE_BUSY` deshace el lote entero y lo reintenta `reintentarSiOcupada` (`api/plays.js:30-32`). No hay camino nuevo.
- **Costo medido** (B-social, B1, datos sintéticos): de +1,7 a +6 ms por lote de 500. Con una escucha, no se nota.

### 1.4 Reconstrucción en trozos

El contador no ve tres cosas:
- un re-tag de `album_artist`;
- la reasignación del escáner (`scanner/reasignar.js`), que corre aparte con `npm run scan`;
- las escuchas que ya existen en producción.

La reconstrucción las corrige.

- **Cuándo:**
  - **30 s después de `app.listen`**, sin demorar el arranque (`server.js:98-101`);
  - y **cada día a las 04:00 de México**, con una cadena de `setTimeout` con `unref`, como `estado/muestreo.js`.
  - No hay cron ni endpoint nuevo.
- **Unidad de trabajo:** un trozo = **un (usuario, año)**, en **su propia transacción síncrona**, con `setImmediate` entre trozos.
  1. `DELETE FROM fan_conteo WHERE user_id = ? AND periodo = ?`
  2. `INSERT … SELECT` agrupado por `album_artist` desde:
     - `plays JOIN tracks` (el `album_artist` actual),
     - `UNION ALL plays_archivo` (su copia de `album_artist`, `database.js:287-301`), con `NOT EXISTS (SELECT 1 FROM plays WHERE client_id = pa.client_id)` como guarda.
  3. Al terminar los años de un usuario, otro trozo rehace su **periodo 0** como `SUM(plays)` de sus años, por artista.
- **Por qué no hay carrera con el alta incremental:**
  - Node es de un solo hilo y cada trozo es una transacción síncrona: ningún `POST /api/plays` se mete a la mitad.
  - Lo que entra entre dos trozos ya está en `plays` cuando se reconstruye el suyo, y se suma encima si llega después. No hay doble conteo.
- **Base ocupada:** el trozo se deshace y se reintenta en 1 s. A los 5 intentos fallidos se abandona el ciclo con una línea en el log; lo retoma la corrida siguiente.
- **Costo medido** (B-social, B1, sintético): un usuario entero tarda 12 ms (realista) y 308 ms (3 años pesados).
  - Por (usuario, año) se estima en ~1/3. **No está medido.**
  - Cualquier trozo de más de 100 ms deja una línea `[fan] trozo lento` en el log.
- **Mientras reconstruye**, las lecturas siguen y pueden ver un usuario a medio rehacer durante milisegundos. Se acepta.

### 1.5 Artistas colectivos (B6.6)

- **Lista `ARTISTAS_COLECTIVOS`.** Se compara con una **clave normalizada**: minúsculas, sin acentos, sin nada que no sea letra o número. Es la misma función `clave` de la app (`sonorarev-ios/lib/resumen/cartas.ts:150-152`).
- **Contenido de la lista:**
  - `variousartists`, `variousartist`, `various`, `va`
  - `variosartistas`, `varios`, `artistasvarios`, `variosinterpretes`, `interpretesvarios`
  - `unknownartist`, `artistadesconocido`
  - `soundtrack`, `originalsoundtrack`, `ost`, `bandasonora`, `bandasonoraoriginal`, `originalmotionpicturesoundtrack`
- **Es por nombre de `album_artist`, no por género.** En la base local, el género «Soundtrack» son 151 de 680 pistas, y las 151 son de **Treyarch Sound**, un artista real: por género desaparecería entero. → **[duda 1]**
- **Se excluye solo del fan global.** `/top`, `/resumen` y el top de los perfiles no cambian. → **[duda 2]**

---

## 2. `GET /api/plays/resumen?…&cap=fans` (cambio de una ruta existente)

| | |
|---|---|
| Método y ruta | `GET /api/plays/resumen` (`api/plays.js:230`) |
| Permisos | Sesión (`api/plays.js:8`). Solo el usuario de la sesión: no hay parámetro de usuario. |
| Parámetros de siempre | `since`, `until`, `tz`, `limit`, con las mismas reglas y errores (`api/plays.js:201-225`) |
| Parámetro nuevo | `cap`: lista separada por comas. Se aceptan `cap=fans` y `cap=fans,otra`; si viene repetido (Express da un arreglo), se juntan. Un valor desconocido se ignora y **no es error**, igual que `?cap=` en la radio (`api/radio.js:191`). |

### 2.1 Sin `cap=fans`: idéntico, byte a byte

- La respuesta es la de hoy, **sin la clave `fans`** y con el mismo orden de claves (`api/plays.js:346-370`).
- `version` sigue en **1**: la app de hoy rechaza la respuesta entera si `version !== 1` (`sonorarev-ios/lib/resumen/validar.ts:162`).
- La implementación tiene que probar esto con un caso que compare el cuerpo sin `cap` antes y después del cambio.

### 2.2 Con `cap=fans`: se agrega `fans` al final del objeto

**Qué periodo usa.** El fan global se lleva por **año de México** o **desde siempre**. El rango `[since, until)` se traduce así:

| Rango pedido | `fans.periodo` |
|---|---|
| `since = 0` («todo» en la app, `lib/resumen/periodos.ts:61-62`) | `0` |
| `since` a menos de 14 h de `inicioMX(Y)` y `until ≤ inicioMX(Y+1) + 14 h` | `Y` |
| Cualquier otro (por ejemplo «30 días») | `null` y `estado: "periodo"` |

- **El margen de ±14 h** existe porque la app calcula el 1 de enero con el huso **del teléfono** (`periodos.ts:65-68`).
  - Un teléfono en México manda exactamente `inicioMX(Y)`.
  - Uno de viaje manda algo a pocas horas, y ese teléfono igual ve el año de México.
  - Como `Y` se toma el año de México de `since + 14 h`.
- **«30 días» no lleva insignias.** No hay contador por ventana móvil, y calcularla al vuelo es lo que B1 descartó por costo. → **[duda 3]**

**Qué artistas.** Los de `top_artistas` **de la misma respuesta**, en el mismo orden y hasta `limit`, **menos los colectivos** (§1.5).

**Cómo se calcula cada uno** (solo con `fan_conteo` y `users`):
- `plays`: las escuchas de esta persona a ese artista en el periodo, **según `fan_conteo`**. Puede diferir un poco de `top_artistas[].plays`, por tres razones:
  - aquí se suman las escuchas archivadas (`plays_archivo`);
  - el corte es en hora de México y no con el `tz` del teléfono;
  - un re-tag espera a la reconstrucción.
- **Es fan** quien tiene `plays ≥ 3` (B6.5).
- `fans`: cuántos fans tiene el artista, contando a quienes tienen `compararme = 1` y `cuenta_servicio = 0`, la persona incluida.
- `lugar`: `1 + (fans con más plays que tú)`, con empates de competición (1, 2, 2, 4).
- `percentil_top`: `⌈100 × lugar / fans⌉`, solo con `fans ≥ 5`; si no, `null` (B6.4).

**Valores de `estado`:**
- `"ok"`
- `"me-sali"`: la persona tiene `compararme = 0`.
- `"cuenta-servicio"`
- `"periodo"`: el rango no es un año de México ni «todo».
- `"sin-datos"`: no hay artistas en el periodo.
- `"no-disponible"`: falló la lectura de `fans`. Se loguea y **el resto del resumen sale igual**: el fan global nunca tumba «Tu año».

**Valores de `motivo`** (por artista; `null` cuando hay lugar):
- `"no-eres-fan"`: la persona tiene menos de 3 escuchas.
- `"unico"`: la persona es su único fan. Texto sugerido: «Eres el único que lo escucha aquí».
- `"pocos-fans"`: tiene 2 fans. Texto sugerido: «Pocos lo escuchan todavía», sin número.

Con `motivo` distinto de `null`, `lugar`, `fans` y `percentil_top` van en `null`.

### 2.3 Ejemplos exactos (solo la clave `fans`; el resto del resumen va igual que hoy)

**Caso normal** (`?since=1767247200000&until=1767700000000&tz=-360&limit=5&cap=fans`):
```json
"fans": {
  "version": 1,
  "periodo": 2026,
  "zona": "America/Mexico_City",
  "corte_utc": "-06:00",
  "estado": "ok",
  "minimo_escuchas": 3,
  "minimo_fans": 3,
  "minimo_percentil": 5,
  "artistas": [
    { "artist": "Nujabes",   "plays": 182, "lugar": 2,    "fans": 7,    "percentil_top": 29,   "motivo": null },
    { "artist": "Daft Punk", "plays": 95,  "lugar": 3,    "fans": 4,    "percentil_top": null, "motivo": null },
    { "artist": "Metallica", "plays": 40,  "lugar": null, "fans": null, "percentil_top": null, "motivo": "pocos-fans" },
    { "artist": "Kali Uchis","plays": 12,  "lugar": null, "fans": null, "percentil_top": null, "motivo": "unico" },
    { "artist": "NewJeans",  "plays": 2,   "lugar": null, "fans": null, "percentil_top": null, "motivo": "no-eres-fan" }
  ]
}
```
- «Various Artists» estaba en el `top_artistas` de esa respuesta y **no aparece** en `fans.artistas`.
- Con «Daft Punk» hay lugar, pero no percentil, porque tiene 4 fans (< 5).

**Menos de 3 fans:** ver «Metallica» (`pocos-fans`) y «Kali Uchis» (`unico`) en el ejemplo anterior.

**Me salí** (`compararme = 0`; reciprocidad, B6.3):
```json
"fans": { "version": 1, "periodo": 2026, "zona": "America/Mexico_City", "corte_utc": "-06:00",
          "estado": "me-sali", "minimo_escuchas": 3, "minimo_fans": 3, "minimo_percentil": 5, "artistas": [] }
```

**Cuenta de servicio:**
```json
"fans": { "version": 1, "periodo": 2026, "zona": "America/Mexico_City", "corte_utc": "-06:00",
          "estado": "cuenta-servicio", "minimo_escuchas": 3, "minimo_fans": 3, "minimo_percentil": 5, "artistas": [] }
```

**Sin datos** (sin escuchas en el periodo, o solo de colectivos):
```json
"fans": { "version": 1, "periodo": 2026, "zona": "America/Mexico_City", "corte_utc": "-06:00",
          "estado": "sin-datos", "minimo_escuchas": 3, "minimo_fans": 3, "minimo_percentil": 5, "artistas": [] }
```

**30 días** (o cualquier rango que no sea un año ni «todo»):
```json
"fans": { "version": 1, "periodo": null, "zona": "America/Mexico_City", "corte_utc": "-06:00",
          "estado": "periodo", "minimo_escuchas": 3, "minimo_fans": 3, "minimo_percentil": 5, "artistas": [] }
```

### 2.4 Errores

Son los de hoy: `400 { "error": "invalid since" | "invalid until" | "since/until out of range" | "until must be greater than since" | "invalid tz" | "tz out of range (-840..840)" | "invalid limit" }`, más el 401 de la sesión. `cap` **no agrega ningún error**.

### 2.5 Quién ve qué

| Cliente | Manda `cap` | Ve |
|---|---|---|
| App de hoy (1.1.0) | no | lo de siempre, byte a byte |
| App nueva → servidor de hoy | sí | sin `fans`: el servidor de hoy ignora `cap` (`paramsResumen` solo lee since/until/tz/limit, `api/plays.js:201-225`). La app lo trata como «sin datos de fan» y no dibuja insignias. |
| App nueva → servidor nuevo | sí | `fans` |

---

## 3. `GET /api/perfiles` (ruta nueva)

| | |
|---|---|
| Método y ruta | `GET /api/perfiles` |
| Permisos | Sesión. Router propio con `router.use(authMiddleware)`, como `api/plays.js:8`. |
| Parámetros | ninguno |
| Límite | 60 peticiones/min **por usuario**, compartido con `/api/perfiles/:id` (§7) |

**Qué devuelve:**
- `yo`: la configuración propia.
- `perfiles`: las cuentas con `perfil_visible = 1` y `cuenta_servicio = 0`, ordenadas por `nombre` sin distinguir mayúsculas. Si la persona tiene su perfil visible, aparece con `"yo": true`.
- Sin paginación: son ~12 personas. El tope de seguridad es 500 filas.

**Reciprocidad de perfiles [duda 4]:** si la persona tiene `perfil_visible = 0`, la lista sale vacía con `estado: "activa-tu-perfil"`. Va como 200 y no como 403 para que la pantalla pueda explicar qué hacer: el `apiGet` de la app lanza con cualquier status que no sea 2xx y no lee el cuerpo (`lib/shared.ts:241`).

**Caso normal:**
```json
{
  "version": 1,
  "estado": "ok",
  "yo": { "id": 4, "perfil_visible": true, "compararme": true, "cuenta_servicio": false },
  "perfiles": [
    { "id": 7, "nombre": "fakkis14", "avatar": null, "yo": false },
    { "id": 2, "nombre": "oscar", "avatar": { "kind": "photo", "url": "/api/users/2/avatar?v=1764970000", "updatedAt": "2026-12-05 21:26:40" }, "yo": false },
    { "id": 4, "nombre": "sebas", "avatar": { "kind": "emoji", "value": "🎧" }, "yo": true }
  ]
}
```

**Mi perfil está oculto:**
```json
{ "version": 1, "estado": "activa-tu-perfil",
  "yo": { "id": 4, "perfil_visible": false, "compararme": true, "cuenta_servicio": false },
  "perfiles": [] }
```

**Cuenta de servicio:**
```json
{ "version": 1, "estado": "cuenta-servicio",
  "yo": { "id": 9, "perfil_visible": false, "compararme": true, "cuenta_servicio": true },
  "perfiles": [] }
```

**Sin datos** (nadie más comparte: solo sale la propia fila):
```json
{ "version": 1, "estado": "ok",
  "yo": { "id": 4, "perfil_visible": true, "compararme": true, "cuenta_servicio": false },
  "perfiles": [ { "id": 4, "nombre": "sebas", "avatar": null, "yo": true } ] }
```

**Errores:**

| Código | Cuerpo | Cuándo |
|---|---|---|
| 401 | `{ "error": "No token" \| "Invalid token" \| "User not found" }` | sesión |
| 429 | `{ "error": "Demasiadas consultas. Espera un momento." }` + `Retry-After` | límite |
| 500 | `{ "error": "Internal error" }` | cualquier otro fallo (`handle`, `api/handle.js:26`) |

**Lo que ve un cliente viejo:**
- No conoce la ruta y no la llama.
- Si una app nueva la llama contra el servidor de hoy, el fallback la corta con **404 sin cuerpo** (`server.js:89`). La app lo trata como «este servidor todavía no tiene perfiles».

---

## 4. `GET /api/perfiles/:id?anio=` (ruta nueva)

| | |
|---|---|
| Método y ruta | `GET /api/perfiles/:id` |
| Permisos | Sesión. Ver otro perfil exige que **ese** perfil sea visible y no de servicio, y que **el tuyo** sea visible [duda 4]. **El propio se puede ver siempre**, aunque esté oculto: es la vista previa de «así te ven», con `"visible": false`. |
| `:id` | Entero > 0 |
| `anio` | `YYYY` (2000 ≤ Y ≤ año actual de México) o `todo`. Si falta, el año actual de México. |
| Límite | El de §3 (compartido) |

**Qué muestra** (B-social, B3; con `anio=todo`, el periodo es 0):
- **`top_artistas`:** hasta 5, **solo con el puesto y sin conteo de escuchas**.
  - Es la consulta de `top_artistas` de `/resumen` (`api/plays.js:263-270`) con `LIMIT 5` y el rango `[inicioMX(Y), inicioMX(Y+1))`.
  - Incluye colectivos (B6.6 literal) → **[duda 2]**.
- **`horas_estimadas`:** `floor(ms_estimados / 3 600 000)`, con la misma fórmula `MS_ESTIMADOS` (`api/plays.js:228`), es decir, la duración de la pista y no `ms_played`.
- **`fan`:** los lugares de fan de **esa persona**, solo para artistas de su `top_artistas` (sin colectivos) donde es fan y el artista tiene ≥ 3 fans.
  - Sale solo si **las dos** personas comparan (`compararme = 1`) y ninguna es de servicio.
  - Las filas `pocos-fans`, `unico` y `no-eres-fan` **no se muestran en perfiles ajenos**: solo se muestra lo que tiene lugar.
- **`anios`:** los años con escuchas de esa persona, sacados de `fan_conteo` (`DISTINCT periodo > 0` por `idx_fan_conteo_user`), del más reciente al más viejo.
- **Nunca:** correo, rol, `created_at`, escuchas por canción, horas por día ni la última escucha.

**Caso normal** (`GET /api/perfiles/2?anio=2026`):
```json
{
  "version": 1,
  "id": 2,
  "nombre": "oscar",
  "avatar": { "kind": "photo", "url": "/api/users/2/avatar?v=1764970000", "updatedAt": "2026-12-05 21:26:40" },
  "yo": false,
  "visible": true,
  "periodo": 2026,
  "zona": "America/Mexico_City",
  "corte_utc": "-06:00",
  "anios": [2026, 2025],
  "horas_estimadas": 82,
  "top_artistas": [
    { "puesto": 1, "artist": "Nujabes" },
    { "puesto": 2, "artist": "Metallica" },
    { "puesto": 3, "artist": "Various Artists" },
    { "puesto": 4, "artist": "Daft Punk" },
    { "puesto": 5, "artist": "Kali Uchis" }
  ],
  "fan": {
    "estado": "ok",
    "artistas": [
      { "artist": "Nujabes",   "lugar": 1, "fans": 7, "percentil_top": 15 },
      { "artist": "Daft Punk", "lugar": 2, "fans": 4, "percentil_top": null }
    ]
  }
}
```

**`fan.estado`** puede ser:
- `"ok"`;
- `"tu-no-comparas"`: quien mira tiene `compararme = 0` (reciprocidad, B6.3);
- `"no-compara"`: la persona del perfil se salió;
- `"cuenta-servicio"`: quien mira es de servicio. No debería llegar aquí por la regla de permisos; queda por defensa.

Con cualquier estado distinto de `"ok"`, `artistas: []`.

**Menos de 3 fans:** el artista no sale en `fan.artistas`. El perfil no dice «pocos» de otra persona.

**Me salí (yo miro):**
```json
"fan": { "estado": "tu-no-comparas", "artistas": [] }
```

**Sin datos** (`anio` sin escuchas): 200, no 404.
```json
{ "version": 1, "id": 2, "nombre": "oscar", "avatar": null, "yo": false, "visible": true,
  "periodo": 2024, "zona": "America/Mexico_City", "corte_utc": "-06:00", "anios": [2026, 2025],
  "horas_estimadas": 0, "top_artistas": [], "fan": { "estado": "ok", "artistas": [] } }
```

**Vista previa del propio perfil oculto:** igual que el caso normal, con `"yo": true, "visible": false`.

**Cuenta de servicio** (quien mira): `403 { "error": "Las cuentas de servicio no ven perfiles.", "motivo": "cuenta-servicio" }`. El perfil **de** una cuenta de servicio da el 404 de abajo.

**Errores:**

| Código | Cuerpo | Cuándo |
|---|---|---|
| 400 | `{ "error": "El id tiene que ser un entero." }` | `:id` no es entero > 0 (mismo texto que `api/users.js:29`) |
| 400 | `{ "error": "anio inválido (YYYY o todo)." }` | `anio` mal formado, < 2000 o > año actual de México |
| 403 | `{ "error": "Activa tu perfil para ver el de los demás.", "motivo": "activa-tu-perfil" }` | tu perfil está oculto y el `:id` es otro [duda 4] |
| 403 | `{ "error": "Las cuentas de servicio no ven perfiles.", "motivo": "cuenta-servicio" }` | quien mira es de servicio |
| 404 | `{ "error": "Ese perfil no está disponible." }` | no existe, está oculto o es de servicio. **El mismo texto para los tres**, como el `NO_EXISTE` de la radio (`api/radio.js:73-75`): no deja saber qué cuentas existen. |
| 429 | `{ "error": "Demasiadas consultas. Espera un momento." }` + `Retry-After` | límite |
| 500 | `{ "error": "Internal error" }` | otro fallo |

**Lo que ve un cliente viejo:** lo mismo que en §3 (404 sin cuerpo desde el servidor de hoy).

---

## 5. Privacidad del propio usuario: `GET` y `PUT /api/me/privacidad` (rutas nuevas)

Van en `music-server/src/api/me.js`.

⚠️ **Ese router pone `authMiddleware` ruta por ruta** (`me.js:22, 47, 95, 106`), no con `router.use`. Las dos rutas nuevas **tienen que llevarlo explícito** o quedan abiertas.

**¿Por qué no se suma a `GET /api/me`?** Porque `leerMe` también es la respuesta de los logins (`users/service.js:192-209`) y no hace falta tocarla.

### 5.1 `GET /api/me/privacidad`

| | |
|---|---|
| Permisos | Sesión. Lo propio y nada más. |
| Respuesta 200 | `{ "version": 1, "perfil_visible": false, "compararme": true, "cuenta_servicio": false }` |

Una cuenta nueva o sin tocar, recién migrada, devuelve exactamente eso (los defaults de B6.2). Una de servicio devuelve `"cuenta_servicio": true`.

### 5.2 `PUT /api/me/privacidad`

| | |
|---|---|
| Permisos | Sesión. Lo propio y nada más. |
| Cuerpo | `{ "perfil_visible"?: boolean, "compararme"?: boolean }`. Al menos uno. Lo que falta no cambia. Es PUT parcial, como lo nombró B-social; es idempotente. |
| Parser | El `express.json()` global (`server.js:44`, tope de 100 kB). No hace falta uno propio: son dos booleanos. |
| Base ocupada | Envuelto en `reintentarSiOcupada` (`estado/ocupada.js:21-35`) |
| Límite | 20 peticiones/min por usuario (§7) |

**Ejemplos:**
- `PUT { "compararme": false }` → `200 { "version": 1, "perfil_visible": false, "compararme": false, "cuenta_servicio": false }`
- `PUT { "perfil_visible": true }` → `200 { "version": 1, "perfil_visible": true, "compararme": false, "cuenta_servicio": false }`
- Cuenta de servicio: el cambio **se guarda**, pero no tiene efecto mientras `cuenta_servicio` sea 1. La respuesta lo dice con `"cuenta_servicio": true`.

**Efecto:** inmediato, porque se aplica **al leer**, sin reconstruir nada.
- Con `compararme = 0`, la persona sale de los `fans` de todos en la siguiente petición y deja de ver su propio lugar.
- Con `perfil_visible = 0`, su perfil da 404 a los demás en la siguiente petición. `no-store` evita que quede en una caché.

**Errores:**

| Código | Cuerpo | Cuándo |
|---|---|---|
| 400 | `{ "error": "Manda perfil_visible o compararme (true o false)." }` | cuerpo vacío, sin ninguna de las dos, o con un valor que no es booleano (`1`, `"true"` y `null` no valen) |
| 400 | `{ "error": "cuenta_servicio la pone un admin." }` | el cuerpo trae `cuenta_servicio` |
| 400 | `{ "error": "Campo desconocido: <nombre>." }` | cualquier otra clave (así se atrapa un error de tipeo en el cliente) |
| 429 | `{ "error": "Demasiados cambios. Espera un momento." }` + `Retry-After` | límite |
| 500 | `{ "error": "Database busy" }` + `Retry-After: 1` | base ocupada (`ocupada.js:30`). Nada quedó escrito; se puede repetir. |
| 500 | `{ "error": "Internal error" }` | otro fallo |

**Lo que ve un cliente viejo:**
- No conoce la ruta.
- **Ojo:** quien solo usa la app de hoy queda con `compararme = 1` sin ver la opción para salirse. La puede cambiar desde la web (sección 11) o desde la app nueva. Va en el aviso de privacidad.

### 5.3 Lo que hace el admin (cambio de rutas existentes)

- **`PATCH /api/admin/users/:id`** (`api/admin-users.js:63-66`) acepta además `"cuenta_servicio": true | false`.
  - La regla va en `updateUser` (`users/service.js`), no en la ruta, como pide el banner de `admin-users.js:1-4`.
  - Deja una línea en el log con quién y a quién, igual que el correo.
  - Si no es booleano: `400 { "error": "cuenta_servicio tiene que ser true o false." }`.
- **`GET /api/admin/users`** suma `cuenta_servicio` a cada fila (`SELECT_PUBLIC`, `users/service.js:158-164`). **No** suma `perfil_visible` ni `compararme`: el panel no los necesita.
- **El CLI** (`src/admin/users.js`) puede sumar la misma bandera. Es opcional en esta fase.

---

## 6. Revisión contra el código actual: nada choca

| Qué se revisó | Dónde | Resultado |
|---|---|---|
| Montajes de `/api/*` | `server.js:43-69` | No existe `/api/perfiles`. Se monta junto a `/api/users` (`server.js:60`), **después** de `express.json()` (`server.js:44`). |
| Rutas de `/api/me` | `api/me.js:22` (GET /), `:47` (PATCH /), `:95` (PUT /avatar), `:106` (DELETE /avatar) | `/privacidad` no choca. Lleva `authMiddleware` explícito (§5). |
| Manejador de errores de `me.js` | `api/me.js:115-120` | Solo intercepta `entity.too.large`. No interfiere. |
| `/api/plays/resumen` | `api/plays.js:230-371` | `cap` no se lee hoy (`paramsResumen`, `:201-225`): un servidor viejo lo ignora. `fans` se agrega al final del objeto, sin tocar las claves existentes. |
| Lectura de la app | `sonorarev-ios/lib/resumen/validar.ts:159-194` | Arma un objeto nuevo con las claves conocidas e ignora el resto: la app de hoy no ve `fans` aunque llegue. El `version: 1` de la raíz no cambia. |
| `POST /api/plays` | `api/plays.js:30-85` | Solo se agrega un upsert dentro de la transacción. La respuesta no cambia. |
| `/api/users/:id/avatar` | `api/users.js:26-65` | Se reusa la URL que arma `avatarDe`. ⚠️ Esta ruta sirve el avatar de **cualquier** cuenta a quien tenga sesión, también si su perfil está oculto. Ya era así (la usan la radio y el panel) y no cambia. |
| Fallback del SPA | `server.js:88-91` | Un `/api/...` desconocido da 404 sin cuerpo. Es lo que ve una app nueva contra un servidor viejo. |
| Vistas de la web | `music-client/src/utils/routes.js:39` (`KNOWN_VIEWS`) | No existe `perfiles`: la vista nueva no choca. |
| Columnas de `users` | `database.js:29-34, 166-253` | No existen `compararme`, `perfil_visible` ni `cuenta_servicio`. Se confirmó con la base local, que no las tiene. |
| Tabla `fan_conteo` | `database.js` | No existe ninguna tabla con ese nombre. |
| Nombre público | `radio/reglas.js:268-273` | Se reusa `nombrePublico`. Conviene moverlo a `users/` si lo importan dos routers, sin cambiar lo que hace. |
| Códigos que la app interpreta | `sonorarev-ios/lib/shared.ts:198-201, 240, 277` | Ninguna ruta nueva usa 401 ni 503 para sus propios casos. |
| Escáner | `scanner/` | **No se toca.** Su reasignación se corrige en la reconstrucción (§1.4). |

---

## 7. Límites para no bloquear el servidor

`node:sqlite` es síncrono: cada consulta para el event loop entero, música incluida. Reglas:

1. **Ninguna petición agrega escuchas de todos los usuarios.** Se descartó por costo: de 50 ms a 3,2 s, y crece cada mes (B-social, B1, medido sintético).
2. **El fan global solo lee `fan_conteo`**, en **una consulta** para todos los artistas pedidos (≤ 50, el `RESUMEN_LIMIT_MAX` de `api/plays.js:187`):
   ```sql
   SELECT yo.artista, yo.plays AS mias,
          COUNT(o.user_id)       AS fans,
          SUM(o.plays > yo.plays) AS por_encima
   FROM fan_conteo yo
   JOIN fan_conteo o ON o.periodo = yo.periodo AND o.artista = yo.artista AND o.plays >= 3
   JOIN users u      ON u.id = o.user_id AND u.compararme = 1 AND u.cuenta_servicio = 0
   WHERE yo.periodo = ? AND yo.user_id = ? AND yo.artista IN (/* <= 50 */)
   GROUP BY yo.artista;
   ```
   - Los dos lados van por la PK `(periodo, artista, user_id)`.
   - Medido: 0,03 ms por artista. Para 50 se estima en < 2 ms, **sin medir**.
3. **Perfil ajeno:** dos consultas de un usuario y un año por `idx_plays_user_time`, iguales en costo a las de `/resumen`, más una lectura de `fan_conteo`. Siempre con `LIMIT 5`.
4. **Lista de perfiles:** un `SELECT` sobre `users` con columnas nombradas, nunca `SELECT *` (`users/service.js:143-146`). Tope de 500 filas.
5. **Reconstrucción:** solo en trozos de (usuario, año) con `setImmediate`, fuera del arranque, con aviso en el log si un trozo pasa de 100 ms (§1.4). Después de la primera corrida en producción conviene mirar el pulso del event loop (`estado/muestreo.js`).
6. **Frecuencia por usuario**, no por IP: con Cloudflare Access cada petición ya tiene `req.user.id`.
   - Va en un helper nuevo, `limitePorUsuario`, gemelo de `limitePorIp` (`auth/rate-limit.js:39-63`), en memoria y con barrido.
   - `/api/perfiles` y `/api/perfiles/:id`: **60/min compartidos**.
   - `PUT /api/me/privacidad`: **20/min**.
   - `/api/plays/resumen?cap=fans`: sin límite nuevo, porque lo que se agrega es una lectura indexada.
7. **Base ocupada:** las lecturas no se traban en WAL. Las dos escrituras nuevas (el upsert del `POST /plays` y `PUT /privacidad`) pasan por `reintentarSiOcupada` (tope de 250 ms sin bloquear) y, si no se suelta, dan **500 con `Retry-After`**, nunca 503.

---

## 8. Riesgos que quedan

- **Deducción en un grupo chico.** Quien sabe que solo 3 personas escuchan a X puede deducir el orden. El mínimo de 3 fans y las 3 escuchas lo reducen, pero no lo eliminan (B-social).
  - Además, un perfil visible muestra el lugar de esa persona («Fan #1 de 7»). Comparado con el propio («Fan #2 de 7»), deja saber quién escucha más a X. La persona lo aceptó al hacer visible su perfil, pero **el aviso tiene que decirlo**.
- **Desfase:** un re-tag o una reasignación del escáner se ven en los lugares hasta la próxima reconstrucción, de madrugada.
- **La app de hoy no puede salirse** (§5.2): `compararme = 1` por defecto le aplica sin que vea la opción.
- **El avatar de un perfil oculto sigue accesible por id** (§6). Ya era así.

---

## 9. Dudas abiertas para Oscar

1. **Soundtracks por nombre y no por género.** Por género, Treyarch Sound (151 de 680 pistas en la base local) desaparecería del fan global. Recomendación: **por nombre**, con la lista de §1.5.
2. **¿El top 5 de un perfil excluye a «Various Artists»?** B6.6 dice «solo del fan global». La app ya los quita de sus tarjetas (`cartas.ts:160-166`). Recomendación: **excluirlos también del top del perfil**. Este contrato lo dejó literal (incluidos) hasta tu OK.
3. **«30 días» sin insignias de fan.** No hay contador por ventana y calcularla al vuelo es caro. Recomendación: **sí, sin insignias en 30 días**.
4. **Reciprocidad también en perfiles:** para ver perfiles ajenos, el tuyo tiene que ser visible. B6.3 solo hablaba de las comparaciones. Recomendación: **sí**, porque el perfil muestra más que un lugar. Si no, se borra el `estado: "activa-tu-perfil"` y el 403 correspondiente.
5. **`created_at` («miembro desde») no sale en los perfiles.** Recomendación: dejarlo fuera.

---

## 10. Para la app (`sonorarev-ios`)

| Pantalla | Usa | Notas |
|---|---|---|
| **Más › Tu año** (`app/(tabs)/more/resumen.tsx`) | `GET /api/plays/resumen?…&cap=fans` | Sumar `cap=fans` en `urlDeResumen` (`lib/resumen/periodos.ts:88-93`). Leer `fans` con un lector **aparte**, sin tocar `leerResumen` (`validar.ts:159`), para no arriesgar el `version !== 1` de la raíz. Si falta `fans` (servidor viejo), no hay insignias. Mostrar textos para `me-sali`, `cuenta-servicio`, `periodo`, `sin-datos`, y para `unico` y `pocos-fans` por artista. |
| **Tarjetas de WRAPPEDREV** (`components/resumen/compartir.tsx`, `lib/resumen/cartas.ts`) | el mismo `fans` | Ya existe `DatosFan { fan, topPorcentaje }` (`cartas.ts:173-185`): `lugar → fan`, `percentil_top → topPorcentaje`. Con `motivo ≠ null`, `SIN_FAN`. |
| **Más › Ajustes** (`app/(tabs)/more/settings.tsx`) | `GET` y `PUT /api/me/privacidad` | Una tarjeta nueva, «Privacidad», con dos interruptores, como pide el banner de `settings.tsx:1-5` («otra tarjeta, no otra pantalla»). Mostrar el aviso de §8. `apiSend` ya acepta PUT y devuelve el status y `retryAfter` (`lib/shared.ts:255-286`). Con `cuenta_servicio: true`, mostrar los interruptores desactivados con la explicación. |
| **Más › Perfiles** (nueva fila en `app/(tabs)/more/index.tsx`, junto a «Tu año», `:148-153`) | `GET /api/perfiles` | Con `estado: "activa-tu-perfil"`, un botón que lleve a Ajustes › Privacidad. Con 404 (servidor viejo), ocultar la fila o decir «todavía no disponible». |
| **Detalle de un perfil** (pantalla nueva) | `GET /api/perfiles/:id?anio=` | Selector de año con `anios`. Avatar con la URL de `avatar`. Usar `apiSend('GET', …)` para leer el `motivo` de un 403. |
| **Más › Usuarios** (solo admin, `app/(tabs)/more/users/index.tsx`) | `PATCH /api/admin/users/:id { cuenta_servicio }` | Un interruptor «Cuenta de servicio». |

Todo es JS, sin módulos nativos nuevos: debería poder salir por OTA. **No lo comprobé.**

## 11. Para la web (`music-client`)

| Pantalla | Usa | Notas |
|---|---|---|
| **Ajustes** (`components/Settings.jsx`) | `GET` y `PUT /api/me/privacidad` | La misma tarjeta «Privacidad» que la app. Es **la única vía** para quien usa la app de hoy (§5.2). |
| **Perfiles** (vista nueva) | `GET /api/perfiles` y `GET /api/perfiles/:id?anio=` | Sumar `perfiles` a `KNOWN_VIEWS` (`utils/routes.js:39`), al mapa de vistas de `Layout.jsx` (cerca de `:156`) y a la barra lateral. URLs `/perfiles` y `/perfiles/:id` (Modelo 2, nav-lab). |
| **Tu año / fan global** | — | **La web no tiene «Tu año»** (no aparece en `music-client/src`), así que en esta fase no usa `cap=fans`. Si un día lo tiene, lo pide igual que la app. |
| **Admin de usuarios** | — | La web no tiene panel de usuarios: la marca de servicio se pone desde la app (Más › Usuarios) o el CLI. |

---

_Escrito el 2026-12-06 sobre `main` `ab4d3b7`, en la rama `feat/social-contrato`. Solo documento: no se tocó servidor, web ni app._
