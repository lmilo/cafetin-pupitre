import { asc, eq } from 'drizzle-orm'
import { useDb } from '../../db/cliente'
import { categorias, config, productos } from '../../db/esquema'

/**
 * Lo que ve el cliente al escanear el QR.
 *
 * Devuelve SOLO lo publico de la configuracion. La plantilla del mensaje, por
 * ejemplo, no sale de aqui: el mensaje se arma en el servidor al reportar el
 * pago, y mandarla al navegador seria dejar que el cliente decida que dice el
 * WhatsApp que la vendedora recibe.
 */
export default defineEventHandler(async () => {
  const db = useDb()

  const [lista, meta, [ajustes]] = await Promise.all([
    db
      .select({
        id: productos.id,
        nombre: productos.nombre,
        descripcion: productos.descripcion,
        emoji: productos.emoji,
        precio: productos.precio,
        categoria: productos.categoria
      })
      .from(productos)
      .where(eq(productos.activo, true))
      .orderBy(asc(productos.orden), asc(productos.nombre)),
    db.select().from(categorias).orderBy(asc(categorias.orden), asc(categorias.nombre)),
    db
      .select({
        nombreVendedora: config.nombreVendedora,
        celularNequi: config.celularNequi,
        instruccionEfectivo: config.instruccionEfectivo,
        permiteCredito: config.permiteCredito
      })
      .from(config)
      .limit(1)
  ])

  /**
   * El agrupado se hace aqui y no en el navegador.
   *
   * Asi el cliente recibe la estructura ya armada y la pagina se pinta sin
   * recorrer nada; y sobre todo, el orden de las categorias lo decide la
   * vendedora en su tabla en vez de salir del azar de cual producto vino
   * primero.
   *
   * Una categoria sin fila de metadatos sigue apareciendo, al final y sin nota:
   * escribir un nombre nuevo en un producto no puede dejarlo fuera del menu.
   */
  const porNombre = new Map(meta.map((c) => [c.nombre, c]))
  const grupos = new Map<string, typeof lista>()
  for (const p of lista) {
    const clave = p.categoria || 'Otros'
    const g = grupos.get(clave)
    if (g) g.push(p)
    else grupos.set(clave, [p])
  }

  const SIN_ORDEN = Number.MAX_SAFE_INTEGER

  const menu = [...grupos.entries()]
    .map(([nombre, productos]) => ({
      nombre,
      descripcion: porNombre.get(nombre)?.descripcion ?? null,
      orden: porNombre.get(nombre)?.orden ?? SIN_ORDEN,
      productos
    }))
    .sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, 'es'))

  return {
    menu,
    // Se conserva la lista plana: la usa el punto de venta del panel, que no
    // agrupa por categoria porque ahi la vendedora busca por nombre.
    productos: lista,
    // Si nadie sembro la configuracion todavia, el menu no puede caerse: se
    // sirve con los valores por defecto y el checkout ya avisara que falta el
    // numero cuando toque.
    vendedora: ajustes ?? {
      nombreVendedora: 'la vendedora',
      celularNequi: '',
      instruccionEfectivo: '',
      // Sin configuración no se fía: es lo seguro por defecto.
      permiteCredito: false
    }
  }
})
