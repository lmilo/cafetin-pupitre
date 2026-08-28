import { pedidoEntrada } from '../../../shared/esquemas'

/**
 * El cliente confirmo su carrito.
 *
 * El pedido nace `pendiente`: todavia no dijo que pago. Esa fila es lo que
 * convierte un carrito abandonado en un dato en vez de en nada — si mucha gente
 * llega hasta aqui y no reporta, el problema esta en el paso de pago y el panel
 * lo muestra.
 */
export default defineEventHandler(async (event) => {
  const { lineas } = await leerCuerpo(event, pedidoEntrada)

  const ipHash = hashIp(event)
  await frenarPedidos(event, ipHash)

  const pedido = await crearPedido({
    lineas,
    origen: 'autoservicio',
    estado: 'pendiente',
    ipHash
  })

  setResponseStatus(event, 201)
  return pedido
})
