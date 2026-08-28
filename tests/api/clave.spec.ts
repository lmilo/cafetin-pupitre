import { fileURLToPath } from 'node:url'
import { $fetch, fetch as fetchCrudo, setup } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { CLAVE, CORREO, closeDb, limpiarBase, sembrarMinimo } from './entorno'

await setup({
  rootDir: fileURLToPath(new URL('../..', import.meta.url)),
  server: true,
  browser: false,
  nuxtConfig: {
    runtimeConfig: { databaseUrl: process.env.DATABASE_URL_TEST },
    nitro: { preset: 'node-server' }
  }
})

const NUEVA = 'unaClaveLargaYNueva'

async function entrar(email: string, clave: string) {
  const r = await fetchCrudo('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, clave })
  })
  return { ok: r.ok, cookie: r.headers.getSetCookie().join('; ') }
}

beforeAll(async () => {
  await limpiarBase()
  await sembrarMinimo()
})

afterAll(async () => {
  await closeDb()
})

describe('cambiar la contraseña', () => {
  it('exige la contraseña actual aunque ya haya sesión', async () => {
    // Tener la sesión prueba que entraste; escribir la clave actual prueba que
    // eres tú. Sin esto, un panel abierto y desatendido es una cuenta regalada.
    const { cookie } = await entrar(CORREO, CLAVE)

    await expect(
      $fetch('/api/auth/clave', {
        method: 'PATCH',
        headers: { cookie },
        body: { claveActual: 'incorrecta', claveNueva: NUEVA, claveRepetida: NUEVA }
      })
    ).rejects.toMatchObject({ status: 401 })
  })

  it('rechaza si las dos nuevas no coinciden, o si es muy corta', async () => {
    const { cookie } = await entrar(CORREO, CLAVE)

    await expect(
      $fetch('/api/auth/clave', {
        method: 'PATCH',
        headers: { cookie },
        body: { claveActual: CLAVE, claveNueva: NUEVA, claveRepetida: 'otra cosa' }
      })
    ).rejects.toMatchObject({ status: 400 })

    await expect(
      $fetch('/api/auth/clave', {
        method: 'PATCH',
        headers: { cookie },
        body: { claveActual: CLAVE, claveNueva: 'corta', claveRepetida: 'corta' }
      })
    ).rejects.toMatchObject({ status: 400 })
  })

  it('sin sesión no se puede cambiar nada', async () => {
    await expect(
      $fetch('/api/auth/clave', {
        method: 'PATCH',
        body: { claveActual: CLAVE, claveNueva: NUEVA, claveRepetida: NUEVA }
      })
    ).rejects.toMatchObject({ status: 401 })
  })

  it('cambia la clave y mata TODAS las sesiones abiertas', async () => {
    // El corazón del asunto. La cookie va sellada con NUXT_SESSION_PASSWORD, no
    // con la clave de la persona: sin el contador de versión, cambiar la
    // contraseña no echaría a quien ya estuviera dentro, que es justo para lo
    // que se cambia una contraseña.
    const primera = await entrar(CORREO, CLAVE)
    const segunda = await entrar(CORREO, CLAVE)

    // Las dos sesiones funcionan antes del cambio.
    await expect($fetch('/api/config', { headers: { cookie: primera.cookie } })).resolves.toBeTruthy()
    await expect($fetch('/api/config', { headers: { cookie: segunda.cookie } })).resolves.toBeTruthy()

    await $fetch('/api/auth/clave', {
      method: 'PATCH',
      headers: { cookie: primera.cookie },
      body: { claveActual: CLAVE, claveNueva: NUEVA, claveRepetida: NUEVA }
    })

    // Ninguna de las dos sobrevive: ni la que hizo el cambio ni la otra.
    await expect(
      $fetch('/api/config', { headers: { cookie: primera.cookie } })
    ).rejects.toMatchObject({ status: 401 })
    await expect(
      $fetch('/api/config', { headers: { cookie: segunda.cookie } })
    ).rejects.toMatchObject({ status: 401 })
  })

  it('la clave vieja deja de servir y la nueva sirve', async () => {
    expect((await entrar(CORREO, CLAVE)).ok).toBe(false)

    const nueva = await entrar(CORREO, NUEVA)
    expect(nueva.ok).toBe(true)
    await expect($fetch('/api/config', { headers: { cookie: nueva.cookie } })).resolves.toBeTruthy()
  })

  it('no deja poner la misma clave que ya tenía', async () => {
    const { cookie } = await entrar(CORREO, NUEVA)

    await expect(
      $fetch('/api/auth/clave', {
        method: 'PATCH',
        headers: { cookie },
        body: { claveActual: NUEVA, claveNueva: NUEVA, claveRepetida: NUEVA }
      })
    ).rejects.toMatchObject({ status: 400 })
  })
})
