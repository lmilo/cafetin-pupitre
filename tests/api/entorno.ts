import bcrypt from 'bcryptjs'
import { sql } from 'drizzle-orm'
import { closeDb, useDb } from '../../server/db/cliente'
import { config, pedidoLineas, pedidos, productos, usuarios } from '../../server/db/esquema'

/**
 * La suite de integración corre contra `cafetin_pupitre_test`, no contra la base de
 * desarrollo. `DATABASE_URL_TEST` la define `vitest.config.ts`.
 *
 * La asignación tiene que pasar en la importación del módulo, antes de que
 * `useDb()` lea `DATABASE_URL` para abrir la conexión.
 */
process.env.DATABASE_URL = process.env.DATABASE_URL_TEST

export const CORREO = 'prueba@cafetin-pupitre.local'
export const CLAVE = 'Prueba2026*'

export async function limpiarBase() {
  const db = useDb()
  // TRUNCATE ... CASCADE en una sola sentencia: reinicia también las secuencias,
  // así los ids son predecibles en cada corrida.
  await db.execute(sql`
    truncate ${pedidoLineas}, ${pedidos}, ${productos}, ${config}, ${usuarios}
    restart identity cascade
  `)
}

export async function sembrarMinimo() {
  const db = useDb()

  const [usuario] = await db
    .insert(usuarios)
    .values({ nombre: 'Prueba', email: CORREO, hashClave: await bcrypt.hash(CLAVE, 10) })
    .returning()

  await db.insert(config).values({
    id: 1,
    nombreVendedora: 'Mara',
    celularNequi: '3001234567',
    instruccionEfectivo: 'Deja la plata en la cajita.',
    mensajePlantilla: ''
  })

  const lista = await db
    .insert(productos)
    .values([
      { nombre: 'Brownie', emoji: '🍫', precio: 3000, costo: 1800, categoria: 'Dulce', orden: 1 },
      // Sin costo a proposito: es el caso que hace parcial la ganancia.
      { nombre: 'Gaseosa', emoji: '🥤', precio: 3000, categoria: 'Bebida', orden: 2 },
      { nombre: 'Retirado', emoji: '👻', precio: 1000, orden: 3, activo: false }
    ])
    .returning()

  return {
    usuario: usuario!,
    brownie: lista[0]!,
    gaseosa: lista[1]!,
    retirado: lista[2]!
  }
}

export { closeDb, useDb }
