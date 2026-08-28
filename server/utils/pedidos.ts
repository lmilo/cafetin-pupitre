import { inArray } from 'drizzle-orm'
import { useDb } from '../db/cliente'
import { pedidoLineas, pedidos, productos } from '../db/esquema'
import type { MetodoPago, OrigenPedido } from '../../shared/pedido'
import { calcularTotal } from '../../shared/pedido'
import { generarCodigo } from '../../shared/codigo'

export interface LineaPedida {
  productoId: number
  cantidad: number
}

/**
 * Lo que se devuelve al cliente. Sin `costoUnit`, y no por olvido: el margen de
 * la vendedora no puede viajar a la pantalla de quien le compra.
 */
export interface PedidoCreado {
  id: number
  codigo: string
  total: number
  lineas: { productoId: number; nombre: string; emoji: string | null; precioUnit: number; cantidad: number }[]
}

/**
 * Crea un pedido con el total calculado en el servidor.
 *
 * Esta funcion es la frontera de confianza de todo el sistema. Recibe
 * cantidades y nada mas: los precios los lee de la base, aqui, en el servidor.
 *
 * Si el total viniera del cliente, cualquiera con las herramientas de
 * desarrollo abiertas cambiaria un 9000 por un 1000 y Mara no tendria forma de
 * notarlo — el WhatsApp que recibiria diria exactamente lo mismo que el pedido
 * de su bandeja. El riesgo real en una tienda de universidad es bajo, pero
 * evitarlo cuesta una consulta que de todas formas hay que hacer para saber los
 * nombres.
 */
export async function crearPedido(opciones: {
  lineas: LineaPedida[]
  origen: OrigenPedido
  metodoPago?: MetodoPago | null
  estado?: 'pendiente' | 'reportada' | 'verificada'
  ipHash?: string | null
  nota?: string | null
  deudorNombre?: string | null
}): Promise<PedidoCreado> {
  const db = useDb()

  // Se agrupan las cantidades por producto antes de tocar la base: un carrito
  // con el mismo producto en dos lineas es valido en el cliente y aqui tiene que
  // volverse una sola linea, o el pedido sale con el brownie repetido.
  const agrupado = new Map<number, number>()
  for (const l of opciones.lineas) {
    agrupado.set(l.productoId, (agrupado.get(l.productoId) ?? 0) + l.cantidad)
  }
  const ids = [...agrupado.keys()]

  const encontrados = await db
    .select({
      id: productos.id,
      nombre: productos.nombre,
      emoji: productos.emoji,
      precio: productos.precio,
      costo: productos.costo,
      activo: productos.activo
    })
    .from(productos)
    .where(inArray(productos.id, ids))

  const porId = new Map(encontrados.map((p) => [p.id, p]))

  // Un producto que Mara retiro del menu mientras el cliente armaba el carrito no
  // se puede vender: se le dice cual, para que lo quite y siga, en vez de un
  // "algo salió mal" que lo deja sin saber qué hacer.
  const faltantes = ids.filter((id) => !porId.has(id) || !porId.get(id)!.activo)
  if (faltantes.length > 0) {
    const nombres = faltantes.map((id) => porId.get(id)?.nombre).filter(Boolean)
    throw errorApp(
      409,
      nombres.length > 0
        ? `Ya no está disponible: ${nombres.join(', ')}. Quítalo del carrito.`
        : 'Uno de los productos ya no está en el menú. Recarga y vuelve a armar el pedido.',
      { productosNoDisponibles: faltantes }
    )
  }

  const lineas = ids.map((id) => {
    const p = porId.get(id)!
    return {
      productoId: id,
      nombre: p.nombre,
      emoji: p.emoji,
      // Copia congelada: el precio de la linea es un hecho de hoy y no puede
      // cambiar cuando suba el precio del producto la semana que viene. Lo mismo
      // vale para el costo, y por la misma razon: si no, la ganancia del mes
      // pasado se reescribe cada vez que cambia una factura.
      precioUnit: p.precio,
      costoUnit: p.costo,
      cantidad: agrupado.get(id)!
    }
  })

  const total = calcularTotal(lineas)

  /**
   * Cabecera y lineas en la misma transaccion.
   *
   * Un pedido sin lineas es un registro corrupto: aparece en la bandeja con su
   * total pero sin nada que se haya vendido, y no hay forma de reconstruirlo.
   * Si el segundo insert falla, el primero tiene que desaparecer.
   *
   * El reintento del codigo va DENTRO y usa un savepoint por intento: en
   * Postgres, un error dentro de una transaccion la aborta entera, asi que sin
   * el savepoint el segundo intento fallaria con "current transaction is
   * aborted" en vez de insertar.
   */
  const creado = await db.transaction(async (tx) => {
    let ultimoError: unknown
    for (let intento = 0; intento < 6; intento++) {
      const codigo = generarCodigo()
      try {
        return await tx.transaction(async (sp) => {
          const [fila] = await sp
            .insert(pedidos)
            .values({
              codigo,
              estado: opciones.estado ?? 'pendiente',
              origen: opciones.origen,
              metodoPago: opciones.metodoPago ?? null,
              total,
              ipHash: opciones.ipHash ?? null,
              nota: opciones.nota ?? null,
              deudorNombre: opciones.deudorNombre ?? null,
              reportadoEn: opciones.estado === 'reportada' ? new Date() : null,
              verificadoEn: opciones.estado === 'verificada' ? new Date() : null
            })
            .returning({ id: pedidos.id, codigo: pedidos.codigo })

          await sp.insert(pedidoLineas).values(
            lineas.map((l) => ({
              pedidoId: fila!.id,
              productoId: l.productoId,
              nombre: l.nombre,
              precioUnit: l.precioUnit,
              costoUnit: l.costoUnit,
              cantidad: l.cantidad
            }))
          )

          return fila!
        })
      } catch (e) {
        // 23505 es violacion de unicidad en Postgres. Cualquier otro error no es
        // una colision de codigo y no se debe reintentar a ciegas.
        if ((e as { code?: string }).code !== '23505') throw e
        ultimoError = e
      }
    }
    throw ultimoError ?? errorApp(500, 'No se pudo generar un código de pedido')
  })

  // El costo se descarta de la respuesta a proposito: lo consume el cliente.
  return {
    id: creado.id,
    codigo: creado.codigo,
    total,
    lineas: lineas.map(({ costoUnit: _costoUnit, ...publica }) => publica)
  }
}
