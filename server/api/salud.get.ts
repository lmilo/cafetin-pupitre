import { sql } from 'drizzle-orm'
import { useDb } from '../db/cliente'

/**
 * Toca la base, no solo el proceso: un servicio que responde pero no llega a
 * Postgres esta caido para lo que importa.
 */
export default defineEventHandler(async (event) => {
  try {
    await useDb().execute(sql`select 1`)
    return { ok: true }
  } catch {
    setResponseStatus(event, 503)
    return { ok: false, error: 'sin base de datos' }
  }
})
