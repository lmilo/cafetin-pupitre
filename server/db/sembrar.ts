import bcrypt from 'bcryptjs'
import { sql } from 'drizzle-orm'
import { closeDb, useDb } from './cliente'
import { categorias, config, productos, usuarios } from './esquema'

/**
 * Deja la base lista para usar: la cuenta de la vendedora, su configuracion y un
 * menu de ejemplo (productos y precios ficticios).
 *
 * Es idempotente. Correrlo dos veces no duplica nada, porque durante el montaje
 * se corre muchas veces y un seed que duplica obliga a borrar la base cada vez.
 */

const CATEGORIAS = [
  { nombre: 'Bebidas frías', orden: 1, descripcion: null },
  {
    nombre: 'Bebidas calientes',
    orden: 2,
    descripcion: 'Puedes elegir tu bebida en agua o en aguapanela: valen lo mismo.'
  },
  { nombre: 'Fritos', orden: 3, descripcion: null },
  { nombre: 'Antojitos', orden: 4, descripcion: null }
]

/**
 * El nombre es lo que se lee de un vistazo y la descripcion es lo que hace
 * falta para elegir. Juntarlos obliga a la fila a truncar justo la parte util.
 */
const MENU: {
  nombre: string
  descripcion?: string
  emoji: string
  precio: number
  categoria: string
  activo?: boolean
}[] = [
  // ── Bebidas frías ──
  { nombre: 'Gaseosa pequeña', emoji: '🥤', precio: 2800, categoria: 'Bebidas frías' },
  { nombre: 'Gaseosa mediana', emoji: '🥤', precio: 3600, categoria: 'Bebidas frías' },
  { nombre: 'Jugo de caja', emoji: '🧃', precio: 3200, categoria: 'Bebidas frías' },
  { nombre: 'Agua pequeña', emoji: '💧', precio: 1800, categoria: 'Bebidas frías' },
  { nombre: 'Agua grande', emoji: '💧', precio: 2800, categoria: 'Bebidas frías' },

  // ── Bebidas calientes ──
  { nombre: 'Tinto', emoji: '☕', precio: 1200, categoria: 'Bebidas calientes' },
  { nombre: 'Café', emoji: '☕', precio: 2200, categoria: 'Bebidas calientes' },
  { nombre: 'Café con leche', emoji: '☕', precio: 2700, categoria: 'Bebidas calientes' },
  { nombre: 'Chocolate caliente', emoji: '☕', precio: 2700, categoria: 'Bebidas calientes' },
  { nombre: 'Aromática', emoji: '🍵', precio: 1600, categoria: 'Bebidas calientes' },

  // ── Fritos ──
  {
    nombre: 'Palito de queso',
    descripcion: 'Solo queso, o queso y bocadillo',
    emoji: '🧀',
    precio: 3600,
    categoria: 'Fritos'
  },
  {
    nombre: 'Empanada',
    descripcion: 'Pollo, queso o maíz tierno',
    emoji: '🥟',
    precio: 4200,
    categoria: 'Fritos'
  },
  { nombre: 'Pastel de pollo', emoji: '🥧', precio: 5200, categoria: 'Fritos' },
  {
    nombre: 'Pastel relleno',
    descripcion: 'Ranchero, maíz con tocineta o hawaiano',
    emoji: '🫓',
    precio: 5200,
    categoria: 'Fritos'
  },

  // ── Antojitos ──
  {
    nombre: 'Ponqué',
    descripcion: 'De chocolate o de vainilla',
    emoji: '🍫',
    precio: 3800,
    categoria: 'Antojitos'
  },
  {
    nombre: 'Galletas',
    descripcion: 'Saladas, de avena o con chips de chocolate',
    emoji: '🍪',
    precio: 2400,
    categoria: 'Antojitos'
  },
  {
    nombre: 'Dulces',
    descripcion: 'Surtido de caramelos',
    emoji: '🍬',
    precio: 1400,
    categoria: 'Antojitos'
  },
  {
    nombre: 'Chocolatinas',
    descripcion: 'De leche o con maní',
    emoji: '🍫',
    precio: 1400,
    categoria: 'Antojitos'
  },
  {
    /**
     * Inactivo a proposito: sirve para ver en el panel como se reactiva un
     * producto retirado.
     */
    nombre: 'Dulces surtidos',
    descripcion: 'Menta, frutas y chicle',
    emoji: '🍭',
    precio: 1400,
    categoria: 'Antojitos',
    activo: false
  }
]

const email = (process.env.SEMILLA_EMAIL || 'mara@ejemplo.com').toLowerCase()
const clave = process.env.SEMILLA_CLAVE || 'cambiame'

const db = useDb()

// La fila unica de configuracion. `onConflictDoNothing` y no `doUpdate`: si ya
// cambio su numero, un seed no tiene por que pisarselo.
await db
  .insert(config)
  .values({
    id: 1,
    nombreVendedora: 'Mara',
    celularNequi: '3001234567',
    // Vacio, no la plantilla por defecto: guardarla aqui la volveria
    // "personalizada" y cada camino perderia la suya.
    mensajePlantilla: ''
  })
  .onConflictDoNothing()

await db
  .insert(usuarios)
  .values({
    email,
    nombre: 'Mara',
    // 10 rondas: el techo razonable cuando el login corre en una funcion
    // serverless con un tope de tiempo. 12 rondas son ~300 ms y no compran nada
    // frente a un espacio de claves que ya se protege con el freno de intentos.
    hashClave: await bcrypt.hash(clave, 10)
  })
  .onConflictDoNothing({ target: usuarios.email })

// Las categorias si se actualizan: la nota y el orden son contenido que el seed
// gobierna, no una preferencia que la vendedora haya ajustado a mano.
for (const c of CATEGORIAS) {
  await db
    .insert(categorias)
    .values(c)
    .onConflictDoUpdate({
      target: categorias.nombre,
      set: { descripcion: c.descripcion, orden: c.orden }
    })
}

const [conteo] = await db.select({ n: sql<number>`count(*)::int` }).from(productos)
const n = conteo?.n ?? 0

if (n === 0) {
  await db.insert(productos).values(
    MENU.map((p, i) => ({
      nombre: p.nombre,
      descripcion: p.descripcion ?? null,
      emoji: p.emoji,
      precio: p.precio,
      categoria: p.categoria,
      orden: i + 1,
      activo: p.activo ?? true
    }))
  )
  console.log(`Menú inicial: ${MENU.length} productos en ${CATEGORIAS.length} categorías`)
} else {
  console.log(`El menú ya tiene ${n} productos, no se toca`)
}

console.log(`Cuenta lista: ${email}`)
if (clave === 'cambiame') {
  console.log('⚠ La clave quedó en "cambiame". Define SEMILLA_CLAVE en .env')
}

await closeDb()
