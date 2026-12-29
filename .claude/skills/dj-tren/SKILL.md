---
name: dj-tren
description: Reglas fijas para avanzar el Modo DJ web de SonoraRev en modo tren (varios bloques seguidos en un solo encargo, un reporte al final). Usala cuando el encargo diga DJ-TREN o liste bloques del Modo DJ sin repetir las reglas; el encargo solo trae los bloques y lo que cambie.
---

# DJ Tren - reglas de un lote de bloques

El encargo lista los bloques. Todo lo de aca vale sin que se repita; si el encargo dice otra cosa, manda el encargo.
El contrato de como es el Modo DJ esta en `dj-lab`; aca solo esta como se trabaja un lote.

## Donde
- Worktree `C:\Dev\MusicPlayer-dj`, rama `feat/web-dj2`. Si la sesion esta en otra carpeta: rutas absolutas y `git -C`.
- Paso 0: apagar el ambiente (`.dj-local\ambiente\Apagar DJ.cmd`), rama, HEAD esperado, arbol limpio, puertos y bloqueo
  del runner. Si algo no cuadra, parar y decirlo.

## Permisos
- Los bloques van seguidos, sin esperar revision. Un solo reporte al final.
- Commit y push a `feat/web-dj2` al cerrar cada bloque, SOLO si el encargo lo da. Nunca merge, tag, deploy ni main.
- Se puede tocar `music-client/src/djrev`, `music-client/src/dj` y sus pruebas en `.claude/`.
- Borrar: solo lo que el encargo nombra.

## Prohibido
- `config.ts`, `.env`, `.dj-local\secretos`, PlayerContext, `music-server`, `package-lock.json`, dependencias nuevas.
- `git stash`, `git add .`, `--amend`, `--no-verify`, `--force`, `git clean`, `git reset --hard`, `git checkout .`,
  `sed -i`. Matar procesos por puerto o por nombre.

## Invariantes del producto
- El master nunca llama a `setSinkId`. El cue de audifonos es opt-in y arranca apagado.
- Ningun contexto de audio sin un gesto del usuario. Todo cambio de un AudioParam va con rampa.
- Nada de React por cuadro: rAF y refs.
- Todo lo nuevo va en el chunk diferido del DJ: el JS y el CSS iniciales no crecen.
- Diseno original, sin nombres de fabricantes en codigo ni interfaz (el aparato es "la DDJ").
- En la interfaz, "Cue" es solo el CUE de transporte; lo de los audifonos se llama "Audifonos".
- No se muestran controles de funciones que no existen.

## Como se prueba
- En un lote, esto reemplaza al ritmo de la seccion 7 de dj-lab (corrida sin banderas y dj-matriz en cada commit): lo
  completo se corre una vez, al final. Un bloque que cambia el layout corre ademas dj-matriz antes de su commit.
- Agentes en paralelo solo para lecturas. `dj-qa` antes de cada commit.
- Por bloque: build, dj-unit y los casos nuevos de dj-func. Mutaciones solo para reglas de audio y MIDI, 3 a 5 por
  bloque, con `--solo` y `--cortar`. Un solo runner a la vez, con `MUSIC_DB_PATH` a la base de `.dj-local\datos`.
- Las citas de dj-lab se remapean en el mismo commit y `citas-dj-lab.mjs` queda en verde. GUARDA COMMIT antes de cada
  commit, sola y sin pipe.
- Al final: UNA corrida completa sobre el arbol sin mutar (build, routes-unit, dj-unit, dj-func, dj-matriz, citas). Un
  solape nuevo se arregla; no se agrega a CONOCIDOS.
- Si un bloque falla: no se commitea, se deja limpio lo suyo, se sigue con los que no dependan de el y se reporta.

## Reporte
- Empieza con "Veredicto:". Tabla por bloque: hecho o no, sha, pruebas.
- Que va a ver Oscar distinto. Capturas a 1440x900 en `.claude/tools/snap/shots/` con su ruta.
- Prueba fisica de maximo 6 pasos (`Levantar DJ.cmd`). Lo que NO se midio.
