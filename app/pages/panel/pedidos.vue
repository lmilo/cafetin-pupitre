<script setup lang="ts">
import { formatoFechaHora, formatoMoneda } from '~~/shared/formato'
import { codigoLegible, normalizarCodigo } from '~~/shared/codigo'
import {
  ETIQUETA_METODO,
  ETIQUETA_ORIGEN,
  esDeuda,
  etiquetaEstado,
  type EstadoPedido
} from '~~/shared/pedido'
import { PRESETS, useRangoFechas } from '~/composables/useRangoFechas'
import { mensajeError } from '~/utils/errores'

definePageMeta({ layout: 'panel', middleware: 'auth' })
useHead({ title: 'Pedidos' })

const rango = useRangoFechas('7d')
const estado = ref<EstadoPedido | ''>('')
const busqueda = ref('')

const codigo = computed(() => {
  const c = normalizarCodigo(busqueda.value)
  return c.length === 4 ? c : ''
})

/**
 * Buscar por codigo ignora el rango de fechas.
 *
 * Mara teclea un codigo cuando le acaba de llegar un WhatsApp y quiere ese
 * pedido, no "ese pedido si cae dentro de los ultimos siete dias". Mantener el
 * filtro de fechas encima haria que la busqueda no encontrara nada sin decir
 * por que.
 */
const consulta = computed(() =>
  codigo.value
    ? { codigo: codigo.value, limite: 50 }
    : {
        desde: rango.desde.value,
        hasta: rango.hasta.value,
        ...(estado.value && { estado: estado.value }),
        limite: 100
      }
)

const { data, refresh, status } = await useFetch('/api/pedidos', { query: consulta })

const error = ref('')
const trabajando = ref<number | null>(null)
const recienCambiado = ref<number | null>(null)

async function accionar(id: number, accion: 'verificar' | 'anular') {
  if (trabajando.value) return
  if (accion === 'anular' && !confirm('¿Anular este pedido? No cuenta como venta.')) return
  trabajando.value = id
  error.value = ''
  try {
    await $fetch(`/api/pedidos/${id}`, { method: 'PATCH', body: { accion } })
    await refresh()
    // El destello señala la fila una vez donde el ojo ya está mirando, en vez de
    // sacar un aviso a otra esquina de la pantalla.
    recienCambiado.value = id
    setTimeout(() => (recienCambiado.value = null), 1200)
  } catch (e) {
    error.value = mensajeError(e)
  } finally {
    trabajando.value = null
  }
}

const FILTROS_ESTADO: { valor: EstadoPedido | ''; etiqueta: string }[] = [
  { valor: '', etiqueta: 'Todos' },
  { valor: 'reportada', etiqueta: 'Por verificar / cobrar' },
  { valor: 'verificada', etiqueta: 'Verificadas' },
  { valor: 'pendiente', etiqueta: 'Sin reportar' },
  { valor: 'anulada', etiqueta: 'Anuladas' }
]
</script>

<template>
  <div>
    <h1 class="mb-5 text-xl">Pedidos</h1>

    <!-- ───────── Filtros ───────── -->
    <UiTarjeta class="mb-5">
      <div class="grid gap-4">
        <div class="grid gap-1.5">
          <label for="buscar" class="text-xs font-semibold text-ink-muted">
            Buscar por código
          </label>
          <UiEntrada
            id="buscar"
            v-model="busqueda"
            placeholder="K7F2"
            class="codigo uppercase"
            autocomplete="off"
          />
          <p v-if="busqueda && !codigo" class="text-2xs text-ink-subtle">
            Un código son 4 caracteres.
          </p>
          <p v-else-if="codigo" class="text-2xs text-ink-subtle">
            Buscando {{ codigoLegible(codigo) }} en todo el historial.
          </p>
        </div>

        <div v-if="!codigo" class="grid gap-4">
          <div class="flex flex-wrap gap-1.5">
            <UiBoton
              v-for="p in PRESETS"
              :key="p.valor"
              tamano="sm"
              :variante="rango.preset.value === p.valor ? 'primario' : 'secundario'"
              @click="rango.aplicar(p.valor)"
            >
              {{ p.etiqueta }}
            </UiBoton>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <UiEntrada v-model="rango.desde.value" type="date" @change="rango.marcarLibre()" />
            <UiEntrada v-model="rango.hasta.value" type="date" @change="rango.marcarLibre()" />
          </div>

          <div class="flex flex-wrap gap-1.5">
            <UiBoton
              v-for="f in FILTROS_ESTADO"
              :key="f.valor"
              tamano="sm"
              :variante="estado === f.valor ? 'primario' : 'secundario'"
              @click="estado = f.valor"
            >
              {{ f.etiqueta }}
            </UiBoton>
          </div>
        </div>
      </div>
    </UiTarjeta>

    <p
      v-if="error"
      class="clay mb-4 rounded-(--radius) bg-danger-subtle px-4 py-3 text-xs font-semibold text-danger-subtle-fg"
      role="alert"
    >
      {{ error }}
    </p>

    <p class="mb-3 px-1 text-xs text-ink-muted" aria-live="polite">
      {{ data?.total ?? 0 }} {{ (data?.total ?? 0) === 1 ? 'pedido' : 'pedidos' }}
    </p>

    <!-- ───────── Lista ───────── -->
    <p
      v-if="status === 'success' && !data?.pedidos.length"
      class="clay rounded-(--radius-lg) border border-line/60 bg-surface p-10 text-center text-sm text-ink-muted"
    >
      Nada por aquí con esos filtros.
    </p>

    <ul v-else class="grid gap-3">
      <li
        v-for="p in data?.pedidos ?? []"
        :key="p.id"
        class="clay rounded-(--radius-lg) border border-line/60 bg-surface"
        :class="recienCambiado === p.id && 'destello'"
      >
        <div class="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pt-4">
          <span class="codigo text-sm text-primary">{{ codigoLegible(p.codigo) }}</span>
          <UiInsignia :estado="p.estado" :metodo-pago="p.metodoPago" />
          <span class="tabular ml-auto text-lg font-extrabold">{{ formatoMoneda(p.total) }}</span>
        </div>

        <!-- El nombre de quien debe va arriba y con peso: en la bandeja de
             cobros es el dato que se busca, no un metadato. -->
        <p v-if="p.deudorNombre" class="px-4 pt-1.5 text-sm font-bold">
          {{ p.deudorNombre }}
        </p>

        <div class="flex flex-wrap gap-x-3 gap-y-1 px-4 pt-1.5 text-2xs text-ink-subtle">
          <span>{{ formatoFechaHora(p.creadoEn) }}</span>
          <span>·</span>
          <span>{{ ETIQUETA_ORIGEN[p.origen] }}</span>
          <template v-if="p.metodoPago">
            <span>·</span>
            <span>{{ ETIQUETA_METODO[p.metodoPago] }}</span>
          </template>
        </div>

        <ul class="mt-3 divide-y divide-line/50 border-t border-line/50">
          <li
            v-for="l in p.lineas"
            :key="l.id"
            class="flex items-baseline gap-3 px-4 py-2 text-xs"
          >
            <span class="tabular w-6 shrink-0 font-bold text-ink-muted">{{ l.cantidad }}×</span>
            <span class="min-w-0 flex-1 truncate">{{ l.nombre }}</span>
            <span class="tabular shrink-0 text-ink-muted">
              {{ formatoMoneda(l.cantidad * l.precioUnit) }}
            </span>
          </li>
        </ul>

        <p v-if="p.nota" class="border-t border-line/50 px-4 py-2 text-xs text-ink-muted">
          {{ p.nota }}
        </p>

        <!-- Solo salen las acciones que la maquina de estados permite. Un boton
             que siempre falla es peor que no tener boton. -->
        <div
          v-if="p.estado === 'reportada' || p.estado === 'pendiente' || p.estado === 'verificada'"
          class="flex gap-2 border-t border-line/60 px-4 py-3"
        >
          <UiBoton
            v-if="p.estado === 'reportada'"
            variante="exito"
            tamano="sm"
            class="flex-1"
            :cargando="trabajando === p.id"
            @click="accionar(p.id, 'verificar')"
          >
            {{ esDeuda(p.metodoPago) ? 'Ya me pagó' : 'Me llegó' }}
          </UiBoton>
          <UiBoton
            variante="peligro"
            tamano="sm"
            :class="p.estado === 'reportada' ? '' : 'flex-1'"
            :cargando="trabajando === p.id"
            @click="accionar(p.id, 'anular')"
          >
            Anular
          </UiBoton>
        </div>
      </li>
    </ul>
  </div>
</template>
