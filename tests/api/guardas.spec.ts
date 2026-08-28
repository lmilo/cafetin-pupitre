import { fileURLToPath } from 'node:url'
import { $fetch, fetch as fetchCrudo, setup } from '@nuxt/test-utils/e2e'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { CLAVE, CORREO, closeDb, limpiarBase, sembrarMinimo, useDb } from './entorno'
import { pedidos } from '../../server/db/esquema'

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

describe('el panel está cerrado sin sesión', () => {
  const RUTAS: [string, string][] = [
    ['GET', '/api/pedidos'],
    ['GET', '/api/productos'],
    ['GET', '/api/config'],
    ['GET', '/api/qr'],
    ['GET', '/api/estadisticas?desde=2026-08-27&hasta=2026-08-27']
  ]

  it.each(RUTAS)('%s %s responde 401', async (metodo, ruta) => {
    await expect($fetch(ruta, { method: metodo as any })).rejects.toMatchObject({ status: 401 })
  })

  it('el menú y los pedidos públicos sí están abiertos', async () => {
    // Sin esto no habría autoservicio: el cliente no tiene cuenta ni la va a crear.
    await expect($fetch('/api/publico/menu')).resolves.toBeTruthy()
  })
})

describe('login', () => {
  it('no distingue un correo que no existe de una clave mala', async () => {
    // Decir "ese correo no existe" le regala a quien prueba la mitad del trabajo.
    const inexistente = await $fetch<any>('/api/auth/login', {
      method: 'POST',
      body: { email: 'nadie@cafetin-pupitre.local', clave: 'loquesea' },
      ignoreResponseError: true
    })
    const claveMala = await $fetch<any>('/api/auth/login', {
      method: 'POST',
      body: { email: CORREO, clave: 'incorrecta' },
      ignoreResponseError: true
    })

    expect(inexistente.data.mensaje).toBe(claveMala.data.mensaje)
  })
})

describe('borrar productos', () => {
  it('no deja borrar uno que ya se vendió, y explica qué hacer', async () => {
    await $fetch('/api/publico/pedidos', {
      method: 'POST',
      body: { lineas: [{ productoId: datos.brownie.id, cantidad: 1 }] }
    })

    const e = await api(`/api/productos/${datos.brownie.id}`, {
      method: 'DELETE',
      ignoreResponseError: true
    }).catch((err: any) => err)

    expect(e.status ?? e.statusCode).toBe(409)
    expect(e.data?.data?.mensaje ?? e.data?.mensaje).toContain('Desactívalo')
  })

  it('sí deja borrar uno que nunca se vendió', async () => {
    const nuevo = await api<any>('/api/productos', {
      method: 'POST',
      body: { nombre: 'Efímero', precio: 500 }
    })
    await expect(api(`/api/productos/${nuevo.id}`, { method: 'DELETE' })).resolves.toBeTruthy()
  })
})

describe('reordenar el menú', () => {
  it('rechaza ids repetidos en vez de dar una posición cualquiera', async () => {
    await expect(
      api('/api/productos/reordenar', {
        method: 'POST',
        body: { ids: [datos.brownie.id, datos.brownie.id] }
      })
    ).rejects.toMatchObject({ status: 400 })
  })

  it('aplica el orden completo en una sola operación', async () => {
    await api('/api/productos/reordenar', {
      method: 'POST',
      body: { ids: [datos.gaseosa.id, datos.brownie.id] }
    })

    const lista = await api<any[]>('/api/productos')
    const gaseosa = lista.find((p) => p.id === datos.gaseosa.id)
    const brownie = lista.find((p) => p.id === datos.brownie.id)
    expect(gaseosa.orden).toBeLessThan(brownie.orden)
  })
})

describe('configuración', () => {
  it('exige un celular colombiano de 10 dígitos', async () => {
    await expect(
      api('/api/config', {
        method: 'PATCH',
        body: {
          nombreVendedora: 'Mara',
          celularNequi: '12345',
          instruccionEfectivo: '',
          mensajePlantilla: ''
        }
      })
    ).rejects.toMatchObject({ status: 400 })
  })

  it('limpia los espacios del celular al guardarlo', async () => {
    const guardado = await api<any>('/api/config', {
      method: 'PATCH',
      body: {
        nombreVendedora: 'Mara',
        celularNequi: '300 123 4567',
        instruccionEfectivo: 'En la cajita.',
        mensajePlantilla: ''
      }
    })
    expect(guardado.celularNequi).toBe('3001234567')
  })
})

/**
 * El bug que este proyecto no se puede permitir: Colombia es UTC-5, así que a
 * las 7 p.m. hora local el reloj UTC ya está en el día siguiente. Si las
 * consultas agruparan en UTC, el resumen del día saldría vacío justo en la
 * franja de más ventas.
 */
describe('las estadísticas agrupan en hora de Bogotá', () => {
  it('una venta de las 7:34 p.m. cuenta en el día correcto, no en el siguiente', async () => {
    const venta = await api<any>('/api/pedidos/mostrador', {
      method: 'POST',
      body: {
        lineas: [{ productoId: datos.gaseosa.id, cantidad: 1 }],
        metodoPago: 'efectivo'
      }
    })

    // 2026-08-28T00:34Z son las 19:34 del 27 en Bogotá.
    await useDb()
      .update(pedidos)
      .set({ creadoEn: new Date('2026-08-28T00:34:00Z') })
      .where(eq(pedidos.codigo, venta.codigo))

    const dia27 = await api<any>('/api/estadisticas?desde=2026-08-27&hasta=2026-08-27')
    expect(dia27.resumen.ventas).toBe(1)
    expect(dia27.porHora[0].hora).toBe(19)
    expect(dia27.porDia[0].dia).toBe('2026-08-27')

    // Y no aparece en el día 28, que es donde caería si se agrupara en UTC.
    const dia28 = await api<any>('/api/estadisticas?desde=2026-08-28&hasta=2026-08-28')
    expect(dia28.resumen.ventas).toBe(0)
  })

  it('rechaza un rango invertido y uno absurdamente largo', async () => {
    await expect(
      api('/api/estadisticas?desde=2026-08-28&hasta=2026-08-27')
    ).rejects.toMatchObject({ status: 400 })

    await expect(
      api('/api/estadisticas?desde=2020-01-01&hasta=2026-08-27')
    ).rejects.toMatchObject({ status: 400 })
  })
})

describe('los pendientes no son ingresos', () => {
  it('un carrito abandonado no suma a las ventas, pero sí a la tasa de abandono', async () => {
    await limpiarBase()
    datos = await sembrarMinimo()

    // Uno abandonado y uno reportado.
    await $fetch('/api/publico/pedidos', {
      method: 'POST',
      body: { lineas: [{ productoId: datos.brownie.id, cantidad: 1 }] }
    })
    const reportado = await $fetch<any>('/api/publico/pedidos', {
      method: 'POST',
      body: { lineas: [{ productoId: datos.brownie.id, cantidad: 1 }] }
    })
    await $fetch(`/api/publico/pedidos/${reportado.codigo}/reportar`, {
      method: 'POST',
      body: { metodoPago: 'transferencia' }
    })

    const hoy = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Bogota',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date())

    const s = await api<any>(`/api/estadisticas?desde=${hoy}&hasta=${hoy}`)

    expect(s.resumen.ventas).toBe(1)
    expect(s.resumen.ingresos).toBe(3000)
    expect(s.abandono.pendientes).toBe(1)
    expect(s.abandono.total).toBe(2)
    expect(s.abandono.tasa).toBe(0.5)
  })
})
