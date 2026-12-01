import { useState, useEffect, useRef } from 'react';
import BackButton from './BackButton.jsx';
import { useToast } from './Toast.jsx';
import { avatarUrl } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { usePlayer } from '../context/PlayerContext.jsx';
import { useRadio } from '../context/RadioContext.jsx';
import RadioInicio from './RadioInicio.jsx';
import RadioAnfitrion from './RadioAnfitrion.jsx';
import RadioOyente from './RadioOyente.jsx';
import { CasillasCodigo, CodigoEnCasillas } from './RadioCasillas.jsx';
import {
  limpiarCodigoEscrito, codigoPegado, normalizarCodigo, LARGO_CODIGO, textoDeEvento,
} from '../utils/radioSync.js';

// Vista Radio. Cuatro caras:
//  · "sin radio" (/radio): en escritorio dos columnas — «Inicia tu radio» eligiendo qué suena (1.46.0: RadioInicio.jsx;
//    ya no hace falta tener algo sonando) y «Unirse con código» en seis casillas (R4, RadioCasillas.jsx). «Unirse» ENTRA
//    directo (ese clic es el gesto que habilita el audio) y, si no se puede, lo dice en ámbar dentro de la tarjeta.
//    Mientras transmites, «Unirse con código» no se muestra (R3: era una tarjeta apagada que estorbaba).
//  · anfitrión (/radio, o /radio/TU-CÓDIGO, con la sala abierta): RadioAnfitrion.jsx (1.46.0, R2) — dos columnas en
//    escritorio y pestañas Radio / Fila / Gente en el teléfono: el código grande, lo que suena con pausar / siguiente
//    para todos, la fila de lo pedido, quién escucha (sin contarte) con "Hacer moderador" / "Quitar rol", lo que pasó
//    y "Terminar radio" con confirmación que dice a cuántas personas se les cierra. Acá quedan el estado y el foco.
//  · la ficha (/radio/OTRO-CÓDIGO, lo que abre un ENLACE de invitación; R4): «Te invitaron a escuchar», el código en
//    casillas grandes y "Escuchar", que llama unirse(); ese clic es el gesto que habilita el audio. Al lado, «¿Otro
//    código?». NO lee la sala antes: la primera lectura es la que anota al oyente. Es un
//    DETALLE como los de las otras vistas (setDetailOpen → swipe-atrás del teléfono; BackButton → history.back).
//  · oyente (/radio, o /radio/SU-CÓDIGO, adentro): RadioOyente.jsx (1.46.0, R3) — «La radio de <nombre>» con «En
//    vivo», cuántos escuchan y "Salir de la radio" (sin confirmación: salir no rompe nada, la cola vuelve sola); lo que
//    suena con portada y avance, "Pausar para mí" y, para quien modera, sus órdenes; lo que sigue; quién escucha (con
//    «Tú» marcado) y lo que pasó. Acá quedan el aviso de la radio y el foco. Ya sin "Tu radio" bloqueada debajo.
// La vista NO usa usePlayerTime (nada a 4 Hz): de usePlayer sólo lee currentTrack y playBlocked. El avance de las caras
// del anfitrión y del oyente vive en un hijo propio (Avance, en RadioAnfitrion), que es lo único que escucha el reloj.
// El estado de la sala vive en RadioContext (por encima de las vistas): salir de esta vista no la corta.
// El código de la ruta ya viene normalizado (routes.js). Un enlace con un código que no vale llega
// como { invalido: true } y Layout reescribe la URL a /radio: el aviso se guarda ACÁ, en estado.

const AVISOS = {
  enlace: `Ese enlace no trae un código de radio válido. Escribe el código de ${LARGO_CODIGO} caracteres.`,
  corto: `El código tiene ${LARGO_CODIGO} caracteres.`,
  pegado: 'No hay un código en lo que pegaste.',
};

// La línea de aviso del oyente: [texto, tono] (tono: muted | ambar | silenciada).
const AVISOS_OYENTE = {
  'sin-senal': ['El anfitrión no está transmitiendo. Sigue lo último que mandó.', 'muted'],
  'sin-respuesta': ['Sin conexión con la radio. Reintentando…', 'ambar'],
  'esperando-anfitrion': ['Esperando a que el anfitrión ponga algo.', 'muted'],
  video: ['El anfitrión está viendo un video. La música vuelve cuando ponga una canción.', 'muted'],
  'falta-cancion': ['No se encontró la canción que suena en la radio. Reintentando…', 'ambar'],
  'no-se-pudo-cargar': ['No se pudo cargar la canción. Reintentando…', 'ambar'],
};
const TEXTO_SILENCIADA = 'En pausa para ti. Dale play para volver al vivo.';
const TEXTO_BLOQUEADO = 'Tu navegador necesita un toque para empezar a sonar.';

/** Avatar de una persona de la radio: la foto (con token), el emoji, o la inicial si no hay o falla. */
function Avatar({ persona, grande = false }) {
  const [fallo, setFallo] = useState(false);
  const a = persona?.avatar;
  const url = a?.kind === 'photo' && !fallo ? avatarUrl(a.url) : null;
  const inicial = [...(persona?.name || '?')][0].toUpperCase();
  return (
    <span className={`radio-avatar${grande ? ' radio-avatar--grande' : ''}`} aria-hidden="true">
      {url ? <img src={url} alt="" draggable={false} onError={() => setFallo(true)} />
        : a?.kind === 'emoji' ? <span className="radio-avatar-emoji">{a.value}</span>
        : inicial}
    </span>
  );
}

export default function Radio({ target, clearTarget, setDetailOpen, navigate }) {
  const [codigo, setCodigo] = useState(null);   // el de /radio/CODIGO; null = /radio
  const [texto, setTexto] = useState('');       // lo escrito en el campo, ya limpio
  const [aviso, setAviso] = useState(null);     // clave de AVISOS, o null
  const [confirmando, setConfirmando] = useState(false);   // "Terminar radio" pasó a "¿Seguro?"
  // R4: de dónde salió el último intento de unirse (la tarjeta de casillas o "Escuchar" de la ficha) y si hay uno sin
  // resolver: un fallo de la tarjeta se dice EN la tarjeta, y el fin de una radio a la que se intentaba entrar va en ámbar.
  const [desdeTarjeta, setDesdeTarjeta] = useState(false);
  const [intento, setIntento] = useState(false);
  // FIX-146: entrar pide el foco en el encabezado del oyente, pero desde «¿Otro código?» de una ficha la vista del
  // oyente recién existe DESPUÉS de navegar a /radio: el pedido queda pendiente hasta que se monte.
  const [focoOyente, setFocoOyente] = useState(false);

  const { currentTrack, playBlocked } = usePlayer();
  const {
    fase, codigo: miCodigo, oyentes, fin, error, terminar, limpiarFin,
    aviso: avisoRadio, silenciada, quiereSonar, unirse, salir,
    moderadores, eventos, sinSoporte, nombrarModerador, quitarModerador,
  } = useRadio();
  const [moderando, setModerando] = useState(null);   // id con un nombrar/quitar en vuelo (un clic a la vez)
  const [focoNota, setFocoNota] = useState(null);     // id cuya nota "sin soporte" toma el foco (su botón se fue)
  const [focoLista, setFocoLista] = useState(false);  // quitar a quien no escucha: su fila se va y el foco pasa a la lista
  const listaRef = useRef(null);
  const { user } = useAuth();
  const toast = useToast();
  const ultimoEvento = eventos.length ? eventos[eventos.length - 1] : null;
  const textoUltimo = ultimoEvento ? textoDeEvento(ultimoEvento, user?.id) : null;

  const h1Ref = useRef(null);
  const copiarRef = useRef(null);
  const terminarRef = useRef(null);
  const noRef = useRef(null);
  const escucharRef = useRef(null);
  const campoRef = useRef(null);
  const oyenteRef = useRef(null);

  // Consumo del target de navegación (mismo contrato que las demás vistas): reset vuelve a /radio
  // (y tocar la pestaña activa además vacía el campo); { codigo } abre el detalle; { invalido } deja
  // la cara "sin radio" con el aviso. Un reset limpia el aviso: volver con atrás/adelante a /radio
  // no lo hace reaparecer.
  useEffect(() => {
    if (!target) return;
    if (target.reset) {
      setCodigo(null); setAviso(null);
      if (target.tab) setTexto('');
    } else if (target.codigo) {
      setCodigo(target.codigo); setAviso(null);
    } else if (target.invalido) {
      setCodigo(null); setAviso('enlace');
    }
    clearTarget();
  }, [target]);

  useEffect(() => { setDetailOpen(!!codigo); }, [codigo, setDetailOpen]);
  useEffect(() => () => setDetailOpen(false), [setDetailOpen]);

  // Foco al cambiar de fase: al abrir la sala, a "Copiar código"; al cerrarla (terminar o salida),
  // al título, para que el teclado no quede en un botón que ya no existe.
  const faseAntes = useRef(fase);
  useEffect(() => {
    const antes = faseAntes.current;
    faseAntes.current = fase;
    if (antes === 'creando' && fase === 'anfitrion') copiarRef.current?.focus();
    else if ((antes === 'anfitrion' || antes === 'terminando' || antes === 'oyente') && fase === 'sin-radio') h1Ref.current?.focus();
    else if (antes === 'uniendose' && fase === 'oyente') {
      // Entró desde «¿Otro código?» de una ficha: a /radio, donde está su cara de oyente.
      if (desdeTarjeta && codigo) navigate('radio');
      setTexto('');   // entró: la próxima vez las casillas empiezan vacías
      setFocoOyente(true);   // el foco va al encabezado cuando la vista del oyente ya esté montada (efecto de abajo)
    }
    else if (antes === 'uniendose' && fase === 'sin-radio') (desdeTarjeta ? campoRef : escucharRef).current?.focus();   // falló o canceló: reintentar a mano
    if (fase !== 'sin-radio' && fase !== 'uniendose') setIntento(false);
    if (fase !== 'anfitrion' && fase !== 'terminando') setConfirmando(false);
    if (fase !== 'oyente') setFocoOyente(false);
  }, [fase]);
  // La confirmación: al abrirla el foco va a "No" (lo que no rompe nada); al cancelarla vuelve a
  // "Terminar radio".
  const confirmarAntes = useRef(confirmando);
  useEffect(() => {
    const antes = confirmarAntes.current;
    confirmarAntes.current = confirmando;
    if (!antes && confirmando) noRef.current?.focus();
    else if (antes && !confirmando && fase === 'anfitrion') terminarRef.current?.focus();
  }, [confirmando, fase]);

  const unirseBloqueado = fase !== 'sin-radio';
  const esAnfitrion = (fase === 'anfitrion' || fase === 'terminando') && (!codigo || codigo === miCodigo);
  const soyOyente = fase === 'oyente' || fase === 'uniendose';
  const esOyente = fase === 'oyente' && (!codigo || codigo === miCodigo);

  useEffect(() => {
    if (!focoOyente || !esOyente) return;
    oyenteRef.current?.focus();
    setFocoOyente(false);
  }, [focoOyente, esOyente]);

  const onChange = (e) => {
    limpiarFin();
    setTexto(limpiarCodigoEscrito(e.target.value));
    setAviso(null);
  };
  // Pegar escribe un código válido o nada (como "Pegar código" en iOS): sin esto, pegar el mensaje
  // entero ("Escucha conmigo…") dejaría en el campo las primeras letras que caen en el alfabeto.
  const onPaste = (e) => {
    e.preventDefault();
    limpiarFin();
    const c = codigoPegado(e.clipboardData?.getData('text') ?? '');
    if (c) { setTexto(c); setAviso(null); } else setAviso('pegado');
  };
  const onSubmit = (e) => {
    e.preventDefault();
    if (unirseBloqueado) return;
    limpiarFin();
    const c = normalizarCodigo(texto);
    if (!c) { setAviso('corto'); return; }
    setAviso(null);
    setDesdeTarjeta(true); setIntento(true);
    unirse(c);   // R4: directo, sin pasar por la ficha (este clic ya es el gesto que habilita el audio)
  };

  const onEscuchar = () => {
    limpiarFin();
    setDesdeTarjeta(false); setIntento(true);
    unirse(codigo);   // ignora un segundo clic mientras 'uniendose' (RadioContext)
  };

  // Copiar: el portapapeles con el toast de la casa (como shareAndNotify, utils/share.js). Sin
  // portapapeles (http, permiso negado) avisa en ámbar y no rompe nada.
  const copiar = async (valor, hecho) => {
    limpiarFin();
    try {
      await navigator.clipboard.writeText(valor);
      toast(hecho);
    } catch {
      toast('No se pudo copiar', { variant: 'warning' });
    }
  };
  // Nombrar o quitar. El botón es el MISMO nodo antes y después (cambia su texto), así que el foco se
  // queda en él; si la persona no lo admite, el botón se va y el foco pasa a su nota.
  const onModerar = async (persona, si) => {
    if (moderando != null) return;
    limpiarFin();
    setModerando(persona.id);
    const r = await (si ? nombrarModerador(persona.id) : quitarModerador(persona.id));
    setModerando(null);
    if (!r.ok && r.error === 'sin-soporte') setFocoNota(persona.id);
    if (r.ok && !si && persona.ausente) setFocoLista(true);
  };
  useEffect(() => {
    if (!focoLista) return;
    listaRef.current?.focus();
    setFocoLista(false);
  }, [focoLista]);
  useEffect(() => {
    if (focoNota == null) return;
    document.getElementById(`radio-persona-nota-${focoNota}`)?.focus();
    setFocoNota(null);
  }, [focoNota]);

  const onConfirmarKey = (e) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();   // un Esc = una cosa: que no cierre además la cola o el expandido
    setConfirmando(false);
  };

  // Por qué terminó o qué falló. Si falló entrar desde la tarjeta, se dice EN la tarjeta (no dos veces). Va en ámbar un
  // error, o el fin de una radio a la que se estaba intentando entrar (ya terminó); el fin de la propia, neutro.
  const textoFallo = error || fin?.texto || '';
  const falloEnTarjeta = desdeTarjeta && intento && fase === 'sin-radio' && !!textoFallo;
  const estado = falloEnTarjeta ? '' : textoFallo;
  const estadoAmbar = !!error || (!!fin && intento);
  // C12 (1.46.1, V2 y V4): ni quien transmite ni quien escucha (o modera) llevan subtítulo: repetía lo que dicen el
  // encabezado vivo y la cabecera de cada cara. En la ficha del enlace y sin radio, se queda.
  const subtitulo = esAnfitrion || esOyente ? null
    : codigo && fase === 'uniendose' && !desdeTarjeta ? 'Uniéndose…' : codigo ? 'Te invitaron a escuchar' : 'Escucha en vivo con otros';

  let cara;
  if (esAnfitrion) {
    cara = (
      <RadioAnfitrion
        Avatar={Avatar} miCodigo={miCodigo} oyentes={oyentes} moderadores={moderadores} sinSoporte={sinSoporte}
        eventos={eventos} yo={user?.id ?? null} fase={fase} moderando={moderando} onModerar={onModerar} copiar={copiar}
        confirmando={confirmando} setConfirmando={setConfirmando} onConfirmarKey={onConfirmarKey} terminar={terminar}
        limpiarFin={limpiarFin} copiarRef={copiarRef} terminarRef={terminarRef} noRef={noRef} listaRef={listaRef}
        ultimoEvento={ultimoEvento} textoUltimo={textoUltimo}
      />
    );
  } else if (esOyente) {
    // La línea de aviso: lo de la radio (red, carga, video, espera) gana sobre la pausa propia, y
    // ésta sobre la pista del navegador bloqueado.
    const tocar = playBlocked && quiereSonar;
    const [textoAviso, tono] = AVISOS_OYENTE[avisoRadio]
      ?? (silenciada ? [TEXTO_SILENCIADA, 'silenciada'] : tocar ? [TEXTO_BLOQUEADO, 'muted'] : ['', 'muted']);
    cara = (
      <RadioOyente Avatar={Avatar} oyenteRef={oyenteRef} yo={user?.id != null ? Number(user.id) : null}
        textoAviso={textoAviso} tono={tono} tocar={tocar} />
    );
  } else if (codigo) {
    // La ficha: "Escuchar". Bloqueada si ya estás en otra sala, como oyente o como anfitrión.
    const uniendose = fase === 'uniendose';
    const otraSala = fase !== 'sin-radio' && !uniendose;
    const notaOtra = fase === 'oyente' ? 'Ya estás escuchando otra radio. Sal de ella para unirte a esta.'
      : 'Termina tu radio para unirte a otra.';
    const uniendoAca = uniendose && !desdeTarjeta;
    cara = (
      <section className="radio-card radio-ficha">
        <h2 className="radio-card-title">Código de la radio</h2>
        <CodigoEnCasillas codigo={codigo} />
        <p className="radio-ficha-lema">Escucha lo mismo que suena en esa radio, en vivo.</p>
        <p id="radio-escuchar-nota" className="radio-nota">{otraSala ? notaOtra : 'Tu cola se guarda y vuelve al salir.'}</p>
        <div className="radio-fila radio-acciones">
          <button type="button" ref={escucharRef} className="radio-btn radio-btn--escuchar" onClick={onEscuchar}
            disabled={fase !== 'sin-radio'} aria-busy={uniendoAca || undefined} aria-describedby="radio-escuchar-nota">
            {uniendoAca ? 'Uniéndose…' : 'Escuchar'}
          </button>
          {uniendoAca && <button type="button" className="radio-btn" onClick={salir}>Cancelar</button>}
        </div>
        {!otraSala && <p className="radio-nota">Al entrar verás quién transmite y qué suena.</p>}
      </section>
    );
  }
  // "Tu radio": en la cara "sin radio", «Inicia tu radio» eligiendo qué suena (1.46.0, RadioInicio.jsx). Mientras
  // escuchas (o te unes) no se muestra: antes era una tarjeta apagada con su nota que estorbaba (R3, problema 7).
  const tuRadio = !esAnfitrion && !codigo && fase !== 'oyente' ? <RadioInicio antes={limpiarFin} /> : null;

  // «Unirse con código» (R4): seis casillas; en la ficha, «¿Otro código?». No se muestra mientras transmites, ni en la
  // ficha si ya estás en otra radio. Mientras escuchas tampoco (1.46.1, V1): antes quedaba apagada con su nota y
  // estorbaba debajo de la radio; para cambiar de radio, primero «Salir de la radio».
  const uniendoTarjeta = fase === 'uniendose' && desdeTarjeta;
  const avisoTarjeta = aviso ? AVISOS[aviso] : falloEnTarjeta ? textoFallo : '';
  const tarjetaUnirse = !esAnfitrion && fase !== 'oyente' && (!codigo || fase === 'sin-radio' || uniendoTarjeta) ? (
    <section className="radio-card radio-unirse">
      <form onSubmit={onSubmit} noValidate>
        <label htmlFor="radio-codigo-campo" className="radio-card-title">{codigo ? '¿Otro código?' : 'Unirse con código'}</label>
        <CasillasCodigo id="radio-codigo-campo" inputRef={campoRef} value={texto} onChange={onChange} onPaste={onPaste}
          disabled={unirseBloqueado} invalido={!!avisoTarjeta}
          describedBy={unirseBloqueado && !uniendoTarjeta ? 'radio-unirse-nota radio-aviso' : 'radio-unirse-pista radio-aviso'} />
        {(!unirseBloqueado || uniendoTarjeta) && <p id="radio-unirse-pista" className="radio-nota">Pídele el código a quien transmite, o abre su enlace.</p>}
        <div className="radio-fila radio-acciones">
          <button type="submit" className="radio-btn" disabled={unirseBloqueado} aria-busy={uniendoTarjeta || undefined}>
            {uniendoTarjeta ? 'Uniéndose…' : 'Unirse'}
          </button>
          {uniendoTarjeta && <button type="button" className="radio-btn" onClick={salir}>Cancelar</button>}
        </div>
        {unirseBloqueado && !uniendoTarjeta && <p id="radio-unirse-nota" className="radio-nota">{soyOyente ? 'Sal de la radio para unirte a otra.' : 'Termina tu radio para unirte a otra.'}</p>}
        {/* Siempre montado (vacío sin aviso): un role="alert" que aparece de golpe no siempre se anuncia. En ámbar:
            lo mal escrito, y por qué no se pudo entrar (no existe, ya terminó, está llena). */}
        <p id="radio-aviso" className="radio-aviso" role="alert">{avisoTarjeta}</p>
      </form>
    </section>
  ) : null;
  // Sin radio (o en la ficha): dos columnas en escritorio, como en las maquetas 1-iniciar y 4-unirse.
  const enDos = !esAnfitrion && !esOyente;

  return (
    <div className={`radio${esAnfitrion ? ' radio--anfitrion' : esOyente ? ' radio--oyente' : ' radio--inicio'}`}>
      {codigo ? <BackButton label="Radio" view="radio" onList={() => navigate('radio')} /> : null}
      <div className="section-header">
        <div className="lib-heading">
          <span className="lib-accent" aria-hidden="true"></span>
          <div className="lib-headtext">
            <h1 className="section-title" ref={h1Ref} tabIndex={-1}>Radio</h1>
            {subtitulo ? <p className="radio-subtitle">{subtitulo}</p> : null}
          </div>
        </div>
      </div>

      {/* Por qué terminó la radio o qué falló. Siempre montado (vacío sin texto) y en el MISMO lugar en
          las tres caras: un role="alert" que aparece de golpe no siempre se anuncia. */}
      <p className={`radio-estado${estadoAmbar ? ' radio-estado--error' : ''}`} role="alert">{estado}</p>

      {enDos ? (
        <div className="radio-dos">
          {cara}
          {tuRadio}
          {tarjetaUnirse}
        </div>
      ) : (
        <>
          {cara}
          {tuRadio}
          {tarjetaUnirse}
        </>
      )}
    </div>
  );
}
