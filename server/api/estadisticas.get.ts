import { and, count, eq, gte, inArray, lt, sql, sum, type SQL } from 'drizzle-orm'
import { useDb } from '../db/cliente'
import { pedidoLineas, pedidos } from '../db/esquema'
import { rangoEstadisticas } from '../../shared/esquemas'
import { ESTADOS_QUE_SUMAN, esDeuda } from '../../shared/pedido'
import { ZONA, diasEntre, finDiaBogota, inicioDiaBogota, sumarDias } from '../../shared/formato'

/**
 * Los numeros del panel.
 *
 * Dos reglas gobiernan todo este archivo:
 *
 * 1. **Los `pendiente` no son ingresos.** Son carritos abandonados: nadie dijo
 *    nunca haber pagado. Contarlos infla las ventas con plata imaginaria. Se
 *    reportan aparte, como tasa de abandono, que es lo que de verdad son.
 *
 * 2. **Todo se agrupa en hora de Bogota, no en UTC.** `timezone('America/Bogota',
 *    creado_en)` convierte el instante a hora local antes de truncar. Sin eso,
 *    una venta de las 7 p.m. cae en el dia siguiente y la grafica de "ventas por
 *    hora" —que es justo la que le dice a Mara cuando conviene estar presente—
 *    sale corrida cinco horas.
 */

/**
 * `timestamptz` → hora local de Bogota, para agrupar.
 *
 * La zona va como literal en el SQL, no como parametro, y esa es la parte que
 * importa. Con un parametro, la misma expresion sale como `$1` en el SELECT,
 * `$6` en el GROUP BY y `$7` en el ORDER BY: Postgres no reconoce tres
 * marcadores distintos como la misma expresion y la consulta muere con "column
 * must appear in the GROUP BY clause".
 *
 * `sql.raw` con un valor interpolado seria una puerta de inyeccion si viniera
 * de fuera. `ZONA` es una constante del modulo que nadie puede influir.
 */
// Seguro: ZONA es una constante del módulo ('America/Bogota'); ninguna entrada del usuario llega aquí.
const ZONA_SQL = sql.raw(`'${ZONA}'`)
const local = sql`timezone(${ZONA_SQL}, ${pedidos.creadoEn})`

export default defineEventHandler(async (event) => {
  await exigirSesion(event)
  const { desde, hasta } = leerQuery(event, rangoEstadisticas)

  const db = useDb()

  const dias = diasEntre(desde, hasta) + 1
  // El periodo anterior de la misma longitud, pegado al actual: comparar una
  // semana contra un mes no dice nada.
  const desdeAnterior = sumarDias(desde, -dias)
  const hastaAnterior = sumarDias(desde, -1)

  const enRango = (d: string, h: string): SQL =>
    and(gte(pedidos.creadoEn, inicioDiaBogota(d)), lt(pedidos.creadoEn, finDiaBogota(h)))!

  const cuentanComoVenta = inArray(pedidos.estado, ESTADOS_QUE_SUMAN)

  const ventasEn = (d: string, h: string) => and(enRango(d, h), cuentanComoVenta)!

  const [
    resumenActual,
    resumenAnterior,
    porVerificar,
    porEstado,
    porDia,
    porHora,
    porDiaSemana,
    porMetodo,
    porOrigen,
    margenActual,
    margenAnterior,
    topProductos
  ] = await Promise.all([
    db
      .select({ ingresos: sum(pedidos.total).mapWith(Number), ventas: count() })
      .from(pedidos)
      .where(ventasEn(desde, hasta)),

    db
      .select({ ingresos: sum(pedidos.total).mapWith(Number), ventas: count() })
      .from(pedidos)
      .where(ventasEn(desdeAnterior, hastaAnterior)),

    /**
     * Lo que pide accion, agrupado por metodo porque son dos trabajos distintos.
     *
     * Una transferencia por verificar se resuelve mirando el celular; un fiado
     * sin cobrar se resuelve buscando a una persona en un pasillo. Meterlos en el
     * mismo numero deja a Mara sin saber cual de las dos cosas tiene que hacer.
     */
    db
      .select({
        metodoPago: pedidos.metodoPago,
        monto: sum(pedidos.total).mapWith(Number),
        n: count()
      })
      .from(pedidos)
      .where(and(enRango(desde, hasta), eq(pedidos.estado, 'reportada')))
      .groupBy(pedidos.metodoPago),

    // Todos los estados, incluidos pendientes y anuladas: de aqui salen la tasa
    // de cumplimiento y la de abandono.
    db
      .select({ estado: pedidos.estado, origen: pedidos.origen, n: count() })
      .from(pedidos)
      .where(enRango(desde, hasta))
      .groupBy(pedidos.estado, pedidos.origen),

    db
      .select({
        dia: sql<string>`to_char(date_trunc('day', ${local}), 'YYYY-MM-DD')`,
        ingresos: sum(pedidos.total).mapWith(Number),
        ventas: count()
      })
      .from(pedidos)
      .where(ventasEn(desde, hasta))
      .groupBy(sql`date_trunc('day', ${local})`)
      .orderBy(sql`date_trunc('day', ${local})`),

    // La grafica que cambia decisiones: a que horas se mueve la tienda sola.
    db
      .select({
        hora: sql<number>`extract(hour from ${local})::int`,
        ingresos: sum(pedidos.total).mapWith(Number),
        ventas: count()
      })
      .from(pedidos)
      .where(ventasEn(desde, hasta))
      .groupBy(sql`extract(hour from ${local})`)
      .orderBy(sql`extract(hour from ${local})`),

    db
      .select({
        // 0 = domingo, como lo devuelve Postgres
        diaSemana: sql<number>`extract(dow from ${local})::int`,
        ingresos: sum(pedidos.total).mapWith(Number),
        ventas: count()
      })
      .from(pedidos)
      .where(ventasEn(desde, hasta))
      .groupBy(sql`extract(dow from ${local})`)
      .orderBy(sql`extract(dow from ${local})`),

    // Cuanta plata fisica tiene que recoger de la cajita.
    db
      .select({
        metodoPago: pedidos.metodoPago,
        ingresos: sum(pedidos.total).mapWith(Number),
        ventas: count()
      })
      .from(pedidos)
      .where(ventasEn(desde, hasta))
      .groupBy(pedidos.metodoPago),

    // Cuanto se vende solo.
    db
      .select({
        origen: pedidos.origen,
        ingresos: sum(pedidos.total).mapWith(Number),
        ventas: count()
      })
      .from(pedidos)
      .where(ventasEn(desde, hasta))
      .groupBy(pedidos.origen),

    // Ganancia. Se calcula sobre las LINEAS y no sobre `pedidos.total`, porque el
    // costo vive en la linea y hay lineas con costo y lineas sin el.
    db
      .select({
        ingresosLineas: sql<number>`coalesce(sum(${pedidoLineas.cantidad} * ${pedidoLineas.precioUnit}), 0)::int`,
        // `filter` y no `where`: hacen falta las dos cifras en la misma pasada,
        // la de todo y la de solo lo que tiene costo, para poder decir que
        // porcion de los ingresos esta cubierta.
        ingresosConCosto: sql<number>`coalesce(sum(${pedidoLineas.cantidad} * ${pedidoLineas.precioUnit}) filter (where ${pedidoLineas.costoUnit} is not null), 0)::int`,
        costo: sql<number>`coalesce(sum(${pedidoLineas.cantidad} * ${pedidoLineas.costoUnit}) filter (where ${pedidoLineas.costoUnit} is not null), 0)::int`,
        unidadesSinCosto: sql<number>`coalesce(sum(${pedidoLineas.cantidad}) filter (where ${pedidoLineas.costoUnit} is null), 0)::int`
      })
      .from(pedidoLineas)
      .innerJoin(pedidos, eq(pedidoLineas.pedidoId, pedidos.id))
      .where(ventasEn(desde, hasta)),

    db
      .select({
        ingresosConCosto: sql<number>`coalesce(sum(${pedidoLineas.cantidad} * ${pedidoLineas.precioUnit}) filter (where ${pedidoLineas.costoUnit} is not null), 0)::int`,
        costo: sql<number>`coalesce(sum(${pedidoLineas.cantidad} * ${pedidoLineas.costoUnit}) filter (where ${pedidoLineas.costoUnit} is not null), 0)::int`
      })
      .from(pedidoLineas)
      .innerJoin(pedidos, eq(pedidoLineas.pedidoId, pedidos.id))
      .where(ventasEn(desdeAnterior, hastaAnterior)),

    // Agrupado por `producto_id` y no por nombre: si Mara renombro el producto,
    // el ranking tiene que seguir siendo uno solo. El nombre que se muestra es
    // el ultimo con el que se vendio.
    db
      .select({
        productoId: pedidoLineas.productoId,
        nombre: sql<string>`(array_agg(${pedidoLineas.nombre} order by ${pedidos.creadoEn} desc))[1]`,
        unidades: sum(pedidoLineas.cantidad).mapWith(Number),
        ingresos: sql<number>`sum(${pedidoLineas.cantidad} * ${pedidoLineas.precioUnit})::int`,
        costo: sql<number>`coalesce(sum(${pedidoLineas.cantidad} * ${pedidoLineas.costoUnit}) filter (where ${pedidoLineas.costoUnit} is not null), 0)::int`,
        // Cuantas unidades de este producto se vendieron sin costo registrado.
        // Con esto la pantalla sabe si su ganancia es completa o parcial.
        unidadesSinCosto: sql<number>`coalesce(sum(${pedidoLineas.cantidad}) filter (where ${pedidoLineas.costoUnit} is null), 0)::int`,
        ingresosConCosto: sql<number>`coalesce(sum(${pedidoLineas.cantidad} * ${pedidoLineas.precioUnit}) filter (where ${pedidoLineas.costoUnit} is not null), 0)::int`
      })
      .from(pedidoLineas)
      .innerJoin(pedidos, eq(pedidoLineas.pedidoId, pedidos.id))
      .where(ventasEn(desde, hasta))
      .groupBy(pedidoLineas.productoId)
      .orderBy(sql`sum(${pedidoLineas.cantidad} * ${pedidoLineas.precioUnit}) desc`)
      .limit(20)
  ])

  const ingresos = resumenActual[0]?.ingresos ?? 0
  const ventas = resumenActual[0]?.ventas ?? 0
  const ingresosAnterior = resumenAnterior[0]?.ingresos ?? 0
  const ventasAnterior = resumenAnterior[0]?.ventas ?? 0

  /* ─────────────── Vendido contra cobrado ─────────────── */

  /**
   * Un fiado es una venta pero no es plata en la mano.
   *
   * Cuenta en `ingresos` porque el producto salio y el costo ya se pago —dejarlo
   * fuera haria que la ganancia del dia ignorara una venta real— pero NO cuenta
   * como cobrado. Presentar los ingresos como si fueran la caja es decirle que
   * tiene un dinero que todavia le deben, y con eso se planean gastos.
   */
  const deudaPendiente = porVerificar
    .filter((f) => esDeuda(f.metodoPago))
    .reduce((s, f) => s + (f.monto ?? 0), 0)

  const deudaPendienteN = porVerificar
    .filter((f) => esDeuda(f.metodoPago))
    .reduce((s, f) => s + f.n, 0)

  const transferenciaPorVerificar = porVerificar.filter((f) => !esDeuda(f.metodoPago))

  const sumar = (predicado: (f: (typeof porEstado)[number]) => boolean) =>
    porEstado.filter(predicado).reduce((s, f) => s + f.n, 0)

  // La tasa de cumplimiento solo tiene sentido en autoservicio: las de mostrador
  // nacen verificadas porque Mara tenia la plata en la mano.
  const auto = (estado: string) =>
    sumar((f) => f.origen === 'autoservicio' && f.estado === estado)

  const reportadas = auto('reportada')
  const verificadas = auto('verificada')
  const anuladas = auto('anulada')
  const pendientes = auto('pendiente')
  const revisadas = verificadas + anuladas

  const totalAutoservicio = reportadas + verificadas + anuladas + pendientes

  /* ─────────────────────────── Ganancia ─────────────────────────── */

  const m = margenActual[0]!
  const mAnt = margenAnterior[0]!

  const ganancia = m.ingresosConCosto - m.costo
  const gananciaAnterior = mAnt.ingresosConCosto - mAnt.costo

  /**
   * Que porcion de los ingresos tiene costo registrado.
   *
   * Es el dato que impide que la ganancia mienta. Si la mitad de lo vendido no
   * tiene costo, `ganancia` no es la ganancia: es la ganancia de esa mitad, y
   * presentarla sin decirlo la infla. La pantalla avisa cuando esto baja de 1.
   */
  const cobertura = m.ingresosLineas > 0 ? m.ingresosConCosto / m.ingresosLineas : null

  return {
    rango: { desde, hasta, dias },
    comparacion: { desde: desdeAnterior, hasta: hastaAnterior },

    resumen: {
      ingresos,
      ventas,
      ingresosAnterior,
      ventasAnterior,
      ticketPromedio: ventas > 0 ? Math.round(ingresos / ventas) : 0,
      ticketPromedioAnterior: ventasAnterior > 0 ? Math.round(ingresosAnterior / ventasAnterior) : 0,
      /** Alguien dice que pagó y falta comprobarlo. Se resuelve en el celular. */
      porVerificar: {
        n: transferenciaPorVerificar.reduce((s, f) => s + f.n, 0),
        monto: transferenciaPorVerificar.reduce((s, f) => s + (f.monto ?? 0), 0)
      },
      /** Fiados sin cobrar. Se resuelve buscando a una persona. */
      porCobrar: { n: deudaPendienteN, monto: deudaPendiente },
      /**
       * Los ingresos menos lo que todavía le deben: la plata que de verdad
       * entró. Es el número con el que se puede contar para reponer mercancía.
       */
      cobrado: ingresos - deudaPendiente
    },

    /**
     * Ingresos menos lo que costo la mercancia.
     *
     * NO es "ganancia neta" en sentido contable: no descuenta transporte,
     * empaques ni el tiempo de ella. Es el margen bruto sobre lo vendido, que es
     * lo unico que el sistema puede saber, y la pantalla lo nombra asi para no
     * prometer un numero que no tiene.
     */
    ganancia: {
      ingresos: m.ingresosLineas,
      costo: m.costo,
      ganancia,
      gananciaAnterior,
      margen: m.ingresosConCosto > 0 ? ganancia / m.ingresosConCosto : null,
      // Lo que hace honesta la cifra de arriba.
      ingresosConCosto: m.ingresosConCosto,
      cobertura,
      unidadesSinCosto: m.unidadesSinCosto
    },

    /**
     * El KPI de confianza del modelo a la fe.
     *
     * Se calcula sobre lo que Mara ya reviso —verificadas + anuladas— y no sobre
     * todo lo reportado: un pedido de hace diez minutos que ella aun no ha
     * mirado no es un incumplimiento, y meterlo en el denominador hunde la tasa
     * cada vez que entra una venta nueva.
     */
    cumplimiento: {
      reportadas,
      verificadas,
      anuladas,
      revisadas,
      tasa: revisadas > 0 ? verificadas / revisadas : null
    },

    /** Cuanta gente llega al paso de pago y no lo completa. */
    abandono: {
      pendientes,
      total: totalAutoservicio,
      tasa: totalAutoservicio > 0 ? pendientes / totalAutoservicio : null
    },

    porDia,
    porHora,
    porDiaSemana,
    porMetodo,
    porOrigen,
    productos: topProductos.map((p) => ({
      ...p,
      ganancia: p.ingresosConCosto - p.costo,
      // El margen se calcula solo sobre la parte con costo, no sobre el total
      // del producto: mezclarlas daria un margen inventado.
      margen: p.ingresosConCosto > 0 ? (p.ingresosConCosto - p.costo) / p.ingresosConCosto : null
    }))
  }
})
