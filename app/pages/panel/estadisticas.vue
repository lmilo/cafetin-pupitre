<script setup lang="ts">
import { formatoMoneda } from '~~/shared/formato'
import { ETIQUETA_METODO, ETIQUETA_ORIGEN } from '~~/shared/pedido'
import { PRESETS, useRangoFechas } from '~/composables/useRangoFechas'
import type { Barra } from '~/components/PanelBarras.vue'

definePageMeta({ layout: 'panel', middleware: 'auth' })
useHead({ title: 'Números' })

const rango = useRangoFechas('30d')

const { data: stats } = await useFetch('/api/estadisticas', {
  query: computed(() => ({ desde: rango.desde.value, hasta: rango.hasta.value }))
})

const porcentaje = new Intl.NumberFormat('es-CO', { style: 'percent', maximumFractionDigits: 0 })

/**
 * Las 24 horas siempre, no solo las que tuvieron ventas.
 *
 * El valor de esta grafica esta en los huecos: saber que entre las 10 y las 11
 * no se vende nada es tan util como saber que a las 3 se dispara. Si solo se
 * pintaran las horas con datos, tres barras seguidas parecerian tres horas
 * seguidas sin serlo.
 */
const barrasHora = computed<Barra[]>(() => {
  const mapa = new Map((stats.value?.porHora ?? []).map((h) => [h.hora, h]))
  return Array.from({ length: 24 }, (_, h) => ({
    etiqueta: h % 3 === 0 ? String(h) : '',
    etiquetaLarga: etiquetaHora(h),
    valor: mapa.get(h)?.ingresos ?? 0,
    ventas: mapa.get(h)?.ventas ?? 0
  }))
})

function etiquetaHora(h: number) {
  if (h === 0) return '12 a.m.'
  if (h === 12) return '12 m.'
  return h < 12 ? `${h} a.m.` : `${h - 12} p.m.`
}

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

const barrasDiaSemana = computed<Barra[]>(() => {
  const mapa = new Map((stats.value?.porDiaSemana ?? []).map((d) => [d.diaSemana, d]))
  // Se arranca en lunes: una semana de universidad no empieza en domingo.
  return [1, 2, 3, 4, 5, 6, 0].map((d) => ({
    etiqueta: DIAS[d]!.slice(0, 3),
    etiquetaLarga: DIAS[d]!,
    valor: mapa.get(d)?.ingresos ?? 0,
    ventas: mapa.get(d)?.ventas ?? 0
  }))
})

const barrasDia = computed<Barra[]>(() =>
  (stats.value?.porDia ?? []).map((d) => ({
    // Solo el numero del dia: con treinta barras, la fecha completa se
    // superpone y no se lee ninguna.
    etiqueta: d.dia.slice(8),
    etiquetaLarga: d.dia,
    valor: d.ingresos,
    ventas: d.ventas
  }))
)

const maxProducto = computed(() =>
  Math.max(...(stats.value?.productos ?? []).map((p) => p.ingresos), 1)
)
</script>

<template>
  <div>
    <h1 class="mb-5 text-xl">Números</h1>

    <UiTarjeta class="mb-6">
      <div class="grid gap-3">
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
      </div>
    </UiTarjeta>

    <div class="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <PanelKpi
        etiqueta="Ingresos"
        :valor="formatoMoneda(stats?.resumen.ingresos ?? 0)"
        :actual="stats?.resumen.ingresos"
        :anterior="stats?.resumen.ingresosAnterior"
      />
      <PanelKpi
        etiqueta="Ventas"
        :valor="String(stats?.resumen.ventas ?? 0)"
        :actual="stats?.resumen.ventas"
        :anterior="stats?.resumen.ventasAnterior"
      />
      <PanelKpi
        etiqueta="Ticket promedio"
        :valor="formatoMoneda(stats?.resumen.ticketPromedio ?? 0)"
        :actual="stats?.resumen.ticketPromedio"
        :anterior="stats?.resumen.ticketPromedioAnterior"
      />
      <PanelKpi
        etiqueta="Cumplimiento"
        :valor="stats?.cumplimiento.tasa != null ? porcentaje.format(stats.cumplimiento.tasa) : '—'"
      >
        <p class="mt-1 text-xs text-ink-subtle">
          <template v-if="stats?.cumplimiento.tasa != null">
            {{ stats.cumplimiento.verificadas }} de {{ stats.cumplimiento.revisadas }} revisados
          </template>
          <template v-else>Sin pedidos revisados aún</template>
        </p>
      </PanelKpi>
    </div>

    <div class="grid gap-5">
      <!-- La grafica que cambia decisiones: a qué horas se mueve la tienda sola. -->
      <PanelBarras titulo="A qué horas se vende" :barras="barrasHora" />

      <PanelBarras titulo="Por día del rango" :barras="barrasDia" />

      <PanelBarras titulo="Por día de la semana" :barras="barrasDiaSemana" />

      <div class="grid gap-5 lg:grid-cols-2">
        <!-- Cuánto se vende solo. De aquí sale si vale la pena estar presente. -->
        <UiTarjeta titulo="Autoservicio vs. mostrador">
          <ul class="grid gap-3">
            <li v-for="o in stats?.porOrigen ?? []" :key="o.origen" class="grid gap-1">
              <div class="flex items-baseline justify-between text-sm">
                <span class="font-semibold">{{ ETIQUETA_ORIGEN[o.origen] }}</span>
                <span class="tabular font-bold">{{ formatoMoneda(o.ingresos) }}</span>
              </div>
              <div class="clay-hundido h-2.5 overflow-hidden rounded-full bg-sunken">
                <div
                  class="h-full rounded-full"
                  :class="o.origen === 'autoservicio' ? 'bg-autoservicio' : 'bg-mostrador'"
                  :style="{ width: `${((o.ingresos / (stats!.resumen.ingresos || 1)) * 100).toFixed(1)}%` }"
                />
              </div>
              <p class="tabular text-2xs text-ink-subtle">{{ o.ventas }} ventas</p>
            </li>
            <li v-if="!stats?.porOrigen.length" class="py-4 text-center text-sm text-ink-muted">
              Todavía no hay datos.
            </li>
          </ul>
        </UiTarjeta>

        <!-- Cuánta plata física hay que recoger de la cajita. -->
        <UiTarjeta titulo="Efectivo vs. transferencia">
          <ul class="grid gap-3">
            <li v-for="m in stats?.porMetodo ?? []" :key="m.metodoPago ?? 'sin'" class="grid gap-1">
              <div class="flex items-baseline justify-between text-sm">
                <span class="font-semibold">
                  {{ m.metodoPago ? ETIQUETA_METODO[m.metodoPago] : 'Sin especificar' }}
                </span>
                <span class="tabular font-bold">{{ formatoMoneda(m.ingresos) }}</span>
              </div>
              <div class="clay-hundido h-2.5 overflow-hidden rounded-full bg-sunken">
                <div
                  class="h-full rounded-full bg-primary"
                  :style="{ width: `${((m.ingresos / (stats!.resumen.ingresos || 1)) * 100).toFixed(1)}%` }"
                />
              </div>
              <p class="tabular text-2xs text-ink-subtle">{{ m.ventas }} ventas</p>
            </li>
            <li v-if="!stats?.porMetodo.length" class="py-4 text-center text-sm text-ink-muted">
              Todavía no hay datos.
            </li>
          </ul>
        </UiTarjeta>
      </div>

      <UiTarjeta titulo="Qué se vende" sin-relleno>
        <ul class="divide-y divide-line/60">
          <li
            v-for="p in stats?.productos ?? []"
            :key="p.productoId"
            class="grid gap-1.5 px-5 py-3"
          >
            <div class="flex items-baseline justify-between gap-3 text-sm">
              <span class="min-w-0 truncate font-semibold">{{ p.nombre }}</span>
              <span class="tabular shrink-0 font-bold">{{ formatoMoneda(p.ingresos) }}</span>
            </div>
            <div class="clay-hundido h-2 overflow-hidden rounded-full bg-sunken">
              <div
                class="h-full rounded-full bg-primary"
                :style="{ width: `${((p.ingresos / maxProducto) * 100).toFixed(1)}%` }"
              />
            </div>
            <p class="tabular text-2xs text-ink-subtle">{{ p.unidades }} unidades</p>
          </li>
          <li v-if="!stats?.productos.length" class="py-8 text-center text-sm text-ink-muted">
            Todavía no hay ventas en este rango.
          </li>
        </ul>
      </UiTarjeta>

      <!--
        La tasa de abandono es diagnostico del checkout, no del negocio: si mucha
        gente llega al paso de pago y no lo completa, el problema esta en la
        pantalla, no en los precios.
      -->
      <UiTarjeta v-if="stats?.abandono.tasa != null" titulo="Carritos abandonados">
        <p class="tabular text-2xl font-extrabold">
          {{ porcentaje.format(stats.abandono.tasa) }}
        </p>
        <p class="mt-1 text-xs text-ink-muted">
          {{ stats.abandono.pendientes }} de {{ stats.abandono.total }} pedidos de autoservicio se
          quedaron sin reportar el pago. Si este número sube mucho, el problema está en la pantalla
          de pago, no en los precios.
        </p>
      </UiTarjeta>
    </div>
  </div>
</template>
