// MODO DJ · Web MIDI (sub-paso d): el DDJ-400 mueve la mezcla del motor. Sin React. Al importar NO toca
// nada del navegador (lo importa dj-unit.mjs con node): navigator y performance se usan al llamar.
//
// QUÉ SE LEE: Control Change (0xB0–0xBF) y, más abajo, las NOTAS de PLAY y CUE. El canal se numera DESDE 1, como en el prototipo
// ((status & 0x0f) + 1): «7:31» es el canal 7 = status 0xB6, control 31.
//
// 14 BITS, como el prototipo (C:\Dev\dj-prototipo, LEEME §1 y valorDe() de dj.js). Un control se
// identifica por «canal:N», con N el número de su MSB:
//   · cc < 32 es el MSB del control N = cc; cc 32..63 es el LSB del control N = cc − 32 (en el
//     DDJ-400 el LSB es MSB + 32); cc ≥ 64 es un control de 7 bits (valor / 127).
//   · El modo sale de lo que ese control ya mandó (el «modoVisto» del prototipo):
//       MSB y LSB vistos → posición = (MSB << 7 | LSB) / 16383, de 0 a 1;
//       «solo MSB» (nunca mandó LSB) → MSB / 127;
//       «solo LSB» (nunca mandó MSB) → LSB / 127.
//   · Al llegar un MSB el LSB vuelve a 0 (como pide MIDI 1.0, y como el prototipo): el MSB se aplica
//     ya con LSB = 0 y el LSB que lo sigue completa el valor.
// DUPLICADOS: si la posición de 14 bits es IGUAL a la última que se APLICÓ a ese control, no se llama
// al setter (el prototipo descartaba, sólo con la casilla, el mismo mensaje con timeStamp a ≤ 1 ms; aquí
// el criterio es el valor, siempre activo). Un mensaje repetido por el driver cae acá.
//
// MAPA FIJO del DDJ-400, COMO DATOS (MAPA_DDJ400, abajo; el prototipo usaba MIDI-learn). Desde DJ-V2 1a T5 cada
// control va a SU lado: volumen, crossfader, y la tira de cada canal (trim, agudos, medios, graves y el CFX = filtro
// del canal). Números medidos por Oscar en su aparato (hex, pares de 14 bits, LSB = MSB + 32): por deck (canal 1 = A,
// canal 2 = B) TRIM 04/24, EQ HI 07/27, MID 0B/2B, LOW 0F/2F; canal 7: CFX deck 1 = 17/37, CFX deck 2 = 18/38.
//   · verificado: false = el control no se probó en el aparato (número y dirección); sólo se escucharía con ?diag=1
//     (controlesActivos); sin diag el mensaje se ignora como uno sin mapa. Desde el 2026-12-16 los 13 están en true:
//     Oscar probó con la DDJ-400 real y ?diag=1 que las 10 perillas giran bien (derecha = sube; en el filtro, paso alto).
//   · invertir: true = el setter recibe 1 − pos. Todos en false; el del tempo sale de SENTIDO_TEMPO.
//   · filtro → fijarFiltroCanal(lado, pos) con pos de 0 a 1 (centro 0,5; MSB 64, LSB 0 = 8192 → 0,50003, dentro de
//     la zona muerta del CFX). El motor ya no tiene fijarFiltro (el que llevaba los DOS canales): se quitó en 1a T6.
// PERILLAS SIN REACT (1a T5): el setter de una perilla corre dentro de silencio() (la consola calla su render) y
// después alPerilla(lado, funcion) pinta ESA perilla sobre el DOM. La marca «sin sincronizar» (sinSincronizar): DDJ
// conectado, la perilla tiene un control activo y todavía no llegó ningún mensaje suyo desde que se enganchó la
// entrada (al reenganchar, vuelve).
//
// RETRASO MIDI → AudioParam (sólo con ?diag=1): la MISMA definición que el prototipo (sección 5, los
// 7,75 ms): performance.now() justo DESPUÉS de programar el AudioParam (el setter hace setTargetAtTime)
// − MIDIMessageEvent.timeStamp, por cada mensaje que llega al setter, con la mezcla sonando (el prototipo:
// «con el mix sonando»; acá: contexto 'running' y algún deck sonando). Es el retraso DENTRO del navegador:
// no incluye USB, ni la rampa de setTargetAtTime (TAU), ni el búfer de salida. Últimos 5000.
//
// NOTAS (rebanada 1, sub-paso 2): PLAY y CUE de TRANSPORTE por deck. Se leen note on (0x90–0x9F) y note off (0x80–0x8F);
// un note on con velocidad 0 es SOLTAR (es lo que manda la DDJ), igual que un note off. Van en
// un mapa de datos APARTE (MAPA_NOTAS) con claves con prefijo «canal:nN» (claveNota): la nota 11 del canal 1 es
// «1:n11» y nunca choca con el CC «1:11» (Medios A). El MIDI NO conoce al transporte: despacha alTransporte(lado, accion)
// con accion 'play' | 'cue-apretar' | 'cue-soltar' (no-op por defecto); la consola lo lleva a transporte.js.
// «cue» acá es el punto cue de transporte, NO el cue a audífonos del motor. Recuerda por lado si CUE está apretado: al
// perder la entrada (desconexión), cambiar de puerto o cerrar, emite 'cue-soltar' por cada lado apretado (si no, el deck
// se quedaría sonando en preescucha). Los botones no tienen posición: no tocan «sin sincronizar».
//
// JOG (DJ-TREN-1): el giro del plato llega como CC RELATIVO, no como posición: 64 = quieto y la distancia a 64 son los pasos
// que giró desde el mensaje anterior. CC 34 (0x22) = la cara de arriba, 33 (0x21) = el borde; canal 1 = A, 2 = B. Se lee
// ANTES que el combinador de 14 bits (que los tomaría por el LSB de los controles 1 y 2) y sin el filtro de duplicados (dos
// giros iguales seguidos son dos giros). Tocar la cara de arriba es la nota 54 (0x36). El MIDI no sabe qué hace el giro:
// despacha alJog(lado, grados, timeStamp) y alToque(lado, tocando); la consola los lleva a jog.js.

const ctl = (funcion, lado, verificado, invertir = false) => Object.freeze({ funcion, lado, verificado, invertir });
// El fader de TEMPO (DJ-TREN-2): CC 0 y 32 (MSB y LSB), canal 1 = A, 2 = B, medidos. El SENTIDO no esta medido: 1 = un valor mayor es
// mas rapido (se supone que crece al bajarlo). Si bajar el fader frena, se cambia a -1 aca y nada mas.
export const SENTIDO_TEMPO = 1;
const CERCA_TEMPO = 0.004;   // de la carrera del fader: tan cerca ya no se nota
export const MAPA_DDJ400 = Object.freeze({
  '1:19': ctl('volumen', 'A', true), '2:19': ctl('volumen', 'B', true), '7:31': ctl('crossfader', null, true),
  '1:4': ctl('trim', 'A', true), '1:7': ctl('agudos', 'A', true), '1:11': ctl('medios', 'A', true), '1:15': ctl('graves', 'A', true),
  '2:4': ctl('trim', 'B', true), '2:7': ctl('agudos', 'B', true), '2:11': ctl('medios', 'B', true), '2:15': ctl('graves', 'B', true),
  '7:23': ctl('filtro', 'A', true), '7:24': ctl('filtro', 'B', true),
  '1:0': ctl('tempo', 'A', true, SENTIDO_TEMPO < 0), '2:0': ctl('tempo', 'B', true, SENTIDO_TEMPO < 0),
});
// Las funciones que son una perilla de la tira (el resto, volumen y crossfader, son sliders con render por cuadro).
export const PERILLAS_MIDI = Object.freeze(['trim', 'agudos', 'medios', 'graves', 'filtro']);
const ES_PERILLA = new Set([...PERILLAS_MIDI, 'tempo']);   // el fader de tempo tambien se pinta sin React
// Las notas de transporte, como DATOS (rebanada 1, sub-paso 2): por deck (canal 1 = A, canal 2 = B) nota 11 = PLAY y nota
// 12 = CUE. Encendidas para todos desde DJ-TREN-1 (antes, sólo con ?diag=1). Con SHIFT apretado la DDJ manda OTRA nota: 72
// (0x48) por CUE y 71 (0x47) por PLAY. Apretarlas no hace nada todavía, pero no está medido qué nota llega al SOLTAR CUE con
// SHIFT: por eso soltar la 72 también suelta el CUE (transporte_cue_soltar: sólo suelta, nunca aprieta) y no queda pegado.
const boton = (funcion, lado, verificado) => Object.freeze({ funcion, lado, verificado });
export const MAPA_NOTAS = Object.freeze({
  '1:n11': boton('transporte_play', 'A', true), '1:n12': boton('transporte_cue', 'A', true), '1:n72': boton('transporte_cue_soltar', 'A', true),
  '2:n11': boton('transporte_play', 'B', true), '2:n12': boton('transporte_cue', 'B', true), '2:n72': boton('transporte_cue_soltar', 'B', true),
});
export const claveNota = (canal, nota) => `${canal}:n${nota}`;
// El jog, como DATOS. SENTIDO_JOG NO está medido en el aparato: 1 = un valor mayor que 64 es hacia adelante. Si al girar a la
// derecha la pista retrocede, se cambia a -1 (en el código, nada más; los casos de prueba que lo fijan hay que darlos vuelta). PASOS_POR_VUELTA tampoco está medido: decide
// cuánto busca una vuelta entera en pausa (con el número real, una vuelta del plato = una vuelta de la marca en pantalla).
export const SENTIDO_JOG = 1;
export const PASOS_POR_VUELTA = 720;
export const MAPA_JOG = Object.freeze({ '1:33': 'A', '1:34': 'A', '2:33': 'B', '2:34': 'B' });
export const MAPA_TOQUE = Object.freeze({ '1:n54': 'A', '2:n54': 'B' });
export const SUELTA_CON_SHIFT = Object.freeze({ '1:n103': 'A', '2:n103': 'B' });   // tocar con SHIFT (lista oficial, SIN medir): solo cuenta soltar, para no dejar la pista retenida
// Los PADS (DJ-TREN-2), como DATOS: notas 0 a 7 en el canal 8 (0x97, deck A) y 10 (0x99, deck B), medidas. Con SHIFT llegan por
// el canal 9 (0x98) y el 11 (0x9A), segun la lista oficial, SIN medir: borran. Tampoco esta medido que el orden fisico 0-7 sea
// A-H. Solo cuenta apretar. Se despacha alPad(lado, indice, borrar); sus LEDs no se tocan.
const pads = (lado, borrar, medido) => Object.freeze({ lado, borrar, medido });
export const MAPA_PADS = Object.freeze({ 8: pads('A', false, true), 9: pads('A', true, false), 10: pads('B', false, true), 11: pads('B', true, false) });
// Rebanada 7, 7a: en otro modo, los mismos pads mandan otras notas: la primera de cada grupo de 8 (lista oficial, SIN medir, salvo la 0). Asi
// el modo llega en cada pad, aunque el aparato haya cambiado el suyo antes de conectarse. Con SHIFT solo se usa el de hot cue.
export const MODOS_PAD = Object.freeze({ 0: 'hotcue', 32: 'saltos', 48: 'sampler', 96: 'bucles' });
// Los demas BOTONES, como DATOS (DJ-TREN-3): canal 1 = A, 2 = B. Solo cuenta apretar; se despacha alBoton(accion, lado). medido: false =
// el numero se vio en el aparato, pero cual es cual sale de la lista oficial. Con SHIFT mandan otras notas, que no estan aca.
const accionBoton = (accion, lado, medido) => Object.freeze({ accion, lado, medido });
export const MAPA_BOTONES = Object.freeze({
  '1:n16': accionBoton('bucle-in', 'A', false), '1:n17': accionBoton('bucle-out', 'A', false), '1:n77': accionBoton('bucle-reloop', 'A', false),
  '2:n16': accionBoton('bucle-in', 'B', false), '2:n17': accionBoton('bucle-out', 'B', false), '2:n77': accionBoton('bucle-reloop', 'B', false),
  '7:n70': accionBoton('cargar', 'A', false), '7:n71': accionBoton('cargar', 'B', false),
  '1:n84': accionBoton('audifonos', 'A', false), '2:n84': accionBoton('audifonos', 'B', false),
  '1:n27': accionBoton('modo-hotcue', 'A', false), '1:n109': accionBoton('modo-bucles', 'A', false), '1:n32': accionBoton('modo-saltos', 'A', false), '1:n34': accionBoton('modo-sampler', 'A', false),
  '2:n27': accionBoton('modo-hotcue', 'B', false), '2:n109': accionBoton('modo-bucles', 'B', false), '2:n32': accionBoton('modo-saltos', 'B', false), '2:n34': accionBoton('modo-sampler', 'B', false),
  '5:n71': accionBoton('fx-encender', null, false), '5:n74': accionBoton('fx-menos', null, false), '5:n75': accionBoton('fx-mas', null, false), '5:n99': accionBoton('fx-siguiente', null, false),
  '5:n16': accionBoton('fx-A', null, false), '5:n17': accionBoton('fx-B', null, false), '5:n20': accionBoton('fx-master', null, false),
  '1:n88': accionBoton('sync', 'A', false), '2:n88': accionBoton('sync', 'B', false),
});
// Girar BROWSE: CC 64 del canal 7, RELATIVO en complemento a dos (medido): 1, 2... = pasos a la derecha; 127, 126... = a la izquierda.
// SENTIDO_BROWSE 1 = a la derecha baja por la lista. Como el jog, se lee antes que el combinador y sin el filtro de duplicados.
export const CLAVE_BROWSE = '7:64';
export const SENTIDO_BROWSE = 1;
export const CLAVE_INTENSIDAD = '5:2';   // la perilla de los efectos (lista oficial, SIN medir); su byte fino (5:34) no se usa
const conSigno = (valor) => (valor < 64 ? valor : valor - 128);
export const pasosBrowse = (valor) => conSigno(valor) * SENTIDO_BROWSE || 0;
export const gradosJog = (valor, propio = null) => (propio ? (conSigno(valor) * 360) / propio.pasos : ((valor - 64) * SENTIDO_JOG * 360) / PASOS_POR_VUELTA) || 0;

// LOS MODELOS (rebanada 8), como DATOS. Toda la familia manda lo mismo en la mezcla, el tempo, el plato, PLAY, CUE, los audifonos, SYNC, LOAD,
// BROWSE y las notas de los pads de hot cue; aca va solo lo que cambia. `busca` = lo que tiene que decir el nombre de la entrada MIDI. `fuente`:
//   'aparato' = usada por el dueño en la suya (lo SIN medir de arriba sigue sin medir) · 'documentacion' = los numeros salen de mapas publicos de
//   otros programas, nadie de aca la probo.
const enLosDos = (numeros) => Object.fromEntries(Object.entries(numeros).flatMap(([nota, accion]) => [[`1:n${nota}`, accionBoton(accion, 'A', false)], [`2:n${nota}`, accionBoton(accion, 'B', false)]]));
const elegir = (...claves) => Object.fromEntries(Object.entries(MAPA_BOTONES).filter(([, b]) => claves.includes(b.accion)));
const COMUNES = elegir('cargar', 'audifonos', 'sync');
// `faltan`: las perillas que no trae (no se marcan «sin sincronizar»). `canales`: el deck de cada canal de pads. `capas`: las que tienen boton de
// deck 3 y 4 mandan esa capa por otros canales con los MISMOS controles fisicos; aca hay dos decks, asi que la 3 es A y la 4 es B. `alias`: lo mismo
// para una perilla suelta. `intensidad`: las perillas de los efectos.
const PADS_SEGUIDOS = Object.freeze({ 8: pads('A', false, false), 9: pads('B', false, false) });   // un canal por deck: el 9 es el deck B, no el SHIFT de A
const CAPAS_SEGUIDAS = Object.freeze({ 3: 1, 4: 2, 10: 8, 11: 9 });
const FILTROS_CAPAS = Object.freeze({ '7:25': '7:23', '7:26': '7:24' });
// Tres botones de efecto por lado: el efecto y a que deck va; el que ya suena se apaga (ver 'fx-tocar-…' en ConsolaDj).
const efectosPorLado = (...notas) => Object.fromEntries(notas.flatMap((nota, i) => [['5', 'A'], ['6', 'B']].map(([canal, lado]) => [`${canal}:n${nota}`, accionBoton(`fx-tocar-${['eco', 'reverb', 'flanger'][i]}`, lado, false)])));
const CARGAR_CAPAS = { '7:n72': accionBoton('cargar', 'A', false), '7:n73': accionBoton('cargar', 'B', false) };
const modelo = (busca, fuente, botones, modos, { faltan = [], canales = MAPA_PADS, capas = {}, alias = {}, intensidad = [CLAVE_INTENSIDAD], propio = null } = {}) => Object.freeze({ busca, fuente, botones: Object.freeze(botones), modos: Object.freeze(modos), faltan, canales, capas, alias, intensidad, propio });
// OTRAS FAMILIAS: no comparten ni la mezcla, asi que traen TODO en `propio`: la mezcla, las notas de PLAY, CUE y el plato, y como cuenta el plato
// (`pasos` por vuelta; en complemento a dos, como BROWSE). Su `verificado` es true solo para que se escuche: la prueba la dice `fuente`. `padsSueltos`: sus pads mandan las mismas notas en todos los modos y el modo solo se
// sabe por el ultimo boton de modo que se apreto en ese canal; hasta entonces, null: decide el modo que este en pantalla. Nada de esto se probo en un aparato; tampoco hacia donde crece el fader de tempo (`alReves`).
const dosLados = (a, b, sep, datos, hacer) => Object.fromEntries(Object.entries(datos).flatMap(([n, v]) => [[`${a}:${sep}${n}`, hacer(v, 'A')], [`${b}:${sep}${n}`, hacer(v, 'B')]]));
const mezcla = (a, b, cruce, datos, alReves) => Object.freeze({ [cruce]: ctl('crossfader', null, true), ...dosLados(a, b, '', datos, (f, l) => ctl(f, l, true, f === 'tempo' && alReves)) });
const botonesDe = (a, b, datos) => dosLados(a, b, 'n', datos, (accion, l) => accionBoton(accion, l, false));
const ladoDe = (_, l) => l;
// Los botones y el plato de esta familia van por los canales 2 (A) y 3 (B), con SHIFT por el 5 y el 6, y los pads por el 7 y el 8.
const PROPIO_I = (pasos, medios) => Object.freeze({
  mapa: mezcla(2, 3, '1:0', { 0: 'volumen', 1: 'filtro', 2: 'graves', ...(medios ? { 3: 'medios' } : {}), 4: 'agudos', 5: 'trim', 8: 'tempo' }, true),
  notas: Object.freeze({ ...dosLados(2, 3, 'n', { 7: 'transporte_play', 6: 'transporte_cue' }, (f, l) => boton(f, l, false)), ...dosLados(5, 6, 'n', { 6: 'transporte_cue_soltar' }, (f, l) => boton(f, l, false)) }),
  jog: dosLados(2, 3, '', { 9: 1, 10: 1 }, ladoDe), toque: dosLados(2, 3, 'n', { 8: 1 }, ladoDe), suelta: dosLados(5, 6, 'n', { 8: 1 }, ladoDe), pasos, browse: '1:1', padsSueltos: null,
});
const PADS_I = Object.freeze({ 7: pads('A', false, false), 8: pads('B', false, false) });
const BOTONES_I = botonesDe(2, 3, { 5: 'sync', 12: 'audifonos', 13: 'cargar' });
const MODOS_I = { 0: 'hotcue', 8: 'hotcue-borrar', 16: 'bucles', 48: 'sampler' };
const BOTONES_I8 = { ...BOTONES_I, ...botonesDe(2, 3, { 9: 'bucle-in', 10: 'bucle-out', 15: 'modo-hotcue', 16: 'modo-bucles', 18: 'modo-sampler', 22: 'modo-saltos' }) };
// Esta otra usa los canales 1 (A) y 2 (B), los pads por el 5 y el 6 (notas 20 a 27, y con SHIFT 28 a 35), y BROWSE, LOAD y el crossfader por el 16.
const PROPIO_M = (datos, pasos, cuantos, modosPad, alReves) => Object.freeze({
  mapa: mezcla(1, 2, '16:8', datos, alReves),
  notas: Object.freeze({ ...dosLados(1, 2, 'n', { 0: 'transporte_play', 1: 'transporte_cue', 5: 'transporte_cue_soltar' }, (f, l) => boton(f, l, false)) }),
  jog: dosLados(1, 2, '', { 6: 1 }, ladoDe), toque: dosLados(1, 2, 'n', { 6: 1 }, ladoDe), suelta: {}, pasos, browse: '16:0',
  padsSueltos: Object.freeze({ lados: { 5: 'A', 6: 'B' }, desde: 20, cuantos, modos: modosPad }),
});
const BOTONES_M = { ...botonesDe(1, 2, { 2: 'sync', 27: 'audifonos' }), '16:n2': accionBoton('cargar', 'A', false), '16:n3': accionBoton('cargar', 'B', false) };
const BOTONES_MFX = { ...BOTONES_M, ...botonesDe(5, 6, { 54: 'bucle-in', 55: 'bucle-out', 65: 'bucle-reloop' }),
  '9:n2': accionBoton('fx-tocar-flanger', 'master', false), '10:n3': accionBoton('fx-tocar-eco', 'master', false), '10:n4': accionBoton('fx-tocar-reverb', 'master', false) };
const MEZCLA_MFX = { 28: 'volumen', 22: 'trim', 23: 'agudos', 24: 'medios', 25: 'graves', 26: 'filtro', 9: 'tempo' };
export const MODELOS = Object.freeze([
  modelo('DDJ-400', 'aparato', MAPA_BOTONES, MODOS_PAD),
  modelo('DDJ-FLX4', 'documentacion', { ...MAPA_BOTONES, '6:n17': accionBoton('fx-B', null, false), '6:n71': accionBoton('fx-encender', null, false) }, MODOS_PAD),
  modelo('DDJ-REV1', 'documentacion', { ...COMUNES, ...CARGAR_CAPAS, ...enLosDos({ 16: 'bucle-in', 17: 'bucle-out', 80: 'bucle-reloop' }), ...efectosPorLado(112, 113, 114), '5:n99': accionBoton('fx-siguiente', null, false), '6:n99': accionBoton('fx-siguiente', null, false) },
    { 0: 'hotcue', 16: 'bucles', 48: 'sampler', 64: 'saltos' }, { capas: { 3: 1, 4: 2, 12: 8, 13: 9, 14: 10, 15: 11 }, alias: FILTROS_CAPAS, intensidad: ['5:2', '6:2'] }),
  modelo('DDJ-SB3', 'documentacion', { ...COMUNES, ...CARGAR_CAPAS, ...efectosPorLado(71, 72, 73), ...enLosDos({ 97: 'bucle-in', 98: 'bucle-out', 80: 'bucle-reloop', 26: 'tono', 27: 'modo-hotcue', 34: 'modo-sampler', 105: 'modo-saltos', 107: 'modo-bucles' }) },
    { 0: 'hotcue', 8: 'hotcue-borrar', 48: 'sampler', 64: 'saltos', 80: 'bucles' }, { canales: PADS_SEGUIDOS, capas: CAPAS_SEGUIDAS, alias: FILTROS_CAPAS }),
  // Sus bucles van en los pads: 32 = entrada, 33 = salida, 34 = salir.
  modelo('DDJ-SB2', 'documentacion', { ...COMUNES, ...CARGAR_CAPAS, ...efectosPorLado(71, 72, 73), ...enLosDos({ 26: 'tono' }), '8:n32': accionBoton('bucle-in', 'A', false), '8:n33': accionBoton('bucle-out', 'A', false), '8:n34': accionBoton('bucle-reloop', 'A', false),
    '9:n32': accionBoton('bucle-in', 'B', false), '9:n33': accionBoton('bucle-out', 'B', false), '9:n34': accionBoton('bucle-reloop', 'B', false) }, { 0: 'hotcue', 8: 'hotcue-borrar', 48: 'sampler' }, { canales: PADS_SEGUIDOS, capas: CAPAS_SEGUIDAS, alias: FILTROS_CAPAS }),
  modelo('DDJ-200', 'documentacion', elegir('audifonos', 'sync'), { 0: 'hotcue' }, { faltan: ['trim'] }),   // sin LOAD, BROWSE ni botones de bucle
  modelo('INPULSE 200', 'documentacion', { ...BOTONES_I, ...botonesDe(2, 3, { 10: 'bucle-reloop' }), ...botonesDe(7, 8, { 32: 'fx-tocar-eco', 33: 'fx-tocar-reverb', 34: 'fx-tocar-flanger' }) }, MODOS_I, { faltan: ['medios'], canales: PADS_I, intensidad: [], propio: PROPIO_I(248, false) }),
  modelo('INPULSE 300', 'documentacion', BOTONES_I8, { ...MODOS_I, 112: 'saltos' }, { canales: PADS_I, intensidad: [], propio: PROPIO_I(248, true) }),
  modelo('INPULSE 500', 'documentacion', BOTONES_I8, { ...MODOS_I, 112: 'saltos' }, { canales: PADS_I, intensidad: [], propio: PROPIO_I(720, true) }),
  modelo('MIXTRACK PRO FX', 'documentacion', BOTONES_MFX, {}, { intensidad: [], propio: PROPIO_M(MEZCLA_MFX, 1024, 8, { 0: 'hotcue', 13: 'bucles', 11: 'sampler', 15: 'sampler', 2: 'saltos' }, false) }),
  modelo('MIXTRACK PLATINUM FX', 'documentacion', { ...BOTONES_MFX, '16:n4': accionBoton('cargar', 'A', false), '16:n5': accionBoton('cargar', 'B', false) }, {}, { intensidad: [], capas: { 3: 1, 4: 2, 7: 5, 8: 6 }, propio: PROPIO_M(MEZCLA_MFX, 1024, 8, { 0: 'hotcue', 13: 'bucles', 11: 'sampler', 15: 'sampler' }, false) }),
  modelo('PARTY MIX', 'documentacion', BOTONES_M, {}, { faltan: ['medios', 'filtro'], intensidad: [], propio: PROPIO_M({ 28: 'volumen', 23: 'trim', 24: 'agudos', 25: 'graves', 9: 'tempo' }, 340, 4, { 0: 'hotcue', 11: 'bucles', 14: 'sampler' }, true) }),   // su plato no avisa cuando se toca: empuja, no rasca
]);
export const modeloDe = (nombre) => MODELOS.find((m) => String(nombre ?? '').toUpperCase().includes(m.busca)) ?? null;

// Los controles que se escuchan: los verificados; con diag, todos.
export function controlesActivos(diag = false, mapa = MAPA_DDJ400) {
  return Object.freeze(Object.fromEntries(Object.entries(mapa).filter(([, c]) => diag || c.verificado)));
}

const byte7 = (x) => Number.isInteger(x) && x >= 0 && x <= 127;

// bytes (Uint8Array o array) → { canal (1..16), cc, valor } · null si no es un Control Change válido.
export function interpretar(bytes) {
  if (!bytes || bytes.length < 3) return null;
  const st = bytes[0];
  if (!(st >= 0xb0 && st <= 0xbf)) return null;
  const cc = bytes[1], valor = bytes[2];
  if (!byte7(cc) || !byte7(valor)) return null;
  return { canal: (st & 0x0f) + 1, cc, valor };
}

// bytes → { canal (1..16), nota, apretar } · null si no es una nota (0x80–0x9F) válida. apretar = note on con velocidad
// > 0; note on con velocidad 0 y note off son soltar.
export function interpretarNota(bytes) {
  if (!bytes || bytes.length < 3) return null;
  const st = bytes[0];
  if (!(st >= 0x80 && st <= 0x9f)) return null;
  const nota = bytes[1], vel = bytes[2];
  if (!byte7(nota) || !byte7(vel)) return null;
  return { canal: (st & 0x0f) + 1, nota, apretar: st >= 0x90 && vel > 0 };
}

// { canal, cc, valor } → { clave, pos (0..1), modo } · null si todavía no hay valor.
export function crearCombinador() {
  const porControl = new Map();   // 'canal:N' → { msb, lsb, vioMsb, vioLsb }
  return {
    recibir({ canal, cc, valor }) {
      if (cc >= 64) return { clave: `${canal}:${cc}`, pos: valor / 127, modo: '7 bits' };
      const esLsb = cc >= 32;
      const clave = `${canal}:${esLsb ? cc - 32 : cc}`;
      let s = porControl.get(clave);
      if (!s) { s = { msb: null, lsb: 0, vioMsb: false, vioLsb: false }; porControl.set(clave, s); }
      if (!esLsb) {
        s.vioMsb = true; s.msb = valor; s.lsb = 0;
        return s.vioLsb ? { clave, pos: (valor << 7) / 16383, modo: '14 bits' } : { clave, pos: valor / 127, modo: 'solo MSB' };
      }
      s.vioLsb = true; s.lsb = valor;
      if (!s.vioMsb) return { clave, pos: valor / 127, modo: 'solo LSB' };
      return { clave, pos: ((s.msb << 7) | valor) / 16383, modo: '14 bits' };
    },
    reiniciar() { porControl.clear(); },
  };
}

// true si `pos` es distinta de la última aplicada a `clave` (y la anota); false = duplicado.
export function crearDeduplicador() {
  const ultima = new Map();
  return {
    nuevo(clave, pos) {
      if (ultima.get(clave) === pos) return false;
      ultima.set(clave, pos);
      return true;
    },
    reiniciar() { ultima.clear(); },
  };
}

// Posición 0..1 del control → el valor que recibe el setter del motor (todos de 0 a 1; invertir da la vuelta).
export function valorParaMotor(control, pos) {
  return control?.invertir ? 1 - pos : pos;
}

// Llama al setter del motor que corresponde al control (una entrada de MAPA_DDJ400). Devuelve lo que devuelve el
// setter (false si no hay control, la función no existe o el valor no sirve).
export function aplicar(motor, control, pos) {
  if (!control) return false;
  const v = valorParaMotor(control, pos);
  switch (control.funcion) {
    case 'volumen': return motor.fijarVolumen(control.lado, v);
    case 'crossfader': return motor.fijarCrossfader(v);
    case 'trim': return motor.fijarTrim(control.lado, v);
    case 'agudos': case 'medios': case 'graves': return motor.fijarEq(control.lado, control.funcion, v);
    case 'tempo': return motor.fijarTempo(control.lado, v);
    case 'filtro': return motor.fijarFiltroCanal(control.lado, v);
    default: return false;
  }
}

// Los últimos `tope` retrasos (ms) en un búfer circular. Mediana como el prototipo (promedio de los dos
// del medio si n es par); p95 por rango más cercano (el valor en la posición ⌈0,95·n⌉ de los ordenados).
export function crearColector(tope = 5000) {
  const buf = new Float64Array(tope);
  let n = 0, i = 0;
  return {
    agregar(ms) { buf[i] = ms; i = (i + 1) % tope; if (n < tope) n++; },
    resumen() {
      if (!n) return { n: 0, mediana: null, p95: null, max: null };
      const xs = Array.from(buf.subarray(0, n)).sort((a, b) => a - b);
      const m = n >> 1;
      return { n, mediana: n % 2 ? xs[m] : (xs[m - 1] + xs[m]) / 2, p95: xs[Math.ceil(0.95 * n) - 1], max: xs[n - 1] };
    },
    reiniciar() { n = 0; i = 0; },
  };
}

const esDdj = (p) => !!p && p.state !== 'disconnected' && !!modeloDe(p.name);

// LA CONEXIÓN. Estados: 'sin-soporte' · 'inactivo' (falta el clic) · 'pidiendo' · 'denegado' · 'error' ·
// 'esperando' (hay permiso, no hay ninguna de MODELOS) · 'conectado' (con el nombre) · 'desconectado'.
//   · conectar(): requestMIDIAccess({ sysex: false }), llamado DENTRO del clic (es el gesto que pide
//     permiso). autoConectar(): sólo si navigator.permissions dice 'granted' (no pide nada).
//   · Engancha UN oyente 'midimessage' a la primera entrada conectada cuyo nombre diga uno de
//     MODELOS (sin mirar mayúsculas) y UN 'statechange' al acceso: si la entrada se va → 'desconectado' (se suelta);
//     si vuelve → se engancha otra vez.
//   · cerrar(): quita los dos oyentes. Se llama también al cerrar el motor (motor.alCerrar). Si se
//     cierra con el permiso pedido en vuelo, al llegar no se engancha nada (doble montaje de StrictMode).
//   · El manejador va DIRECTO al setter del motor, sin React; la medición va DESPUÉS del setter. Una perilla: setter
//     en silencio() y alPerilla después de medir.
export function crearConexionMidi({ motor, diag = false, alCambiar = () => {}, alPerilla = () => {}, silencio = (fn) => fn(),
  nav = globalThis.navigator, ahora = () => performance.now(), mapa = MAPA_DDJ400, mapaNotas = MAPA_NOTAS, alTransporte = () => {},
  alJog = () => {}, alToque = () => {}, alPad = () => {}, alBoton = () => {}, alBrowse = () => {}, alIntensidad = () => {} } = {}) {
  const soportado = typeof nav?.requestMIDIAccess === 'function';
  let estado = soportado ? 'inactivo' : 'sin-soporte';
  let nombre = null;
  let acceso = null;
  let entrada = null;
  let delModelo = MODELOS[0];
  let pidiendo = null;
  let cerrado = false;
  const combinador = crearCombinador();
  const dedup = crearDeduplicador();
  const colector = diag ? crearColector() : null;
  let activos = controlesActivos(diag, mapa);
  const perillasDe = (m) => new Set(Object.values(m).filter((c) => ES_PERILLA.has(c.funcion)).map((c) => `${c.lado}:${c.funcion}`));
  let perillasActivas = perillasDe(activos);
  const sincronizadas = new Set();   // 'lado:funcion' que ya mandaron un mensaje desde que se enganchó la entrada
  let notasActivas = controlesActivos(diag, mapaNotas);
  let modoPad = {};   // solo para `padsSueltos`: por canal ANTES de las capas, porque cada capa puede tener el suyo
  const cueApretado = { A: false, B: false };   // CUE de transporte apretado por lado (para soltarlo si se pierde la entrada)

  // TOMA SUAVE del fader de tempo (6c): SYNC cambia el tempo y el fader fisico se queda donde estaba. Hasta que pase por el valor nuevo no
  // manda nada: si no, tocarlo haria brincar la velocidad. `fisico` = lo ultimo que mando cada uno (null = no se sabe).
  const fisico = { A: null, B: null }, espera = { A: false, B: false };
  function tomaTempo(lado, v) {
    const antes = fisico[lado];
    fisico[lado] = v;
    if (!espera[lado]) return true;
    const meta = motor.tempo(lado).pos;
    if (Math.abs(v - meta) <= CERCA_TEMPO || (antes !== null && (antes < meta) !== (v < meta))) espera[lado] = false;
    return !espera[lado];
  }

  const poner = (e, n = nombre) => {
    if (estado === e && nombre === n) return;
    estado = e; nombre = n;
    alCambiar();
  };
  const midiendo = () => {
    const c = motor.contexto();
    return !!c && c.state === 'running' && (motor.decks.A.estado().sonando || motor.decks.B.estado().sonando);
  };

  // El transporte nunca frena al MIDI: un alTransporte que lanza se traga.
  const despachar = (lado, accion) => { try { alTransporte(lado, accion); } catch { /* sigue */ } };
  const tocando = { A: false, B: false };   // el plato tocado por lado (para soltarlo si se pierde la entrada)
  function tocar(lado, si) {
    if (tocando[lado] === si) return;
    tocando[lado] = si;
    try { alToque(lado, si); } catch { /* sigue */ }
  }
  function alNota(n) {
    const propio = delModelo.propio, plato = (propio?.toque ?? MAPA_TOQUE)[claveNota(n.canal, n.nota)];
    if (plato) { tocar(plato, n.apretar); return; }
    const conShift = (propio?.suelta ?? SUELTA_CON_SHIFT)[claveNota(n.canal, n.nota)];
    if (conShift) { if (!n.apretar) tocar(conShift, false); return; }
    const sueltos = propio?.padsSueltos, ladoPad = sueltos?.lados[n.canal];
    if (ladoPad) {
      const elegido = sueltos.modos[n.nota], i = n.nota - sueltos.desde, borrar = i >= 8;
      if (elegido) { if (n.apretar) { modoPad[n.crudo] = elegido; try { alBoton(`modo-${elegido}`, ladoPad); } catch { /* sigue */ } } return; }
      if (i >= 0 && (i & 7) < sueltos.cuantos && i < 16) { if (n.apretar && (!borrar || (modoPad[n.crudo] ?? 'hotcue') === 'hotcue')) { try { alPad(ladoPad, i & 7, borrar, modoPad[n.crudo] ?? null); } catch { /* sigue */ } } return; }
    }
    let modo = delModelo.modos[n.nota & ~7], pad = modo ? delModelo.canales[n.canal] : null;
    if (pad && modo === 'hotcue-borrar') { modo = 'hotcue'; pad = { ...pad, borrar: true }; }   // el SHIFT de estos no cambia de canal: suma 8
    if (pad) { if (n.apretar && (!pad.borrar || modo === 'hotcue')) { try { alPad(pad.lado, n.nota & 7, pad.borrar, modo); } catch { /* sigue */ } } return; }
    const b = delModelo.botones[claveNota(n.canal, n.nota)];
    if (b) { if (n.apretar) { try { alBoton(b.accion, b.lado); } catch { /* sigue */ } } return; }
    const c = notasActivas[claveNota(n.canal, n.nota)];
    if (!c || (c.lado !== 'A' && c.lado !== 'B')) return;
    if (c.funcion === 'transporte_play') { if (n.apretar) despachar(c.lado, 'play'); return; }
    const aprieta = c.funcion === 'transporte_cue';
    if (!aprieta && c.funcion !== 'transporte_cue_soltar') return;
    if (n.apretar) {
      if (aprieta && !cueApretado[c.lado]) { cueApretado[c.lado] = true; despachar(c.lado, 'cue-apretar'); }
    } else if (cueApretado[c.lado]) {
      cueApretado[c.lado] = false;
      despachar(c.lado, 'cue-soltar');
    }
  }
  // La consola solto el CUE por su cuenta (ventana sin foco): el soltar de la DDJ puede no llegar nunca. Se olvida lo apretado,
  // sin despachar nada, y el proximo apretar vale; si el soltar llega tarde, no hace nada.
  function olvidarCues() { cueApretado.A = false; cueApretado.B = false; }
  // Suelta el CUE y el plato de cada lado que quedaron apretados (desconexión, cambio de puerto, cierre). Idempotente.
  function soltarCues() {
    for (const lado of ['A', 'B']) {
      tocar(lado, false);
      if (!cueApretado[lado]) continue;
      cueApretado[lado] = false;
      despachar(lado, 'cue-soltar');
    }
  }

  function alMensaje(e) {
    const nota = interpretarNota(e.data);
    if (nota) { alNota({ ...nota, canal: delModelo.capas[nota.canal] ?? nota.canal, crudo: nota.canal }); return; }
    const m = interpretar(e.data);
    if (!m) return;
    m.canal = delModelo.capas[m.canal] ?? m.canal;
    const propio = delModelo.propio, jog = (propio?.jog ?? MAPA_JOG)[`${m.canal}:${m.cc}`];
    if (jog) { const g = gradosJog(m.valor, propio); if (g) { try { alJog(jog, g, e.timeStamp); } catch { /* sigue */ } } return; }
    if (delModelo.intensidad.includes(`${m.canal}:${m.cc}`)) { try { alIntensidad(m.valor / 127); } catch { /* sigue */ } return; }
    if (`${m.canal}:${m.cc}` === (propio?.browse ?? CLAVE_BROWSE)) { const n = pasosBrowse(m.valor); if (n) { try { alBrowse(n); } catch { /* sigue */ } } return; }
    const r = combinador.recibir(m);
    if (!r) return;
    r.clave = delModelo.alias[r.clave] ?? r.clave;
    const c = activos[r.clave];
    if (!c) return;
    if (!dedup.nuevo(r.clave, r.pos)) return;
    if (c.funcion === 'tempo' && !tomaTempo(c.lado, valorParaMotor(c, r.pos))) return;
    const perilla = ES_PERILLA.has(c.funcion);
    const ok = perilla ? silencio(() => aplicar(motor, c, r.pos)) : aplicar(motor, c, r.pos);   // 1.º el setter
    if (!ok) return;
    if (colector && midiendo()) colector.agregar(ahora() - e.timeStamp);   // 2.º la medición
    if (perilla) {                                                          // 3.º la perilla, sobre el DOM
      sincronizadas.add(`${c.lado}:${c.funcion}`);
      alPerilla(c.lado, c.funcion);
    }
  }

  function soltarEntrada() {
    if (!entrada) return;
    entrada.removeEventListener('midimessage', alMensaje);
    entrada = null;
  }
  function engancharEntrada(i) {
    if (entrada === i) return;
    soltarCues();   // cambio de puerto: lo apretado en la entrada vieja ya no va a soltarse
    soltarEntrada();
    entrada = i;
    delModelo = modeloDe(i.name) ?? MODELOS[0];
    activos = controlesActivos(diag, delModelo.propio?.mapa ?? mapa);
    notasActivas = controlesActivos(diag || !!delModelo.propio, delModelo.propio?.notas ?? mapaNotas);
    modoPad = {};
    perillasActivas = perillasDe(activos);
    i.addEventListener('midimessage', alMensaje);
    try { Promise.resolve(i.open?.()).catch(() => {}); } catch { /* el oyente igual la abre */ }
    // Entrada nueva (o la misma que volvió): sin estado viejo de 14 bits ni de duplicados.
    combinador.reiniciar();
    dedup.reiniciar();
    fisico.A = fisico.B = null;
    // La perilla física pudo moverse mientras no estaba enganchada: todas vuelven a «sin sincronizar».
    if (sincronizadas.size) { sincronizadas.clear(); alCambiar(); }
  }
  function revisar() {
    if (cerrado || !acceso) return;
    let hallada = null;
    for (const i of acceso.inputs.values()) { if (esDdj(i)) { hallada = i; break; } }
    if (hallada) { engancharEntrada(hallada); poner('conectado', hallada.name); return; }
    const estaba = !!entrada || estado === 'conectado' || estado === 'desconectado';
    soltarCues();   // la entrada se fue: lo apretado ya no va a soltarse
    soltarEntrada();
    poner(estaba ? 'desconectado' : 'esperando', estaba ? nombre : null);
  }
  const alEstado = () => revisar();

  function conectar() {
    if (cerrado || !soportado) return Promise.resolve();
    if (acceso) { revisar(); return Promise.resolve(); }
    if (pidiendo) return pidiendo;
    let pedido;
    try { pedido = nav.requestMIDIAccess({ sysex: false }); }   // SÍNCRONO dentro del clic
    catch (err) { pedido = Promise.reject(err); }
    poner('pidiendo', null);
    pidiendo = Promise.resolve(pedido).then((a) => {
      pidiendo = null;
      if (cerrado) return;
      acceso = a;
      acceso.addEventListener('statechange', alEstado);
      revisar();
    }, (err) => {
      pidiendo = null;
      if (cerrado) return;
      poner(err?.name === 'NotAllowedError' || err?.name === 'SecurityError' ? 'denegado' : 'error', null);
    });
    return pidiendo;
  }

  async function autoConectar() {
    if (cerrado || !soportado || typeof nav.permissions?.query !== 'function') return;
    let st;
    try { st = (await nav.permissions.query({ name: 'midi', sysex: false }))?.state; } catch { return; }
    if (cerrado) return;
    if (st === 'granted') await conectar();
    else if (st === 'denied' && estado === 'inactivo') poner('denegado', null);
  }

  function cerrar() {
    if (cerrado) return;
    cerrado = true;
    soltarCues();
    soltarEntrada();
    acceso?.removeEventListener('statechange', alEstado);
    acceso = null;
  }
  motor.alCerrar?.(cerrar);

  const conexion = {
    conectar,
    autoConectar,
    cerrar,
    olvidarCues,
    // SYNC movio el tempo de ese lado: el fader fisico espera a pasar por ahi.
    esperarTempo(lado) { espera[lado] = fisico[lado] === null || Math.abs(fisico[lado] - motor.tempo(lado).pos) > CERCA_TEMPO; },
    estado: () => ({ estado, nombre }),
    modelo: () => (estado === 'conectado' ? delModelo : null),
    sinSincronizar: (lado, funcion) => estado === 'conectado' && !delModelo.faltan.includes(funcion) && perillasActivas.has(`${lado}:${funcion}`) && !sincronizadas.has(`${lado}:${funcion}`),
  };
  if (colector) {
    conexion.stats = () => {
      const c = motor.contexto();
      return { ...colector.resumen(), sampleRate: c?.sampleRate ?? null, latencyHint: motor.opciones?.latencyHint ?? null,
        baseLatency: c?.baseLatency ?? null, outputLatency: c?.outputLatency ?? null };
    };
    conexion.reiniciar = () => colector.reiniciar();
  }
  return conexion;
}
