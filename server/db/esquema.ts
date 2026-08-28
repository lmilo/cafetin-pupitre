import { relations, sql } from 'drizzle-orm'
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  varchar
} from 'drizzle-orm/pg-core'
import { ESTADOS, METODOS_PAGO, ORIGENES } from '../../shared/pedido'

/* ─────────────────────────── Enumeraciones ─────────────────────────── */

/**
 * El ciclo de vida de un pedido, y la razon de ser de todo el sistema.
 *
 * El modelo es "a la fe": nadie verifica el pago en el momento. Eso abre dos
 * agujeros de signo opuesto —el cliente que paga y no reporta, y el que reporta
 * y no paga— que ni siquiera se compensan de forma predecible. Los estados son
 * lo que los vuelve visibles en vez de invisibles:
 *
 *   pendiente   el carrito se confirmo pero nadie dijo que pago. Es un carrito
 *               abandonado, no una venta: NO cuenta como ingreso.
 *   reportada   el cliente pulso el boton de WhatsApp. Dice que pago.
 *   verificada  Mara vio la plata en su Nequi, o la recibio en la mano.
 *   anulada     Mara reviso y no llego nada.
 */
export const estadoPedidoEnum = pgEnum('estado_pedido', [
  'pendiente',
  'reportada',
  'verificada',
  'anulada'
])

/**
 * Quien tomo el pedido. `mostrador` son las ventas que Mara hace en persona
 * cuando esta atendiendo; nacen verificadas porque la plata esta en su mano.
 *
 * Separarlos da el numero mas util del sistema: cuanto se vende solo. De eso
 * depende si vale la pena saltarse una clase.
 */
export const origenPedidoEnum = pgEnum('origen_pedido', ['autoservicio', 'mostrador'])

export const metodoPagoEnum = pgEnum('metodo_pago', ['efectivo', 'transferencia', 'credito'])

/* ─────────────────────────── Menu ─────────────────────────── */

export const productos = pgTable(
  'productos',
  {
    id: serial('id').primaryKey(),
    nombre: varchar('nombre', { length: 80 }).notNull(),
    /**
     * Identidad visual con 0 KB. Una foto de un brownie pesa 40 KB, obliga a
     * montar storage y a que Mara la suba desde el movil; un emoji se ve bien en
     * arcilla, carga instantaneo y se elige con el teclado.
     */
    emoji: varchar('emoji', { length: 8 }),
    /**
     * Las variantes, no un eslogan.
     *
     * "Panzerottis" y aparte "ranchero, maiz tocineta, hawaiano". Meterlas en el
     * nombre las condena a desaparecer: la fila del menu trunca el nombre para
     * que la reticula no se rompa en un movil, y lo primero que se corta es
     * justo lo que el cliente necesita para elegir.
     */
    descripcion: varchar('descripcion', { length: 200 }),
    /** Pesos enteros. Colombia no usa centavos y guardarlos invita a errores. */
    precio: integer('precio').notNull(),
    /**
     * Lo que le cuesta a ella la unidad. Nulo mientras no lo sepa.
     *
     * Opcional a proposito: obligarlo bloquearia añadir un producto al menu por
     * no tener la factura a mano, y un menu incompleto cuesta ventas hoy
     * mientras el costo solo cuesta precision en un informe.
     *
     * Pero eso tiene una consecuencia que el panel NO puede esconder: si la
     * mitad de lo vendido no tiene costo, la ganancia calculada no es la
     * ganancia, es la ganancia de la mitad que se puede calcular. Por eso las
     * estadisticas reportan siempre que porcion de los ingresos tiene costo.
     */
    costo: integer('costo'),
    categoria: varchar('categoria', { length: 40 }),
    /** Mara ordena el menu a mano: lo que mas vende va arriba. */
    orden: integer('orden').notNull().default(0),
    /**
     * `activo` es "esta en el menu", NO "hay existencias".
     *
     * No hay control de agotados a proposito: el cliente esta parado frente a
     * las cajitas y ve con los ojos lo que hay. El menu es una lista de precios
     * de mercancia que tiene a la vista, no un catalogo remoto.
     */
    activo: boolean('activo').notNull().default(true),
    creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    check('precio_positivo', sql`${t.precio} > 0`),
    // Cero es valido: hay cosas que le regalan o le dejan a consignacion.
    check('costo_no_negativo', sql`${t.costo} is null or ${t.costo} >= 0`),
    index('productos_activo_orden_idx').on(t.activo, t.orden)
  ]
)

/**
 * Metadatos opcionales de una categoria.
 *
 * Las categorias siguen viviendo como texto en `productos.categoria` y se crean
 * solas al escribirlas: esta tabla no las gobierna, solo les cuelga lo que un
 * texto suelto no puede guardar —una nota para el cliente y un orden propio—.
 *
 * Additiva a proposito. Una categoria sin fila aqui sigue funcionando igual que
 * antes, que es como funcionaban todas hasta ahora.
 *
 * El precio de esa simplicidad: si se renombra una categoria en los productos,
 * su fila de metadatos queda huerfana en silencio. Con cuatro categorias
 * estables es un riesgo aceptable; el dia que dejen de serlo, esto pasa a ser
 * una llave foranea.
 */
export const categorias = pgTable('categorias', {
  id: serial('id').primaryKey(),
  nombre: varchar('nombre', { length: 40 }).notNull().unique(),
  /** Nota que el cliente lee bajo el titulo de la categoria. */
  descripcion: text('descripcion'),
  orden: integer('orden').notNull().default(0)
})

/* ─────────────────────────── Pedidos ─────────────────────────── */

export const pedidos = pgTable(
  'pedidos',
  {
    id: serial('id').primaryKey(),
    /**
     * Codigo corto que el cliente ve en pantalla, manda en el WhatsApp y Mara
     * busca en la bandeja. Cuatro caracteres de un alfabeto sin ambiguedad
     * (ver `shared/codigo.ts`): tiene que poder dictarse en voz alta.
     */
    codigo: varchar('codigo', { length: 6 }).notNull().unique(),
    estado: estadoPedidoEnum('estado').notNull().default('pendiente'),
    origen: origenPedidoEnum('origen').notNull().default('autoservicio'),
    /** Nulo mientras el pedido esta `pendiente`: todavia no eligio como pagar. */
    metodoPago: metodoPagoEnum('metodo_pago'),
    /**
     * Calculado SIEMPRE en el servidor sumando las lineas. El cliente manda
     * cantidades, nunca precios ni totales: si no, cualquiera edita el JSON y
     * compra por mil pesos.
     */
    total: integer('total').notNull(),
    /**
     * SHA-256 de la IP con sal, nunca la IP cruda. Solo sirve para contar
     * pedidos por origen y frenar el spam; para eso no hace falta saber de quien
     * es la IP.
     */
    ipHash: varchar('ip_hash', { length: 64 }),
    /**
     * Nombre y apellido de quien se lo llevo fiado. Obligatorio con `credito`.
     *
     * Una deuda anotada como "Andres" no se puede cobrar cuando hay cuatro
     * Andreses en el salon: el apellido es lo que la vuelve exigible.
     */
    deudorNombre: varchar('deudor_nombre', { length: 80 }),
    /** Mara anota aqui cuando concilia: "pago 8000, quedo debiendo 1000". */
    nota: text('nota'),
    creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
    reportadoEn: timestamp('reportado_en', { withTimezone: true }),
    verificadoEn: timestamp('verificado_en', { withTimezone: true })
  },
  (t) => [
    check('total_no_negativo', sql`${t.total} >= 0`),
    // La bandeja de cobros filtra por metodo y estado a la vez.
    index('pedidos_metodo_estado_idx').on(t.metodoPago, t.estado),
    // La bandeja siempre filtra por fecha, y casi siempre tambien por estado.
    index('pedidos_creado_idx').on(t.creadoEn),
    index('pedidos_estado_creado_idx').on(t.estado, t.creadoEn),
    // El freno de spam cuenta pedidos recientes del mismo origen.
    index('pedidos_ip_creado_idx').on(t.ipHash, t.creadoEn)
  ]
)

export const pedidoLineas = pgTable(
  'pedido_lineas',
  {
    id: serial('id').primaryKey(),
    pedidoId: integer('pedido_id')
      .notNull()
      .references(() => pedidos.id, { onDelete: 'cascade' }),
    /**
     * `restrict` y no `set null`: un producto que ya se vendio no se puede
     * borrar de la historia. Para sacarlo del menu se usa `activo = false`.
     */
    productoId: integer('producto_id')
      .notNull()
      .references(() => productos.id, { onDelete: 'restrict' }),
    /**
     * Copia congelada del nombre y del precio al momento de la venta.
     *
     * Sin esto, el dia que Mara sube el brownie de 3.000 a 3.500 todas las
     * ventas de la semana pasada cambian de valor solas y las estadisticas
     * mienten hacia atras. El precio de un producto es un dato de hoy; el
     * precio de una linea vendida es un hecho de ayer.
     */
    nombre: varchar('nombre', { length: 80 }).notNull(),
    precioUnit: integer('precio_unit').notNull(),
    /**
     * El costo congelado, por la misma razon que el precio.
     *
     * Si ella compra los brownies mas barato el mes que viene, la ganancia del
     * mes pasado no puede cambiar sola. Un informe financiero que se reescribe
     * hacia atras cada vez que cambia una factura no es un informe.
     *
     * Nulo cuando el producto no tenia costo registrado al momento de la venta.
     * No se rellena despues: inventar el costo de una venta pasada es inventar
     * la ganancia de ese dia.
     */
    costoUnit: integer('costo_unit'),
    cantidad: integer('cantidad').notNull()
  },
  (t) => [
    check('cantidad_positiva', sql`${t.cantidad} > 0`),
    check('precio_unit_positivo', sql`${t.precioUnit} > 0`),
    check('costo_unit_no_negativo', sql`${t.costoUnit} is null or ${t.costoUnit} >= 0`),
    index('pedido_lineas_pedido_idx').on(t.pedidoId),
    // El ranking de productos agrupa por producto sobre todo el historico.
    index('pedido_lineas_producto_idx').on(t.productoId)
  ]
)

/* ─────────────────────────── Configuracion ─────────────────────────── */

/**
 * Fila unica. Aqui vive todo lo que es "de Mara" para que nada de eso quede
 * incrustado en el codigo: si algun dia esto se alquila a otro vendedor del
 * campus, la migracion es añadir un `vendedor_id`, no reescribir la app.
 *
 * El `check` de una sola fila no es decorativo: sin el, un `insert` de mas deja
 * dos configuraciones y la app empieza a leer la que le toque.
 */
export const config = pgTable(
  'config',
  {
    id: integer('id').primaryKey().default(1),
    /** El nombre que sale en el saludo del WhatsApp que manda el cliente. */
    nombreVendedora: varchar('nombre_vendedora', { length: 60 }).notNull().default('Mara'),
    /** Celular de Nequi, 10 digitos. Es tambien el destino del WhatsApp. */
    celularNequi: varchar('celular_nequi', { length: 20 }).notNull().default(''),
    /** Donde dejar la plata cuando se paga en efectivo y Mara no esta. */
    instruccionEfectivo: text('instruccion_efectivo')
      .notNull()
      .default('Deja la plata en la cajita de las monedas.'),
    /**
     * Si el autoservicio deja fiar.
     *
     * Fiar es un juicio sobre una persona, y en autoservicio Mara no esta para
     * hacerlo: cualquiera podria llevarse mercancia escribiendo un nombre
     * inventado. Queda encendido porque ella pidio la funcion y sus clientes son
     * companeros que la ven todos los dias, pero el interruptor existe para el
     * dia en que alguien abuse. En mostrador se puede fiar siempre: ahi decide
     * ella mirando a quien tiene enfrente.
     */
    permiteCredito: boolean('permite_credito').notNull().default(true),
    /** Plantilla del mensaje. Marcadores en `shared/mensaje.ts`. */
    mensajePlantilla: text('mensaje_plantilla').notNull().default(''),
    actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [check('config_fila_unica', sql`${t.id} = 1`)]
)

/* ─────────────────────────── Cuenta ─────────────────────────── */

/** Una sola usuaria: Mara. Sin registro abierto ni recuperacion por correo. */
export const usuarios = pgTable('usuarios', {
  id: serial('id').primaryKey(),
  email: varchar('email', { length: 160 }).notNull().unique(),
  nombre: varchar('nombre', { length: 60 }).notNull(),
  hashClave: text('hash_clave').notNull(),
  /**
   * Sube cada vez que cambia la contraseña, y con eso mueren todas las sesiones
   * abiertas.
   *
   * La cookie de sesion va sellada con `NUXT_SESSION_PASSWORD`, no con la clave
   * de la persona: sin este contador, cambiar la contraseña no echa a nadie que
   * ya estuviera dentro, y entonces no sirve para lo unico que de verdad se
   * pide un cambio de contraseña —cortarle el paso a quien no debia tenerla—.
   *
   * El precio es una consulta por peticion del panel en `exigirSesion`. Es una
   * busqueda por llave primaria contra una tabla de una fila, en la misma region
   * que la funcion; frente a lo que ya consulta cada pantalla, no se nota.
   */
  versionSesion: integer('version_sesion').notNull().default(1),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow()
})

/* ─────────────────────────── Relaciones ─────────────────────────── */

export const pedidosRelaciones = relations(pedidos, ({ many }) => ({
  lineas: many(pedidoLineas)
}))

export const pedidoLineasRelaciones = relations(pedidoLineas, ({ one }) => ({
  pedido: one(pedidos, { fields: [pedidoLineas.pedidoId], references: [pedidos.id] }),
  producto: one(productos, { fields: [pedidoLineas.productoId], references: [productos.id] })
}))

export const productosRelaciones = relations(productos, ({ many }) => ({
  lineas: many(pedidoLineas)
}))

/* ─────────────────────────── Tipos ─────────────────────────── */

export type Categoria = typeof categorias.$inferSelect
export type Producto = typeof productos.$inferSelect
export type ProductoNuevo = typeof productos.$inferInsert
export type Pedido = typeof pedidos.$inferSelect
export type PedidoLinea = typeof pedidoLineas.$inferSelect
export type Config = typeof config.$inferSelect
export type Usuario = typeof usuarios.$inferSelect

/**
 * Los tipos de dominio viven en `shared/pedido.ts`, no aqui: el navegador los
 * necesita y no puede pasar por Drizzle para tenerlos.
 *
 * Lo que si vive aqui son los valores literales del enum de Postgres, porque
 * drizzle-kit los lee para generar la migracion. Duplicar cuatro cadenas es
 * barato; que se desincronicen no lo es, y por eso las tres lineas de abajo
 * fallan la compilacion si alguien añade un estado en un sitio y no en el otro.
 */
type Coincide<A extends readonly string[], B extends readonly string[]> =
  [A[number]] extends [B[number]] ? ([B[number]] extends [A[number]] ? true : never) : never

const _estadosCoinciden: Coincide<typeof estadoPedidoEnum.enumValues, typeof ESTADOS> = true
const _origenesCoinciden: Coincide<typeof origenPedidoEnum.enumValues, typeof ORIGENES> = true
const _metodosCoinciden: Coincide<typeof metodoPagoEnum.enumValues, typeof METODOS_PAGO> = true
void _estadosCoinciden
void _origenesCoinciden
void _metodosCoinciden

export type { EstadoPedido, MetodoPago, OrigenPedido } from '../../shared/pedido'
