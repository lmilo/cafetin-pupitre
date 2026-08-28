import { asc } from 'drizzle-orm'
import { useDb } from '../../db/cliente'
import { productos } from '../../db/esquema'

/** El menu completo, con los retirados incluidos: Mara los ve para reactivarlos. */
export default defineEventHandler(async (event) => {
  await exigirSesion(event)

  return useDb()
    .select()
    .from(productos)
    .orderBy(asc(productos.orden), asc(productos.nombre))
})
