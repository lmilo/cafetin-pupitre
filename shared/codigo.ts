/**
 * Alfabeto sin caracteres ambiguos.
 *
 * Fuera el 0 y la O, el 1 y la I y la L. El codigo se dicta en voz alta —"Mara,
 * el K siete efe dos"— y se compara a ojo contra una lista en la bandeja: una
 * confusion aqui es una venta conciliada contra el pedido equivocado.
 *
 * Quedan 31 simbolos. Con 4 posiciones son 923.521 combinaciones, que para una
 * tienda que hace decenas de pedidos al dia es holgura de sobra.
 */
export const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export const LARGO_CODIGO = 4

/**
 * `aleatorio` se inyecta para poder probar la colision y el formato sin dejar
 * el test a merced del azar.
 */
export function generarCodigo(aleatorio: () => number = Math.random): string {
  let salida = ''
  for (let i = 0; i < LARGO_CODIGO; i++) {
    salida += ALFABETO[Math.floor(aleatorio() * ALFABETO.length)]
  }
  return salida
}

export function esCodigoValido(codigo: string): boolean {
  if (codigo.length !== LARGO_CODIGO) return false
  return [...codigo].every((c) => ALFABETO.includes(c))
}

/**
 * Normaliza lo que escribe una persona en el buscador de la bandeja: mayusculas,
 * sin el `#` de adorno y sin espacios.
 *
 * No intenta "corregir" confusiones, y eso es deliberado. Los caracteres
 * ambiguos ya no existen en el alfabeto, asi que un 0 o un 1 tecleado no tiene
 * reparacion posible: podria ser una Q, una D, una J o un 7. Adivinar aqui
 * llevaria a Mara al pedido equivocado con cara de acierto, que es peor que
 * decirle que no encontro nada.
 */
export function normalizarCodigo(entrada: string): string {
  return entrada
    .trim()
    .toUpperCase()
    .replace(/^#/, '')
    .replace(/\s+/g, '')
    .slice(0, LARGO_CODIGO)
}

/** Con `#` delante, que es como se muestra en pantalla y viaja en el mensaje. */
export function codigoLegible(codigo: string): string {
  return `#${codigo}`
}
