<script setup lang="ts">
import { celularCrudo, celularLegible, formatoMoneda } from '~~/shared/formato'
import { codigoLegible } from '~~/shared/codigo'
import type { MetodoPago } from '~~/shared/pedido'
import { mensajeError } from '~/utils/errores'

/**
 * La pantalla de pago.
 *
 * ── El orden va al reves del plan original ──
 *
 * El plan decia: checkout → mostrar el Nequi → elegir metodo. Asi, quien paga
 * en efectivo ve un numero de Nequi que no va a usar justo cuando esta
 * decidiendo, y eso es ruido en el peor momento. Aqui primero se elige como se
 * paga y solo entonces aparece lo que hace falta para ese camino.
 *
 * El codigo del pedido esta en la URL, asi que salir a Nequi y volver —aunque
 * el navegador recargue la pestaña— cae de nuevo en esta misma pantalla con el
 * pedido intacto.
 */

const ruta = useRoute()
const codigo = computed(() => String(ruta.params.codigo).toUpperCase())

const { data: pedido, error: errorCarga, refresh } = await useFetch(
  () => `/api/publico/pedidos/${codigo.value}`
)

useHead({ title: () => `Pedido ${codigoLegible(codigo.value)}` })

const metodo = ref<MetodoPago | null>(pedido.value?.metodoPago ?? null)
const deudorNombre = ref(pedido.value?.deudorNombre ?? '')

/** Dos palabras: sin apellido la deuda no se puede cobrar. */
const nombreCompleto = computed(
  () => deudorNombre.value.trim().split(/\s+/).filter(Boolean).length >= 2
)

interface OpcionPago {
  valor: MetodoPago
  emoji: string
  etiqueta: string
}

const OPCIONES = computed<OpcionPago[]>(() => {
  const base: OpcionPago[] = [
    { valor: 'transferencia', emoji: '📱', etiqueta: 'Transferencia' },
    { valor: 'efectivo', emoji: '💵', etiqueta: 'Efectivo' }
  ]
  // Fiar se puede apagar desde Ajustes: en autoservicio la vendedora no está
  // para decidir en quién confía.
  if (pedido.value?.vendedora.permiteCredito) {
    base.push({ valor: 'credito', emoji: '🤝', etiqueta: 'Fiado' })
  }
  return base
})

const listoParaReportar = computed(() => {
  if (!metodo.value) return false
  return metodo.value === 'credito' ? nombreCompleto.value : true
})
const enviando = ref(false)
const error = ref('')
const copiado = ref<'numero' | 'monto' | null>(null)

/** El pedido ya se reporto: se muestra la pantalla de aviso, no la de elegir. */
const reportado = computed(() => pedido.value?.estado === 'reportada')
const cerrado = computed(
  () => pedido.value?.estado === 'verificada' || pedido.value?.estado === 'anulada'
)

async function copiar(texto: string, cual: 'numero' | 'monto') {
  try {
    await navigator.clipboard.writeText(texto)
    copiado.value = cual
    setTimeout(() => (copiado.value = null), 1800)
  } catch {
    // Sin permiso de portapapeles (http sin TLS, navegador viejo) el numero
    // sigue en pantalla y se puede seleccionar a mano. No hay nada que avisar.
  }
}

async function reportar() {
  if (!metodo.value || enviando.value) return
  enviando.value = true
  error.value = ''
  try {
    await $fetch(`/api/publico/pedidos/${codigo.value}/reportar`, {
      method: 'POST',
      body: {
        metodoPago: metodo.value,
        deudorNombre: metodo.value === 'credito' ? deudorNombre.value.trim() : null
      }
    })
    await refresh()
  } catch (e) {
    error.value = mensajeError(e, 'No se pudo registrar. Revisa tu conexión e intenta otra vez.')
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <div class="flex min-h-dvh flex-col pb-10">
    <template v-if="errorCarga">
      <div class="my-auto text-center">
        <p class="text-lg font-bold">No encontramos ese pedido</p>
        <p class="mt-2 text-sm text-ink-muted">
          Puede que el código esté mal escrito.
        </p>
        <UiBoton class="mt-6" @click="navigateTo('/')">Volver al menú</UiBoton>
      </div>
    </template>

    <template v-else-if="pedido">
      <header class="pt-10 pb-6 text-center">
        <p class="text-xs font-semibold tracking-wide text-ink-muted uppercase">Tu pedido</p>
        <!-- El codigo es lo que Mara busca en su bandeja para conciliar. Grande y
             en mono con las letras separadas: se dicta en voz alta y se compara
             contra una lista. -->
        <p class="codigo mt-1 text-3xl text-primary">{{ codigoLegible(pedido.codigo) }}</p>
      </header>

      <!-- Resumen. Es la "factura": lo que se lleva y lo que cuesta. -->
      <UiTarjeta sin-relleno class="mb-6">
        <ul class="divide-y divide-line/60">
          <li
            v-for="(l, i) in pedido.lineas"
            :key="i"
            class="flex items-baseline gap-3 px-5 py-3 text-sm"
          >
            <span class="tabular w-7 shrink-0 font-bold text-ink-muted">{{ l.cantidad }}×</span>
            <span class="min-w-0 flex-1 truncate">{{ l.nombre }}</span>
            <span class="tabular shrink-0 font-semibold">
              {{ formatoMoneda(l.cantidad * l.precioUnit) }}
            </span>
          </li>
        </ul>
        <div class="flex items-baseline justify-between border-t-2 border-line-strong/60 px-5 py-4">
          <span class="text-sm font-bold">Total</span>
          <span class="tabular text-2xl font-extrabold">{{ formatoMoneda(pedido.total) }}</span>
        </div>
      </UiTarjeta>

      <!-- ───────── Ya lo reporto: solo queda avisar ───────── -->
      <template v-if="reportado || cerrado">
        <UiTarjeta class="mb-4 text-center">
          <p class="text-4xl" aria-hidden="true">
            {{ cerrado ? '✅' : pedido.metodoPago === 'credito' ? '🤝' : '🎉' }}
          </p>
          <p class="mt-3 font-bold">
            <template v-if="cerrado">¡Listo, ya quedó confirmado!</template>
            <template v-else-if="pedido.metodoPago === 'credito'">Queda anotado</template>
            <template v-else>¡Listo!</template>
          </p>
          <p class="mt-1.5 text-sm text-ink-muted">
            <template v-if="cerrado">
              {{ pedido.vendedora.nombreVendedora }} ya revisó este pedido.
            </template>
            <template v-else-if="pedido.metodoPago === 'credito'">
              Avísale a {{ pedido.vendedora.nombreVendedora }} y no olvides pagarle.
            </template>
            <template v-else>
              Avísale a {{ pedido.vendedora.nombreVendedora }} para que lo confirme.
            </template>
          </p>

          <!--
            Un `<a href>` de verdad, no un boton con `window.open`.

            Los navegadores moviles bloquean como popup cualquier apertura que
            ocurra despues de un `await`. Como el pedido ya quedo registrado en
            el paso anterior, aqui no hay nada asincrono: es una navegacion
            nativa que ningun navegador puede frenar.
          -->
          <a
            v-if="!cerrado && pedido.enlaceWhatsapp"
            :href="pedido.enlaceWhatsapp"
            target="_blank"
            rel="noopener"
            class="pressable clay clay-boton mt-6 flex h-14 w-full items-center justify-center gap-2.5 rounded-(--radius-lg) bg-success text-base font-bold text-primary-fg"
          >
            <svg viewBox="0 0 24 24" class="size-5" fill="currentColor" aria-hidden="true">
              <path d="M17.5 14.4c-.3-.2-1.7-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.7 1-.9 1.2-.2.2-.3.2-.6.1-.3-.2-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.5-.5c.1-.2.2-.3.3-.5 0-.2 0-.4-.1-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5 4.5.7.3 1.2.5 1.7.6.7.2 1.3.2 1.8.1.6-.1 1.7-.7 1.9-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.4M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2" />
            </svg>
            Avisarle por WhatsApp
          </a>

          <!-- Mara todavia no puso su celular. En vez de un enlace roto, el texto
               para copiar y mandarlo por donde sea. -->
          <div v-else-if="!cerrado" class="mt-6 text-left">
            <p class="mb-2 text-xs font-semibold text-warning-subtle-fg">
              {{ pedido.vendedora.nombreVendedora }} aún no ha puesto su WhatsApp. Copia esto y mándaselo:
            </p>
            <pre class="clay-hundido overflow-x-auto rounded-(--radius) bg-sunken p-3 text-xs whitespace-pre-wrap">{{ pedido.mensaje }}</pre>
          </div>
        </UiTarjeta>

        <UiBoton variante="fantasma" class="w-full" @click="navigateTo('/')">
          Hacer otro pedido
        </UiBoton>
      </template>

      <!-- ───────── Paso 1: como vas a pagar ───────── -->
      <template v-else>
        <h2 class="mb-3 px-1 text-sm font-bold">¿Cómo vas a pagar?</h2>

        <!-- Seleccionado = hundido en la arcilla, no un borde de otro color.
             Es la gramática del material: lo que ya se eligió está apretado
             contra la mesa y lo que sigue disponible sigue en relieve. Se
             distingue de reojo, sin tener que comparar dos tonos pastel. -->
        <div class="mb-5 grid gap-3" :class="OPCIONES.length === 3 ? 'grid-cols-3' : 'grid-cols-2'">
          <button
            v-for="op in OPCIONES"
            :key="op.valor"
            type="button"
            class="pressable flex flex-col items-center gap-1.5 rounded-(--radius-lg) border-2 px-4 py-5"
            :class="
              metodo === op.valor
                ? 'clay-hundido border-primary bg-primary-subtle text-primary-subtle-fg'
                : 'clay clay-boton border-line/60 bg-surface'
            "
            :aria-pressed="metodo === op.valor"
            @click="metodo = op.valor"
          >
            <span class="text-2xl" aria-hidden="true">{{ op.emoji }}</span>
            <span class="text-sm font-bold">{{ op.etiqueta }}</span>
          </button>
        </div>

        <!-- ───────── Paso 2: lo que hace falta para ese camino ───────── -->
        <Transition
          enter-active-class="transition duration-200 ease-out"
          enter-from-class="opacity-0 -translate-y-1"
        >
          <UiTarjeta v-if="metodo === 'transferencia'" class="mb-5">
            <p class="text-xs font-semibold tracking-wide text-ink-muted uppercase">
              Transfiere a este número
            </p>

            <template v-if="pedido.vendedora.celularNequi">
              <p class="tabular mt-2 text-2xl font-extrabold">
                {{ celularLegible(pedido.vendedora.celularNequi) }}
              </p>
              <p class="mt-0.5 text-xs text-ink-muted">
                Nequi · a nombre de {{ pedido.vendedora.nombreVendedora }}
              </p>

              <!-- Se copian las dos cosas. El monto tambien, porque teclear
                   "9000" mirando otra pantalla es donde la gente se equivoca. -->
              <div class="mt-4 grid grid-cols-2 gap-2">
                <UiBoton
                  variante="secundario"
                  @click="copiar(celularCrudo(pedido.vendedora.celularNequi), 'numero')"
                >
                  {{ copiado === 'numero' ? '¡Copiado!' : 'Copiar número' }}
                </UiBoton>
                <UiBoton variante="secundario" @click="copiar(String(pedido.total), 'monto')">
                  {{ copiado === 'monto' ? '¡Copiado!' : 'Copiar monto' }}
                </UiBoton>
              </div>
            </template>

            <p v-else class="mt-2 text-sm text-warning-subtle-fg">
              {{ pedido.vendedora.nombreVendedora }} todavía no configuró su número. Págale en
              efectivo o escríbele.
            </p>
          </UiTarjeta>

          <!-- Fiado: el nombre completo es lo único que hace la deuda cobrable,
               y este es el único momento en que se puede pedir. Después la deuda
               ya está y la persona no. -->
          <UiTarjeta v-else-if="metodo === 'credito'" class="mb-5">
            <p class="text-xs font-semibold tracking-wide text-ink-muted uppercase">
              Te lo llevas fiado
            </p>
            <p class="mt-2 text-sm">
              {{ pedido.vendedora.nombreVendedora }} va a anotar que le debes
              <span class="tabular font-bold">{{ formatoMoneda(pedido.total) }}</span
              >.
            </p>

            <div class="mt-4 grid gap-1.5">
              <label for="deudor" class="text-xs font-semibold text-ink-muted">
                Tu nombre y apellido
              </label>
              <UiEntrada
                id="deudor"
                v-model="deudorNombre"
                placeholder="Juan Pérez"
                autocomplete="name"
                :invalido="deudorNombre.trim().length > 0 && !nombreCompleto"
              />
              <p
                v-if="deudorNombre.trim().length > 0 && !nombreCompleto"
                class="text-2xs text-danger"
              >
                Pon nombre y apellido, para que sepa quién eres.
              </p>
              <p v-else class="text-2xs text-ink-subtle">
                Sin apellido no puede saber quién le debe.
              </p>
            </div>
          </UiTarjeta>

          <UiTarjeta v-else-if="metodo === 'efectivo'" class="mb-5">
            <p class="text-xs font-semibold tracking-wide text-ink-muted uppercase">
              Deja la plata
            </p>
            <p class="mt-2 text-sm">
              {{ pedido.vendedora.instruccionEfectivo || 'Déjale la plata a la vendedora.' }}
            </p>
            <p class="tabular mt-3 text-lg font-extrabold">
              Son {{ formatoMoneda(pedido.total) }}
            </p>
          </UiTarjeta>
        </Transition>

        <p
          v-if="error"
          class="clay mb-3 rounded-(--radius) bg-danger-subtle px-4 py-3 text-xs font-semibold text-danger-subtle-fg"
          role="alert"
        >
          {{ error }}
        </p>

        <UiBoton
          tamano="lg"
          class="w-full"
          :disabled="!listoParaReportar"
          :cargando="enviando"
          @click="reportar"
        >
          {{ metodo === 'credito' ? 'Anotar el fiado' : 'Ya pagué' }}
        </UiBoton>

        <p class="mt-3 px-2 text-center text-xs text-ink-subtle">
          Guarda tu código {{ codigoLegible(pedido.codigo) }} por si hay que revisar algo.
        </p>
      </template>
    </template>
  </div>
</template>
