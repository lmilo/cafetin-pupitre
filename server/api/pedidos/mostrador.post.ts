import { ventaMostradorEntrada } from '../../../shared/esquemas'

/**
 * La venta que Mara hace en persona, cuando si esta atendiendo.
 *
 * Nace `verificada` porque la plata ya esta en su mano o ya vio la notificacion
 * de Nequi: no hay nada que conciliar despues. Tampoco lleva `ipHash` — el
 * origen es ella, no un cliente anonimo, y el freno de spam no aplica.
 *
 * Separarla del autoservicio da el numero mas util del panel: cuanto se vende
 * solo. De eso depende si le sale a cuenta saltarse una clase para atender.
 */
export default defineEventHandler(async (event) => {
  await exigirSesion(event)
  const { lineas, metodoPago, nota } = await leerCuerpo(event, ventaMostradorEntrada)

  const pedido = await crearPedido({
    lineas,
    origen: 'mostrador',
    estado: 'verificada',
    metodoPago,
    nota: nota ?? null
  })

  setResponseStatus(event, 201)
  return pedido
})
