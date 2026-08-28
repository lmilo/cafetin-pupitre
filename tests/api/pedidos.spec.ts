import { fileURLToPath } from 'node:url'
import { $fetch, fetch as fetchCrudo, setup } from '@nuxt/test-utils/e2e'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { CLAVE, CORREO, closeDb, limpiarBase, sembrarMinimo, useDb } from './entorno'
import { pedidos, productos } from '../../server/db/esquema'

/**
 * Lo que ningún test unitario puede dar: que el servidor de verdad haga cumplir
 * sus reglas cuando le llega una petición hostil o mal formada.
 */
await setup({
  rootDir: fileURLToPath(new URL('../..', import.meta.url)),
  server: true,
  browser: false,
  nuxtConfig: {
    runtimeConfig: { databaseUrl: process.env.DATABASE_URL_TEST },
    // El preset de producción es `netlify`, que empaqueta una función para el
    // runtime de Netlify en vez de un servidor que se pueda arrancar. Los tests
    // necesitan un servidor de verdad al que hacerle peticiones.
    nitro: { preset: 'node-server' }
  }
})

let datos: Awaited<ReturnType<typeof sembrarMinimo>>
let api: <T = any>(url: string, opciones?: any) => Promise<T>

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

describe('el total lo calcula el servidor', () => {
  it('ignora los precios que manda el cliente', async () => {
    // La frontera de confianza del sistema entero. Si esto se rompe, cualquiera
    // con las herramientas de desarrollo abiertas compra por mil pesos y Mara no
    // tiene forma de notarlo: el WhatsApp que recibe dice lo mismo.
    const pedido = await $fetch<any>('/api/publico/pedidos', {
      method: 'POST',
      body: {
        lineas: [{ productoId: datos.brownie.id, cantidad: 2, precioUnit: 1, precio: 1 }],
        total: 1
      }
    })

    expect(pedido.total).toBe(6000)
    expect(pedido.lineas[0].precioUnit).toBe(3000)
  })

  it('agrupa el mismo producto repetido en una sola línea', async () => {
    const pedido = await $fetch<any>('/api/publico/pedidos', {
      method: 'POST',
      body: {
        lineas: [
          { productoId: datos.brownie.id, cantidad: 1 },
          { productoId: datos.brownie.id, cantidad: 2 }
        ]
      }
    })

    expect(pedido.lineas).toHaveLength(1)
    expect(pedido.lineas[0].cantidad).toBe(3)
    expect(pedido.total).toBe(9000)
  })

  it('rechaza un producto que ya no está en el menú', async () => {
    // Mara puede retirar algo mientras el cliente arma el carrito.
    await expect(
      $fetch('/api/publico/pedidos', {
        method: 'POST',
        body: { lineas: [{ productoId: datos.retirado.id, cantidad: 1 }] }
      })
    ).rejects.toMatchObject({ status: 409 })
  })

  it('rechaza un carrito vacío y cantidades absurdas', async () => {
    await expect(
      $fetch('/api/publico/pedidos', { method: 'POST', body: { lineas: [] } })
    ).rejects.toMatchObject({ status: 400 })

    await expect(
      $fetch('/api/publico/pedidos', {
        method: 'POST',
        body: { lineas: [{ productoId: datos.brownie.id, cantidad: 0 }] }
      })
    ).rejects.toMatchObject({ status: 400 })

    await expect(
      $fetch('/api/publico/pedidos', {
        method: 'POST',
        body: { lineas: [{ productoId: datos.brownie.id, cantidad: -5 }] }
      })
    ).rejects.toMatchObject({ status: 400 })
  })
})

describe('un pedido nunca queda a medias', () => {
  it('nace pendiente y con todas sus líneas', async () => {
    const creado = await $fetch<any>('/api/publico/pedidos', {
      method: 'POST',
      body: {
        lineas: [
          { productoId: datos.brownie.id, cantidad: 2 },
          { productoId: datos.gaseosa.id, cantidad: 1 }
        ]
      }
    })

    const leido = await $fetch<any>(`/api/publico/pedidos/${creado.codigo}`)
    expect(leido.estado).toBe('pendiente')
    expect(leido.lineas).toHaveLength(2)
    expect(leido.total).toBe(9000)
  })

  it('no expone la IP ni la nota interna en el endpoint público', async () => {
    const creado = await $fetch<any>('/api/publico/pedidos', {
      method: 'POST',
      body: { lineas: [{ productoId: datos.brownie.id, cantidad: 1 }] }
    })

    const leido = await $fetch<any>(`/api/publico/pedidos/${creado.codigo}`)
    expect(leido).not.toHaveProperty('ipHash')
    expect(leido).not.toHaveProperty('nota')
  })
})

describe('reportar el pago', () => {
  it('pasa a reportada y devuelve el enlace de WhatsApp con el código', async () => {
    const creado = await $fetch<any>('/api/publico/pedidos', {
      method: 'POST',
      body: { lineas: [{ productoId: datos.brownie.id, cantidad: 1 }] }
    })

    const r = await $fetch<any>(`/api/publico/pedidos/${creado.codigo}/reportar`, {
      method: 'POST',
      body: { metodoPago: 'transferencia' }
    })

    expect(r.mensaje).toContain(`#${creado.codigo}`)
    expect(r.enlaceWhatsapp).toContain('wa.me/573001234567')
    expect((await $fetch<any>(`/api/publico/pedidos/${creado.codigo}`)).estado).toBe('reportada')
  })

  it('es idempotente: recargar la pantalla final no es un error', async () => {
    // El cliente vuelve de Nequi, el navegador recarga, vuelve a pulsar.
    const creado = await $fetch<any>('/api/publico/pedidos', {
      method: 'POST',
      body: { lineas: [{ productoId: datos.brownie.id, cantidad: 1 }] }
    })
    const cuerpo = { method: 'POST' as const, body: { metodoPago: 'transferencia' as const } }

    await $fetch(`/api/publico/pedidos/${creado.codigo}/reportar`, cuerpo)
    await expect(
      $fetch(`/api/publico/pedidos/${creado.codigo}/reportar`, cuerpo)
    ).resolves.toBeTruthy()
  })

  it('conserva la hora del primer reporte al cambiar de método', async () => {
    const creado = await $fetch<any>('/api/publico/pedidos', {
      method: 'POST',
      body: { lineas: [{ productoId: datos.brownie.id, cantidad: 1 }] }
    })

    await $fetch(`/api/publico/pedidos/${creado.codigo}/reportar`, {
      method: 'POST',
      body: { metodoPago: 'transferencia' }
    })
    const [antes] = await useDb().select().from(pedidos).where(eq(pedidos.codigo, creado.codigo))

    await $fetch(`/api/publico/pedidos/${creado.codigo}/reportar`, {
      method: 'POST',
      body: { metodoPago: 'efectivo' }
    })
    const [despues] = await useDb().select().from(pedidos).where(eq(pedidos.codigo, creado.codigo))

    expect(despues!.metodoPago).toBe('efectivo')
    expect(despues!.reportadoEn).toEqual(antes!.reportadoEn)
  })

  it('el cliente no puede mover un pedido que Mara ya revisó', async () => {
    const creado = await $fetch<any>('/api/publico/pedidos', {
      method: 'POST',
      body: { lineas: [{ productoId: datos.brownie.id, cantidad: 1 }] }
    })
    await $fetch(`/api/publico/pedidos/${creado.codigo}/reportar`, {
      method: 'POST',
      body: { metodoPago: 'transferencia' }
    })

    const { pedidos: lista } = await api<any>(`/api/pedidos?codigo=${creado.codigo}`)
    await api(`/api/pedidos/${lista[0].id}`, { method: 'PATCH', body: { accion: 'verificar' } })

    await expect(
      $fetch(`/api/publico/pedidos/${creado.codigo}/reportar`, {
        method: 'POST',
        body: { metodoPago: 'efectivo' }
      })
    ).rejects.toMatchObject({ status: 409 })
  })

  it('rechaza un código con caracteres que el alfabeto no admite', async () => {
    await expect(
      $fetch('/api/publico/pedidos/K0F2/reportar', {
        method: 'POST',
        body: { metodoPago: 'transferencia' }
      })
    ).rejects.toMatchObject({ status: 400 })
  })
})

describe('el precio histórico no se reescribe', () => {
  it('subir el precio de un producto no cambia lo que ya se vendió', async () => {
    // Sin el snapshot en `pedido_lineas`, todas las ventas de la semana pasada
    // cambiarían de valor solas y las estadísticas mentirían hacia atrás.
    const creado = await $fetch<any>('/api/publico/pedidos', {
      method: 'POST',
      body: { lineas: [{ productoId: datos.brownie.id, cantidad: 2 }] }
    })
    expect(creado.total).toBe(6000)

    await api(`/api/productos/${datos.brownie.id}`, {
      method: 'PATCH',
      body: { precio: 3500 }
    })

    const leido = await $fetch<any>(`/api/publico/pedidos/${creado.codigo}`)
    expect(leido.total).toBe(6000)
    expect(leido.lineas[0].precioUnit).toBe(3000)

    // Y el producto sí cambió de precio para las ventas nuevas.
    const nuevo = await $fetch<any>('/api/publico/pedidos', {
      method: 'POST',
      body: { lineas: [{ productoId: datos.brownie.id, cantidad: 2 }] }
    })
    expect(nuevo.total).toBe(7000)

    // Se deja como estaba para no arrastrar el cambio a otros tests.
    await useDb().update(productos).set({ precio: 3000 }).where(eq(productos.id, datos.brownie.id))
  })
})

describe('venta de mostrador', () => {
  it('nace verificada y marcada como mostrador', async () => {
    const venta = await api<any>('/api/pedidos/mostrador', {
      method: 'POST',
      body: {
        lineas: [{ productoId: datos.gaseosa.id, cantidad: 2 }],
        metodoPago: 'efectivo'
      }
    })

    const { pedidos: lista } = await api<any>(`/api/pedidos?codigo=${venta.codigo}`)
    expect(lista[0].estado).toBe('verificada')
    expect(lista[0].origen).toBe('mostrador')
    expect(lista[0].verificadoEn).not.toBeNull()
    expect(lista[0].total).toBe(6000)
  })

  it('exige sesión: no es un endpoint público', async () => {
    await expect(
      $fetch('/api/pedidos/mostrador', {
        method: 'POST',
        body: {
          lineas: [{ productoId: datos.gaseosa.id, cantidad: 1 }],
          metodoPago: 'efectivo'
        }
      })
    ).rejects.toMatchObject({ status: 401 })
  })
})
