import { fileURLToPath } from 'node:url'
import { $fetch, fetch as fetchCrudo, setup } from '@nuxt/test-utils/e2e'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { CLAVE, CORREO, closeDb, limpiarBase, sembrarMinimo, useDb } from './entorno'
import { productos } from '../../server/db/esquema'
import { diaEnBogota } from '../../shared/formato'

await setup({
  rootDir: fileURLToPath(new URL('../..', import.meta.url)),
  server: true,
  browser: false,
  nuxtConfig: {
    runtimeConfig: { databaseUrl: process.env.DATABASE_URL_TEST },
    nitro: { preset: 'node-server' }
  }
})

let datos: Awaited<ReturnType<typeof sembrarMinimo>>
let api: <T = any>(url: string, opciones?: any) => Promise<T>
const hoy = diaEnBogota()

beforeAll(async () => {
  await limpiarBase()
  datos = await sembrarMinimo()

  const r = await fetchCrudo('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: CORREO, clave: CLAVE })
  })
  const cookie = r.headers.getSetCookie().join('; ')
  api = (url, opciones = {}) =>
    $fetch(url, { ...opciones, headers: { ...opciones.headers, cookie } })
})

afterAll(async () => {
  await closeDb()
})

const stats = () => api<any>(`/api/estadisticas?desde=${hoy}&hasta=${hoy}`)

describe('el costo se congela en la línea', () => {
  it('bajar el costo del producto no cambia la ganancia de lo ya vendido', async () => {
    // Es la misma regla que el precio, y por la misma razón: un informe
    // financiero que se reescribe hacia atrás cada vez que cambia una factura no
    // es un informe.
    await api('/api/pedidos/mostrador', {
      method: 'POST',
      body: { lineas: [{ productoId: datos.brownie.id, cantidad: 2 }], metodoPago: 'efectivo' }
    })

    const antes = await stats()
    expect(antes.ganancia.ingresos).toBe(6000)
    expect(antes.ganancia.costo).toBe(3600)
    expect(antes.ganancia.ganancia).toBe(2400)

    await api(`/api/productos/${datos.brownie.id}`, { method: 'PATCH', body: { costo: 500 } })

    const despues = await stats()
    expect(despues.ganancia.costo).toBe(3600)
    expect(despues.ganancia.ganancia).toBe(2400)

    // Y la venta nueva sí usa el costo nuevo.
    await api('/api/pedidos/mostrador', {
      method: 'POST',
      body: { lineas: [{ productoId: datos.brownie.id, cantidad: 1 }], metodoPago: 'efectivo' }
    })
    const conNuevo = await stats()
    expect(conNuevo.ganancia.costo).toBe(3600 + 500)

    await useDb().update(productos).set({ costo: 1800 }).where(eq(productos.id, datos.brownie.id))
  })
})

describe('la ganancia no puede mentir', () => {
  it('un producto sin costo no se cuenta como margen del 100 %', async () => {
    // El error que este diseño evita: si "sin costo" se tratara como cero, una
    // gaseosa sin factura registrada aparecería como ganancia pura.
    await limpiarBase()
    datos = await sembrarMinimo()

    await api('/api/pedidos/mostrador', {
      method: 'POST',
      body: { lineas: [{ productoId: datos.gaseosa.id, cantidad: 2 }], metodoPago: 'efectivo' }
    })

    const s = await stats()
    expect(s.ganancia.ingresos).toBe(6000)
    expect(s.ganancia.ganancia).toBe(0)
    expect(s.ganancia.cobertura).toBe(0)
    expect(s.ganancia.unidadesSinCosto).toBe(2)
    expect(s.ganancia.margen).toBeNull()
  })

  it('reporta la cobertura cuando solo una parte tiene costo', async () => {
    await limpiarBase()
    datos = await sembrarMinimo()

    // 6000 con costo (brownie) + 3000 sin costo (gaseosa) = 9000 de ingresos.
    await api('/api/pedidos/mostrador', {
      method: 'POST',
      body: {
        lineas: [
          { productoId: datos.brownie.id, cantidad: 2 },
          { productoId: datos.gaseosa.id, cantidad: 1 }
        ],
        metodoPago: 'efectivo'
      }
    })

    const s = await stats()
    expect(s.ganancia.ingresos).toBe(9000)
    expect(s.ganancia.ingresosConCosto).toBe(6000)
    expect(s.ganancia.cobertura).toBeCloseTo(6000 / 9000, 5)
    expect(s.ganancia.ganancia).toBe(2400)
    // El margen se calcula sobre la parte con costo, no sobre los 9000.
    expect(s.ganancia.margen).toBeCloseTo(2400 / 6000, 5)
  })

  it('los pendientes no entran en la ganancia, igual que no entran en ingresos', async () => {
    await limpiarBase()
    datos = await sembrarMinimo()

    await $fetch('/api/publico/pedidos', {
      method: 'POST',
      body: { lineas: [{ productoId: datos.brownie.id, cantidad: 5 }] }
    })

    const s = await stats()
    expect(s.ganancia.ingresos).toBe(0)
    expect(s.ganancia.ganancia).toBe(0)
  })

  it('admite vender por debajo del costo y lo muestra en negativo', async () => {
    // Pasa: una promoción, algo a punto de vencerse. Bloquearlo sería obligar a
    // mentir en el registro para poder cerrar la venta.
    await limpiarBase()
    datos = await sembrarMinimo()
    await api(`/api/productos/${datos.brownie.id}`, { method: 'PATCH', body: { costo: 4000 } })

    await api('/api/pedidos/mostrador', {
      method: 'POST',
      body: { lineas: [{ productoId: datos.brownie.id, cantidad: 1 }], metodoPago: 'efectivo' }
    })

    const s = await stats()
    expect(s.ganancia.ganancia).toBe(-1000)
    expect(s.ganancia.margen).toBeLessThan(0)
  })
})

describe('el costo no sale al cliente', () => {
  it('ni el menú público ni el pedido público lo exponen', async () => {
    await limpiarBase()
    datos = await sembrarMinimo()

    const menu = await $fetch<any>('/api/publico/menu')
    expect(JSON.stringify(menu)).not.toContain('costo')
    expect(menu.productos.every((p: any) => !('costo' in p))).toBe(true)

    const creado = await $fetch<any>('/api/publico/pedidos', {
      method: 'POST',
      body: { lineas: [{ productoId: datos.brownie.id, cantidad: 1 }] }
    })
    expect(JSON.stringify(creado)).not.toContain('costo')

    const leido = await $fetch<any>(`/api/publico/pedidos/${creado.codigo}`)
    expect(JSON.stringify(leido)).not.toContain('costo')
  })
})

describe('rentabilidad por producto', () => {
  it('lo que más factura no es siempre lo que más deja', async () => {
    await limpiarBase()
    datos = await sembrarMinimo()
    // Brownie: 3000 y cuesta 1800 → deja 1200. Gaseosa: 3000 y cuesta 2900 → deja 100.
    await api(`/api/productos/${datos.gaseosa.id}`, { method: 'PATCH', body: { costo: 2900 } })

    await api('/api/pedidos/mostrador', {
      method: 'POST',
      body: {
        lineas: [
          { productoId: datos.gaseosa.id, cantidad: 3 },
          { productoId: datos.brownie.id, cantidad: 2 }
        ],
        metodoPago: 'efectivo'
      }
    })

    const s = await stats()
    const gaseosa = s.productos.find((p: any) => p.productoId === datos.gaseosa.id)
    const brownie = s.productos.find((p: any) => p.productoId === datos.brownie.id)

    // La gaseosa factura más (9000 vs 6000)…
    expect(gaseosa.ingresos).toBeGreaterThan(brownie.ingresos)
    // …y sin embargo deja menos (300 vs 2400).
    expect(gaseosa.ganancia).toBe(300)
    expect(brownie.ganancia).toBe(2400)
    expect(brownie.ganancia).toBeGreaterThan(gaseosa.ganancia)
  })
})
