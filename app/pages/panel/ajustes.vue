<script setup lang="ts">
import { celularLegible } from '~~/shared/formato'
import { MARCADORES, PLANTILLA_POR_DEFECTO } from '~~/shared/mensaje'
import { mensajeError } from '~/utils/errores'

definePageMeta({ layout: 'panel', middleware: 'auth' })
useHead({ title: 'Ajustes' })

const { data: config, refresh } = await useFetch('/api/config')

const formulario = reactive({
  nombreVendedora: config.value?.nombreVendedora ?? '',
  celularNequi: config.value?.celularNequi ?? '',
  instruccionEfectivo: config.value?.instruccionEfectivo ?? '',
  mensajePlantilla: config.value?.mensajePlantilla ?? '',
  permiteCredito: config.value?.permiteCredito ?? true
})

const guardando = ref(false)
const error = ref('')
const guardado = ref(false)

async function guardar() {
  if (guardando.value) return
  guardando.value = true
  error.value = ''
  guardado.value = false
  try {
    await $fetch('/api/config', { method: 'PATCH', body: { ...formulario } })
    await refresh()
    guardado.value = true
    setTimeout(() => (guardado.value = false), 2500)
  } catch (e) {
    error.value = mensajeError(e)
  } finally {
    guardando.value = false
  }
}

/* ─────────────────────────── Contraseña ─────────────────────────── */

const clave = reactive({ claveActual: '', claveNueva: '', claveRepetida: '' })
const cambiandoClave = ref(false)
const errorClave = ref('')

async function cambiarClave() {
  if (cambiandoClave.value) return
  cambiandoClave.value = true
  errorClave.value = ''
  try {
    await $fetch('/api/auth/clave', { method: 'PATCH', body: { ...clave } })
    // El servidor cierra la sesión al cambiar la clave: todas las sesiones
    // abiertas mueren, incluida esta. Volver a entrar es la confirmación.
    await navigateTo('/entrar?clave=cambiada')
  } catch (e) {
    errorClave.value = mensajeError(e)
  } finally {
    cambiandoClave.value = false
  }
}

/**
 * El QR se pide una sola vez y se inyecta como SVG en la hoja imprimible.
 *
 * `responseType: 'text'` es obligatorio. ofetch mira el `content-type` para
 * decidir como leer la respuesta y, al no reconocer `image/svg+xml` como texto
 * ni como JSON, la lee como `Blob`. Un Blob no se puede serializar en el payload
 * de SSR y la pagina revienta con "Cannot stringify arbitrary non-POJOs".
 */
const { data: qr } = await useFetch('/api/qr', { responseType: 'text' })

function imprimir() {
  window.print()
}
</script>

<template>
  <div>
    <h1 class="mb-5 text-xl no-imprimir">Ajustes</h1>

    <div class="grid gap-5 lg:grid-cols-2">
      <!-- ───────── Datos ───────── -->
      <div class="no-imprimir grid gap-5">
        <UiTarjeta titulo="Tus datos">
          <form class="grid gap-4" @submit.prevent="guardar">
            <div class="grid gap-1.5">
              <label for="nombre" class="text-xs font-semibold text-ink-muted">Tu nombre</label>
              <UiEntrada id="nombre" v-model="formulario.nombreVendedora" />
              <p class="text-2xs text-ink-subtle">
                Es el nombre que aparece en el menú y en el saludo del WhatsApp.
              </p>
            </div>

            <div class="grid gap-1.5">
              <label for="nequi" class="text-xs font-semibold text-ink-muted">Celular de Nequi</label>
              <UiEntrada id="nequi" v-model="formulario.celularNequi" inputmode="tel" placeholder="300 123 4567" />
              <p class="text-2xs text-ink-subtle">
                <template v-if="config?.celularNequi">
                  Ahora mismo: {{ celularLegible(config.celularNequi) }}. Es también el número al
                  que llegan los WhatsApp de los clientes.
                </template>
                <template v-else>
                  Sin esto, los clientes no pueden transferirte ni avisarte por WhatsApp.
                </template>
              </p>
            </div>

            <div class="grid gap-1.5">
              <label for="efectivo" class="text-xs font-semibold text-ink-muted">
                Dónde dejar la plata
              </label>
              <UiEntrada
                id="efectivo"
                v-model="formulario.instruccionEfectivo"
                placeholder="Deja la plata en la cajita de las monedas."
              />
              <p class="text-2xs text-ink-subtle">
                Lo que ve quien paga en efectivo mientras estás en clase.
              </p>
            </div>

            <!-- Fiar es un juicio sobre una persona, y en autoservicio ella no
                 está para hacerlo. El interruptor existe para el día en que
                 alguien abuse. -->
            <label class="flex cursor-pointer items-start gap-3">
              <input
                v-model="formulario.permiteCredito"
                type="checkbox"
                class="clay-hundido mt-0.5 size-5 shrink-0 rounded-(--radius-sm) accent-primary"
              >
              <span>
                <span class="text-xs font-semibold">Dejar fiar desde el QR</span>
                <span class="mt-0.5 block text-2xs text-ink-subtle">
                  Cuando está apagado, solo puedes fiar tú desde Vender. Con el QR abierto,
                  cualquiera puede llevarse algo fiado escribiendo un nombre.
                </span>
              </span>
            </label>

            <div class="grid gap-1.5">
              <label for="plantilla" class="text-xs font-semibold text-ink-muted">
                Mensaje de WhatsApp
              </label>
              <textarea
                id="plantilla"
                v-model="formulario.mensajePlantilla"
                rows="6"
                :placeholder="PLANTILLA_POR_DEFECTO"
                class="clay-hundido w-full rounded-(--radius) border border-line bg-sunken px-3.5 py-3 text-sm text-ink placeholder:text-ink-placeholder focus:border-primary focus:outline-none focus:ring-3 focus:ring-primary/20"
              />
              <p class="text-2xs text-ink-subtle">Déjalo vacío para usar el de siempre. Puedes usar:</p>
              <ul class="grid gap-0.5">
                <li v-for="m in MARCADORES" :key="m.clave" class="text-2xs text-ink-subtle">
                  <code class="rounded bg-sunken px-1 py-0.5 font-mono">{{ m.clave }}</code>
                  — {{ m.descripcion }}
                </li>
              </ul>
            </div>

            <p
              v-if="error"
              class="rounded-(--radius) bg-danger-subtle px-3.5 py-2.5 text-xs font-semibold text-danger-subtle-fg"
              role="alert"
            >
              {{ error }}
            </p>

            <div class="flex items-center gap-3">
              <UiBoton type="submit" :cargando="guardando">Guardar</UiBoton>
              <span v-if="guardado" class="text-xs font-semibold text-success" role="status">
                Guardado ✓
              </span>
            </div>
          </form>
        </UiTarjeta>

        <UiTarjeta titulo="Contraseña">
          <form class="grid gap-4" @submit.prevent="cambiarClave">
            <div class="grid gap-1.5">
              <label for="clave-actual" class="text-xs font-semibold text-ink-muted">
                Contraseña actual
              </label>
              <UiEntrada
                id="clave-actual"
                v-model="clave.claveActual"
                type="password"
                autocomplete="current-password"
              />
            </div>

            <div class="grid gap-1.5">
              <label for="clave-nueva" class="text-xs font-semibold text-ink-muted">
                Contraseña nueva
              </label>
              <UiEntrada
                id="clave-nueva"
                v-model="clave.claveNueva"
                type="password"
                autocomplete="new-password"
              />
              <p class="text-2xs text-ink-subtle">
                Mínimo 8 caracteres. Larga se recuerda mejor y es más difícil de adivinar que una
                corta con símbolos.
              </p>
            </div>

            <div class="grid gap-1.5">
              <label for="clave-repetida" class="text-xs font-semibold text-ink-muted">
                Repite la nueva
              </label>
              <UiEntrada
                id="clave-repetida"
                v-model="clave.claveRepetida"
                type="password"
                autocomplete="new-password"
              />
            </div>

            <p
              v-if="errorClave"
              class="rounded-(--radius) bg-danger-subtle px-3.5 py-2.5 text-xs font-semibold text-danger-subtle-fg"
              role="alert"
            >
              {{ errorClave }}
            </p>

            <p class="text-2xs text-ink-subtle">
              Al cambiarla se cierran todas las sesiones, también la de este dispositivo. Vas a
              tener que entrar otra vez.
            </p>

            <UiBoton type="submit" :cargando="cambiandoClave">Cambiar contraseña</UiBoton>
          </form>
        </UiTarjeta>
      </div>

      <!-- ───────── El QR ───────── -->
      <div>
        <UiTarjeta class="no-imprimir mb-4">
          <p class="text-sm font-bold">El código QR</p>
          <p class="mt-1.5 text-xs text-ink-muted">
            Imprímelo y pégalo donde están las cajitas. Es la puerta de entrada de todo: sin él,
            nadie llega al menú.
          </p>
          <UiBoton class="mt-4" @click="imprimir">Imprimir la hoja</UiBoton>
        </UiTarjeta>

        <!--
          La hoja imprimible.

          En pantalla se ve como una ficha de arcilla más; al imprimir, la regla
          `@media print` de `main.css` se lleva las sombras y el fondo, porque la
          arcilla no existe en papel. Lo que queda es lo único que importa a dos
          metros de distancia: el QR grande, qué hacer, y de quién es.
        -->
        <div class="clay rounded-(--radius-lg) border border-line/60 bg-surface p-8 text-center">
          <p class="font-display text-2xl font-extrabold">Cafetín Pupitre</p>
          <p class="mt-0.5 text-sm text-ink-muted">
            La tiendita de {{ config?.nombreVendedora }}
          </p>
          <p class="mt-4 text-sm font-bold">Escanea, pide y paga</p>

          <!-- eslint-disable-next-line vue/no-v-html -- SVG generado por `qrcode`
               en el servidor a partir de una URL de configuración, no de datos
               de usuario. -->
          <div class="mx-auto mt-6 w-full max-w-64 [&>svg]:h-auto [&>svg]:w-full" v-html="qr" />

          <ol class="mx-auto mt-6 grid max-w-64 gap-2 text-left text-sm">
            <li class="flex gap-2.5">
              <span class="font-extrabold text-primary">1.</span>
              <span>Escanea el código con la cámara.</span>
            </li>
            <li class="flex gap-2.5">
              <span class="font-extrabold text-primary">2.</span>
              <span>Marca lo que te llevas.</span>
            </li>
            <li class="flex gap-2.5">
              <span class="font-extrabold text-primary">3.</span>
              <span>Paga y avísame por WhatsApp.</span>
            </li>
          </ol>

          <p class="mt-6 text-xs text-ink-subtle">¡Gracias por la honestidad! 💜</p>
        </div>
      </div>
    </div>
  </div>
</template>
