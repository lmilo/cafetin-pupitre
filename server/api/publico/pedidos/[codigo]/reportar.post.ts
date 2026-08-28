import { eq } from 'drizzle-orm'
import { useDb } from '../../../../db/cliente'
import { config, pedidoLineas, pedidos } from '../../../../db/esquema'
import { codigoParam, reportarEntrada } from '../../../../../shared/esquemas'
import { armarMensaje } from '../../../../../shared/mensaje'
import { enlaceWhatsapp } from '../../../../../shared/formato'
import { esDeuda } from '../../../../../shared/pedido'

/**
 * El cliente dice como pago. El pedido pasa a `reportada`.
 *
 * ── Por que esto no va colgado del boton de WhatsApp ──
 *
 * El plan original disparaba el cambio de estado al pulsar "avisarle a Mara",
 * con `sendBeacon` para no bloquear la navegacion. Se separo por dos razones y
 * la segunda es la que decide:
 *
 * 1. `sendBeacon` es de disparar y olvidar: si falla, nadie se entera y la venta
 *    desaparece justo en el momento en que el cliente cree haberla completado.
 * 2. El WhatsApp es un aviso, no la venta. El cliente puede editar el mensaje en
 *    la caja de texto de WhatsApp antes de enviarlo, o no enviarlo nunca: atar
 *    el registro a ese gesto es atarlo a algo que no controlamos. Lo que si es
 *    una afirmacion del cliente es "pagué con esto", y eso pasa aqui.
 *
 * Como efecto, el enlace de WhatsApp se devuelve ya armado y la pantalla final
 * lo pinta como un `<a href>` de verdad. Una navegacion nativa que ningun
 * navegador movil bloquea, porque no hay nada asincrono de por medio.
 */
export default defineEventHandler(async (event) => {
  const codigo = paramConEsquema(event, 'codigo', codigoParam)
  const { metodoPago, deudorNombre } = await leerCuerpo(event, reportarEntrada)

  const db = useDb()

  const [pedido] = await db.select().from(pedidos).where(eq(pedidos.codigo, codigo)).limit(1)
  if (!pedido) noEncontrado(`el pedido ${codigo}`)

  // Mara ya actuo sobre este pedido. Dejar que el cliente lo mueva despues seria
  // reabrir algo que ella ya cerro.
  if (pedido.estado === 'verificada' || pedido.estado === 'anulada') {
    throw errorApp(409, 'Este pedido ya fue revisado por la vendedora.')
  }

  const [lineas, [ajustes]] = await Promise.all([
    db
      .select({
        nombre: pedidoLineas.nombre,
        cantidad: pedidoLineas.cantidad,
        precioUnit: pedidoLineas.precioUnit
      })
      .from(pedidoLineas)
      .where(eq(pedidoLineas.pedidoId, pedido.id)),
    db.select().from(config).limit(1)
  ])

  // Idempotente a proposito: el cliente puede recargar la pantalla final o
  // pulsar dos veces, y volver a llegar aqui no puede ser un error. Tambien
  // puede cambiar de metodo si se equivoco — `reportadoEn` se queda con la
  // primera vez, que es cuando de verdad dijo que habia pagado.
  // Fiar desde el autoservicio se puede apagar: ahi Mara no esta para decidir en
  // quien confia, y sin el interruptor cualquiera se llevaria mercancia
  // escribiendo un nombre inventado.
  if (esDeuda(metodoPago) && ajustes && !ajustes.permiteCredito) {
    throw errorApp(
      409,
      `${ajustes.nombreVendedora} no está fiando por aquí ahora mismo. Págalo en efectivo o por transferencia.`
    )
  }

  if (
    pedido.estado !== 'reportada' ||
    pedido.metodoPago !== metodoPago ||
    pedido.deudorNombre !== (deudorNombre ?? null)
  ) {
    await db
      .update(pedidos)
      .set({
        estado: 'reportada',
        metodoPago,
        // El nombre solo se guarda si es una deuda: no hace falta el nombre de
        // alguien que ya pago y no debe nada.
        deudorNombre: esDeuda(metodoPago) ? (deudorNombre ?? null) : null,
        reportadoEn: pedido.reportadoEn ?? new Date()
      })
      .where(eq(pedidos.id, pedido.id))
  }

  const mensaje = armarMensaje(
    {
      nombreVendedora: ajustes?.nombreVendedora ?? 'Mara',
      codigo: pedido.codigo,
      lineas,
      total: pedido.total,
      metodoPago,
      deudorNombre: esDeuda(metodoPago) ? deudorNombre : null
    },
    ajustes?.mensajePlantilla
  )

  return {
    codigo: pedido.codigo,
    total: pedido.total,
    metodoPago,
    lineas,
    mensaje,
    // Vacio si Mara todavia no configuro su celular. La pantalla final lo detecta
    // y muestra el mensaje para copiar a mano en vez de un enlace roto.
    enlaceWhatsapp: ajustes?.celularNequi ? enlaceWhatsapp(ajustes.celularNequi, mensaje) : ''
  }
})
