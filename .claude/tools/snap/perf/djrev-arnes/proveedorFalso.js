// DJRev / ARNES: un PROVEEDOR FALSO que cumple el contrato de djrev/proveedor.js sin red ni almacenamiento del navegador.
//   biblioteca: dos pistas fijas. bajar: un WAV DETERMINISTA generado en memoria (seno, PCM 16 bits mono 44 100 Hz),
//   uno nuevo en cada llamada (decodeAudioData desprende el ArrayBuffer). almacen: un Map en memoria.
//   anfitrion: cuenta alActivar / alDesactivar. Todo queda en `registro` para que dj-func lo lea.
export const TASA = 44100;
export const PISTAS = Object.freeze([
  Object.freeze({ id: 1, titulo: 'Seno 440', artista: 'Arnes', album: 'Pruebas', duracionSeg: 8, tasaHz: TASA, clave: 'arnes:1', datos: null, hz: 440 }),
  Object.freeze({ id: 2, titulo: 'Seno 660', artista: 'Arnes', album: 'Pruebas', duracionSeg: 6, tasaHz: TASA, clave: 'arnes:2', datos: null, hz: 660 }),
]);

export function wavSeno({ seg, hz, tasa = TASA, amplitud = 0.25 }) {
  const n = Math.round(seg * tasa);
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const txt = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  txt(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); txt(8, 'WAVE'); txt(12, 'fmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, tasa, true); v.setUint32(28, tasa * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); txt(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(Math.sin((2 * Math.PI * hz * i) / tasa) * amplitud * 32767), true);
  return buf;
}

export function crearProveedorFalso() {
  const registro = { bajadas: [], alActivar: 0, alDesactivar: 0, escrituras: [] };
  const guardado = new Map();
  return {
    nombre: 'Arnes',
    registro,
    biblioteca: {
      listar: async () => PISTAS,
      suscribir: () => () => {},
    },
    async bajar(pista, { signal, onProgreso } = {}) {
      registro.bajadas.push(pista.id);
      if (signal?.aborted) return { ok: false, error: { tipo: 'cancelada', mensaje: 'Se cancelo la carga.' } };
      const p = PISTAS.find((x) => x.id === pista.id);
      if (!p) return { ok: false, error: { tipo: 'no-existe', mensaje: 'Esa pista no esta en el arnes.' } };
      const bytes = wavSeno({ seg: p.duracionSeg, hz: p.hz });
      onProgreso?.({ recibidos: bytes.byteLength, total: bytes.byteLength });
      return { ok: true, bytes };
    },
    almacen: {
      leer: (k) => (guardado.has(k) ? guardado.get(k) : null),
      escribir: (k, v) => { registro.escrituras.push(k); guardado.set(k, String(v)); return true; },
      borrar: (k) => guardado.delete(k),
    },
    anfitrion: {
      alActivar: () => { registro.alActivar++; },
      alDesactivar: () => { registro.alDesactivar++; },
    },
  };
}
