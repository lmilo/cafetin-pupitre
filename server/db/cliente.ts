import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as esquema from './esquema'

/**
 * Cliente compartido entre el runtime de Nitro y los scripts de CLI (migrar,
 * sembrar). Se crea perezosamente para que importar el modulo no abra
 * conexiones en los tests.
 *
 * ── Por que postgres-js y no `neon-http` ──
 *
 * El plan original decia `drizzle-orm/neon-http`, pensado para serverless. Se
 * descarto por una razon concreta: `neon-http` solo habla con Neon, y entonces
 * el desarrollo local y la suite de integracion tendrian que correr tambien
 * contra Neon o mantener un segundo driver en paralelo. Dos drivers para el
 * mismo esquema es la clase de complejidad que se paga todos los dias.
 *
 * postgres-js sirve los dos entornos con un solo camino: Netlify Functions
 * corren en Node sobre Lambda y permiten TCP saliente, y la rotacion de
 * conexiones la absorbe PgBouncer con la cadena `-pooler` de Neon. Con `max: 1`
 * y un `idle_timeout` corto, una instancia efimera abre una conexion, la usa y
 * la suelta.
 */
let _db: ReturnType<typeof drizzle<typeof esquema>> | null = null
let _sql: ReturnType<typeof postgres> | null = null

function cadenaConexion(): string {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('Falta DATABASE_URL en el entorno')
  return url
}

/**
 * Neon ofrece dos cadenas: la directa y una con `-pooler`, que pasa por
 * PgBouncer en modo transaccion. En ese modo los prepared statements de
 * postgres-js fallan, porque la conexion fisica cambia entre el PREPARE y el
 * EXECUTE: el sintoma es un `prepared statement "s1" does not exist` que
 * aparece de forma intermitente y no se reproduce en local.
 *
 * En vez de exigir que quien despliega elija la cadena correcta, se detecta.
 */
function usaPooler(url: string): boolean {
  return url.includes('-pooler.')
}

export function useDb() {
  if (!_db) {
    const url = cadenaConexion()
    const pooled = usaPooler(url)
    _sql = postgres(url, {
      // Una conexion por instancia. En una funcion efimera un pool de diez es
      // nueve conexiones que nunca se usan y que quedan colgando al congelarse.
      max: pooled ? 1 : 10,
      // Sin esto, la conexion sobrevive al congelamiento de la funcion y Neon
      // la mantiene ocupada del otro lado hasta que expira por su cuenta.
      idle_timeout: pooled ? 20 : undefined,
      prepare: !pooled
    })
    _db = drizzle(_sql, { schema: esquema })
  }
  return _db
}

export async function closeDb() {
  await _sql?.end()
  _sql = null
  _db = null
}

export { esquema }
