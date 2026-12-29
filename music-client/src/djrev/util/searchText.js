// DJRev / COPIA de music-client/src/utils/searchText.js (DJ-V2 0c2, decision 1: djrev/ no importa nada de SonoraRev).
// Debajo de esta cabecera, foldForSearch tal cual (trackHaystack no se copia: djrev no lo usa); si se arregla algo en el original, decidir si se copia.
// Normalización para la búsqueda LOCAL de la Biblioteca (Frente 1, sub-paso 4).
//
// Minúsculas + sin acentos (NFD y quitar las marcas combinantes): "Beyoncé" y "beyonce" coinciden.
// Ojo, es un cambio leve respecto del servidor: su LIKE ignora mayúsculas sólo en ASCII y NO ignora
// acentos. Para volver a "acentos sí cuentan", borrar la línea marcada abajo.
export function foldForSearch(s) {
  return (s ?? '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')   // ← plegado de acentos (quitar esta línea para desactivarlo)
    ;
}

