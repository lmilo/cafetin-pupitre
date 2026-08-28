<script setup lang="ts">
import { formatoMoneda } from '~~/shared/formato'
import { codigoLegible } from '~~/shared/codigo'
import { ETIQUETA_METODO, METODOS_PAGO, calcularTotal, type MetodoPago } from '~~/shared/pedido'
import { mensajeError } from '~/utils/errores'

definePageMeta({ layout: 'panel', middleware: 'auth' })
useHead({ title: 'Nueva venta' })

/**
 * La venta que Mara hace en persona.
 *
 * Nace `verificada` porque la plata ya esta en su mano: no hay nada que
 * conciliar despues. Es tambien lo que permite separar en las estadisticas
 * cuanto se vende solo de cuanto vende ella estando presente — el numero del
 * que depende si le sale a cuenta saltarse una clase.
 *
 * Este carrito NO es el del cliente: es local a la pantalla y se vacia al
 * guardar. Compartir el de `useCarrito` mezclaria lo que Mara esta cobrando con
 * lo que ella misma pudiera tener a medias como compradora.
 */
interface ProductoMenu {
  id: number
  nombre: string
  emoji: string | null
  precio: number
}

const { data: menu } = await useFetch('/api/publico/menu')

const cantidades = ref<Record<number, number>>({})

const lineas = computed(() =>
  (menu.value?.productos ?? [])
    .filter((p) => (cantidades.value[p.id] ?? 0) > 0)
    .map((p) => ({ ...p, cantidad: cantidades.value[p.id]!, precioUnit: p.precio }))
)

const total = computed(() => calcularTotal(lineas.value))

function sumar(p: ProductoMenu, n: number) {
  const actual = cantidades.value[p.id] ?? 0
  const nuevo = Math.min(Math.max(actual + n, 0), 50)
  if (nuevo === 0) delete cantidades.value[p.id]
  else cantidades.value[p.id] = nuevo
}

const metodo = ref<MetodoPago>('efectivo')
const deudorNombre = ref('')

/** Dos palabras: una deuda sin apellido no se puede cobrar. */
const nombreCompleto = computed(
  () => deudorNombre.value.trim().split(/\s+/).filter(Boolean).length >= 2
)

const puedeGuardar = computed(() => {
  if (!lineas.value.length) return false
  return metodo.value === 'credito' ? nombreCompleto.value : true
})
const guardando = ref(false)
const error = ref('')
const listo = ref<{ codigo: string; total: number; fiado: boolean } | null>(null)

async function guardar() {
  if (!puedeGuardar.value || guardando.value) return
  guardando.value = true
  error.value = ''
  try {
    const pedido = await $fetch('/api/pedidos/mostrador', {
      method: 'POST',
      body: {
        lineas: lineas.value.map((l) => ({ productoId: l.id, cantidad: l.cantidad })),
        metodoPago: metodo.value,
        deudorNombre: metodo.value === 'credito' ? deudorNombre.value.trim() : null
      }
    })
    listo.value = { codigo: pedido.codigo, total: pedido.total, fiado: metodo.value === 'credito' }
    cantidades.value = {}
    deudorNombre.value = ''
  } catch (e) {
    error.value = mensajeError(e)
  } finally {
    guardando.value = false
  }
}
</script>

<template>
  <div class="pb-44">
    <h1 class="mb-1 text-xl">Nueva venta</h1>
    <p class="mb-5 text-sm text-ink-muted">
      Para lo que vendes en persona. Queda verificada de una vez.
    </p>

    <!-- Confirmacion. Se queda hasta que Mara la cierre: si desapareciera sola,
         no alcanzaria a leer el codigo cuando lo necesita. -->
    <UiTarjeta v-if="listo" class="mb-5 text-center">
      <p class="text-3xl" aria-hidden="true">{{ listo.fiado ? '🤝' : '✅' }}</p>
      <p class="mt-2 font-bold">{{ listo.fiado ? 'Fiado anotado' : 'Venta registrada' }}</p>
      <p class="codigo mt-1 text-lg text-primary">{{ codigoLegible(listo.codigo) }}</p>
      <p class="tabular mt-1 text-sm text-ink-muted">{{ formatoMoneda(listo.total) }}</p>
      <UiBoton variante="fantasma" tamano="sm" class="mt-4" @click="listo = null">
        Registrar otra
      </UiBoton>
    </UiTarjeta>

    <ul class="clay divide-y divide-line/60 overflow-hidden rounded-(--radius-lg) border border-line/60 bg-surface">
      <li
        v-for="p in menu?.productos ?? []"
        :key="p.id"
        class="flex items-center gap-3 px-4 py-3"
        :class="(cantidades[p.id] ?? 0) > 0 && 'bg-primary-subtle/35'"
      >
        <span class="grid size-10 shrink-0 place-items-center rounded-(--radius) bg-sunken text-lg" aria-hidden="true">
          {{ p.emoji || '🛒' }}
        </span>
        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-semibold">{{ p.nombre }}</p>
          <p class="tabular text-xs text-ink-muted">{{ formatoMoneda(p.precio) }}</p>
        </div>
        <div class="flex shrink-0 items-center gap-1">
          <button
            v-if="(cantidades[p.id] ?? 0) > 0"
            type="button"
            class="pressable clay clay-boton grid size-10 place-items-center rounded-(--radius) border border-line/60 bg-surface text-lg font-bold"
            :aria-label="`Quitar un ${p.nombre}`"
            @click="sumar(p, -1)"
          >
            −
          </button>
          <span v-if="(cantidades[p.id] ?? 0) > 0" class="tabular w-7 text-center text-sm font-bold">
            {{ cantidades[p.id] }}
          </span>
          <button
            type="button"
            class="pressable clay clay-boton grid size-10 place-items-center rounded-(--radius) border border-transparent bg-primary text-lg font-bold text-primary-fg"
            :aria-label="`Agregar un ${p.nombre}`"
            @click="sumar(p, 1)"
          >
            +
          </button>
        </div>
      </li>
    </ul>

    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="translate-y-full opacity-0"
      leave-active-class="transition duration-150 ease-in"
      leave-to-class="translate-y-full opacity-0"
    >
      <div
        v-if="lineas.length"
        class="fixed inset-x-0 bottom-0 z-(--z-sticky) px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        <div class="mx-auto w-full max-w-(--container-panel)">
          <p
            v-if="error"
            class="clay mb-2 rounded-(--radius) bg-danger-subtle px-4 py-2.5 text-xs font-semibold text-danger-subtle-fg"
            role="alert"
          >
            {{ error }}
          </p>

          <div class="clay-alto rounded-(--radius-clay) border border-line/60 bg-surface p-3">
            <div class="mb-3 flex items-center justify-between gap-3 px-2 pt-1">
              <div class="flex gap-1.5">
                <UiBoton
                  v-for="op in (['efectivo', 'transferencia'] as const)"
                  :key="op"
                  tamano="sm"
                  :variante="metodo === op ? 'primario' : 'secundario'"
                  @click="metodo = op"
                >
                  {{ op === 'efectivo' ? 'Efectivo' : 'Transferencia' }}
                </UiBoton>
              </div>
              <span class="tabular text-xl font-extrabold">{{ formatoMoneda(total) }}</span>
            </div>
            <!-- Fiar en mostrador siempre se puede: aquí ella decide mirando a
                 quien tiene enfrente. Lo que no puede es fiar sin nombre. -->
            <div v-if="metodo === 'credito'" class="mb-3 grid gap-1.5 px-2">
              <UiEntrada
                v-model="deudorNombre"
                placeholder="Nombre y apellido de quien fía"
                autocomplete="off"
                :invalido="deudorNombre.trim().length > 0 && !nombreCompleto"
              />
              <p class="text-2xs" :class="nombreCompleto ? 'text-ink-subtle' : 'text-warning-subtle-fg'">
                Queda como deuda por cobrar, no como plata recibida.
              </p>
            </div>

            <div class="flex gap-2">
              <UiBoton variante="fantasma" tamano="lg" class="px-4" @click="cantidades = {}">
                Limpiar
              </UiBoton>
              <UiBoton
                tamano="lg"
                class="flex-1"
                :disabled="!puedeGuardar"
                :cargando="guardando"
                @click="guardar"
              >
                {{ metodo === 'credito' ? 'Anotar el fiado' : 'Registrar venta' }}
              </UiBoton>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>
