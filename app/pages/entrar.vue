<script setup lang="ts">
import { mensajeError } from '~/utils/errores'

const { fetch: recargarSesion, loggedIn } = useUserSession()
const ruta = useRoute()

useHead({ title: 'Entrar' })

const email = ref('')
const clave = ref('')
const enviando = ref(false)
const error = ref('')

// Ya con sesion, esta pantalla no tiene nada que ofrecer.
watchEffect(() => {
  if (loggedIn.value) navigateTo(destino())
})

function destino() {
  const r = ruta.query.redirigir
  // Solo rutas internas: un `redirigir=https://otro-sitio` convertiria el login
  // en un trampolin para llevar a alguien a otra parte con cara de que viene de
  // aqui. `//` tambien es externo aunque no lleve esquema.
  return typeof r === 'string' && r.startsWith('/') && !r.startsWith('//') ? r : '/panel'
}

async function entrar() {
  if (enviando.value) return
  enviando.value = true
  error.value = ''
  try {
    await $fetch('/api/auth/login', {
      method: 'POST',
      body: { email: email.value, clave: clave.value }
    })
    await recargarSesion()
    await navigateTo(destino())
  } catch (e) {
    error.value = mensajeError(e, 'No se pudo entrar. Intenta de nuevo.')
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <div class="relative isolate mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-4">
    <div class="mb-7 text-center">
      <p class="text-4xl" aria-hidden="true">🍫</p>
      <h1 class="mt-3 text-xl">Cafetín Pupitre</h1>
      <p class="mt-1 text-sm text-ink-muted">Entra para ver tus ventas.</p>
    </div>

    <!-- Viene de cambiar la contraseña: el servidor cerró la sesión a propósito,
         así que hay que decir por qué está aquí otra vez o parece un fallo. -->
    <p
      v-if="ruta.query.clave === 'cambiada'"
      class="clay mb-4 rounded-(--radius) bg-success-subtle px-4 py-3 text-center text-xs font-semibold text-success-subtle-fg"
      role="status"
    >
      Contraseña cambiada. Entra con la nueva.
    </p>

    <UiTarjeta>
      <form class="grid gap-4" @submit.prevent="entrar">
        <div class="grid gap-1.5">
          <label for="email" class="text-xs font-semibold text-ink-muted">Correo</label>
          <UiEntrada
            id="email"
            v-model="email"
            type="email"
            inputmode="email"
            autocomplete="username"
            placeholder="mara@ejemplo.com"
          />
        </div>

        <div class="grid gap-1.5">
          <label for="clave" class="text-xs font-semibold text-ink-muted">Contraseña</label>
          <UiEntrada id="clave" v-model="clave" type="password" autocomplete="current-password" />
        </div>

        <p
          v-if="error"
          class="rounded-(--radius) bg-danger-subtle px-3.5 py-2.5 text-xs font-semibold text-danger-subtle-fg"
          role="alert"
        >
          {{ error }}
        </p>

        <UiBoton type="submit" tamano="lg" :cargando="enviando">Entrar</UiBoton>
      </form>
    </UiTarjeta>

    <NuxtLink to="/" class="mt-6 text-center text-xs font-semibold text-ink-subtle hover:text-ink">
      Ver el menú
    </NuxtLink>
  </div>
</template>
