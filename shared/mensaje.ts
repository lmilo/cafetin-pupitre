import { codigoLegible } from './codigo'
import { formatoMoneda } from './formato'
import { ETIQUETA_METODO, esDeuda, type MetodoPago } from './pedido'

/**
 * El mensaje de WhatsApp que manda el cliente.
 *
 * Es la unica pieza del sistema que Mara recibe fuera de la app, y por eso lleva
 * el codigo del pedido: sin el, recibe "compre unos productos y pague algo" y
 * tiene que buscar a mano en la bandeja cual de los pedidos de la ultima hora
 * es. Con el codigo, conciliar es un toque.
 */

export interface LineaMensaje {
  nombre: string
  cantidad: number
  precioUnit: number
}

export interface DatosMensaje {
  nombreVendedora: string
  codigo: string
  lineas: LineaMensaje[]
  total: number
  metodoPago: MetodoPago
  /** Solo con `credito`. Es lo que hace cobrable la deuda. */
  deudorNombre?: string | null
}

export const PLANTILLA_POR_DEFECTO = `Hola {vendedora} 👋
Pedido {codigo}
{lineas}
Total: {total}
Pagué en: {metodo}`

/**
 * El fiado necesita su propia plantilla.
 *
 * "Pagué en: Fiado" dice justo lo contrario de lo que pasó, y este mensaje es lo
 * que Mara lee para saber qué ocurrió: si dice que le pagaron, va a dar por
 * cobrada una deuda. Aquí el mensaje tiene que sonar a lo que es —un
 * compromiso— y llevar el nombre completo de quien lo asume.
 */
export const PLANTILLA_CREDITO = `Hola {vendedora} 👋
Pedido {codigo}
{lineas}
Total: {total}
Me lo llevo fiado. Soy {deudor} y te lo pago pronto.`

/**
 * Marcadores disponibles en la plantilla que Mara edita desde ajustes.
 * Se exporta para poder listarlos en la pantalla de ajustes sin duplicar la
 * lista: una ayuda que se desincroniza de la implementacion es peor que no
 * tener ayuda.
 */
export const MARCADORES = [
  { clave: '{vendedora}', descripcion: 'Tu nombre' },
  { clave: '{codigo}', descripcion: 'El código del pedido, ej. #K7F2' },
  { clave: '{lineas}', descripcion: 'La lista de productos con cantidades y precios' },
  { clave: '{total}', descripcion: 'El total a pagar' },
  { clave: '{metodo}', descripcion: 'Efectivo, Transferencia o Fiado' },
  { clave: '{deudor}', descripcion: 'El nombre de quien fía (solo en los fiados)' }
] as const

export function armarMensaje(datos: DatosMensaje, plantilla?: string | null): string {
  const lineas = datos.lineas
    .map((l) => `• ${l.cantidad}× ${l.nombre} — ${formatoMoneda(l.cantidad * l.precioUnit)}`)
    .join('\n')

  /**
   * Que plantilla se usa, y por que la propia no siempre gana.
   *
   * Una plantilla vacia no es "sin mensaje", es "sin personalizar": ahi cada
   * camino usa la suya.
   *
   * Con plantilla propia manda la de ella, salvo en un caso. Si es un fiado y su
   * plantilla no menciona `{deudor}`, esa plantilla no puede producir un mensaje
   * correcto: no tiene donde poner quien debe, y su ultima linea va a decir
   * "Pague en: Fiado", que afirma lo contrario de lo que paso. Mara leeria eso y
   * daria por cobrada una deuda. Entre respetar la plantilla y no mentirle, gana
   * no mentirle.
   *
   * Si ella escribio `{deudor}`, penso en el fiado y su plantilla se respeta.
   */
  // `|| undefined` y no solo `trim()`: con cadena vacia el `??` de abajo no cae
  // al valor por defecto —solo cae con null o undefined— y el mensaje saldria
  // en blanco.
  const propia = plantilla?.trim() || undefined
  const sirveParaFiado = !!propia && propia.includes('{deudor}')

  const base = esDeuda(datos.metodoPago)
    ? (sirveParaFiado ? propia! : PLANTILLA_CREDITO)
    : (propia ?? PLANTILLA_POR_DEFECTO)

  return base
    .replaceAll('{vendedora}', datos.nombreVendedora)
    .replaceAll('{codigo}', codigoLegible(datos.codigo))
    .replaceAll('{lineas}', lineas)
    .replaceAll('{total}', formatoMoneda(datos.total))
    .replaceAll('{metodo}', ETIQUETA_METODO[datos.metodoPago])
    .replaceAll('{deudor}', datos.deudorNombre ?? '')
    .trim()
}
