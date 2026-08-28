import { eq } from 'drizzle-orm'
import { useDb } from '../../../db/cliente'
import { config, pedidoLineas, pedidos } from '../../../db/esquema'
import { codigoParam } from '../../../../shared/esquemas'
import { armarMensaje } from '../../../../shared/mensaje'
import { enlaceWhatsapp } from '../../../../shared/formato'

/**
 * El pedido, para la pantalla de pago.
 *
 * Es la pieza que hace que salir a Nequi y volver no pierda nada. El cliente
 * confirma, se va a transferir, el navegador recarga la pestaña al volver — y
 * la direccion sigue siendo `/pedido/K7F2`, asi que el estado se vuelve a leer
 * de aqui. La memoria del navegador deja de ser un punto de fallo.
 *
 * Devuelve columnas escogidas a mano, no la fila entera: `ip_hash` y la `nota`
 * interna de Mara no tienen por que salir a un endpoint publico.
 */
export default defineEventHandler(async (event) => {
  const codigo = paramConEsquema(event, 'codigo', codigoParam)
  const db = useDb()

  const [fila] = await db
    .select({
      id: pedidos.id,
      codigo: pedidos.codigo,
      estado: pedidos.estado,
      metodoPago: pedidos.metodoPago,
      deudorNombre: pedidos.deudorNombre,
      total: pedidos.total,
      creadoEn: pedidos.creadoEn
    })
    .from(pedidos)
    .where(eq(pedidos.codigo, codigo))
    .limit(1)

  if (!fila) noEncontrado(`el pedido ${codigo}`)

  const { id, ...pedido } = fila

  const [lineas, [ajustes]] = await Promise.all([
    db
      .select({
        nombre: pedidoLineas.nombre,
        cantidad: pedidoLineas.cantidad,
        precioUnit: pedidoLineas.precioUnit
      })
      .from(pedidoLineas)
      .where(eq(pedidoLineas.pedidoId, id)),
    db.select().from(config).limit(1)
  ])

  // Si el cliente ya habia reportado y vuelve a la pantalla, se le devuelve el
  // mismo enlace de WhatsApp en vez de obligarlo a elegir el metodo otra vez.
  const mensaje =
    pedido.metodoPago && ajustes
      ? armarMensaje(
          {
            nombreVendedora: ajustes.nombreVendedora,
            codigo: pedido.codigo,
            lineas,
            total: pedido.total,
            metodoPago: pedido.metodoPago,
            deudorNombre: pedido.deudorNombre
          },
          ajustes.mensajePlantilla
        )
      : ''

  return {
    ...pedido,
    lineas,
    vendedora: {
      nombreVendedora: ajustes?.nombreVendedora ?? 'la vendedora',
      celularNequi: ajustes?.celularNequi ?? '',
      instruccionEfectivo: ajustes?.instruccionEfectivo ?? '',
      permiteCredito: ajustes?.permiteCredito ?? false
    },
    mensaje,
    enlaceWhatsapp: mensaje && ajustes?.celularNequi ? enlaceWhatsapp(ajustes.celularNequi, mensaje) : ''
  }
})
