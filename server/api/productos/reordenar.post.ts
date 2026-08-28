import { inArray, sql } from 'drizzle-orm'
import { useDb } from '../../db/cliente'
import { productos } from '../../db/esquema'
import { reordenarEntrada } from '../../../shared/esquemas'

/**
 * Reordena el menu de una vez, no producto por producto.
 *
 * Llega la lista completa de ids en el orden nuevo y se escribe en una sola
 * sentencia con un CASE. Mandar N peticiones desde el navegador dejaria el menu
 * a medio ordenar si una falla o si Mara cierra la pestaña a mitad, y ese estado
 * intermedio no tiene forma de arreglarse solo.
 */
export default defineEventHandler(async (event) => {
  await exigirSesion(event)
  const { ids } = await leerCuerpo(event, reordenarEntrada)

  // Ids repetidos darian dos posiciones al mismo producto y el CASE tomaria una
  // cualquiera: es un cuerpo mal formado, no un caso a resolver.
  if (new Set(ids).size !== ids.length) {
    throw errorApp(400, 'La lista de orden trae productos repetidos')
  }

  const casos = sql.join(
    ids.map((id, i) => sql`when ${productos.id} = ${id} then ${i + 1}`),
    sql` `
  )

  await useDb()
    .update(productos)
    .set({ orden: sql`case ${casos} else ${productos.orden} end` })
    .where(inArray(productos.id, ids))

  return { ok: true }
})
