import { ventaMostradorEntrada } from '../../../shared/esquemas'
import { esDeuda } from '../../../shared/pedido'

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
  const { lineas, metodoPago, deudorNombre, nota } = await leerCuerpo(event, ventaMostradorEntrada)

  /**
   * El fiado nace `reportada`, no `verificada`.
   *
   * Es la diferencia entre "vendí" y "cobré". Con efectivo la plata esta en su
   * mano y no hay nada que conciliar; con un fiado el producto salio y la plata
   * no llego, asi que el pedido tiene que quedar en la bandeja hasta que alguien
   * pague. Nacer verificada le sumaria a la caja del dia una plata que no tiene.
   */
  const pedido = await crearPedido({
    lineas,
    origen: 'mostrador',
    estado: esDeuda(metodoPago) ? 'reportada' : 'verificada',
    metodoPago,
    // Solo si es deuda: no hace falta guardar el nombre de alguien que ya pagó
    // y no debe nada.
    deudorNombre: esDeuda(metodoPago) ? (deudorNombre ?? null) : null,
    nota: nota ?? null
  })

  setResponseStatus(event, 201)
  return pedido
})
