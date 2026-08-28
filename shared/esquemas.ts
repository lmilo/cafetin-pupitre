import { z } from 'zod'
import { LARGO_CODIGO, esCodigoValido } from './codigo'
import { ESTADOS, METODOS_PAGO, ORIGENES } from './pedido'

/**
 * Esquemas de validacion compartidos.
 *
 * Los mensajes estan escritos para que se puedan mostrar tal cual en pantalla:
 * un "String must contain at least 1 character(s)" no le dice nada a nadie.
 */

/* ─────────────────────────── Productos ─────────────────────────── */

/**
 * Un emoji, no una cadena de emojis.
 *
 * `Intl.Segmenter` cuenta grafemas de verdad: un 👩🏽‍🍳 son cinco puntos de codigo
 * y `.length` diria 5, mientras que para el ojo es un solo simbolo. Sin esto,
 * el limite de longitud rechaza emojis perfectamente validos y acepta tres
 * emojis simples que rompen la retícula del menu.
 */
const segmentador = new Intl.Segmenter('es', { granularity: 'grapheme' })

const emoji = z
  .string()
  .trim()
  .refine((v) => v === '' || [...segmentador.segment(v)].length === 1, {
    message: 'Pon un solo emoji'
  })
  .transform((v) => (v === '' ? null : v))
  .nullable()

const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()

export const productoEntrada = z.object({
  nombre: z.string().trim().min(1, 'El producto necesita un nombre').max(80, 'Nombre muy largo'),
  /** Las variantes: "Ranchero, maíz con tocineta o hawaiano". */
  descripcion: textoOpcional(200).optional(),
  emoji: emoji.optional(),
  precio: z
    .number()
    .int('El precio va en pesos enteros, sin centavos')
    .positive('El precio tiene que ser mayor que cero')
    .max(10_000_000, 'Ese precio no parece de una tiendita'),
  /**
   * Lo que le cuesta a ella la unidad. Nulo = "todavía no lo sé".
   *
   * Cero se permite: hay cosas que le regalan o le dejan a consignación. Y se
   * permite un costo mayor que el precio sin protestar, porque vender a pérdida
   * pasa —una promoción, algo a punto de vencerse— y el panel lo mostrará como
   * margen negativo, que es información, no un error que haya que bloquear.
   */
  costo: z
    .number()
    .int('El costo va en pesos enteros, sin centavos')
    .min(0, 'El costo no puede ser negativo')
    .max(10_000_000)
    .nullable()
    .optional(),
  categoria: z.string().trim().max(40).optional().nullable(),
  orden: z.number().int().min(0).max(9999).optional(),
  activo: z.boolean().optional()
})

export type ProductoEntrada = z.infer<typeof productoEntrada>

export const categoriaEntrada = z.object({
  nombre: z.string().trim().min(1, 'La categoría necesita un nombre').max(40),
  descripcion: textoOpcional(300).optional(),
  orden: z.number().int().min(0).max(9999).optional()
})

export const reordenarEntrada = z.object({
  // El orden llega completo y no como pares sueltos: reordenar es una sola
  // operacion sobre la lista entera, no N actualizaciones que pueden dejar
  // huecos si una falla.
  ids: z.array(z.number().int().positive()).min(1, 'No hay nada que reordenar')
})

/* ─────────────────────────── Pedidos ─────────────────────────── */

/**
 * Lo unico que el cliente puede mandar: que producto y cuantos.
 *
 * Ni precios ni totales. Es la frontera de confianza del sistema entero: el
 * servidor lee los precios de la base y calcula. Si aqui entrara un `precio`,
 * cualquiera con las herramientas de desarrollo compraria por mil pesos.
 */
export const lineaEntrada = z.object({
  productoId: z.number().int().positive(),
  cantidad: z
    .number()
    .int('Las cantidades son enteras')
    .positive('La cantidad tiene que ser al menos 1')
    // 50 unidades del mismo producto en una tienda de escaleras no es una
    // compra, es alguien jugando con el formulario.
    .max(50, 'Máximo 50 unidades por producto')
})

export const pedidoEntrada = z.object({
  lineas: z
    .array(lineaEntrada)
    .min(1, 'El carrito está vacío')
    .max(40, 'Demasiados productos distintos en un pedido')
})

export type PedidoEntrada = z.infer<typeof pedidoEntrada>

/**
 * Nombre y apellido de quien se lleva algo fiado.
 *
 * Se exigen dos palabras. Una deuda anotada como "Andrés" no se puede cobrar
 * cuando hay cuatro Andreses en el salón, y el único momento en que ese apellido
 * se puede pedir es este: después, la deuda ya está y la persona no.
 */
const deudorNombre = z
  .string()
  .trim()
  .min(1, 'Escribe tu nombre y apellido')
  .max(80, 'Nombre muy largo')
  .refine((v) => v.split(/\s+/).filter(Boolean).length >= 2, {
    message: 'Pon nombre y apellido, para poder identificarte después'
  })

/**
 * Con `credito` el nombre es obligatorio; con los otros métodos sobra y se
 * descarta, para no guardar el nombre de alguien que ya pagó y no debe nada.
 */
function exigirDeudorSiEsCredito<T extends z.ZodTypeAny>(esquema: T) {
  return esquema.superRefine((d: any, ctx: z.RefinementCtx) => {
    if (d.metodoPago === 'credito' && !d.deudorNombre) {
      ctx.addIssue({
        code: 'custom',
        path: ['deudorNombre'],
        message: 'Para fiar hace falta el nombre y el apellido'
      })
    }
  })
}

export const reportarEntrada = exigirDeudorSiEsCredito(
  z.object({
    metodoPago: z.enum(METODOS_PAGO),
    deudorNombre: deudorNombre.optional().nullable()
  })
)

export const codigoParam = z
  .string()
  .trim()
  .toUpperCase()
  .length(LARGO_CODIGO, `El código tiene ${LARGO_CODIGO} caracteres`)
  .refine(esCodigoValido, 'Ese no es un código de pedido válido')

/**
 * Venta que Mara registra en persona.
 *
 * Con efectivo o transferencia ya recibió la plata; con `credito` no, y ese
 * pedido nace como deuda por cobrar en lugar de como venta cerrada.
 */
export const ventaMostradorEntrada = exigirDeudorSiEsCredito(
  pedidoEntrada.extend({
    metodoPago: z.enum(METODOS_PAGO),
    deudorNombre: deudorNombre.optional().nullable(),
    nota: z.string().trim().max(500).optional().nullable()
  })
)

export const accionPedidoEntrada = z.discriminatedUnion('accion', [
  z.object({ accion: z.literal('verificar') }),
  z.object({ accion: z.literal('anular'), nota: z.string().trim().max(500).optional().nullable() }),
  z.object({ accion: z.literal('nota'), nota: z.string().trim().max(500).nullable() })
])

/* ─────────────────────────── Filtros ─────────────────────────── */

const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida')

export const filtrosPedidos = z
  .object({
    desde: dia.optional(),
    hasta: dia.optional(),
    estado: z.enum(ESTADOS).optional(),
    metodoPago: z.enum(METODOS_PAGO).optional(),
    origen: z.enum(ORIGENES).optional(),
    codigo: z.string().trim().max(LARGO_CODIGO).optional(),
    // Techo duro: sin el, una URL a mano con `limite=999999` saca la bandeja
    // completa en una sola respuesta.
    limite: z.coerce.number().int().min(1).max(200).default(50),
    desplazamiento: z.coerce.number().int().min(0).default(0)
  })
  .refine((f) => !f.desde || !f.hasta || f.desde <= f.hasta, {
    message: 'La fecha inicial va antes de la final',
    path: ['desde']
  })

export type FiltrosPedidos = z.infer<typeof filtrosPedidos>

export const rangoEstadisticas = z
  .object({
    desde: dia,
    hasta: dia
  })
  .refine((r) => r.desde <= r.hasta, {
    message: 'La fecha inicial va antes de la final',
    path: ['desde']
  })
  .refine(
    (r) => {
      const dias = (Date.parse(r.hasta) - Date.parse(r.desde)) / 86_400_000
      return dias <= 730
    },
    { message: 'El rango máximo es de dos años', path: ['hasta'] }
  )

/* ─────────────────────────── Configuracion ─────────────────────────── */

export const configEntrada = z.object({
  /**
   * Si el autoservicio deja fiar. En mostrador siempre se puede.
   *
   * Opcional: volverlo obligatorio rompería cualquier llamada que ya existía y
   * no lo mandaba. Ausente significa "no lo toques", igual que en los PATCH de
   * producto.
   */
  permiteCredito: z.boolean().optional(),
  nombreVendedora: z.string().trim().min(1, 'Pon tu nombre').max(60),
  celularNequi: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D/g, ''))
    .refine((v) => v.length === 10, 'El celular son 10 dígitos')
    .refine((v) => v.startsWith('3'), 'Un celular colombiano empieza por 3'),
  instruccionEfectivo: z.string().trim().max(300),
  // Vacio significa "usa la plantilla por defecto", no "manda un mensaje vacio".
  mensajePlantilla: z.string().trim().max(1000)
})

export type ConfigEntrada = z.infer<typeof configEntrada>

/* ─────────────────────────── Sesion ─────────────────────────── */

export const loginEntrada = z.object({
  email: z.string().trim().toLowerCase().email('Ese correo no parece válido'),
  clave: z.string().min(1, 'Escribe la contraseña')
})

/**
 * Mínimo 8 caracteres, sin exigir símbolos ni mayúsculas.
 *
 * Las reglas de composición empujan a la gente a "Clave123!" y a apuntarla en
 * un papel; la longitud es lo que de verdad cuesta adivinar. Y el freno de
 * intentos hace el resto del trabajo.
 */
export const cambiarClaveEntrada = z
  .object({
    claveActual: z.string().min(1, 'Escribe tu contraseña actual'),
    claveNueva: z
      .string()
      .min(8, 'La contraseña nueva necesita al menos 8 caracteres')
      .max(200),
    claveRepetida: z.string()
  })
  .refine((d) => d.claveNueva === d.claveRepetida, {
    message: 'Las dos contraseñas nuevas no coinciden',
    path: ['claveRepetida']
  })
