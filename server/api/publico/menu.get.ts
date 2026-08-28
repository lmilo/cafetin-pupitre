import { asc, eq } from 'drizzle-orm'
import { useDb } from '../../db/cliente'
import { config, productos } from '../../db/esquema'

/**
 * Lo que ve el cliente al escanear el QR.
 *
 * Devuelve SOLO lo publico de la configuracion. La plantilla del mensaje, por
 * ejemplo, no sale de aqui: el mensaje se arma en el servidor al reportar el
 * pago, y mandarla al navegador seria dejar que el cliente decida que dice el
 * WhatsApp que Mara recibe.
 */
export default defineEventHandler(async () => {
  const db = useDb()

  const [lista, [ajustes]] = await Promise.all([
    db
      .select({
        id: productos.id,
        nombre: productos.nombre,
        emoji: productos.emoji,
        precio: productos.precio,
        categoria: productos.categoria
      })
      .from(productos)
      .where(eq(productos.activo, true))
      .orderBy(asc(productos.orden), asc(productos.nombre)),
    db
      .select({
        nombreVendedora: config.nombreVendedora,
        celularNequi: config.celularNequi,
        instruccionEfectivo: config.instruccionEfectivo
      })
      .from(config)
      .limit(1)
  ])

  return {
    productos: lista,
    // Si nadie sembro la configuracion todavia, el menu no puede caerse: se
    // sirve con los valores por defecto y el checkout ya avisara que falta el
    // Nequi cuando toque.
    vendedora: ajustes ?? {
      nombreVendedora: 'la vendedora',
      celularNequi: '',
      instruccionEfectivo: ''
    }
  }
})
