import { and, count, desc, eq, gte, inArray, lt, type SQL } from 'drizzle-orm'
import { useDb } from '../../db/cliente'
import { pedidoLineas, pedidos } from '../../db/esquema'
import { filtrosPedidos } from '../../../shared/esquemas'
import { finDiaBogota, inicioDiaBogota } from '../../../shared/formato'
import { normalizarCodigo } from '../../../shared/codigo'

/**
 * La bandeja de conciliacion.
 *
 * Las fechas llegan como dias del calendario (`2026-08-27`) y se convierten a
 * instantes de Bogota, no de UTC. Es el bug clasico del pais: a las 7 p.m. hora
 * local ya es el dia siguiente en UTC, asi que un "hoy" calculado en UTC deja
 * fuera justo la franja en la que mas se vende.
 */
export default defineEventHandler(async (event) => {
  await exigirSesion(event)
  const f = leerQuery(event, filtrosPedidos)

  const db = useDb()

  const condiciones: SQL[] = []
  if (f.desde) condiciones.push(gte(pedidos.creadoEn, inicioDiaBogota(f.desde)))
  // `lt` contra el inicio del dia siguiente, no `lte` contra el final: el ultimo
  // dia del rango entra completo, incluidos los pedidos de las 11:59 p.m.
  if (f.hasta) condiciones.push(lt(pedidos.creadoEn, finDiaBogota(f.hasta)))
  if (f.estado) condiciones.push(eq(pedidos.estado, f.estado))
  if (f.metodoPago) condiciones.push(eq(pedidos.metodoPago, f.metodoPago))
  if (f.origen) condiciones.push(eq(pedidos.origen, f.origen))
  if (f.codigo) condiciones.push(eq(pedidos.codigo, normalizarCodigo(f.codigo)))

  const filtro = condiciones.length > 0 ? and(...condiciones) : undefined

  const [filas, [total]] = await Promise.all([
    db
      .select()
      .from(pedidos)
      .where(filtro)
      .orderBy(desc(pedidos.creadoEn))
      .limit(f.limite)
      .offset(f.desplazamiento),
    db.select({ n: count() }).from(pedidos).where(filtro)
  ])

  // Las lineas de toda la pagina en una sola consulta. Pedirlas por pedido seria
  // un N+1 de cincuenta viajes a la base para pintar una tabla.
  const ids = filas.map((p) => p.id)
  const lineas = ids.length
    ? await db.select().from(pedidoLineas).where(inArray(pedidoLineas.pedidoId, ids))
    : []

  const porPedido = new Map<number, typeof lineas>()
  for (const l of lineas) {
    const lista = porPedido.get(l.pedidoId)
    if (lista) lista.push(l)
    else porPedido.set(l.pedidoId, [l])
  }

  return {
    pedidos: filas.map((p) => ({ ...p, lineas: porPedido.get(p.id) ?? [] })),
    total: total?.n ?? 0
  }
})
