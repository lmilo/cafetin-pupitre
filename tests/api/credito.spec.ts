import { fileURLToPath } from 'node:url'
import { $fetch, fetch as fetchCrudo, setup } from '@nuxt/test-utils/e2e'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { CLAVE, CORREO, closeDb, limpiarBase, sembrarMinimo, useDb } from './entorno'
import { config } from '../../server/db/esquema'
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
const stats = () => api<any>(`/api/estadisticas?desde=${hoy}&hasta=${hoy}`)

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

describe('el nombre es obligatorio para fiar', () => {
  it('rechaza un fiado sin nombre', async () => {
    await expect(
      api('/api/pedidos/mostrador', {
        method: 'POST',
        body: { lineas: [{ productoId: datos.brownie.id, cantidad: 1 }], metodoPago: 'credito' }
      })
    ).rejects.toMatchObject({ status: 400 })
  })

  it('rechaza un solo nombre sin apellido', async () => {
    // Una deuda anotada como "Andrés" no se puede cobrar cuando hay cuatro
    // Andreses en el salón.
    await expect(
      api('/api/pedidos/mostrador', {
        method: 'POST',
        body: {
          lineas: [{ productoId: datos.brownie.id, cantidad: 1 }],
          metodoPago: 'credito',
          deudorNombre: 'Andrés'
        }
      })
    ).rejects.toMatchObject({ status: 400 })
  })

  it('no exige nombre cuando se paga de verdad, y lo descarta si lo mandan', async () => {
    const p = await api<any>('/api/pedidos/mostrador', {
      method: 'POST',
      body: {
        lineas: [{ productoId: datos.brownie.id, cantidad: 1 }],
        metodoPago: 'efectivo',
        deudorNombre: 'Juan Pérez'
      }
    })
    const { pedidos: l } = await api<any>(`/api/pedidos?codigo=${p.codigo}`)
    // Guardar el nombre de alguien que ya pagó y no debe nada no tiene sentido.
    expect(l[0].deudorNombre).toBeNull()
  })
})

describe('un fiado es una venta pero no es plata', () => {
  it('en mostrador nace por cobrar, no verificada', async () => {
    await limpiarBase()
    datos = await sembrarMinimo()

    const p = await api<any>('/api/pedidos/mostrador', {
      method: 'POST',
      body: {
        lineas: [{ productoId: datos.brownie.id, cantidad: 2 }],
        metodoPago: 'credito',
        deudorNombre: 'Juan Pérez'
      }
    })

    const { pedidos: l } = await api<any>(`/api/pedidos?codigo=${p.codigo}`)
    // Nacer verificada le sumaría a la caja del día una plata que no tiene.
    expect(l[0].estado).toBe('reportada')
    expect(l[0].verificadoEn).toBeNull()
    expect(l[0].deudorNombre).toBe('Juan Pérez')
  })

  it('cuenta como venta pero no como cobrado', async () => {
    const s = await stats()
    expect(s.resumen.ingresos).toBe(6000)
    expect(s.resumen.cobrado).toBe(0)
    expect(s.resumen.porCobrar).toMatchObject({ n: 1, monto: 6000 })
    // La ganancia sí lo cuenta: el producto salió y el costo ya se pagó.
    expect(s.ganancia.ganancia).toBe(6000 - 3600)
  })

  it('separa lo que hay que verificar de lo que hay que cobrar', async () => {
    // Son dos trabajos distintos: uno se resuelve en el celular, el otro
    // buscando a una persona.
    await $fetch('/api/publico/pedidos', {
      method: 'POST',
      body: { lineas: [{ productoId: datos.brownie.id, cantidad: 1 }] }
    }).then((p: any) =>
      $fetch(`/api/publico/pedidos/${p.codigo}/reportar`, {
        method: 'POST',
        body: { metodoPago: 'transferencia' }
      })
    )

    const s = await stats()
    expect(s.resumen.porCobrar).toMatchObject({ n: 1, monto: 6000 })
    expect(s.resumen.porVerificar).toMatchObject({ n: 1, monto: 3000 })
  })

  it('al cobrarlo pasa a caja', async () => {
    const { pedidos: l } = await api<any>('/api/pedidos?estado=reportada&limite=50')
    const fiado = l.find((p: any) => p.metodoPago === 'credito')

    await api(`/api/pedidos/${fiado.id}`, { method: 'PATCH', body: { accion: 'verificar' } })

    const s = await stats()
    expect(s.resumen.porCobrar).toMatchObject({ n: 0, monto: 0 })
    // `cobrado` descuenta la deuda, no las transferencias sin verificar: esas
    // probablemente ya están en su Nequi, solo falta que ella lo mire.
    expect(s.resumen.cobrado).toBe(s.resumen.ingresos)
  })
})

describe('fiar desde el QR se puede apagar', () => {
  it('con el interruptor apagado, el autoservicio no puede fiar', async () => {
    await limpiarBase()
    datos = await sembrarMinimo()
    await useDb().update(config).set({ permiteCredito: false }).where(eq(config.id, 1))

    const creado = await $fetch<any>('/api/publico/pedidos', {
      method: 'POST',
      body: { lineas: [{ productoId: datos.brownie.id, cantidad: 1 }] }
    })

    await expect(
      $fetch(`/api/publico/pedidos/${creado.codigo}/reportar`, {
        method: 'POST',
        body: { metodoPago: 'credito', deudorNombre: 'Juan Pérez' }
      })
    ).rejects.toMatchObject({ status: 409 })

    // Pero ella sí puede fiar desde mostrador: ahí decide mirando a la persona.
    await expect(
      api('/api/pedidos/mostrador', {
        method: 'POST',
        body: {
          lineas: [{ productoId: datos.brownie.id, cantidad: 1 }],
          metodoPago: 'credito',
          deudorNombre: 'Juan Pérez'
        }
      })
    ).resolves.toBeTruthy()

    // Y el menú le dice al cliente que no se puede, para no ofrecer la opción.
    const menu = await $fetch<any>('/api/publico/menu')
    expect(menu.vendedora.permiteCredito).toBe(false)
  })

  it('encendido, el autoservicio fía y guarda el nombre', async () => {
    await useDb().update(config).set({ permiteCredito: true }).where(eq(config.id, 1))

    const creado = await $fetch<any>('/api/publico/pedidos', {
      method: 'POST',
      body: { lineas: [{ productoId: datos.brownie.id, cantidad: 1 }] }
    })
    const r = await $fetch<any>(`/api/publico/pedidos/${creado.codigo}/reportar`, {
      method: 'POST',
      body: { metodoPago: 'credito', deudorNombre: 'Ana María Ruiz' }
    })

    // El mensaje no puede decir "pagué": diría lo contrario de lo que pasó.
    expect(r.mensaje).not.toContain('Pagué en')
    expect(r.mensaje).toContain('fiado')
    expect(r.mensaje).toContain('Ana María Ruiz')
    expect(r.mensaje).toContain(`#${creado.codigo}`)
  })
})
