import { asc, sql } from 'drizzle-orm'
import { useDb } from '../../db/cliente'
import { categorias, productos } from '../../db/esquema'

/**
 * Las categorias que existen, vengan de la tabla de metadatos o solo de haber
 * sido escritas en algun producto.
 *
 * La union es la clave: si solo se listara la tabla, una categoria recien
 * tecleada en un producto no aparecería aquí y la vendedora no tendría dónde
 * ponerle su nota ni su orden.
 */
export default defineEventHandler(async (event) => {
  await exigirSesion(event)

  const db = useDb()

  const [meta, usadas] = await Promise.all([
    db.select().from(categorias).orderBy(asc(categorias.orden), asc(categorias.nombre)),
    db
      .selectDistinct({ nombre: productos.categoria })
      .from(productos)
      .where(sql`${productos.categoria} is not null and ${productos.categoria} <> ''`)
  ])

  const porNombre = new Map(meta.map((c) => [c.nombre, c]))
  const SIN_ORDEN = Number.MAX_SAFE_INTEGER

  for (const u of usadas) {
    if (u.nombre && !porNombre.has(u.nombre)) {
      porNombre.set(u.nombre, { id: 0, nombre: u.nombre, descripcion: null, orden: SIN_ORDEN })
    }
  }

  return [...porNombre.values()].sort(
    (a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, 'es')
  )
})
