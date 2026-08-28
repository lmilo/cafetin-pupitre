import { count, eq } from 'drizzle-orm'
import { useDb } from '../../db/cliente'
import { pedidoLineas, productos } from '../../db/esquema'

/**
 * Borrar solo se permite si el producto nunca se vendio.
 *
 * Un producto con ventas es parte de la historia: borrarlo dejaria pedidos
 * apuntando a la nada y el ranking de productos con huecos. Para eso esta
 * `activo = false`, que lo saca del menu y conserva lo vendido.
 *
 * La restriccion la impone tambien la base (`on delete restrict`), pero se
 * comprueba aqui para poder responder con una instruccion en vez de con un
 * error de llave foranea.
 */
export default defineEventHandler(async (event) => {
  await exigirSesion(event)
  const id = idDeRuta(event)

  const db = useDb()

  const [ventas] = await db
    .select({ n: count() })
    .from(pedidoLineas)
    .where(eq(pedidoLineas.productoId, id))

  if ((ventas?.n ?? 0) > 0) {
    throw errorApp(
      409,
      'Este producto ya se vendió, así que no se puede borrar sin romper el historial. Desactívalo para sacarlo del menú.',
      { ventas: ventas!.n }
    )
  }

  const [borrado] = await db.delete(productos).where(eq(productos.id, id)).returning({ id: productos.id })
  if (!borrado) noEncontrado(`el producto ${id}`)

  return { ok: true }
})
