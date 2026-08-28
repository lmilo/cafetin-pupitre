import { codigoLegible } from './codigo'
import { formatoMoneda } from './formato'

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
  metodoPago: 'efectivo' | 'transferencia'
}

export const PLANTILLA_POR_DEFECTO = `Hola {vendedora} 👋
Pedido {codigo}
{lineas}
Total: {total}
Pagué en: {metodo}`

const ETIQUETA_METODO = {
  efectivo: 'efectivo',
  transferencia: 'Transferencia'
} as const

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
  { clave: '{metodo}', descripcion: 'Efectivo o Transferencia' }
] as const

export function armarMensaje(datos: DatosMensaje, plantilla?: string | null): string {
  const lineas = datos.lineas
    .map((l) => `• ${l.cantidad}× ${l.nombre} — ${formatoMoneda(l.cantidad * l.precioUnit)}`)
    .join('\n')

  // Una plantilla vacia en la base no es "sin mensaje", es "sin personalizar".
  const base = plantilla?.trim() ? plantilla : PLANTILLA_POR_DEFECTO

  return base
    .replaceAll('{vendedora}', datos.nombreVendedora)
    .replaceAll('{codigo}', codigoLegible(datos.codigo))
    .replaceAll('{lineas}', lineas)
    .replaceAll('{total}', formatoMoneda(datos.total))
    .replaceAll('{metodo}', ETIQUETA_METODO[datos.metodoPago])
    .trim()
}
