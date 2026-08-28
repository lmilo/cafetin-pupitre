import { eq } from 'drizzle-orm'
import { useDb } from '../../db/cliente'
import { pedidos } from '../../db/esquema'
import { accionPedidoEntrada } from '../../../shared/esquemas'
import { ETIQUETA_ESTADO, puedeTransicionar } from '../../../shared/pedido'

/**
 * Las tres cosas que Mara hace con un pedido: verificarlo, anularlo o anotarle
 * algo.
 *
 * La transicion se valida contra la maquina de estados de `shared/pedido.ts` y
 * no a ojo: sin eso, un doble toque en "verificar" sobre un pedido ya anulado lo
 * resucitaria, y el historial dejaria de ser confiable justo en el sistema cuyo
 * unico valor es ser confiable.
 */
export default defineEventHandler(async (event) => {
  await exigirSesion(event)
  const id = idDeRuta(event)
  const cuerpo = await leerCuerpo(event, accionPedidoEntrada)

  const db = useDb()

  const [pedido] = await db.select().from(pedidos).where(eq(pedidos.id, id)).limit(1)
  if (!pedido) noEncontrado(`el pedido ${id}`)

  if (cuerpo.accion === 'nota') {
    const [actualizado] = await db
      .update(pedidos)
      .set({ nota: cuerpo.nota })
      .where(eq(pedidos.id, id))
      .returning()
    return actualizado
  }

  const destino = cuerpo.accion === 'verificar' ? 'verificada' : 'anulada'

  if (!puedeTransicionar(pedido.estado, destino)) {
    throw errorApp(
      409,
      `Un pedido en "${ETIQUETA_ESTADO[pedido.estado]}" no puede pasar a "${ETIQUETA_ESTADO[destino]}".`
    )
  }

  const [actualizado] = await db
    .update(pedidos)
    .set({
      estado: destino,
      // Solo se sella la primera vez que se verifica. Si mas adelante se anula,
      // la marca de cuando entro la plata sigue siendo un dato util.
      verificadoEn: destino === 'verificada' ? (pedido.verificadoEn ?? new Date()) : pedido.verificadoEn,
      ...(cuerpo.accion === 'anular' && cuerpo.nota != null && { nota: cuerpo.nota })
    })
    .where(eq(pedidos.id, id))
    .returning()

  return actualizado
})
