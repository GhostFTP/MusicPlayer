# Changelog

Novedades destacables de **SonoraRev**. El formato sigue
[Keep a Changelog](https://keepachangelog.com/es/1.1.0/).

## [1.52.0] - 2026-12-31

### Nuevo
- **SYNC empareja las dos canciones por ti.** Un toque iguala la velocidad de un deck con la del otro y, si las dos
  están sonando, junta sus golpes. Si las velocidades son muy distintas, te avisa y no cambia nada.
- **Ves el ritmo de cada canción.** La página calcula sus BPM y marca los golpes con rayas sobre la onda. Si el cálculo
  no quedó bien, lo puedes corregir ahí mismo.
- **Diez formas de ver la onda.** En el menú «Onda» eliges la que más te guste: barras, puntos, por frecuencias y más.
- **TONO: cambia la velocidad sin cambiar la nota.** Con el botón encendido, la canción va más rápido o más lento sin
  oírse más aguda ni más grave. La primera vez necesita internet.
- **Los pads hacen más cosas.** Además de saltar a tus puntos, repiten un pedazo justo al ritmo, saltan hacia adelante
  o hacia atrás por tiempos y tocan tus propios sonidos: hasta ocho, que se guardan en ese navegador.
- **Efectos al ritmo de la canción:** eco, reverb, flanger, corte y filtro. Van en un deck o en toda la mezcla.
- **Graba tu mezcla.** Toca «Grabar» y, al terminar, se descarga en un archivo WAV.
- **Scratch.** Agarra el disco por el centro y muévelo: la canción suena con tu mano, como en un tocadiscos. En la
  controladora, toca la cara de arriba del plato (la Party Mix no lo detecta: ahí solo empareja).
- **Más controladoras.** Además de la DDJ-400, ahora se reconocen la DDJ-REV1, la DDJ-FLX4, la DDJ-SB3, la DDJ-SB2, la
  DDJ-200, las Inpulse 200, 300 y 500, las Mixtrack Pro FX y Platinum FX y la Party Mix. No todas mueven todo: depende
  de los botones que traiga cada una.
- **Los decks 3 y 4** de la DDJ-REV1, la DDJ-SB3, la DDJ-SB2 y la Mixtrack Platinum FX mueven los mismos dos decks: el 3
  es el A y el 4 es el B.

### Mejorado
- El botón para conectar tu controladora ahora se llama «Conectar controladora», porque sirve para varios modelos.
- SYNC y los pads también se manejan desde la controladora. En varias, también los efectos.

### Para tener en cuenta
- **Para emparejar a mano, gira el disco por la orilla.** Antes servía cualquier parte; ahora el centro es para el scratch.
- SYNC, los bucles y los saltos por tiempos necesitan que la canción tenga un ritmo claro. Si junto a los BPM sale «≈»,
  corrígelos primero.
- Las controladoras nuevas y varios botones nuevos de la DDJ-400 todavía no se prueban con el aparato real. Si uno no
  responde, avísanos.

## [1.51.0] - 2026-12-28

### Nuevo
- **El Modo DJ ahora tiene platos.** Cada deck muestra un disco que gira con la canción. Con la música sonando, al
  girarlo la adelantas o la atrasas un poquito, para emparejarla con la otra; en pausa, sirve para buscar un punto.
- **Ves la música venir.** Arriba de los decks se dibujan las ondas de las dos canciones: lo que está en el centro es
  lo que suena en ese momento.
- **Ocho botones para saltar a tus partes favoritas.** Toca un botón vacío, de la A a la H, y guarda el punto donde va
  la canción. Tócalo otra vez y salta ahí. Se quedan guardados en ese navegador para la próxima vez. Para borrar uno,
  mantén Shift y haz clic.
- **Más rápido o más lento.** Cada deck tiene un control de velocidad (el tempo) para que las dos canciones vayan
  parejas. Al cambiar la velocidad también cambia un poco el tono, como en un tocadiscos.
- **Repite un pedacito.** Con IN marcas dónde empieza, con OUT dónde termina, y esa parte se repite sola. RELOOP sale de
  la repetición o vuelve a entrar.
- **Medidores de volumen.** Unas barras muestran qué tan fuerte suena cada canción y la mezcla completa. Si sale
  «SATURA», baja un poco el volumen.
- **Más control del sonido.** Cada deck tiene sus perillas de agudos, medios, graves y filtro, y otra para emparejar el
  volumen de las canciones.
- **Botón CUE.** Mantenlo apretado para escuchar desde un punto; al soltarlo, la canción regresa ahí.
- **Elige el color de cada deck.** Toca su letra, A o B, y escoge el que te guste.

### Mejorado
- **Haces mucho más desde la controladora.** Además del volumen y el filtro, ahora sirven sus platos, el play, los
  botones para saltar, la velocidad y la repetición. También puedes buscar una canción en la lista y cargarla sin tocar
  el ratón. Si ese deck está sonando, te avisa y no la cambia.
- **Los decks se acomodan mejor.** El mezclador queda en medio de los dos, y todo se reacomoda si la ventana es más chica.

### Para tener en cuenta
- Los botones para escuchar en audífonos ahora se llaman «Audífonos A» y «Audífonos B», y están en el mezclador. «CUE» es
  otra cosa: el botón que regresa la canción a su punto.

## [1.50.0] - 2026-12-28

### Nuevo
- **La app de Android se descarga desde Ajustes.** En Ajustes hay una tarjeta nueva, «App para Android», con la
  versión, el tamaño y el botón «Descargar». Es la misma app de siempre: se instala encima y no se pierde nada.
- **La app de Android avisa sola cuando hay una versión nueva**, con un botón para bajarla.

### Técnico
- `GET /api/app/android` contesta la versión más nueva que haya en `data/apk/`, y `GET /api/app/android/apk` la
  descarga. Las dos piden sesión. El enlace de descarga vence a los 15 minutos y no lleva la sesión.
- `scripts/subir-apk.mjs` baja un APK de EAS, lo sube al servidor, comprueba que llegó igual y borra la copia.

## [1.49.0] - 2026-12-28

### Técnico
- **Niveles precalculados para los medidores de la app.** `npm run niveles` calcula de cada canción el volumen
  izquierdo y derecho y doce barras, 20 veces por segundo, y los guarda en `data/niveles/`. Corre aparte del
  servidor, de a una canción y con prioridad baja; se puede cortar y volver a correr, y una canción dañada se
  anota y no lo detiene. No cambia la base ni la reproducción.
- Nueva ruta `GET /api/tracks/:id/niveles`, con la misma sesión que el audio. Contesta `404` si la canción
  todavía no tiene niveles.
- La imagen de Docker ahora trae ffmpeg, que usa solo ese comando.

### Para tener en cuenta
- Por ahora no se ve nada distinto: la app va a mover sus medidores con estos datos en una versión próxima.

## [1.48.0] - 2026-12-10

### Nuevo
- **Modo DJ.** En el menú hay una opción nueva, «Modo DJ», para mezclar canciones de tu biblioteca como en una
  consola de DJ. Al entrar se pausa lo que estuviera sonando; cuando salgas, dale play para seguir escuchando.
- **Dos decks con tu música.** Busca en tu biblioteca y carga una canción en el deck A y otra en el B con los
  botones «A» y «B» de cada canción. Cada deck tiene su botón de reproducir, uno para volver al inicio y una
  barra para moverte dentro de la canción.
- **Mezcla con el ratón o con la controladora.** Cada deck tiene su volumen, el crossfader pasa de una canción
  a la otra y el filtro les quita graves o agudos. Todo se mueve con el ratón o con una controladora Pioneer
  DDJ-400 conectada por USB: con «Conectar DDJ-400», sus perillas y faders mueven los mismos controles que ves
  en pantalla.
- **Escucha en tus audífonos antes de mezclar.** En «Audífonos (cue)» eliges una segunda salida de audio, por
  ejemplo la de audífonos de la DDJ-400, y con el botón «Cue» de cada deck oyes esa canción solo en tus
  audífonos, sin que suene en las bocinas. Si audífonos y bocinas no suenan al mismo tiempo, ajusta el desfase
  de milisegundo en milisegundo. La próxima vez que entres, el Modo DJ recuerda la salida que elegiste y su
  desfase.

### Para tener en cuenta
- **Es para la computadora, en Edge o Chrome.** En pantallas angostas, como la del teléfono, el Modo DJ solo
  avisa que es para escritorio.
- **No se usa con una radio abierta.** Si estás transmitiendo o escuchando una radio, el Modo DJ te pide que
  salgas de la radio primero.

## [1.47.0] - 2026-12-10

### Nuevo
- **Playlists borradas en Ajustes: lo que borras se guarda 30 días y lo puedes restaurar o borrar para siempre.**
- **Al borrar una playlist sale un aviso con «Deshacer».**

### Corregido
- **Si borrar o restaurar una playlist falla, ahora te avisa en vez de quedarse callado.**
- **«Mis favoritos» no se puede borrar ni renombrar desde ningún lado, tampoco desde la app.**

## [1.46.4] - 2026-12-09

### Corregido
- **El corazón se enciende al instante al agregar una canción a «Mis favoritos» desde el «+» o desde el menú, y se
  apaga al quitarla desde la playlist.**
- **Si cambias tus favoritos en otra pestaña o en el teléfono, la web se pone al día al volver a ella.**

## [1.46.3] - 2026-12-07

### Corregido
- **Borrar una playlist desde su tarjeta ahora pide confirmación.** Antes bastaba tocar el bote de la tarjeta
  para borrarla. Ahora te pregunta, con el nombre de la playlist, y «Cancelar» no borra nada.
- **«Mis favoritos» ya no se puede borrar ni renombrar; su emoji sí se puede cambiar desde el detalle.**

## [1.46.2] - 2026-12-02

### Corregido
- **Ya no dice «Esta canción cambió en la biblioteca» cuando no es cierto.** Si agregabas una canción a una
  playlist o a «Mis favoritos» justo mientras se actualizaba la biblioteca, salía ese aviso aunque la canción
  seguía igual, y no se agregaba. Ahora la web espera un momento y la agrega sola, sin avisarte nada. Si aun
  así no puede, te dice «No se pudo agregar a la playlist.» y puedes volver a intentarlo.
- **Las escuchas ya no se pierden.** Lo que escuchabas mientras se actualizaba la biblioteca podía no quedar
  guardado, y faltaba en lo más escuchado y en tu Resumen del año. Ahora la web y la app lo guardan y lo
  vuelven a mandar hasta que entra, sin contar nada dos veces.
- **Lo que agregas en la app sin conexión ya no se pierde.** Si guardabas favoritos o agregabas canciones a una
  playlist sin señal, y la app los mandaba justo mientras se actualizaba la biblioteca, algunos se daban por
  perdidos («no se encontraron») aunque las canciones existían. Ahora la app los conserva y los vuelve a mandar.
- **Las canciones nuevas ya no se quedan fuera.** Si alguien estaba usando SonoraRev mientras se actualizaba la
  biblioteca, algunas canciones nuevas podían no aparecer hasta la siguiente actualización. Ahora entran todas.
- **El servidor es más estable.** Ciertos datos raros al iniciar sesión, al entrar con Google por primera vez o
  al pedir una carátula podían reiniciar el servidor, y se cortaban la música y las radios de todos. Ya no pasa.

## [1.46.1] - 2026-12-01

### Mejorado
- **El apartado Radio se ve más claro.** Es la misma radio, mejor acomodada: lo importante queda arriba y a la
  vista, en la computadora y en el teléfono.
- **Todo lo de tu radio, arriba.** Si transmites, el primer recuadro dice que estás en vivo y muestra las caras
  de quienes te escuchan, cuántos son y tu código, ahora más chico, con un botón para copiarlo y otro para copiar
  el enlace. Ahí mismo está «Terminar radio», que sigue preguntando antes de cerrarla.
- **Lo que suena, en grande.** La portada y el título de la canción ahora se ven grandes, tanto si transmites
  como si escuchas, con sus botones debajo.
- **Si escuchas, una cabecera más corta.** «La radio de …», «En vivo», cuántos escuchan y «Salir» van juntos
  en una sola línea, sin empujar lo demás hacia abajo.
- **Si moderas, tus botones quedan claros.** «Pausar para mí» va aparte, y lo que cambia la radio de todos
  («Siguiente» y «Pausar la radio») va junto, debajo de «Para todos».
- **«Quién escucha», más compacto.** Si transmites, el título ya dice cuántos son y caben más personas a la
  vista, con «Hacer moderador» y «Quitar rol» como botones discretos.
- **«Lo que pasó» ya no se llena de lo mismo.** Si alguien hace lo mismo varias veces seguidas, sale una sola
  línea con «5 veces», y cada línea dice hace cuánto pasó: «ahora», «hace 3 min», «hace 2 h».
- **En el teléfono, los avisos ocupan una sola línea.** Debajo de las pestañas ves lo último que pasó en la
  radio y hace cuánto, sin quitarle espacio a lo demás.
- **Textos más claros.** Cuando alguien pide una canción, ahora dice «Sonia pidió …» en lugar de «Sonia puso … a
  continuación»; si la pides tú, «Pediste …».

### Corregido
- **La pestaña Gente y la cabecera ya cuentan lo mismo.** En el teléfono, si escuchabas una radio, la pestaña
  Gente decía una persona más que la cabecera. Ahora las dos dicen cuántos escuchan, contigo incluido.
- **Ya no aparece «Unirse» mientras escuchas.** Si ya estabas en una radio, la tarjeta para unirse a otra seguía
  ahí sin hacer falta.

## [1.46.0] - 2026-11-25

### Nuevo
- **Inicia una radio eligiendo qué suena.** En Radio, «Inicia tu radio» ahora te deja elegir: lo que estás
  escuchando, un mix de toda tu biblioteca, una de tus playlists, un álbum, un género o un año. Ya no hace
  falta tener algo sonando antes. Si la radio no se pudo abrir, lo que elegiste sigue sonando solo para ti y
  puedes volver a intentarlo con «Reintentar».
- **La radio, siempre a la vista.** Mientras estás en una radio, la barra del reproductor muestra «Tu radio»
  si la transmites, o «Radio de …» con el nombre de quien la transmite si la escuchas. Al tocarlo vuelves al
  apartado Radio. En el teléfono también aparece, en la barra pequeña, sin tapar los botones.

### Mejorado
- **El apartado Radio, renovado para quien transmite.** El código de tu radio se ve grande y partido en
  dos, fácil de dictar en voz alta, con «Copiar código» y «Copiar enlace». Ves lo que suena con su portada
  y cuánto lleva, y desde ahí puedes «Pausar para todos» o pasar a la «Siguiente». Debajo está la fila: las
  canciones que pidieron quienes moderan, en el orden en que van a sonar, con quién pidió cada una y
  «Quitar»; después sigue tu música. También ves quién te escucha (ya no te cuenta a ti), con «Hacer
  moderador» y «Quitar rol», y lo que pasó en la radio. En la computadora todo se reparte en dos columnas
  y aprovecha la pantalla; en el teléfono va en pestañas: Radio, Fila y Gente.
- **Terminar la radio pregunta antes.** «Terminar radio» te pide confirmar y te dice a cuántas personas se
  les va a cerrar.
- **El apartado Radio, renovado para quien escucha.** Arriba dice «La radio de …», que está en vivo y
  cuántos escuchan contigo, con «Salir de la radio» a la mano. Ves lo que suena con su portada, quién la
  pidió y cuánto lleva, lo que suena después, quién está en la radio (quién transmite, quién modera y tú) y
  lo que pasó. «Pausar para mí» te pausa solo a ti; para volver al vivo, «Volver al vivo». Si moderas, ahí
  mismo tienes «Siguiente» y «Pausar la radio». En el teléfono va en pestañas: Radio y Gente.
- **Unirse es más fácil.** El código se escribe en seis casillas, en mayúsculas solas, y puedes pegar el
  mensaje entero que te mandaron: se queda solo el código. «Unirse» te mete directo a la radio, y si no se
  puede (el código no existe, la radio ya terminó o está llena) te lo dice ahí mismo.
- **Los enlaces de invitación se entienden mejor.** Si abres el enlace de una radio, ves «Te invitaron a
  escuchar», el código grande y «Escuchar». Si traes otro código, al lado puedes escribirlo.
- **Menos tarjetas que estorban.** Mientras escuchas una radio ya no aparece «Tu radio» apagada, y mientras
  transmites ya no aparece «Unirse con código».

### Para tener en cuenta
- Si eliges algo distinto de «Lo que estoy escuchando» para tu radio, eso reemplaza tu cola, y al terminar
  la radio no vuelve. La radio te lo avisa antes de empezar.
- Al escuchar la radio de alguien, tu cola se guarda y vuelve al salir, como hasta ahora.
- En la fila solo están las canciones que piden quienes moderan (y las que tú pones «a continuación»).
  Quien solo escucha todavía no puede pedir canciones.
- «La pidió …» aparece para lo que se pidió mientras estabas en la radio; si entras después, puede no
  aparecer.
- Si alguien no puede moderar (por ejemplo, porque escucha desde la app de iPhone), sale «Solo escucha»
  después de intentar nombrarlo.
- En la barra pequeña del teléfono hay poco espacio: si el nombre de quien transmite es largo, se corta
  con «…».

## [1.45.2] - 2026-11-25

### Nuevo
- **Si moderas una radio, puedes pasar a la siguiente canción desde el reproductor.** El botón
  «Siguiente» de la barra de abajo, de la pantalla de reproducción y de la barra pequeña del teléfono,
  deslizar la carátula hacia la izquierda y el «siguiente» de la pantalla bloqueada, los auriculares o el
  auto ahora cambian la canción para todos los que escuchan, igual que «Siguiente canción de la radio».
  «Anterior» no hace nada, porque la radio no tiene anterior.

### Corregido
- **Si solo escuchas la radio, «Anterior» y «Siguiente» ya no te cambian la canción por unos segundos.**
  Antes saltaban a otra canción y a los pocos segundos volvías a la de la radio. Ahora, en el reproductor
  están apagados y, si pasas el puntero por encima o usas un lector de pantalla, dicen «Estás en la radio
  de …». Deslizar la carátula ya no la mueve, y en la pantalla bloqueada, los auriculares o el auto esos
  dos botones desaparecen o dejan de hacer algo, según lo que permita cada aparato.

## [1.45.1] - 2026-11-24

### Corregido
- **En la radio, los menús ya no prometen lo que no pueden hacer.** Si escuchas la radio de otra
  persona, «Reproducir a continuación» y «Agregar a la cola» decían que la música quedaba en tu cola,
  pero se perdía en cuanto cambiaba la canción de la radio. Pasaba en los menús de una canción, un álbum,
  un artista, un género, un año y un video, y también al arrastrar algo a la cola. Ahora, en su lugar,
  los menús dicen «Estás en la radio de …», con el nombre de quien transmite, y al arrastrar sale ese
  mismo aviso. Si moderas la radio, también ves esa línea, salvo en el menú de una canción, donde sigues
  teniendo «En la radio» como hasta ahora.
- **Si pones otra canción mientras escuchas la radio, te dice por qué vuelves.** Si tocas otra canción,
  o pasas a la siguiente con los botones del reproductor, a los pocos segundos regresas a lo que suena en
  la radio. Ahora un aviso te lo dice: «Volviste a la radio de …», y te recuerda que para escuchar otra
  cosa tienes que salir de la radio. Sale como mucho una vez cada 30 segundos, y no cuando la radio
  cambia de canción por su cuenta.

## [1.45.0] - 2026-11-23

### Nuevo
- **Moderar la radio.** Si transmites una radio, puedes elegir hasta 3 personas de las que te están
  escuchando para que te ayuden a llevarla: en tu tarjeta de la radio, junto a cada oyente, aparece
  «Hacer moderador». Quien modera puede pasar a la siguiente canción, pausar y seguir desde su vista
  de Radio, y desde el menú de cualquier canción, «En la radio» → «Poner a continuación» o «Poner
  ahora».
- **Todos ven quién hizo qué.** Cuando alguien que modera pausa, salta o pone una canción, todos los
  que escuchan ven quién fue. Si te nombran moderador, o dejas de serlo, te llega un aviso.
- **Las canciones pedidas suenan en el orden en que llegaron.** Si quienes moderan ponen varias
  canciones «a continuación», suena primero la que se pidió primero, como en una fila. Cada persona
  puede tener hasta 3 canciones esperando su turno.

### Cambiado
- **El aleatorio se ve en la cola.** Al encender el aleatorio, la cola se revuelve de verdad: lo que
  ves en ella es lo que va a sonar, en ese orden. «Anterior» regresa a la canción que acaba de sonar,
  y si repites toda la cola, la siguiente vuelta repite el mismo orden. Al apagarlo, la cola vuelve a su
  orden y lo que agregaste mientras tanto queda al final.
- **«Reproducir» toca la lista en orden.** El botón «▶ Reproducir» de un álbum, un género o una
  playlist, y «Reproducir álbum», «Reproducir todo», «Reproducir género» y «Reproducir año» del menú,
  apagan el aleatorio si estaba encendido. Para revolver, usa «Mix aleatorio», o toca una canción con
  el aleatorio encendido: suena esa y el resto va revuelto detrás.

### Para tener en cuenta
- En tu propio reproductor, «Reproducir a continuación» sigue como siempre: la última que pones es la
  primera que suena. La fila por orden de llegada es solo para lo que piden quienes moderan la radio.
- Si alguien que modera ya tiene 3 canciones esperando, la siguiente que pida no entra; por ahora solo
  se entera porque, al rato, le aparece «No se aplicó».
- La app de iPhone todavía no modera: si transmites desde ahí, nadie puede moderar tu radio; si
  escuchas desde ahí, te unes igual, pero no te pueden nombrar moderador.
- Moderar funciona mientras el reproductor de quien transmite siga abierto. Si cierra la pestaña, la
  radio se cierra al momento, siempre que el navegador alcance a avisar; si apaga la compu o se queda
  sin conexión, se cierra a los 5 minutos, como hasta ahora.
- Como siempre, al actualizar el servidor se cierran las radios abiertas.

## [1.44.1] - 2026-11-22

### Corregido
- **Abrir Artistas ya no deja al servidor «pensando».** Antes, al entrar a la vista Artistas, el
  servidor se quedaba ocupado unos instantes armando la lista, y lo demás que se le pidiera en ese
  momento, tuyo o de otra persona, tenía que esperar. Ahora la lista de artistas se arma mucho más
  rápido.

## [1.44.0] - 2026-11-20

### Nuevo
- **Estado del servidor en Ajustes.** Hay una tarjeta nueva, «Servidor», que dice si el servidor
  funciona con normalidad, va lento o tiene problemas, qué versión tiene, desde cuándo está
  encendido y hace cuánto se actualizó el dato. Se revisa sola cada 30 segundos mientras la tienes
  a la vista. Mide solo el servidor, no tu conexión: si no llega ninguna respuesta, dice «Sin
  respuesta».
- **«Copiar diagnóstico».** Un botón en la misma tarjeta copia ese estado como texto, listo para
  pegarlo en un mensaje a quien te lo pida. Lleva la fecha, el estado, las versiones y el navegador
  que usas; no lleva contraseñas, tu nombre ni tu correo. Si el navegador no deja copiar solo, el
  texto aparece seleccionado para que lo copies a mano.

### Para quien administra el servidor
- **«Ver detalle (admin)»**, plegado debajo de la tarjeta, con una gráfica de cuánto se atrasó el
  servidor en la última hora y su peor momento, la memoria que usa, el tamaño de la base de datos,
  cuántas canciones tiene y cuándo fue el último escaneo, y cuántos errores hubo desde que arrancó.
  Con el detalle abierto, «Copiar diagnóstico» lleva también esos números.

### Para tener en cuenta
- Los límites de «Va lento» y «Con problemas» son provisionales: se van a ajustar con lo que el
  servidor mida en sus primeras semanas.

## [1.43.1] - 2026-11-20

### Corregido
- **Agregar a una playlist ya no falla en silencio.** Si no se puede agregar una canción desde el
  botón «+» del reproductor o desde el menú de una canción, ahora aparece un aviso que dice por qué:
  «Esta canción cambió en la biblioteca. Recarga la página para agregarla.» (la canción se movió o
  se renombró en el servidor mientras la página estaba abierta), «Esa playlist ya no existe.» (y la
  lista se actualiza) o «No se pudo agregar a la playlist.». Antes el «+» no decía nada y dejaba un
  error en la consola.
- **El corazón de «Mis favoritos»** da ese mismo aviso cuando la canción cambió en la biblioteca, y
  ya no confunde ese caso con que borraron la playlist: no la vuelve a buscar ni repite el envío.
- **Crear una playlist con una canción ya no deja el nombre puesto si falla a medias.** Si la
  playlist se crea pero no se puede agregar la canción, aparece el mismo aviso, el formulario se
  limpia y la playlist nueva (vacía) sale en la lista, para no crearla dos veces con el mismo nombre.

## [1.43.0] - 2026-11-14

### Nuevo
- **La sesión se renueva.** `POST /api/auth/renovar`: con una sesión vigente devuelve una nueva
  de 90 días y tus datos (`{ token, me }`, como el login con Google). La app la va a pedir
  cuando a la suya le queden menos de 60 días: mientras la abras al menos una vez cada tres
  meses, no vuelves a ver el login. (La app necesita su propio cambio, aparte.)

### Cambiado
- **La sesión dura 90 días en vez de 7**, al entrar con contraseña, con Google (en la app y en
  la web) y al cambiar tu nombre o tu contraseña. Las sesiones de 7 días que ya estaban abiertas
  siguen valiendo hasta su fecha. En la web no cambia nada más: sus sesiones nuevas también
  duran 90 días.

### Para tener en cuenta
- Una sesión robada sigue viva mientras alguien la renueve; se corta borrando la cuenta o
  rotando `JWT_SECRET`, que cierra la sesión de todos.

## [1.42.0] - 2026-11-04

### Nuevo
- **Radio en la web.** En la vista Radio puedes iniciar una radio con lo que estás escuchando y te da
  un código de 6 caracteres. Quien tenga el código, o el enlace /radio/CODIGO, escucha lo mismo que tú,
  en vivo. Al salir de la radio, vuelve la cola que tenía antes, en pausa.
- **«Toca para escuchar».** Si el navegador no deja que la radio empiece a sonar sola, aparece un botón:
  con un toque, suena en vivo.

### Cambiado
- **El reproductor arranca en el punto exacto** de una canción aunque todavía no haya terminado de
  cargarla, y se da cuenta cuando el navegador bloquea el audio: el botón de play ya no queda como si
  estuviera sonando.

### Para tener en cuenta
- Las radios viven en la memoria del servidor: al desplegar una versión nueva, las que estén abiertas
  se cierran y hay que abrirlas de nuevo.

## [1.41.2] - 2026-10-31

### Corregido
- **Teclado en botones.** Si llegas a un botón con Tab, la barra espaciadora lo activa en vez de pausar
  la música. Después de un clic o un toque, Espacio sigue pausando como siempre, y dentro del reproductor
  también.

## [1.41.1] - 2026-10-30

### Corregido
- **Las teclas ya no pausan ni mueven la música cuando no corresponde.** Mientras escribes o eliges
  algo, la barra espaciadora y las flechas hacen lo de ese campo y no tocan la canción; tampoco reaccionan
  si las usas con Ctrl, Alt, Shift o Cmd, ni se repiten cuando dejas la tecla apretada.

## [1.41.0] - 2026-10-29

### Nuevo
- **Filtro «Recién añadidas».** En Biblioteca, Álbumes, Artistas, Géneros y Años, un botón deja a la
  vista solo lo último que sumaste a tu música; tócalo otra vez para volver a verlo todo.

## [1.40.2] - 2026-10-29

### Técnico
- **Preparación para abrir links de álbumes en la app de iPhone.** El servidor publica el archivo que iOS necesita para reconocer los links de sonorarev.revolution505.com. Todavía no cambia nada para ti; funcionará cuando salga la siguiente versión de la app.

## [1.40.1] - 2026-10-28

### Corregido
- **El corazón de favoritos ya no desaparece con la ventana a medio ancho**: en un ancho intermedio (como el
  de una tablet) la barra del reproductor no lo mostraba; ahora se queda a la vista, debajo del botón «+».

## [1.40.0] - 2026-10-27

### Nuevo
- **Buscar en toda tu música.** El menú tiene un botón «Buscar» nuevo (en el teléfono, un botón
  flotante junto al de Ajustes): escribes un título, un artista, un álbum, una playlist o un video y
  ves todo lo que coincide, agrupado por tipo. Puedes reproducir, abrir el menú de cada resultado o
  arrastrarlo a la cola igual que en el resto de la app. Si abres un resultado y vuelves atrás, tu
  búsqueda sigue ahí, y la música no se corta mientras buscas.

## [1.39.0] - 2026-10-19

> El locutor viene **apagado**: el servidor responde «apagado» hasta que se defina `OLLAMA_URL` en
> producción, y la app todavía no lo muestra.

### Nuevo
- **El locutor: una frase de radio nocturna para cada canción (todavía apagado).** Cuando se active,
  SonoraRev podrá presentar la canción que va a sonar con una frase corta y cálida, escrita por una
  IA que corre en tu propio servidor (Ollama: gratis y de código abierto, sin ninguna API de pago).
  Solo habla de lo que tu biblioteca ya sabe de la canción —título, artista, álbum, año y género—;
  no inventa historia, premios ni datos, y una frase que mencione algo que no está en esos datos se
  descarta. Junto a la frase, la app podrá decir cuántas veces has escuchado esa canción, con un
  texto fijo, sin IA. **La música nunca espera a la IA**: si la frase todavía no está lista se genera
  en segundo plano y llega la siguiente vez que suene esa canción.

### Técnico
- Endpoint nuevo `GET /api/tracks/:id/locutor` → `{ estado, frase, escuchas, reintentar_s? }`, con
  cinco estados: `apagado`, `generando`, `lista`, `sin-frase` y `limite`. Siempre contesta al
  instante. Contrato en el README.
- Cadena: `src/locutor/hechos.js` (datos de catálogo, puro) → `src/locutor/frase.js` (mensajes,
  extracción y validación que falla cerrado, puro) → `src/ia/ollama.js` (cliente con timeout,
  lectura acotada a 64 KB y cortacircuitos: 3 fallos seguidos abren 60 s) →
  `src/locutor/servicio.js` (cola de un solo vuelo, caché, cupos) → `src/api/locutor.js`.
- El conteo de escuchas son las escuchas **previas** del usuario y sale de una plantilla fija; el
  modelo nunca lo ve. La app registra una escucha a la mitad de la pista, así que hay que pedir la
  frase al empezar la pista.
- Cola de un solo vuelo (Ollama corre con una petición a la vez) con tope de 20 pendientes;
  caché por pista con huella de los datos, del modelo y del prompt (LRU, 2000 entradas, no expira
  por tiempo); cupos de 60 por usuario y hora y 1500 al día; el modelo se calienta solo cuando hace
  falta, no al arrancar.
- Variables nuevas: `OLLAMA_URL` (vacía = apagado) y `LOCUTOR_*`. **No llegan al contenedor hasta
  que se agreguen a `environment:` del `docker-compose.yml`**; en producción el endpoint responde
  `apagado`.
- Pruebas nuevas: `test:locutor-hechos`, `test:locutor-frase`, `test:locutor-ollama`,
  `test:locutor-servicio` (reloj inyectado, sin Ollama) y `smoke:locutor` (servidores reales y un
  Ollama falso).

## [1.38.0] - 2026-10-17

### Cambiado
- **Entrar con Google es más fiable.**

### Corregido
- **Si falla la entrada con Google, ahora te avisa.** Antes la pantalla de inicio volvía sin
  decir nada; ahora muestra el aviso y puedes volver a intentarlo o entrar con otra cuenta.

## [1.37.1] - 2026-10-17

### Nuevo
- **Bloqueo tras varios intentos fallidos.** Si fallas varias veces seguidas al entrar con usuario y
  contraseña, el acceso se bloquea unos minutos. Entrar con Google no se ve afectado.

### Cambiado
- **Entrar con usuario y contraseña ahora está mejor protegido.**

## [1.37.0] - 2026-10-16

### Nuevo
- **Eliges cómo entrar.** La primera vez que abres SonoraRev en un navegador, la pantalla de inicio
  te deja elegir entre «Entrar con Google» y «Entrar con usuario y contraseña», y la próxima vez
  recuerda lo que elegiste. Si quieres cambiar, «Entrar con otra cuenta» te devuelve a las dos
  opciones. Si ya tenías la sesión abierta, sigues entrando como siempre; si tu sesión había vencido
  antes de esta versión, verás la elección una vez.

### Corregido
- **Entrar con usuario y contraseña ya funciona en la web.** Antes, al recargar la página o al vencer
  la sesión, SonoraRev volvía a entrar solo con tu cuenta de Google aunque hubieras entrado con tu
  usuario. Ahora, si elegiste usuario y contraseña, se queda en esa cuenta y, cuando haga falta, te
  vuelve a pedir la contraseña.
- **Cerrar sesión con Google ya no vuelve a entrar solo.** Al volver, SonoraRev te pregunta si sigues
  con Google o entras con otra cuenta.

## [1.36.0] - 2026-10-16

### Nuevo
- **Los videos de un artista, en su página.** Si un artista de tu biblioteca tiene videos, su
  página suma una sección «Videos» debajo de los álbumes, con cuántos son. Tocar uno lo reproduce
  igual que en la vista Videos, y la cola pasa a ser los videos de ese artista. Un artista sin
  videos se ve como siempre. Por ahora la sección solo aparece cuando el video está guardado
  exactamente con el nombre del artista: «Tyler the Creator» no se reconoce como «Tyler, The
  Creator», y una colaboración («A x B», «A feat. B») no se muestra en la página de ninguno de los
  dos.

### Cambiado
- **En las tarjetas de video, el artista va primero.** Como muchos videos se llaman igual (por
  ejemplo, «NPR Music Tiny Desk Concert»), el nombre del artista pasa a ser la línea principal de
  la tarjeta y el título queda debajo, más chico, con el año y la duración al final. El buscador de
  Videos sigue encontrando por título y por artista.
- **Volver a Videos es instantáneo.** La lista se muestra al momento con lo que ya habías cargado y
  se actualiza sola en segundo plano: si hay videos nuevos, aparecen al llegar.
- **Más fácil tocar el nombre del artista en el teléfono.** En la tarjeta de un video, la zona que
  lleva a la página del artista es más alta, sin que la tarjeta cambie de tamaño. Tocar el resto de
  la tarjeta sigue reproduciendo el video.

## [1.35.0] - 2026-10-16

### Nuevo
- **Filtrar y ordenar en Álbumes.** Junto al selector de vista hay un botón «Filtrar» para ordenar
  los álbumes por artista (como siempre), por título de la A a la Z, por año (del más viejo al más
  nuevo o al revés) o por los que tienen más canciones, y para quedarte solo con los de una o varias
  décadas. Se combina con el buscador, el contador pasa a decir cuántos álbumes ves de cuántos hay
  («18 de 48 álbumes») y el Mix aleatorio mezcla solo los álbumes que quedan. El botón muestra
  cuántos filtros tienes activos, y «Limpiar» los quita todos. En el teléfono se abre como una hoja
  desde abajo.
- **Tu filtro se recuerda.** Al volver a Álbumes o recargar la página sigue como lo dejaste, y cada
  cuenta guarda el suyo en ese navegador.

## [1.34.2] - 2026-10-15

### Cambiado
- **La pestaña del navegador muestra el tocadiscos del logo.** El ícono pequeño de la pestaña (y el
  de tus marcadores) deja la «R» sola y pasa a ser el mismo tocadiscos con la «R» en el centro que
  ves junto al nombre en la página. Si tu navegador sigue mostrando el anterior, puede tardar un
  poco en actualizarse.

## [1.34.1] - 2026-10-15

### Corregido
- **«Ahora reproduciendo» vuelve a responder con la letra o la cola abiertas.** En la vista
  completa del reproductor, con la letra o la cola abiertas abajo, el botón de arriba a la
  izquierda que la cierra solo funcionaba si apuntabas a su borde izquierdo. Ahora responde
  en todo el botón, en la computadora y en la tableta.

## [1.34.0] - 2026-10-14

### Cambiado
- **SonoraRev estrena logo.** El ícono de la aplicación —el tornamesa con la «R» azul en el
  centro— reemplaza a la nota musical: aparece junto al nombre en el menú lateral y en la pantalla
  de inicio de sesión, y en el teléfono acompaña al título de cada sección (Biblioteca, Álbumes,
  Artistas…). El nombre «SonoraRev» pasa a escribirse en blanco.
- **Ícono nuevo en la pestaña y al instalar la aplicación.** La pestaña del navegador muestra la
  «R», y al añadir SonoraRev a la pantalla de inicio del teléfono sale el mismo tornamesa que en la
  aplicación del iPhone. En el teléfono, la barra del navegador deja el morado por un gris oscuro
  neutro, del color del fondo. Si ya la tenías instalada, el ícono viejo puede tardar en cambiar o
  pedir que la vuelvas a añadir.

## [1.33.0] - 2026-10-13

### Mejorado
- **La biblioteca ya no tiene un máximo de canciones.** Hasta ahora la aplicación traía como mucho
  10 000 canciones: con una biblioteca más grande, Biblioteca, el buscador de Años y el «Mix
  aleatorio» de Álbumes, Artistas, Géneros y Años mostraban y mezclaban solo las primeras 10 000,
  sin avisar. Ahora traen todas, por tandas. Lo mismo al reproducir un artista, un género o un año
  entero.
- **Revisar si la biblioteca cambió cuesta menos.** Al volver a Biblioteca, y cada tanto en Años y
  en los Mix, la aplicación comprueba si hay música nueva. Esa comprobación ya no recorre la
  biblioteca entera, y lo que se arma para buscar en Años se prepara una sola vez en lugar de cada
  vez que entras.

## [1.32.1] - 2026-10-12

### Mejorado
- **En una tablet ya puedes abrir los menús.** Mantener el dedo sobre un álbum, un artista, un
  género, un año, una canción o un video abre su menú, igual que en el teléfono. Antes solo había
  menú con el clic derecho, que una tablet no tiene.
- **Botones más fáciles de tocar en la tablet.** Los controles de la barra del reproductor, los del
  reproductor en grande, el «⋯» de cada canción y el botón de cerrar la cola responden en un área
  más grande, sin que nada cambie de lugar ni de tamaño a la vista. Y la bolita del progreso y la
  del volumen se ven siempre, sin tener que pasar el ratón.

### Corregido
- **Escribir en un buscador ya no agranda la pantalla en el iPhone.** Los buscadores, «Nueva
  playlist…» y el inicio de sesión usan ahora una letra un poco más grande en teléfonos y tablets,
  que es lo que evita ese zoom.
- **Un género con más de 500 canciones ya no sale cortado.** Al entrar a un género o usar
  «Reproducir género» solo aparecían y sonaban las primeras 500.
- **En la tablet, mantener el dedo ya no intenta arrastrar.** Arrastrar a la cola sigue siendo cosa
  del ratón o del trackpad; con el dedo se abre el menú.

## [1.32.0] - 2026-10-12

### Añadido
- **Menú en los años.** En la vista Años, el clic derecho sobre un año (o mantenerlo presionado en
  el teléfono) abre un menú con «Reproducir año» y «Agregar a la cola», como ya pasaba con los
  géneros. En la computadora también puedes arrastrar un año hasta la cola o hasta la barra del
  reproductor. Siempre lleva el año completo, aunque tengas algo escrito en el buscador.
- **De un video a su artista.** Si el artista de un video también está en tu música, su nombre en la
  tarjeta de Videos es un enlace que te lleva a la página del artista sin reproducir el video. El
  menú del video suma «Ir al artista» y, con el video abierto en grande, el nombre del artista
  también te lleva. Si el artista no está en tu música (o es una colaboración, como «A feat. B»), el
  nombre queda como texto, igual que antes.

## [1.31.1] - 2026-10-12

### Corregido
- **Años y los Mix ya ven los cambios de la biblioteca.** Si la biblioteca cambiaba con la app
  abierta, el buscador de Años y el «Mix aleatorio» de Álbumes, Artistas, Géneros y Años seguían con
  la lista vieja hasta pasar por Biblioteca o recargar la página. Ahora se ponen al día solos, en
  segundo plano: en Años basta con seguir escribiendo, y el Mix toma la lista nueva desde el
  siguiente clic.
- **Los controles del reproductor ahora tienen nombre para lectores de pantalla.** Anterior,
  reproducir o pausar y siguiente (en el reproductor expandido y en la barra del teléfono), la barra
  de progreso y el volumen se anunciaban sin nombre. La barra de progreso dice además por dónde va
  la canción y el volumen su porcentaje.
- **El volumen ya no se corta en ventanas angostas.** Entre 701 y 760 px de ancho, el control de
  volumen de la barra se salía por el borde derecho de la pantalla. Ahora se acorta lo justo para
  entrar.

## [1.31.0] - 2026-10-11

### Añadido
- **Mix aleatorio en Videos.** La vista Videos tiene el mismo botón «Mix aleatorio» de las demás,
  junto al contador. Baraja los videos que se ven (con el buscador puesto, solo los que coinciden) y
  los reproduce al azar. Con menos de dos videos queda apagado.
- **Buscador en Años.** Un solo campo arriba. Si escribes solo números busca por año: «201» muestra
  los años que empiezan así, de 2010 a 2019. Si escribes letras busca por álbum o artista y muestra
  los años donde aparece. El contador y el Mix siguen lo que se ve; con texto, el Mix mezcla solo las
  canciones que coinciden. En la 1.28.0 dijimos que Años no tenía buscador: ahora sí.
- **Buscador en Novedades.** Filtra punto por punto y conserva la versión y la sección de cada uno.
  También encuentra por número de versión («1.28») o por fecha («2026-09»), y entonces muestra la
  entrada completa.

### Corregido
- **«Siguiente» en la última canción ya no confunde al reproductor.** Con repetir apagado, tocar
  «siguiente» en lo último de la cola dejaba la música sonando pero con el botón en «Reproducir»,
  como si estuviera en pausa, y el primer toque a ese botón pausaba en vez de reanudar. Ahora
  «siguiente» ahí no hace nada y sigue sonando lo mismo. Cuando lo último termina solo, la
  reproducción se detiene como siempre. Con «repetir una» pasa igual: «siguiente» en lo último no
  hace nada.
- **«Siguiente» y «Anterior» ya no muestran una flecha como atajo.** Las flechas del teclado
  adelantan y atrasan 10 segundos; no cambian de canción.

## [1.30.0] - 2026-10-11

### Añadido
- **El corazón de favoritos, en la barra del reproductor.** En la computadora ya se ve en la barra de
  abajo desde los 900 px de ancho (antes hacía falta una ventana de 1280). Un clic guarda o quita
  de «Mis favoritos» la canción que suena.
- **Y también en la barra del teléfono.** Con una canción sonando, la barra pequeña lleva el corazón
  junto a los demás botones. Para hacerle lugar, los cinco botones miden 40 px en lugar de 48. Con
  un video la barra queda como antes.

### Mejorado
- **«Mis favoritos» abierto se mantiene al día con el corazón.** Si quitas el corazón de la canción
  que suena, desaparece de la lista al instante; si lo pones, aparece en cuanto el servidor lo
  confirma. Y al revés: quitar una canción desde esa lista apaga su corazón en el reproductor.

### Corregido
- **«Mis favoritos» ya no queda desfasado.** Antes, con la lista abierta, los cambios hechos con el
  corazón no se veían hasta salir y volver a entrar.

### Para tener en cuenta
- Entre 701 y 899 px de ancho la barra no muestra el corazón: ahí sigue en el reproductor abierto y
  en el menú de la canción.
- Los cambios hechos desde otra pestaña o desde otro dispositivo no llegan a la lista abierta hasta
  que la vuelves a abrir.

## [1.29.0] - 2026-10-10

### Añadido
- **Modo radio, la parte del servidor.** El servidor ya sabe llevar una "radio": lo que
  escucha una persona, para que las demás lo sigan a la par con un código de seis letras.
  Todavía no se ve en ningún lado: llega a la app más adelante.

### Para tener en cuenta
- Las radios viven en la memoria del servidor. Si el servidor se reinicia o se actualiza, las
  que estén abiertas se cierran y hay que abrirlas de nuevo.

## [1.28.0] - 2026-10-10

### Añadido
- **Buscador en más vistas.** Álbumes, Artistas, Géneros, Videos y la lista de Playlists tienen ahora
  un buscador arriba. Filtra mientras escribes, sin distinguir mayúsculas ni acentos, y tiene una ✕
  para limpiarlo. Si nada coincide, te lo dice.
- **En Videos, la cola sale de lo que buscaste.** Con el buscador puesto, tocar un video reproduce
  los que se ven desde ese, y al terminar pasa al siguiente de los filtrados.
- **La lista de Playlists dice cuántas hay**, y con el buscador puesto, cuántas coinciden.

### Mejorado
- **La Biblioteca usa el mismo buscador** que las demás vistas, con su ✕ para limpiar. Los espacios
  al principio y al final de lo que escribes ya no cuentan.
- **Esc en el buscador.** Si hay texto, lo borra; si está vacío, sale del campo. Ya no cierra de paso
  la cola ni el reproductor abierto.
- **Al crear una playlist se limpia el buscador**, para que la nueva se vea aunque no coincida con
  lo que estabas buscando.
- **Al buscar ya no se repite la animación de entrada.** Las tarjetas entran una por una solo al
  abrir la vista, no con cada letra que escribes o borras.

### Para tener en cuenta
- La vista Años no tiene buscador.

## [1.27.1] - 2026-10-09

### Mejorado
- **La vista Videos aprovecha el ancho.** Ahora muestra todos los videos en una sola cuadrícula,
  ordenados por artista y después por título, con tarjetas más grandes que llenan la pantalla en
  vez de dejar un espacio vacío a la derecha. Cada tarjeta lleva el nombre del artista. En el
  teléfono se ven de a uno, con la portada grande.

### Corregido
- **Al arrancar un video ya no se ve un cuadro negro.** Mientras carga se ve su portada (o el ♪ si
  no tiene), en la barra de abajo y en el reproductor abierto, hasta que aparece el primer
  fotograma.

### Para tener en cuenta
- **Límites conocidos:** lo probamos en el navegador de la computadora. El comportamiento en iPhone
  y iPad todavía lo estamos verificando.

## [1.27.0] - 2026-10-09

### Añadido
- **Videos en pantalla completa.** Con un video sonando, el botón de pantalla completa del
  reproductor abierto lo pone a pantalla completa. También se entra y se sale con la tecla F.
  Un clic sobre el video lo pausa o lo reanuda, y un doble clic sale. Esc también sale.
- **Controles sobre el video.** En pantalla completa ves el título y el artista, la barra de
  tiempo para adelantar o retroceder, el tiempo que lleva y el total, anterior, play/pausa,
  siguiente y un botón para salir. Si no mueves el mouse durante unos segundos, los controles y
  el cursor se esconden; vuelven al moverlo. Con el video en pausa no se esconden.
- **Sigue en pantalla completa al pasar al siguiente video.** Si después viene una canción,
  sale sola. Si un video no se puede cargar, el aviso se ve también en pantalla completa.

### Para tener en cuenta
- La tecla F solo funciona con un video sonando, y no hace nada mientras escribes en un buscador
  o con un menú abierto.
- **Límites conocidos:** lo probamos en el navegador de la computadora. En iPhone y iPad puede
  verse distinto (por ejemplo, sin estos controles) y todavía lo estamos verificando.

## [1.26.0] - 2026-10-07

### Añadido
- **Videos en la web.** Hay una sección nueva, **Videos**, en el menú de la izquierda y como
  séptimo botón en la barra de abajo del teléfono. Muestra los videos agrupados por artista,
  con su portada, el año y la duración.
- **Los videos se ven en el reproductor.** Al tocar un video empieza la lista de videos desde
  ese. Con el reproductor cerrado, el video se ve en la portada de la barra de abajo; al
  abrir el reproductor ocupa el lugar de la portada. Se pausa, se adelanta y se pasa al
  siguiente igual que una canción. Si un video no se puede cargar, pasa al siguiente y te
  avisa.
- **Videos en la cola y en tus playlists.** Desde el menú de un video (clic derecho, o
  mantener presionado en el teléfono) puedes ponerlo a continuación, agregarlo al final de
  la cola o agregarlo a una playlist, también a una nueva. Dentro de una playlist, el mismo
  menú te deja quitarlo.
- **Las playlists muestran sus videos** en una sección al final. «Reproducir» pone primero
  las canciones y después los videos que se pueden ver; «Mix aleatorio» mezcla todo. La
  lista de playlists dice cuántas canciones y cuántos videos tiene cada una.

### Para tener en cuenta
- «Reproducir» y «Mix aleatorio» de artistas, álbumes, géneros y años, y la tecla M, siguen
  siendo solo de canciones.
- Los videos no cuentan como escucha: no se registran en tu historial y no suman en tu
  Resumen del año.
- Mientras suena un video no aparecen el corazón, Compartir, la letra ni la calidad, que son
  de las canciones. «Mis favoritos» no lleva videos.
- **Límites conocidos:** lo probamos en el navegador de la computadora. En el iPhone y en
  Safari (que un video empiece solo después de una canción, qué pasa en segundo plano y en la
  pantalla de bloqueo) todavía lo estamos verificando.

## [1.25.0] - 2026-10-07

### Corregido
- **Ordenar la música en el servidor ya no borra lo que escuchaste.** Cuando una canción se
  movía de carpeta o se le cambiaba el nombre al archivo, se perdían sus escuchas y además se
  salía de tus playlists (también de «Mis favoritos»). Ahora, al volver a escanear, la canción
  movida conserva sus escuchas y su lugar en cada playlist. Si no se puede saber con seguridad
  cuál es (por ejemplo, la misma canción en un álbum y en una recopilación), sus escuchas se
  guardan aparte en vez de borrarse. Lo que ya se había perdido antes de esta versión no se
  puede recuperar.

### Para quien administra el servidor
- **El orden importa, y es este:** (1) hacer un respaldo de la base; (2) desplegar esta
  versión y verificarla; (3) correr UN escaneo (`npm run scan`) para que el servidor anote la
  huella de cada canción; (4) recién entonces mover o renombrar archivos. Un archivo movido
  ANTES del paso 3 solo se reconoce por su duración y su título, que es menos seguro.
- Nuevo `npm run respaldar`: guarda una copia de la base en `data/respaldos/` con la fecha
  en el nombre, sin parar el servidor, y comprueba que la copia está completa.

## [1.24.1] - 2026-10-07

### Corregido
- **El servidor responde bien a peticiones inusuales de partes de una canción o de un
  video**, por ejemplo cuando un reproductor pide «los últimos bytes del archivo». Antes,
  con los videos, una petición así podía hacer que el servidor se cayera para todos.
  No tenemos registro de que haya pasado. Además, pedir más allá del final de un archivo
  ahora devuelve lo que hay en vez de un error.

## [1.24.0] - 2026-10-07

### Añadido
- **Favoritos con un corazón**: en el reproductor expandido, en la barra (en pantallas
  anchas) y en el menú de cada canción hay un corazón que la guarda en tu lista
  «Mis favoritos». Si todavía no la tienes, se crea con el primer corazón. Si no se pudo
  guardar, el corazón vuelve a como estaba y te avisa.
- **Compartir**: desde el menú de una canción, de un álbum o de la cola, y con su propio
  botón en el reproductor. Comparte el título, el artista y un enlace al álbum; una
  canción se comparte con el mismo texto que la app. En pantallas táctiles, si el
  navegador lo permite, se abre el menú de compartir del sistema; en la computadora, o si
  no se puede, se copia el enlace.
- **La web ya registra lo que escuchas**, con la misma regla que la app para decidir
  cuándo cuenta una canción. Si no hay conexión, se guarda y se envía cuando vuelve.
- **Más formas de ver tus álbumes**: Grande, Mediana, Pequeña, Mosaico y Lista. La
  elección se recuerda para tu cuenta en ese navegador.
- **Tecla M para mezclar toda la biblioteca** desde cualquier vista. No hace nada
  mientras escribes en un campo de texto ni con un menú abierto.

### Mejorado
- **Mix aleatorio**: ahora está en una fila de acciones arriba de cada listado y detalle.
  En Álbumes, Artistas, Géneros y Años mezcla solo las canciones de esa vista, no toda la
  biblioteca. Se desactiva cuando no hay suficientes canciones para mezclar, y si lo usas
  con el teclado no pierdes tu lugar mientras carga.
- **Volver**: los detalles de álbum, artista, género, año y playlist tienen una flecha de
  volver con fondo propio.
- **En el teléfono, el botón para salir del reproductor expandido queda solo con la
  flecha**, para que quepan el corazón y Compartir.
- **Buscar en Biblioteca** filtra mientras escribes, sin esperar al servidor ni mostrar
  «cargando», y no distingue mayúsculas ni acentos.
- **Listas largas**: Biblioteca y la cola solo dibujan las filas que están en pantalla, y
  las listas se vuelven a dibujar mucho menos mientras avanza la canción. Al volver a
  Biblioteca o Álbumes ves lo último que cargaste mientras se actualiza.

### Corregido
- **El Mix avisa si no pudo cargar las canciones.** Antes, si fallaba la conexión, el
  botón volvía a la normalidad sin decir nada.
- **Los álbumes sin artista de álbum tienen su propio enlace**: al recargar la página o
  al compartirlos, se abre ese álbum.

### Límites conocidos
- La vista Lista de Álbumes puede sentirse más lenta al desplazarse con bibliotecas muy
  grandes.
- Todavía no lo probamos en un iPhone ni en Safari: compartir, copiar el enlace y el envío
  de escuchas pueden comportarse distinto ahí.
- Si quitas una canción de «Mis favoritos» desde otro lado con la web abierta, el corazón
  se actualiza al recargar.

## [1.23.1] - 2026-10-07

### Corregido
- **"Ver contraseña" no funcionaba en el servidor publicado**: la llave estaba configurada,
  pero no llegaba al servidor, porque el despliegue solo le pasa las variables que nombra una
  por una y esta faltaba en la lista. Las contraseñas que se pongan o cambien desde esta
  versión ya se pueden volver a ver; las que se pusieron con la 1.23.0 no, porque en ese
  momento no se guardaron.

## [1.23.0] - 2026-10-06

### Añadido
- **El administrador ya puede volver a ver la contraseña que le puso a alguien**, por si se
  le olvida a esa persona: el servidor la guarda cifrada, con una llave que no vive junto a
  la base. Funciona con las contraseñas que se pongan o cambien desde ahora; las de antes no
  se pueden recuperar. Nadie puede ver la contraseña de otro administrador. Se estrena en la
  app pronto.

## [1.22.0] - 2026-10-04

### Añadido
- **Tu resumen de escucha, listo para la app**: el servidor ya puede armar, en una sola
  consulta, lo que escuchaste en un periodo —por ejemplo, este año—: tus canciones,
  artistas y álbumes más escuchados, tus géneros y años, cuántas canciones nuevas
  descubriste, a qué hora y qué días escuchas más, y cuántos minutos van. Cada quien ve
  solo lo suyo. Se estrena en la app pronto.

## [1.21.1] - 2026-10-03

### Añadido
- **La lista de playlists ya dice cuántos videos tiene cada una**, además de sus canciones,
  para que la app pueda mostrarlo sin abrirlas una por una.
- **Los videos de una playlist ahora traen su año**, como en la lista de videos. Un video
  que ya no está en el servidor sigue sin año.

## [1.21.0] - 2026-10-02

### Añadido
- **Videos en tus playlists**: el servidor ya puede guardar videos dentro de una playlist,
  además de canciones; se estrena en la app pronto. Si un video se borra o se le cambia el
  nombre en el servidor, la playlist no lo pierde de vista: sigue sabiendo cuál era y lo
  marca como no disponible. Caben hasta 500 videos por playlist.

## [1.20.0] - 2026-10-01

### Añadido
- **Videos**: el servidor ya puede mostrar y transmitir videos (conciertos); se estrena en
  la app pronto.

## [1.19.0] - 2026-09-19

### Añadido
- **Un administrador ya puede ponerle, cambiarle o quitarle el correo a una cuenta**: el
  correo es con lo que el botón de Google te encuentra, así que para que alguien pueda
  entrar con Google basta con que un administrador le cargue el correo de su cuenta de
  Google. Antes había que darle de alta con el correo como nombre y esperar a que
  entrara. El correo se guarda sin mayúsculas, tiene que ser un correo de verdad y no
  puede ser el de otra cuenta. **Cada cambio queda anotado en el servidor**: quién lo
  hizo, en qué cuenta y qué correo había antes. Tu correo sigue siendo lo que identifica
  tu cuenta —en la 1.17.0 te dijimos que no cambiaba nunca—; lo que cambia es que ahora un
  administrador lo puede corregir si hace falta.
- **Cuentas que entran solo con Google**: al dar de alta a alguien con su correo, la
  contraseña ya no es obligatoria. Esa cuenta entra con Google hasta que un administrador
  le ponga una. Sin correo, la contraseña sigue siendo obligatoria, porque sería la única
  forma de entrar.

### Cambiado
- **Si un administrador borra una cuenta, esa sesión se corta en el momento**: hasta
  ahora, quien ya tenía la app o el navegador abiertos seguía viendo la biblioteca y
  escuchando música hasta que se le vencía la sesión, hasta una semana después.
- Los avisos de error al administrar cuentas y al cambiar tu propia cuenta ahora te
  hablan de tú, como el resto de la app.

## [1.18.0] - 2026-09-18

### Añadido
- **Entrar con tu cuenta de Google desde la app del teléfono**: el servidor ya está
  listo para que la app te deje iniciar sesión con Google en lugar de escribir usuario y
  contraseña (el botón llega con la próxima versión de la app). **No crea cuentas**: solo
  entra quien ya tiene una en SonoraRev con ese correo, y si el tuyo no está dado de alta
  verás "Esta cuenta no tiene acceso" y tendrás que pedirla. Si un administrador te dio de
  alta usando tu correo como nombre, la primera vez que entres con Google la cuenta queda
  vinculada a ese correo, con tus playlists y tu historial. Solo se aceptan correos que
  Google ya verificó, y hay un límite de intentos seguidos para frenar a quien pruebe
  una y otra vez.

## [1.17.0] - 2026-09-17

### Añadido
- **Ya puedes cambiar tu nombre de usuario y tu contraseña, tú mismo**: hasta ahora
  las dos cosas había que pedírselas a un administrador. Para cambiar la contraseña
  hay que escribir la actual —si no, una sesión abierta en un teléfono prestado
  alcanzaría para dejar al dueño fuera de su propia cuenta— y la nueva sigue pidiendo
  ocho caracteres como mínimo. Un administrador, además, puede renombrar a otra
  persona, desde el servidor o desde la consola.
- **Ponle cara a tu cuenta**: ahora puedes elegir un emoji o subir una foto, y es lo
  que verán los demás en las tarjetas de perfil. Solo una de las dos cosas a la vez —
  poner una quita la otra—, y si no eliges ninguna se sigue viendo la inicial de tu
  nombre, como hasta ahora. La foto se recorta cuadrada y se guarda pequeña, así que da
  igual lo que pese la original; **y se le quitan los datos ocultos que traen las fotos
  del teléfono**, como el lugar donde se tomó. Un administrador puede quitar la foto o
  el emoji de alguien, pero no ponérselos: la cara con la que apareces la eliges tú.

### Cambiado
- **Tu correo y tu nombre dejaron de ser la misma cosa, y eso arregla algo que se
  habría roto sin avisar**: quien entra con su cuenta de Google tenía el correo
  guardado *como* nombre de usuario, y así es como el servidor lo reconocía al volver.
  O sea que, en cuanto alguien se cambiara el nombre, el siguiente inicio de sesión
  con Google no lo habría encontrado y le habría creado una cuenta **nueva y vacía**,
  con sus playlists y su historial quedándose en la vieja y sin nada que avisara del
  problema. Ahora el correo se guarda aparte: es lo que identifica la cuenta y no
  cambia nunca, y el nombre pasa a ser solo un nombre. Las cuentas que ya existían
  quedaron al día solas, sin que nadie tenga que hacer nada.
- **Iniciar sesión acepta el correo además del nombre**: como el nombre ahora se puede
  cambiar, pedir el exacto sería pedirte que recuerdes cuál pusiste la última vez. Con
  cualquiera de los dos entras, y da igual las mayúsculas del correo.
- **Cambiarte el nombre no te echa de la sesión** ni en el teléfono ni en el
  navegador: se sigue viendo todo igual, con tus playlists y tu historial intactos.

## [1.16.0] - 2026-09-17

### Añadido
- **SonoraRev ya sabe quién administra y quién no**: hasta ahora todas las cuentas
  eran iguales, así que cualquiera que entrara podía hacer exactamente lo mismo que
  vos. Ahora cada cuenta tiene un rol —usuario normal o administrador— y las cosas
  que tocan a los demás quedan del lado de los administradores. Nadie pierde nada:
  todas las cuentas que ya existían quedaron como usuarios normales, y sus playlists
  y su historial siguen intactos.
- **Administrar las cuentas sin abrir una terminal**: dar de alta a alguien, cambiarle
  la contraseña, hacerlo administrador o darlo de baja se puede hacer desde el propio
  servidor, con la sesión de un administrador. Antes la única vía era entrar por
  consola al contenedor. La lista te dice, de cada persona, cuántas playlists tiene y
  cuántas reproducciones lleva registradas, que es justo lo que querés saber **antes**
  de borrar a alguien y no después.
- **Dos frenos para lo que no se puede deshacer**: no se puede dejar el servidor sin
  ningún administrador —si intentás bajarte de rol siendo el único, se niega—, y para
  borrar una cuenta hay que **escribir el nombre de usuario completo**. No alcanza con
  confirmar: borrar a alguien se lleva también sus playlists y su historial de
  escucha, y escribir el nombre obliga a mirar a quién le estás apuntando.
- **La herramienta de consola gana tres cosas**: crear a alguien directamente como
  administrador, cambiarle el rol a una cuenta existente y darla de baja. Sigue
  existiendo además de la vía web por un motivo práctico: al **primer** administrador
  no lo puede nombrar nadie desde la web, porque para entrar ahí ya hay que serlo.

### Cambiado
- **Se cerró una puerta de alta que quedaba abierta**: el servidor tenía una dirección
  que permitía crear una cuenta **sin haber entrado**, protegida solo por un interruptor
  que se prendía “un momento” para dar de alta a alguien y después se volvía a apagar.
  O sea que su única defensa era acordarse de apagarla. Ya no existe —ni la dirección ni
  el interruptor—, y no se pierde nada: dar de alta a alguien es cosa de un
  administrador, desde el propio servidor o desde la consola. Entrar con tu cuenta de
  Google sigue funcionando igual que siempre.
- **La consola y el servidor ahora siguen las mismas reglas**: eran dos caminos con
  sus propias copias de qué es una contraseña aceptable y qué es un nombre de usuario
  válido, y dos copias de lo mismo terminan separándose sin que nadie se dé cuenta —el
  día que pasa, la contraseña puesta por un lado tiene otra fuerza que la puesta por el
  otro. Ahora las reglas viven en un solo sitio y las usan los dos. Como efecto, la
  consola pasa a pedir el mismo mínimo de contraseña que el servidor y a exigir que el
  nombre de usuario tenga entre 3 y 64 caracteres.

## [1.15.0] - 2026-08-23

### Mejorado
- **Las carátulas viajan en miniatura**: la vista de Álbumes pintaba sus 125 tapas
  bajando las imágenes originales enteras —de hasta medio mega cada una—, unos 55 MB
  para llenar una pantalla de tarjetas del tamaño de una estampilla. Con la biblioteca
  entera cargada eso no era sólo lentitud: saturaba la conexión y a veces tumbaba la
  propia lista de álbumes, que terminaba mostrando el aviso de error. Ahora el servidor
  prepara una miniatura de cada tapa la primera vez que alguien la pide y se la guarda,
  así que esa misma vista pasa a pesar unos 5 MB. Medido sobre la biblioteca completa:
  320 MB de carátulas se convierten en 51 MB de miniaturas, seis veces menos, sin que
  se note en pantalla. El reproductor a pantalla completa y la carátula que aparece en
  la pantalla de bloqueo del teléfono o en la del auto siguen usando la imagen grande,
  que es donde el tamaño sí se ve. Y si retagueás una tapa y volvés a escanear, la
  miniatura se rehace sola: no hay que borrar nada a mano.

## [1.13.1] - 2026-08-23

### Mejorado
- **Las carátulas se guardan en el navegador**: hasta ahora, cada vez que
  volvías a una vista el navegador tenía que preguntar de nuevo por cada tapa,
  aunque ya la hubiera bajado un minuto antes. Ahora las guarda, así que
  moverte entre Biblioteca, Álbumes y Artistas es instantáneo a partir de la
  segunda vuelta. Si retagueás una carátula, alcanza con recargar la página
  para ver la nueva.

### Corregido
- **La app ya no se queda en blanco al abrirla**: si al entrar la comprobación
  de sesión no recibía respuesta —la conexión con el servidor colgada, sin
  cortarse ni contestar—, SonoraRev se quedaba esperando para siempre y no
  llegaba a dibujar nada: pantalla negra, y si venías escuchando algo la música
  seguía sonando encima. Había que recargar. Ahora cada pedido al servidor
  espera como mucho diez segundos y, si no hay respuesta, aparece la pantalla
  de inicio de sesión en vez de la nada.

## [1.14.0] - 2026-08-23

### Nuevo
- **SonoraRev empieza a llevar la cuenta de lo que escuchás**: cada vez que
  terminás de escuchar una canción queda registrada, con la fecha y cuánto la
  escuchaste de verdad. Es el cimiento de lo que viene —tus más escuchadas, tus
  artistas del año, recomendaciones y el resumen anual—, que hasta ahora no se
  podía calcular porque no había de dónde.
  Una canción cuenta recién cuando escuchaste **la mitad, o cuatro minutos**, lo
  que pase primero: saltearla a los tres segundos no suma, y arrastrar la barra
  hasta el final tampoco. Y si la escuchás sin señal, se guarda igual y se
  sincroniza cuando volvés a tener internet, así que lo que oís en el auto también
  cuenta.

## [1.13.0] - 2026-08-23

### Nuevo
- **Sumá un disco entero a una playlist de un toque**: hasta ahora las canciones
  se agregaban de a una, así que meter un álbum completo eran veinte idas y
  vueltas al servidor y meter un género entero, cientos — minutos de espera. Ahora
  la colección entera viaja en un solo paso y entra de una vez, en el mismo orden
  en que la ves. Si alguna canción ya estaba en la playlist no se duplica ni se
  pierde el resto: te decimos cuántas se agregaron y cuántas ya estaban.

## [1.12.3] - 2026-08-23

### Mejorado
- **La Biblioteca abre enseguida**: con más de mil canciones, entrar a
  Biblioteca tardaba unos 22 segundos en terminar de dibujarse. El problema no
  era el peso de las carátulas sino la cantidad: se pedían las de **todas** las
  pistas de la lista de una sola vez —incluidas las cientos que ni asomaban por
  la pantalla— y el navegador, que atiende de a pocas por vez, las dejaba
  haciendo cola. Ahora cada carátula se pide recién cuando estás por llegar a
  ella, así que la lista aparece de entrada y las tapas se van completando a
  medida que bajás. Vale igual para las grillas de Álbumes, Artistas y Años, y
  para las canciones de un álbum, un género o una playlist.

## [1.12.2] - 2026-07-31

### Mejorado
- **Las Novedades ahora se leen de un vistazo**: cada categoría tiene su color y
  su ícono —verde y un "+" para lo nuevo, ámbar y un tilde para lo corregido,
  celeste para lo que cambió, morado y una flecha para lo mejorado—, así podés
  barrer la lista buscando sólo los arreglos, o sólo lo que se sumó, sin leerla
  entera. Antes casi todas las categorías se veían iguales, en gris.
- **La barra de crear playlists es un solo campo**: el emoji, el nombre y el
  botón "Crear" dejaron de ser tres cajas sueltas una al lado de la otra y ahora
  viven dentro del mismo recuadro redondeado, que se ilumina cuando escribís.

### Corregido
- **El selector de emojis ya no se corta**: al abrirlo se veían sólo algunos
  emojis —el resto quedaba tapado por el borde de la pantalla o de la ventanita
  donde estaba—, así que había opciones a las que no se podía llegar. Ahora se
  abre completo, y si arriba no hay lugar se despliega hacia abajo. Pasa en los
  cinco lugares donde aparece: al crear una playlist, al renombrarla, y dentro de
  los menús para agregar canciones.

## [1.12.1] - 2026-07-31

### Mejorado
- **Arrastrar a la cola ya no te obliga a abrirla**: además de la columna del
  costado, ahora podés soltar sobre la **barra del reproductor** —esa está
  siempre abajo, tenga o no la cola abierta—. Agarrás una canción, un álbum, un
  artista o un género, lo soltás en la barra y se agrega al final, igual que
  antes. Mientras arrastrás por encima, la barra se marca con un filo de color
  para avisarte que ahí podés soltar, y los controles no se tocan: soltar
  encima no pausa, no cambia el volumen ni mueve la canción de lugar.

## [1.12.0] - 2026-07-30

### Añadido
- **Arrastrá a la cola lo que quieras escuchar después**: con la cola abierta al
  costado, agarrá una canción de cualquier lista y soltala sobre la columna —
  se agrega al final, sin cortar lo que está sonando. Mientras la arrastrás, la
  columna se ilumina para avisarte que ahí podés soltar. Es en pantalla grande,
  con el mouse; en el teléfono la forma de encolar sigue siendo el menú que
  aparece al mantener presionada una canción.
- **También podés arrastrar un álbum, un artista o un género enteros**: agarrá
  la tarjeta —una portada de álbum, el retrato de un artista, un género— y
  soltala en la cola para encolar todo lo que contiene, en el mismo orden en el
  que lo ves. Al soltar te avisa cuántas canciones entraron, así sabés si
  agarraste el álbum de doce o el artista de ciento veinte.

## [1.11.0] - 2026-07-29

### Añadido
- **Reordená la cola arrastrando**: agarrá una canción de la lista de lo que sigue
  y soltala donde quieras — las demás se corren solas para hacerle lugar y el orden
  nuevo queda aplicado al toque. Mientras la arrastrás, la fila se despega apenas de
  la lista y al soltarla se asienta con un rebote, así siempre ves cuál estás
  moviendo y dónde cayó. Por ahora es en pantalla grande, con el mouse: en el
  teléfono la cola sigue funcionando como hasta ahora.
- **La lista se desplaza sola mientras arrastrás**: si llevás la canción hasta el
  borde de arriba o de abajo del panel, la cola empieza a correrse en esa dirección
  y se frena apenas te alejás del borde. Podés mandar una pista del final al
  principio de una cola larga sin soltarla ni scrollear a mano.

## [1.10.1] - 2026-07-27

### Mejorado
- **El menú de acciones ya está en todas las vistas**: le faltaban Géneros y
  Playlists, y ahora también las tienen. Sobre una tarjeta de género podés
  reproducirlo entero o mandarlo a la cola; sobre una canción de una playlist
  tenés lo mismo que en el resto de la app —a continuación, a la cola, agregar a
  otra playlist, ir al artista, ir al álbum, ver info— más quitarla de esa
  playlist, que la saca de ahí y nada más: el archivo sigue en tu biblioteca y en
  las demás playlists donde lo hayas puesto.
- **En el teléfono, mantené presionada una carátula y se abre el menú**: funciona
  sobre los álbumes, los retratos de artista y las tarjetas de género. Antes,
  dejar el dedo apoyado ahí sacaba el menú del navegador; ahora sale el de la app,
  junto a la mano. Un toque corto sigue abriendo el álbum, el artista o el género,
  como siempre.

### Cambiado
- **En las playlists, el botón "✕" de cada canción ahora es el "⋯"**: quitarla
  pasó a ser la primera opción del menú, así que cada fila tiene un solo botón que
  abre todo. Es el mismo cambio que ya habían tenido las otras listas.

### Corregido
- **En el teléfono no se podía quitar una canción de una playlist**: al
  reacomodarse la lista para que los títulos entren, el botón de quitar quedaba
  fuera de la fila y no había otro camino. Ahora se hace manteniendo presionada la
  canción, como el resto de las acciones.

## [1.10.0] - 2026-07-27

### Añadido
- **Menú de acciones rápidas**: hacé clic derecho —o tocá el botón "⋯" que ahora tiene
  cada fila— sobre una canción, un álbum o un artista, y se abre un menú con todo lo que
  podés hacer sin moverte de donde estás: agregarlo a la cola, reproducirlo a
  continuación, agregarlo a una playlist, ir al artista, ir al álbum o ver la info. Cada
  menú ofrece sólo lo que aplica: sobre un álbum no aparece "ir al álbum", y sobre la
  canción que ya está sonando no aparece "reproducir a continuación".
- **El mismo menú en el teléfono, dejando el dedo apoyado**: mantené presionada una
  canción y el menú aparece ahí mismo, junto a la mano, como una grilla de botones
  grandes con un color por tipo de acción (morado para la cola, verde agua para
  playlist, ámbar para la info). Soltar el dedo no reproduce nada: para eso sigue estando
  el toque corto.
- **Quitar una canción de la cola**: desde ese mismo menú, sobre cualquier pista que ya
  esté esperando su turno. La que está sonando no se puede quitar —habría que decidir qué
  suena después—, así que ahí la opción no aparece.
- **Ver la info de cualquier canción, no sólo de la que suena**: hasta ahora el panel de
  info mostraba siempre la pista en reproducción; ahora lo abrís sobre la fila que
  quieras desde el menú.

### Cambiado
- **El "+" de cada fila ahora es un "⋯"**: como "agregar a playlist" pasó a vivir adentro
  del menú de acciones, cada fila tiene un solo botón que las abre todas, y está siempre
  visible (antes había que pasar el mouse por encima para que apareciera). El "+" se
  queda donde sí es su lugar: la barra del reproductor y la vista ampliada, que es además
  donde renombrás y borrás tus playlists.

## [1.9.0] - 2026-07-23

### Añadido
- **La cola en el teléfono ahora es una hoja que convive con la canción**: sube desde
  abajo y deja ver la canción arriba, en vez de tapar toda la pantalla. La arrastrás
  hacia arriba para agrandarla y hacia abajo para achicarla o cerrarla.
- **Las listas de canciones se adaptan cuando hay poco espacio**: con la ventana
  angosta o la cola abierta al costado, la lista se reacomoda —carátula, título y
  artista apilados— para que el nombre de la canción se lea siempre completo, en vez
  de cortarse a unas pocas letras.

### Cambiado
- **La cola del teléfono es una sola**: se abre igual desde la barra de abajo que
  desde el reproductor ampliado (antes cambiaba de forma según por dónde la abrieras).

### Corregido
- **En el teléfono ya se leen bien las listas de canciones**: antes el nombre de la
  canción no se veía —quedaba sólo la carátula— y el dato de calidad se encimaba con
  la duración.

## [1.8.1] - 2026-07-22

### Corregido
- **La cola ya no tapa el reproductor en el teléfono**: la lista termina por encima
  de los controles y de las pestañas, así que los botones de reproducción quedan
  siempre a la vista.
- **La cola respeta el borde de la pantalla**: el título y el botón de cerrar ya no
  quedan por debajo de la barra de estado del teléfono.
- **Botón de cerrar más fácil de tocar**: el área táctil creció al tamaño
  recomendado, sin cambiar cómo se ve.
- **Se acabaron las filas resaltadas al azar**: en pantallas táctiles ya no queda
  "pegado" el resaltado ni el botón de reproducir sobre una pista cualquiera
  después de tocarla.
- **Mejor espaciado en la cola**: más aire para alcanzar la última pista con el
  pulgar y menos hueco vacío cuando la cola se abre sobre la canción.

## [1.8.0] - 2026-07-22

### Añadido
- **Cola de reproducción**: ahora podés ver la lista de lo que sigue sin salir de la
  canción. Un panel muestra "En cola" con la pista actual resaltada y salta sola a
  la que se está tocando.
- **La cola convive con la música**: en pantalla grande, la lista de lo que sigue se
  abre como una columna al costado, sin tapar lo que estás viendo.
- **Letra dentro del reproductor**: la letra sincronizada aparece en su propio panel,
  junto a los controles, sin ocupar toda la pantalla.
- **Panel ajustable**: arrastrá la barrita del panel para agrandarlo, hacerlo más chico
  o cerrarlo. Cada panel (cola o letra) crece en lo suyo.
- **Botón de cola** en la barra del reproductor, en la barra móvil y en la vista
  ampliada.

### Cambiado
- **Vista ampliada rediseñada**: al abrir la cola o la letra, la canción se reacomoda
  para dejarles espacio, y todo el bloque queda centrado en pantalla.

## [1.7.0] - 2026-07-19

### Añadido
- **Cada pantalla tiene su propia dirección web**: cada **artista, álbum, género,
  año y playlist** tiene ahora su propio enlace. Podés **compartirlo o guardarlo en
  favoritos** —le pasás a alguien el link de un artista o de un álbum y se le abre
  justo ahí— (mientras tenga acceso a SonoraRev).
- **Recargar te deja donde estabas**: si estás viendo un artista o un álbum y
  actualizás la página (F5), volvés a **ese mismo lugar**, no al inicio.

### Cambiado
- **El atrás y el adelante del navegador ahora funcionan como en cualquier página
  web**: recorren las pantallas que visitaste —del álbum al artista, del artista a
  su lista, a la Biblioteca— y **"adelante" rehace el camino**. (Antes el atrás solo
  cerraba lo que tuvieras abierto encima —el panel de info, la letra, el reproductor
  expandido—; eso sigue igual, y ahora además navega entre pantallas.)

## [1.6.2] - 2026-07-17

### Añadido
- **En la pantalla de inicio, un botón para entrar directamente con tu cuenta de
  Google** — sin escribir usuario ni contraseña.

## [1.6.1] - 2026-07-17

### Añadido
- **Nuevo apartado de Ajustes**, con la opción de **cerrar sesión** — a mano tanto en
  la computadora como en el teléfono (hasta ahora, en el teléfono no había forma de
  cerrar sesión).

### Cambiado
- **El registro de cuentas nuevas quedó cerrado**: SonoraRev ahora es **solo por
  invitación** — ya no aparece la opción de crear una cuenta desde la pantalla de inicio.

## [1.6.0] - 2026-07-16

### Añadido
- **Vista de Artistas renovada**: cada artista ahora tiene su **propia foto**
  (curada), un encabezado con su **país**, sus **años de actividad** y la
  **duración total** de su discografía, y un **color propio** que lo distingue
  del resto.

### Corregido
- **Los álbumes de más de un disco ahora se separan por disco**: en discos
  dobles como *Stadium Arcadium* o *Random Access Memories (10th Anniversary
  Edition)*, las canciones aparecían mezcladas; ahora cada disco va con su
  separador **"Disco 1" / "Disco 2"** en el orden correcto. Los álbumes de un
  solo disco no cambian.
- **El botón atrás del navegador ya no te saca de la app**: cierra lo que tengas
  abierto —el panel de información, la letra, el reproductor expandido— **paso a
  paso**, una capa por cada "atrás".

### Cambiado
- **Los álbumes de un artista se muestran en orden cronológico**: en el detalle
  de un artista, su discografía va del disco más viejo al más nuevo (antes se
  ordenaba alfabéticamente).

## [1.5.0] - 2026-07-14

### Nuevo
- **Tu música en la pantalla del carro**: conectá el teléfono por **CarPlay**,
  **Android Auto** o **Bluetooth** y el carro ya sabe qué está sonando. En vez de una
  pantalla en blanco, aparece la **carátula** del disco con el **título**, el
  **artista** y el **álbum**, y se actualiza sola cada vez que cambia la canción. Lo
  mismo en la **pantalla bloqueada** del teléfono: la carátula a tamaño completo,
  aunque tengas la app en segundo plano o la pantalla apagada.
- **Los controles del volante manejan SonoraRev**: play/pausa, **anterior** y
  **siguiente**, y **adelantar/retroceder 10 segundos** responden desde el volante,
  desde la pantalla bloqueada y desde los controles del sistema — sin tocar el
  teléfono mientras manejás. "Anterior" respeta el modo aleatorio igual que en la app
  (vuelve a la canción que sonó de verdad, no a la de la lista).
- **La barra de progreso avanza en el carro y en la pantalla bloqueada**: se mueve
  junto con la canción aunque el teléfono esté bloqueado o estés en otra app, y podés
  **arrastrarla para saltar** a cualquier punto de la canción desde ahí mismo.

## [1.4.9] - 2026-07-11

### Nuevo
- **Ordená toda la Biblioteca a tu gusto**: un riel de orden arriba de la lista
  (mismo lenguaje visual que el de las playlists) te deja ordenar las canciones
  por **Título**, **Artista**, **Álbum**, **Año** o **Duración**; tocar el modo
  que ya está activo invierte la dirección (↑/↓). "Artista" no es un orden plano:
  mantiene la agrupación por artista y álbum de siempre —los discos se siguen
  leyendo de la pista 1 a la N, sin que los invitados (feat.) ni los "Various
  Artists" se desarmen— por eso sigue siendo el orden por defecto. Las canciones
  sin año, sin álbum o sin duración quedan siempre al final.

### Mejorado
- **Header de Biblioteca con identidad propia**: el título "Biblioteca" ahora
  lleva una barrita de acento morada al costado y, debajo, un resumen en chips de
  tu colección completa: cuántos **artistas**, cuántos **álbumes** y la
  **duración total**. El resumen se calcula sobre la biblioteca entera y se
  mantiene estable aunque estés filtrando con la búsqueda.
- **Contador de canciones renovado**: el contador de canciones pasó a ser un pill
  destacado, con el número en tipografía monoespaciada grande que **cuenta desde
  0 hasta el total** (animación de ~0,9 s) la primera vez que carga la lista; al
  buscar, el número salta directo al resultado filtrado con un tick sutil. Todo
  respeta "movimiento reducido".

### Corregido
- **Columnas de la tabla que se pisaban a zoom alto**: en pantallas medianas o
  con el zoom al 150% (típico en laptops), las columnas Artista y Álbum
  aplastaban la de Título hasta que la carátula y los encabezados se montaban
  unos sobre otros. Ahora, por debajo de ese ancho, la tabla se compacta igual
  que ya lo hacía en móvil (el artista pasa a mostrarse bajo el título y la
  insignia de calidad se mueve a un chip en línea) y los textos truncan con "…"
  en una sola línea.

## [1.4.8] - 2026-07-09

### Corregido
- **Orden de las canciones dentro de un álbum**: las pistas con artista invitado
  (feat.) saltaban al final de la lista en vez de respetar su número de pista
  (por ejemplo, en Orquídeas de Kali Uchis, "Igual Que Un Ángel" aparecía muy
  abajo pese a ser la pista 3). Ahora el detalle de álbum siempre ordena por el
  número de pista del disco, sin importar los invitados. La vista de Géneros,
  que sí agrupa por artista a propósito, no cambia.


## [1.4.7] - 2026-07-08

### Mejorado
- **Emoji por género en la vista Géneros**: cada género ahora se identifica con
  un emoji propio en una ficha con color derivado (ej. 🎤 Hip Hop, 🎧
  Electronic, 🎬 Soundtrack), en vez de solo texto plano. Los géneros
  duplicados por inconsistencias de etiquetado ("R&B" / "R&B/General",
  "Soundtrack" / "Soundtracks" / "Soundtracks/General", etc.) muestran el
  mismo emoji entre sí — sin fusionar ni tocar los datos, solo normaliza qué
  ícono corresponde a cada uno.
- **Sistema de botones "Reproducir"/"Mix aleatorio" unificado**: los pares de
  acción de Géneros, Álbum, Artistas, Años y el Mix de la Biblioteca ahora
  comparten un mismo lenguaje visual — Reproducir como pill relleno
  protagonista, Mix como pill sutil secundario — igual al que ya tenía el
  detalle de playlist. En Géneros el color se deriva del emoji del género; en
  el resto usa el acento morado de siempre. Suma micro-interacciones al pasar
  el mouse y al presionar (elevación, brillo, el ícono de mezcla gira), todo
  desactivado con "movimiento reducido" (solo cambia el color).
- **Glide del karaoke más suave al hacer un seek grande**: al saltar varias
  líneas de golpe (arrastrar la barra de progreso, tocar una línea lejana), el
  desplazamiento de la letra ahora usa una curva más pareja y una duración que
  se ajusta a la distancia del salto, en vez de sentirse "brusco". Cambiar de
  canción sigue siendo instantáneo — la letra arranca limpia en la posición
  correcta, sin viajar desde donde quedó la canción anterior.

### Corregido
- **Filas de la tabla de pistas demasiado altas en escritorio**: títulos o
  álbumes largos ("Call of Duty: Black Ops – Zombies (Original Game
  Soundtrack)") hacían que la fila envolviera en varias líneas, dejando huecos
  enormes y solo unas 6 canciones visibles en pantalla. Ahora el título y el
  álbum truncan con "…" en una sola línea (como ya pasaba en móvil) y el
  espaciado se ajustó a una densidad más compacta, mostrando muchas más
  canciones de una vez sin romper el truncado ya arreglado en móvil.

## [1.4.6] - 2026-07-08

### Nuevo
- **SonoraRev instalable como app**: desde el navegador móvil (Safari en iPhone,
  Chrome en Android) ahora se puede agregar SonoraRev a la pantalla de inicio y
  abrirla como una app real, sin la barra del navegador — con su propio ícono
  (el ecualizador morado→rosa) y sin la franja del status bar. Los botones de
  la barra inferior ya no quedan pegados al borde en los iPhone con home
  indicator. Todavía sin uso sin conexión (queda para más adelante).

## [1.4.5] - 2026-07-08

### Nuevo
- **Gesto de navegación hacia atrás en móvil**: deslizando hacia la derecha en
  cualquier punto del contenido (mismo lenguaje que el "atrás" de iOS, pero
  dentro de la app) se sale del detalle actual (álbum, artista, género,
  playlist o año) y se vuelve a su lista, con un chevron flotante como guía
  visual. No interfiere con el cambio de canción por swipe en la carátula ni
  con el cierre por swipe-down del reproductor expandido, y no afecta desktop.

### Cambiado
- **Rebranding a SonoraRev**: el nombre visible de la app pasa de "Music Player" a
  **SonoraRev** (pestaña del navegador, pantalla de login, sidebar) y el favicon
  ahora es un ecualizador con degradado morado→rosa en vez del emoji genérico.

### Corregido
- **Sesión que se quedaba pegada tras horas de uso**: si el token de sesión
  vencía (7 días) mientras la pestaña seguía abierta, la biblioteca y el resto
  de las secciones se veían vacías sin ningún aviso, y la única forma de
  recuperarse era abrir una ventana de incógnito. Ahora la app se reautentica
  sola (vía Cloudflare Access) al detectar un token vencido o al recibir un
  error de sesión a mitad de uso; si de verdad falla una carga por otro motivo
  (red, servidor), se avisa en pantalla con un botón para reintentar en vez de
  mostrar una sección vacía engañosa.
- **Renombrar playlist en móvil**: el campo de texto para renombrar una playlist
  podía colapsar a un ancho casi invisible en pantallas chicas (≤360px), donde el
  emoji y los botones "Guardar"/"✕" le dejaban casi nada de espacio; ahora pasa a
  su propia línea con ancho completo y el texto siempre se ve mientras se escribe.

## [1.4.4] - 2026-07-08

### Nuevo
- **Confirmación al borrar una playlist**: la papelera del detalle ahora pide
  confirmación (Cancelar / Borrar) antes de eliminar, para no borrar una playlist
  sin querer.
- **Portada automática de playlist**: la carátula de cada playlist se arma sola con
  las primeras 4 canciones con carátula, en mosaico 2×2 — tanto en la grilla de
  playlists como en la cabecera del detalle. Si hay menos de 4 (o ninguna), se
  completa con el color y el emoji de la playlist.

### Corregido
- **Texto de los campos de escritura en móvil**: en algunos teléfonos (iOS/Android
  con el sistema en modo oscuro) el texto que escribías —por ejemplo al renombrar
  una playlist— podía verse casi invisible; ahora se lee siempre.

## [1.4.3] - 2026-07-05

### Nuevo
- **Ordená las pistas de una playlist**: un riel de vidrio en el detalle de la
  playlist —teñido con el color propio de la playlist— te deja ordenar por
  **Añadido**, **Título**, **Artista** o **Álbum**; tocar el modo ya activo
  invierte la dirección (↑/↓). Abre en "Añadido ↓" (las últimas agregadas
  arriba, estilo Spotify), y las pistas sin artista o álbum quedan al final.
- **Buscá dentro de una playlist**: un campo con lupa en el detalle filtra las
  canciones por **título o artista** mientras escribís (ignora mayúsculas y
  acentos). Convive con el orden del riel, y Reproducir/Mezcla operan sobre lo que
  ves filtrado.

### Mejorado
- **Hero del detalle de playlist rediseñado ("Prisma Sólido")**: Reproducir y
  Mezcla aleatoria pasan a ser pastillas teñidas con el color propio de la
  playlist (Reproducir relleno como acción principal, Mezcla en versión suave),
  la cabecera suma la **duración total** junto al número de canciones, y el botón
  de eliminar se reubicó lejos de la acción principal.

### Corregido
- **Títulos largos de canción en móvil**: en el detalle de playlist (y también en
  álbum y género) un título largo se cortaba pegado al borde derecho sin puntos
  suspensivos; ahora se trunca limpio con "…".

## [1.4.2] - 2026-07-05

### Nuevo
- **Tooltips "vidrio con firma" en la barra**: todos los controles (aleatorio,
  anterior/reproducir/siguiente, repetir, letra, info, volumen y el "+" de
  playlist) comparten un mismo tooltip glass con la firma de color de cada
  acción — morado, ámbar en info, morado→rosa en letra, teal en el "+", y el
  color por nivel en el volumen (**"Volumen · 72%"**, o "Silenciado"). También
  aparecen al navegar con teclado (Tab).
- **Cerrá el reproductor ampliado arrastrándolo hacia abajo con el mouse**
  (desktop): el mismo gesto que ya existía en móvil, desde el encabezado o la
  carátula (el cursor de "agarrar" lo anuncia). Esc y el botón de siempre
  siguen funcionando igual.

### Mejorado
- **El karaoke fluye con la música**: la letra sincronizada ahora se desplaza de
  forma continua al ritmo de la canción en vez de saltar línea por línea, y la
  línea que canta crece con suavidad mientras las demás se escalonan en capas de
  profundidad. En el celular el desplazamiento es más liviano (para no exigir la
  GPU de gama baja) y con "movimiento reducido" todo queda quieto: solo el color
  marca la línea activa.
- **Cerrar deslizando ahora se siente como un sheet nativo** (celular y
  desktop): el panel sigue al dedo o al mouse sin el saltito del arranque, al
  soltar con impulso continúa la velocidad del gesto, y mientras baja se
  "despega" con esquinas redondeadas, sombra y un oscurecido detrás que se va
  aclarando. En desktop toda la franja superior es ahora zona real de agarre
  (antes el arrastre casi no tenía de dónde agarrarse), y reintentar el gesto
  justo después de un rebote ya no lo congela.
- **Cerrar deslizando es aún más fácil de agarrar**: se ampliaron las zonas con
  las que arrastrás el reproductor ampliado hacia abajo para cerrarlo — la
  franja superior y un contorno alrededor de la carátula en el celular, y
  también la columna de información en la computadora — así ya no hay que
  "apuntar". Además, los botones de Letra, Información y ＋ del ampliado y los de
  la Letra tienen un área táctil más cómoda, y en el celular la app aprovecha
  todo el alto de la pantalla (la barra inferior ya no queda tapada por la del
  navegador).
- **Slider de volumen "riel que respira"** (desktop): al pasar el mouse el riel
  se engrosa con un glow del color del nivel y el punto entra con un rebote
  sutil; al arrastrar crece, hermanado con el del reproductor ampliado.
- **La portada se aprecia más de fondo**: menos difuminado en el reproductor
  ampliado (28→8 px; 6 en móvil) y en el panel de Info (32→6 px; 5 en
  móvil). La legibilidad del texto la sigue garantizando el oscurecido, que no
  cambió.
- **En móvil, el control de volumen desaparece del reproductor ampliado**: el
  volumen lo mandan los botones físicos del teléfono (iOS ignora el volumen
  web), así que un slider que a veces no responde es peor que ninguno.
- **Esc también sale del detalle**: estando dentro de un álbum, artista, género,
  playlist o año (sin ningún panel abierto), Esc te devuelve a la lista donde
  estabas — lo mismo que volver a tocar la pestaña activa. Si tenés el
  reproductor ampliado abierto encima, Esc lo cierra primero.

### Corregido
- **En escritorio, usar la barra con la Letra abierta ya no la manda a pantalla
  completa.** Antes, con la Letra abierta, un clic en la barra o en la portada
  (para reproducir/pausar o navegar) saltaba a pantalla completa aunque solo
  quisieras usar la barra. Ahora en escritorio la barra se usa sin sobresaltos;
  en el celular la Letra sigue pasando a pantalla completa como siempre.
- **Se acabó el desplazamiento horizontal en la biblioteca (celular).** Las
  listas y el detalle de álbum ya no piden "arrastrar de lado" para ver toda la
  info. El detalle de un álbum abierto desde la pestaña Álbumes ahora es idéntico
  al del resto de la app (misma carátula, badge de calidad, botón de mezcla), y
  los títulos largos se recortan con puntos suspensivos en vez de ensanchar la
  fila.

### Técnico
- Sistema `.bar-tip` reemplaza los `title=` nativos de la barra manteniendo (y
  agregando donde faltaba) `aria-label` en todos los botones; visible con
  `:has(:focus-visible)`; oculto con `visibility` para no pagar el blur en
  reposo; con `prefers-reduced-motion` queda solo el fade.
- `volumeFillStyle()` → `volumeVars()`: el color por nivel viaja en CSS vars
  (`--vol-pct` / `--vol-color`) y alimenta relleno, glow y tooltip sin duplicar
  la interpolación teal→ámbar→rojo.
- El cierre por arrastre comparte una sola maquinaria táctil/mouse (se quitó el
  gate por `pointerType`); mismos umbrales (120 px, o flick a 0.55 px/ms).

## [1.4.1] - 2026-07-05

### Nuevo
- **"No es la letra": ocultá una letra equivocada de LRCLIB.** La data comunitaria
  a veces trae la letra de otra canción (nos pasó con «Burnin'» de Daft Punk).
  Una **×** discreta en el badge "vía LRCLIB" marca esa pista como sin letra (se
  recuerda por dispositivo), y en el estado vacío queda **"Buscar en LRCLIB de
  nuevo"** para deshacer al instante. Las letras propias (.lrc curadas) nunca se
  ocultan.

### Mejorado
- **La búsqueda de letra ya no se cuelga**: el panel muestra "Buscando letra…" y
  espera como mucho ~4 s a LRCLIB (7 s si el servidor no responde) antes de
  rendirse en silencio con "Sin letra disponible". Antes podía quedarse
  "Cargando…" indefinidamente.
- **Esc también cierra Novedades**: te devuelve a la vista donde estabas
  (prioridad: Info → Letra → Novedades → reproductor ampliado).

### Corregido
- **"Barra fantasma" bajo la Letra**: con el reproductor ampliado montado detrás,
  la letra en modo panel mostraba una franja cortada del ampliado en vez de la
  barra real. Ahora tocar la barra o la portada con la Letra abierta la lleva a
  pantalla completa y "Reducir" cierra el ampliado: siempre ves la barra de
  verdad.
- **El tooltip del shuffle** quedaba tapado por el panel de Letra abierto; ahora
  aparece por encima, igual que el menú "+".

### Técnico
- Capa `--z-bar-popover: 260` para popovers anclados a la barra (menú "+",
  tooltip del shuffle): sobre la Letra (250), bajo Info (300).
- El modo inmersivo de la Letra (`lyricsImmersive`) pasa a `Player.jsx` y
  `LyricsPanel` es controlado; invariante: nunca expandido montado con la Letra
  en modo panel.
- Timeout LRCLIB del server 6 s → 4 s; el cliente aborta a los 7 s
  (`AbortSignal.timeout`). Marca de ocultado en localStorage
  `lyricsHidden:<trackId>`.

## [1.4.0] - 2026-07-05

### Nuevo
- **Campanita de Novedades en móvil**: un botón flotante te lleva a esta vista de
  Novedades, con un **puntito de aviso** cuando hay una versión nueva que aún no
  viste (se apaga al abrirla).
- **Letras automáticas vía LRCLIB**: cuando una canción no tiene letra propia
  (.lrc curado), SonoraRev la busca en [LRCLIB](https://lrclib.net) y solo trae
  **letras sincronizadas verificadas** — misma duración que tu pista (±5s) y
  nunca para versiones instrumentales — con el karaoke completo. Se distingue
  con un badge sutil **"vía LRCLIB"** y se recuerda 24h para no re-consultar.
  Si no hay match confiable o el servicio no responde, todo sigue como siempre.

### Mejorado
- **Karaoke con sincronía exacta**: la línea activa ahora se enciende justo en su
  marca de tiempo (reloj interpolado a 60fps) — se acabó el desfase "raro" que
  variaba línea a línea. Al **cambiar de canción o saltar en la barra**, la letra
  se reencuadra al instante, sin flashes de la canción anterior.
- **El header del panel de Letra ya no se escapa** al final de la canción: el
  auto-scroll queda contenido dentro del panel y las últimas líneas también se
  centran como protagonistas.
- **Líneas encimadas arregladas**: la línea activa grande respira con espacio
  proporcional a su tamaño y su glow ya no pinta sobre las vecinas.
- **Botones anterior/siguiente animados**: crecen con glow al pasar el mouse y
  se hunden con un empujoncito hacia su dirección al pulsarlos (barra,
  reproductor ampliado y mini barra móvil).
- **Tocar cualquier zona libre de la barra en móvil abre el reproductor
  ampliado** (antes había zonas que no respondían).
- **Aviso de duplicado más visible**: si la canción ya estaba en la playlist, el
  aviso ahora es ámbar con ⚠️, más grande y dura más — imposible confundirlo con
  el "Añadida" verde.

## [1.3.1] - 2026-07-04

### Corregido
- El menú **"Añadir a playlist"** de la barra quedaba oculto detrás del panel de
  Letra cuando estaba abierto; ahora aparece por encima y se puede usar mientras
  lees la letra.

## [1.3.0] - 2026-07-04

### Nuevo
- **Karaoke "Escenario"**: el panel de Letra se abre a pantalla completa con la
  carátula de la canción difuminada de fondo, la línea activa protagonista (con
  glow) y un **barrido de progreso sincronizado** que rellena la línea a medida
  que avanza. Desde el reproductor ampliado abre inmersivo; desde la barra, como
  panel con un botón para expandir.
- **Ajuste fino de sincronía** en la letra: botones −0.5 / −0.1 / +0.1 / +0.5 (y
  reset) para corregir el desfase de esa canción; se recuerda por dispositivo. Se
  respeta además la etiqueta `[offset:]` del archivo `.lrc`.
- **Avisos con toast central**: al añadir una canción a una playlist aparece un
  aviso glass en el centro de la pantalla ("Añadida a…"), que se cierra solo.
- **Vista Playlists renovada ("Mosaico Prisma")**: la lista pasa a una **grilla de
  tarjetas**, cada una con un color propio derivado de su emoji, y la playlist
  abierta estrena un **hero** a juego con ese color.

### Mejorado
- **Menú "+" en fichas**: filas más grandes con el emoji en un tile de color y el
  nombre sobre "N canciones", más un estado vacío con carácter cuando aún no hay
  playlists.
- **Cambiar el emoji al renombrar** una playlist desde su propia vista (antes solo
  se podía desde el menú "+").
- **Al añadir una canción que ya está** en la playlist, ahora se avisa ("Ya está
  en…") en vez de no hacer nada en silencio.
- Todas las animaciones nuevas respetan la preferencia de **movimiento reducido**.

### Técnico
- El endpoint de añadir a playlist informa cuando la pista ya estaba
  (`POST /api/playlists/:id/tracks` responde `{ already: true }` sin duplicar).
- `emojiHue()` (color estable derivado del emoji) se unifica en un helper
  compartido por la vista Playlists y el menú "+".

## [1.2.1] - 2026-07-03

### Mejorado
- **Panel de Información con "carátula viva"**: la portada de la pista aparece
  difuminada de fondo del panel, con iconos por sección (Pista / Artista /
  Calidad) y los datos de MusicBrainz mejor jerarquizados (tipo · país · años
  en una línea y los géneros como chips). La legibilidad está cuidada tanto con
  portadas claras como oscuras; si la pista no tiene carátula, se mantiene el
  fondo sólido de siempre.
- **Menú de playlists ("+") con color por emoji**: cada playlist toma un tinte
  estable derivado de su emoji (tile redondeado con fondo y aro sutiles), y al
  pasar el cursor aparece un borde-guía de ese color. El texto sigue igual de
  legible y todo respeta la preferencia de movimiento reducido.

## [1.2.0] - 2026-07-03

### Nuevo
- **Datos del artista desde MusicBrainz** en el panel de Información: tipo, país,
  años en activo y géneros, junto a los datos de tu biblioteca y con la etiqueta
  discreta "vía MusicBrainz". Si no hay coincidencia, se muestran solo los datos
  locales, sin errores.
- **Editar y borrar playlists desde el menú "+"**: renombrar (con cambio de
  emoji) y eliminar con confirmación, sin salir del menú.
- **Cerrar "Ahora reproduciendo" deslizando hacia abajo** en el celular, desde la
  franja superior o arrastrando la carátula; el deslizamiento horizontal sigue
  cambiando de canción.
- **Tocar la pestaña activa** (Álbumes, Artistas, Géneros…) vuelve a su lista y
  cierra el detalle abierto; en la Biblioteca, limpia el buscador.

### Mejorado
- **Panel de Información rediseñado**: estética glass, datos agrupados
  (Pista / Artista / Calidad) con el badge de calidad, submenú del artista con
  agregados de tu biblioteca, y apertura/cierre animados.
- **Panel de Letra** con estética glass: la línea activa resalta con brillo y
  color, las vecinas se atenúan en degradado y el desplazamiento acompaña suave
  al avanzar la canción.
- **El tiempo transcurrido toma color**: ámbar cuando está en pausa y rojo (con
  un pulso sutil) en los últimos 15 segundos de la canción.
- **Carátula del reproductor ampliado**: cambio de canción con deslizamiento
  estilo baraja de cartas y pulido general de animaciones (barra de progreso,
  botones, aleatorio y repetir).
- **Esc** cierra el panel que esté abierto, por prioridad: Información, luego
  Letra (esté donde esté), y por último la vista ampliada.
- Todas las animaciones respetan la preferencia del sistema de **movimiento
  reducido**.

### Técnico
- Nuevo endpoint de solo lectura `GET /api/info/artist/:name` (consulta a
  MusicBrainz con User-Agent propio, límite de 1 petición/segundo y caché en
  memoria por 24 h). `PATCH /api/playlists/:id` ahora acepta también el `emoji`.

## [1.1.1] - 2026-07-02

### Nuevo
- **Novedades dentro de la app.** Nueva sección en el menú lateral que muestra
  las notas de cada versión (este mismo historial de cambios) con su fecha y sus
  cambios, sin salir del reproductor.

### Corregido
- En la vista Novedades, los puntos que ocupaban varias líneas ya no se cortan
  ni muestran asteriscos sueltos: se ven completos y con la **negrita** y el
  `código` bien aplicados.

## [1.1.0] - 2026-07-02

### Nuevo
- **Vista "Ahora reproduciendo" en escritorio.** Se abre con un clic en la
  portada o en cualquier zona libre de la barra. Trae fondo con la carátula
  difuminada, diseño de **dos columnas** (carátula + información), **swipe sobre
  la carátula** para pasar de canción y **Esc** para cerrar (si tenés abierto el
  panel de Letra o Info, la primera vez Esc cierra ese panel).
- **Navegación desde la barra.** Al hacer clic en el nombre de la canción, el
  artista o el género vas directo a su álbum, artista o género.
- **Emojis en las playlists.** Al crear una playlist podés elegir un emoji, que
  se muestra en la lista, en el detalle y en el menú "Añadir a playlist". Las
  playlists que ya tenías aparecen con 🎵.
- **Menú "Añadir a playlist" rediseñado.** Fondo con desenfoque, bordes
  redondeados, resaltado al pasar por cada playlist y contador de canciones más
  prolijo.
- **Silenciar con un clic** en el ícono de la bocina (barra y vista ampliada);
  otro clic restaura el volumen anterior.

### Mejorado
- **Animaciones del reproductor:** transición al alternar play/pausa, giro del
  aleatorio, "pop" del repetir al cambiar de modo y realce (crecer + brillo) en
  los botones de la vista ampliada.
- **Tipografía moderna** en toda la app; los tiempos (0:46 / 2:57) usan números
  de ancho fijo para que no se muevan al avanzar la canción.
- **Vista ampliada en el celular:** carátula más grande, mejor distribución
  vertical y entrada con deslizamiento; el botón "← Ahora reproduciendo" con más
  presencia y una animación sutil.
- **Toque más responsivo** en la barra del celular: se abre sin retardo ni zonas
  muertas.
- Todas las animaciones respetan la preferencia del sistema de **movimiento
  reducido**.

### Técnico
- Nueva columna `emoji` en la tabla `playlists`. La migración corre sola y de
  forma segura al arrancar el servidor (`ALTER TABLE ... ADD COLUMN`), sin tocar
  los datos existentes.
