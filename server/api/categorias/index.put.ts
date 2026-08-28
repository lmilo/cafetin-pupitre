import { useDb } from '../../db/cliente'
import { categorias } from '../../db/esquema'
import { categoriaEntrada } from '../../../shared/esquemas'

/**
 * Crea o actualiza los metadatos de una categoria.
 *
 * PUT y no POST porque la operacion es idempotente y la identidad es el nombre:
 * guardar dos veces la misma nota tiene que dar el mismo resultado, no una
 * segunda fila.
 */
export default defineEventHandler(async (event) => {
  await exigirSesion(event)
  const datos = await leerCuerpo(event, categoriaEntrada)

  const [guardada] = await useDb()
    .insert(categorias)
    .values({
      nombre: datos.nombre,
      descripcion: datos.descripcion ?? null,
      orden: datos.orden ?? 0
    })
    .onConflictDoUpdate({
      target: categorias.nombre,
      set: {
        descripcion: datos.descripcion ?? null,
        // El orden solo se pisa si viene: guardar solo la nota no puede mover la
        // categoria de sitio.
        ...(datos.orden !== undefined && { orden: datos.orden })
      }
    })
    .returning()

  return guardada
})
