# Modo DJ: guía para testers (V1.0, SonoraRev 1.47.0)

Gracias por probarlo. Esta guía dice qué necesitas, cómo conectarte y qué contarnos si algo falla.

## Qué necesitas

- **Una computadora con Edge o Chrome**, con la ventana ancha. En el teléfono, o en una ventana angosta, el Modo
  DJ solo muestra «El Modo DJ es solo para escritorio».
- **Tu cuenta de SonoraRev.** El Modo DJ está en el menú de la izquierda: «Modo DJ».
- **Audífonos**, si quieres escuchar una canción antes de que suene en las bocinas (el «cue», más abajo).
- **Opcional:** una controladora **Pioneer DDJ-400**. Sin controladora todo se maneja con el ratón.

Permisos que te puede pedir el navegador:
- **Micrófono:** solo para mostrar los **nombres** de tus salidas de audio. No se graba nada: el micrófono se
  cierra al instante. Sin ese permiso no puedes elegir la salida de los audífonos, pero el resto funciona.
- **MIDI:** solo si conectas la DDJ-400.

Si tienes una radio abierta (tuya o de alguien más), el Modo DJ solo dice «Sal de la radio para usar el Modo
DJ». Termina o sal de la radio y vuelve a entrar.

Al entrar al Modo DJ se pausa lo que estuviera sonando. Cuando salgas, dale play para seguir escuchando.

## Lo básico

1. Busca una canción en la lista de abajo y pulsa **A** o **B** para cargarla en ese deck.
2. Dale **play** en cada deck. La barra del deck sirve para moverte dentro de la canción.
3. En **Mezcla**: el volumen de A y de B, el **crossfader** (de A a B) y el **filtro** (hacia un lado quita
   agudos y hacia el otro, graves). **Doble clic** en un control lo regresa a su valor normal.

## Conectar la DDJ-400

1. Conecta la DDJ-400 por USB a la computadora.
2. En el Modo DJ, en **Mezcla**, pulsa **«Conectar DDJ-400»** y acepta el permiso de MIDI.
3. Tiene que decir **«Conectado: DDJ-400»**. Si dice «Esperando el DDJ-400…», revisa el cable y que esté
   encendida.

En esta versión la controladora mueve **cuatro** cosas: el fader de volumen de cada canal (A y B), el crossfader
y una perilla de filtro. Los controles de la pantalla se mueven junto con los de la controladora.
**Play, Cue, cargar canciones, los platos y los demás botones de la DDJ-400 todavía no hacen nada:** esas cosas
se hacen con el ratón. Solo funciona con la DDJ-400; otras controladoras no se reconocen.

## Escuchar en audífonos antes de mezclar (cue)

1. Baja a **«Audífonos (cue)»** y pulsa **«Ver salidas de audio»** (aquí sale el permiso de micrófono).
2. Elige la salida donde están tus audífonos y los **canales**:
   - **Canales 1-2:** unos audífonos o una tarjeta de sonido aparte (por ejemplo, unos audífonos USB).
   - **Canales 3-4:** la salida de audífonos de una mezcladora DJ. **Con la DDJ-400 es «Línea (2- DDJ-400)» con
     canales 3-4.**
   - **Ojo con las tarjetas de varios canales, como una Sound Blaster:** ahí los canales 3-4 son el centro y el
     subwoofer de tus bocinas, no unos audífonos. Con una tarjeta así, usa 1-2.
3. Pulsa **«Usar»**. Si eliges 1-2 en la misma salida por la que ya suenan las bocinas, te pregunta antes
   («Usarla igual»), porque el cue se oiría en las bocinas.
4. Con el botón **«Cue»** de un deck oyes esa canción en los audífonos. El cue arranca apagado y no se oye con
   el deck en pausa: dale play y baja su volumen o el crossfader para que no salga por las bocinas.
5. **Desfase:** si audífonos y bocinas no suenan al mismo tiempo, ajústalo con **−1** y **+1** (milisegundos)
   hasta que suenen juntos. Cada cambio corta el cue un instante; es normal.

La próxima vez que entres, el Modo DJ recuerda la salida que elegiste y su desfase. «Quitar salida» la olvida.
Si desconectas la salida de los audífonos, el cue se apaga y **no** se pasa a las bocinas; al reconectarla dice
que el cue está listo (apagado).

## Teclado y recargar

- **Enter** activa el botón que tengas seleccionado (Cue, Play, etc.). **Espacio no**, a propósito: así no se
  dispara nada por accidente mientras mezclas.
- En el Modo DJ, Espacio, ←, →, M y F no controlan el reproductor normal.
- **Recargar la página (F5) quita las canciones cargadas en los decks.** La salida de audífonos y el desfase sí
  se conservan.

## Lo que todavía NO tiene (V1)

- Sin sync (ajustar el ritmo de una canción al de la otra).
- Sin loops ni hot cues.
- Sin platos (jog wheels).
- Sin ecualizador (graves, medios, agudos por separado) ni efectos.
- Canciones de **hasta 15 minutos**. Con una más larga dice «El Modo DJ carga pistas de hasta 15 minutos» y
  no la carga.

No hace falta reportar lo de esta lista: ya sabemos que falta.

## Qué reportar cuando algo falle

Cuéntanos:
1. **Qué hiciste**, paso por paso, y **qué esperabas** que pasara.
2. **Qué pasó**: el texto exacto del aviso, si salió alguno (mejor con una captura de pantalla).
3. **Navegador y versión** (Edge o Chrome) y si usabas la DDJ-400.
4. **La salida de audífonos** que elegiste, con sus canales (1-2 o 3-4), y el desfase que tenías.
5. **Si se oía algo donde no debía** (el cue en las bocinas, la música normal encima de los decks) o **no se oía
   algo que sí debía**.
6. Si puedes repetirlo: **cada vez** o **solo a veces**.
