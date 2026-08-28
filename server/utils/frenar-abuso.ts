import { createHash } from 'node:crypto'
import type { H3Event } from 'h3'
import { and, count, eq, gte } from 'drizzle-orm'
import { pedidos } from '../db/esquema'
import { useDb } from '../db/cliente'

/**
 * Dos frenos distintos porque el entorno obliga.
 *
 * En Netlify cada peticion puede caer en una instancia nueva, asi que un
 * contador en memoria no ve lo que hizo la instancia de al lado. Eso decide
 * cual freno va donde:
 *
 * - Crear pedidos se cuenta en Postgres, porque es el que de verdad importa:
 *   sin freno, un aburrido con un bucle llena la bandeja de Mara de basura en
 *   cinco minutos y las estadisticas quedan inservibles.
 * - El login se cuenta en memoria y a sabiendas de que es best-effort. Con una
 *   sola cuenta y bcrypt de por medio, cada intento cuesta ~100 ms de CPU al
 *   atacante, y montar una tabla de intentos para eso es infraestructura que no
 *   se paga. Si algun dia hay varias cuentas, aqui es donde cambia.
 */

/** Máximo de pedidos por hora desde el mismo origen. */
const MAX_PEDIDOS_HORA = 15

/**
 * SHA-256 de la IP con sal. Nunca la IP cruda.
 *
 * Para contar pedidos por origen no hace falta saber de quien es la IP, y
 * guardarla convertiria una tienda de snacks en un registro de quien pasa por
 * unas escaleras y a que hora. La sal impide que el hash se pueda revertir por
 * fuerza bruta sobre el espacio de IPv4, que es chico.
 */
export function hashIp(event: H3Event): string {
  const sal = useRuntimeConfig(event).salIp
  return createHash('sha256').update(`${sal}:${obtenerIp(event)}`).digest('hex')
}

/**
 * Cuenta los pedidos de la ultima hora desde el mismo origen.
 *
 * Se cuenta sobre `pedidos` y no sobre una tabla aparte porque la fila ya existe
 * y el indice `pedidos_ip_creado_idx` ya esta: una tabla de contadores seria una
 * escritura extra por pedido para saber algo que ya esta escrito.
 */
export async function frenarPedidos(event: H3Event, ipHash: string): Promise<void> {
  const db = useDb()
  const desde = new Date(Date.now() - 60 * 60_000)

  const [fila] = await db
    .select({ n: count() })
    .from(pedidos)
    .where(and(eq(pedidos.ipHash, ipHash), gte(pedidos.creadoEn, desde)))

  if ((fila?.n ?? 0) >= MAX_PEDIDOS_HORA) {
    throw errorApp(
      429,
      'Ya hiciste varios pedidos seguidos. Espera un rato o háblale directo a la vendedora.'
    )
  }
}

/* ─────────────────── Freno en memoria (solo login) ─────────────────── */

interface Ventana {
  intentos: number
  desde: number
}

const LIMITES = {
  login: { max: 10, ventanaMs: 15 * 60_000 }
} as const

export type TipoFreno = keyof typeof LIMITES

const registros = new Map<string, Ventana>()

/** Se limpia al vuelo: sin esto el mapa crece para siempre en un proceso largo */
function limpiar(ahora: number) {
  if (registros.size < 5_000) return
  for (const [clave, v] of registros) {
    if (ahora - v.desde > 60 * 60_000) registros.delete(clave)
  }
}

export function frenarAbuso(event: H3Event, tipo: TipoFreno): void {
  const { max, ventanaMs } = LIMITES[tipo]
  const clave = `${tipo}:${obtenerIp(event)}`
  const ahora = Date.now()

  limpiar(ahora)

  const actual = registros.get(clave)
  if (!actual || ahora - actual.desde > ventanaMs) {
    registros.set(clave, { intentos: 1, desde: ahora })
    return
  }

  actual.intentos++
  if (actual.intentos > max) {
    const minutos = Math.ceil((ventanaMs - (ahora - actual.desde)) / 60_000)
    throw errorApp(429, `Demasiados intentos. Espera ${minutos} minutos y vuelve a probar.`)
  }
}

/** El contador se reinicia cuando la accion sale bien: solo se penaliza el fallo */
export function olvidarIntentos(event: H3Event, tipo: TipoFreno): void {
  registros.delete(`${tipo}:${obtenerIp(event)}`)
}

function obtenerIp(event: H3Event): string {
  // Detras de un proxy (Netlify) la IP real viene en la cabecera; el socket
  // diria siempre la del proxy y el freno seria global para todo el mundo.
  const reenviada = getRequestHeader(event, 'x-forwarded-for')
  if (reenviada) return reenviada.split(',')[0]!.trim()
  return getRequestIP(event) ?? 'desconocida'
}
