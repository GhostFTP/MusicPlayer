// MODO DJ - los medidores de nivel (DJ-TREN-3, bloque 1). La cuenta es PURA (la prueba dj-unit con node); armarMedidor arma la
// escucha en un contexto.
//
// NO CAMBIA EL SONIDO: cada medidor es una rama LATERAL colgada de un nodo que ya existe. Nada de la rama llega al destination
// (los AnalyserNode no se conectan a nada) y el camino de siempre queda igual.
//   nodo -+- (su camino de siempre)
//         +- Gain (2 canales 'explicit' 'speakers') - ChannelSplitter(2) -+- 0 -> AnalyserNode (izquierdo)
//                                                                         +- 1 -> AnalyserNode (derecho)
// El Gain copia una pista mono a los dos lados: el splitter solo le daria el izquierdo. Un AnalyserNode con estereo mezcla los
// dos canales en uno, y dos canales opuestos darian silencio: por eso uno por lado.
// PICO: el mayor valor absoluto de las ultimas VENTANA muestras (46 ms a 44 100 Hz), mas que lo que dura un cuadro: con la
// pagina a 22 cuadros por segundo o mas no se escapa ninguna muestra.

export const VENTANA = 2048;
export const SUELO_DB = -48;        // lo que muestra la barra vacia
export const CAIDA_DB_S = 20;       // la barra sube de golpe y baja a esta velocidad
// 0 dBFS. 32767 / 32768, el maximo positivo de 16 bits, ya cuenta como tope.
export const TOPE = 0.9999;
export const SATURA_MS = 1500;      // el aviso queda este rato despues del ultimo tope

export const dbDe = (pico) => (pico > 0 ? Math.max(SUELO_DB, 20 * Math.log10(pico)) : SUELO_DB);
// El nivel que se muestra: el del pico, o el de antes cayendo si era mayor. `ms` = lo que paso desde el cuadro anterior.
export const bajarNivel = (antes, pico, ms) => Math.max(dbDe(pico), antes - (CAIDA_DB_S * Math.max(0, ms)) / 1000);
// De dB a lo lleno de la barra, de 0 a 1.
export const fraccion = (db) => Math.min(1, Math.max(0, 1 - db / SUELO_DB));
export const satura = (picos) => picos.some((p) => p >= TOPE);

// -> leer(): [izquierdo, derecho], el pico lineal de cada lado. Devuelve siempre el MISMO arreglo (se llama en cada cuadro).
export function armarMedidor(ctx, nodo) {
  const entrada = ctx.createGain();   // ganancia 1 por defecto: sin escribir .value
  entrada.channelCount = 2;
  entrada.channelCountMode = 'explicit';
  entrada.channelInterpretation = 'speakers';
  const lados = ctx.createChannelSplitter(2);
  const oidos = [0, 1].map((i) => { const a = ctx.createAnalyser(); a.fftSize = VENTANA; lados.connect(a, i); return a; });
  nodo.connect(entrada);
  entrada.connect(lados);
  const muestras = new Float32Array(VENTANA), picos = [0, 0];
  return () => {
    for (let i = 0; i < 2; i++) {
      oidos[i].getFloatTimeDomainData(muestras);
      let m = 0;
      for (let k = 0; k < VENTANA; k++) { const x = Math.abs(muestras[k]); if (x > m) m = x; }
      picos[i] = m;
    }
    return picos;
  };
}
