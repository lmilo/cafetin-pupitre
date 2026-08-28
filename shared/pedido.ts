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
export const METODOS_PAGO = ['efectivo', 'transferencia', 'credito'] as const

/**
 * El fiado no es plata que llego: es plata que le deben.
 *
 * De ahi que no sea un tercer metodo cualquiera. Un pedido fiado si es una
 * venta —el producto salio y el costo ya se pago— pero NO es dinero en la mano,
 * y mezclarlos le diria que tiene una plata que no tiene. Es el mismo error que
 * contar carritos abandonados como ingresos, y aqui duele mas: nadie planea
 * gastos con un carrito abandonado, y con la caja del dia si.
 *
 * Vive en `reportada` como todo lo que espera confirmacion, pero lo que Mara
 * tiene que hacer es distinto: al Nequi lo verifica mirando el celular, al fiado
 * lo cobra buscando a una persona.
 */
export const METODOS_QUE_SON_DEUDA: readonly MetodoPago[] = ['credito']

export function esDeuda(metodo: MetodoPago | null | undefined): boolean {
  return metodo != null && METODOS_QUE_SON_DEUDA.includes(metodo)
}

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
  transferencia: 'Transferencia',
  credito: 'Fiado'
}

/**
 * La etiqueta del estado depende del metodo cuando esta `reportada`.
 *
 * "Por verificar" y "Por cobrar" son dos trabajos distintos, y un solo rotulo
 * para los dos deja a Mara sin saber si tiene que abrir el Nequi o buscar a
 * alguien en un pasillo.
 */
export function etiquetaEstado(estado: EstadoPedido, metodo: MetodoPago | null): string {
  if (estado === 'reportada' && esDeuda(metodo)) return 'Por cobrar'
  if (estado === 'verificada' && esDeuda(metodo)) return 'Pagó lo que debía'
  return ETIQUETA_ESTADO[estado]
}
