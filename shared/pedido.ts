/**
 * Reglas del pedido que valen igual en el navegador y en el servidor.
 *
 * El total se calcula aqui, pero quien manda es el servidor: el cliente usa
 * esta misma funcion solo para pintar el carrito antes de enviarlo. Si los dos
 * numeros no coinciden, gana el del servidor y punto — es la unica forma de que
 * editar el JSON del pedido no sirva para comprar por mil pesos.
 *
 * Los tipos de dominio nacen aqui y no en el esquema de la base. `shared/` lo
 * importan las dos mitades; `server/` solo una. Que el navegador tenga que
 * pasar por un modulo de Drizzle para saber que es un estado de pedido es la
 * dependencia al reves, y arrastra el ORM al bundle del cliente.
 */

export const ESTADOS = ['pendiente', 'reportada', 'verificada', 'anulada'] as const
export const ORIGENES = ['autoservicio', 'mostrador'] as const
export const METODOS_PAGO = ['efectivo', 'transferencia'] as const

export type EstadoPedido = (typeof ESTADOS)[number]
export type OrigenPedido = (typeof ORIGENES)[number]
export type MetodoPago = (typeof METODOS_PAGO)[number]

export interface LineaCalculable {
  precioUnit: number
  cantidad: number
}

export function calcularTotal(lineas: LineaCalculable[]): number {
  return lineas.reduce((suma, l) => suma + l.precioUnit * l.cantidad, 0)
}

export function contarUnidades(lineas: { cantidad: number }[]): number {
  return lineas.reduce((suma, l) => suma + l.cantidad, 0)
}

/* ─────────────────────────── Estados ─────────────────────────── */

/**
 * Transiciones permitidas.
 *
 * `pendiente → verificada` no existe a proposito: si el cliente nunca reporto,
 * Mara no tiene nada que verificar. Lo que puede hacer con un pendiente es
 * anularlo, o esperar. Y de `anulada` no se sale: si Mara se equivoco, se
 * registra una venta de mostrador y se deja el rastro del error en su sitio, en
 * vez de reescribir la historia.
 */
const TRANSICIONES: Record<EstadoPedido, EstadoPedido[]> = {
  pendiente: ['reportada', 'anulada'],
  reportada: ['verificada', 'anulada'],
  verificada: ['anulada'],
  anulada: []
}

export function puedeTransicionar(desde: EstadoPedido, hacia: EstadoPedido): boolean {
  return TRANSICIONES[desde].includes(hacia)
}

/**
 * Los `pendiente` NO son ingresos: son carritos abandonados. Contarlos infla
 * las ventas con plata que nadie dijo nunca haber mandado.
 *
 * Los `reportada` si cuentan, porque alguien afirmo haber pagado. La diferencia
 * entre reportadas y verificadas es exactamente el riesgo del modelo a la fe, y
 * el panel la muestra como tal en vez de esconderla en un promedio.
 */
export const ESTADOS_QUE_SUMAN: EstadoPedido[] = ['reportada', 'verificada']

export const ETIQUETA_ESTADO: Record<EstadoPedido, string> = {
  pendiente: 'Sin reportar',
  reportada: 'Por verificar',
  verificada: 'Verificada',
  anulada: 'Anulada'
}

/** Clases de la insignia. Los cuatro pares estan verificados en WCAG. */
export const CLASE_ESTADO: Record<EstadoPedido, string> = {
  pendiente: 'bg-sunken text-ink-subtle',
  reportada: 'bg-warning-subtle text-warning-subtle-fg',
  verificada: 'bg-success-subtle text-success-subtle-fg',
  anulada: 'bg-danger-subtle text-danger-subtle-fg'
}

export const ETIQUETA_ORIGEN: Record<OrigenPedido, string> = {
  autoservicio: 'Autoservicio',
  mostrador: 'Mostrador'
}

export const ETIQUETA_METODO: Record<MetodoPago, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia'
}
