import { eq } from 'drizzle-orm'
import { useDb } from '../../db/cliente'
import { productos } from '../../db/esquema'
import { productoEntrada } from '../../../shared/esquemas'

/**
 * Editar un producto NO reescribe las ventas viejas.
 *
 * Las lineas de pedido guardan su propia copia del nombre y del precio, asi que
 * subir el brownie de 3.000 a 3.500 cambia lo que vale de hoy en adelante y deja
 * intacto lo que valia ayer. Es la razon de existir de esas dos columnas.
 */
export default defineEventHandler(async (event) => {
  await exigirSesion(event)
  const id = idDeRuta(event)
  const datos = await leerCuerpo(event, productoEntrada.partial())

  const db = useDb()

  const [actualizado] = await db
    .update(productos)
    .set({
      ...(datos.nombre !== undefined && { nombre: datos.nombre }),
      ...(datos.descripcion !== undefined && { descripcion: datos.descripcion }),
      ...(datos.emoji !== undefined && { emoji: datos.emoji }),
      ...(datos.precio !== undefined && { precio: datos.precio }),
      ...(datos.costo !== undefined && { costo: datos.costo }),
      ...(datos.categoria !== undefined && { categoria: datos.categoria }),
      ...(datos.orden !== undefined && { orden: datos.orden }),
      ...(datos.activo !== undefined && { activo: datos.activo })
    })
    .where(eq(productos.id, id))
    .returning()

  if (!actualizado) noEncontrado(`el producto ${id}`)
  return actualizado
})
