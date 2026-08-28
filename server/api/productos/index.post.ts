import { sql } from 'drizzle-orm'
import { useDb } from '../../db/cliente'
import { productos } from '../../db/esquema'
import { productoEntrada } from '../../../shared/esquemas'

export default defineEventHandler(async (event) => {
  await exigirSesion(event)
  const datos = await leerCuerpo(event, productoEntrada)

  const db = useDb()

  // Sin `orden` explicito, va al final. Poner todo en 0 haria que el menu se
  // ordenara por nombre y Mara perderia el orden que le costo armar.
  let orden = datos.orden
  if (orden === undefined) {
    const [fila] = await db
      .select({ max: sql<number>`coalesce(max(${productos.orden}), 0)::int` })
      .from(productos)
    orden = (fila?.max ?? 0) + 1
  }

  const [creado] = await db
    .insert(productos)
    .values({
      nombre: datos.nombre,
      descripcion: datos.descripcion ?? null,
      emoji: datos.emoji ?? null,
      precio: datos.precio,
      costo: datos.costo ?? null,
      categoria: datos.categoria ?? null,
      orden,
      activo: datos.activo ?? true
    })
    .returning()

  setResponseStatus(event, 201)
  return creado
})
