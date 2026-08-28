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

/**
 * Ordenado por ganancia, no por ingresos.
 *
 * El servidor los devuelve por ingresos porque es el orden natural del ranking
 * de ventas; aquí la pregunta es otra: qué deja plata. Los que no tienen costo
 * caen al final, donde no estorban y siguen visibles como pendientes.
 */
const productosPorGanancia = computed(() =>
  [...(stats.value?.productos ?? [])].sort((a, b) => {
    if (a.margen == null && b.margen == null) return b.ingresos - a.ingresos
    if (a.margen == null) return 1
    if (b.margen == null) return -1
    return b.ganancia - a.ganancia
  })
)

/** Con cobertura completa, la resta va sobre todo y no hay nada que advertir. */
const coberturaCompleta = computed(() => (stats.value?.ganancia.cobertura ?? 0) >= 0.999)

const maxGanancia = computed(() =>
  Math.max(...(stats.value?.productos ?? []).map((p) => Math.abs(p.ganancia)), 1)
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
        v-if="(stats?.resumen.porCobrar.n ?? 0) > 0"
        etiqueta="Te deben"
        :valor="formatoMoneda(stats!.resumen.porCobrar.monto)"
        acento="aviso"
      >
        <p class="mt-1 text-xs text-ink-subtle">
          {{ stats!.resumen.porCobrar.n }} sin cobrar · en caja
          {{ formatoMoneda(stats!.resumen.cobrado) }}
        </p>
      </PanelKpi>
      <PanelKpi
        etiqueta="Ganancia"
        :valor="formatoMoneda(stats?.ganancia.ganancia ?? 0)"
        :actual="stats?.ganancia.ganancia"
        :anterior="stats?.ganancia.gananciaAnterior"
      >
        <p v-if="stats?.ganancia.margen != null" class="tabular mt-1 text-xs text-ink-subtle">
          {{ porcentaje.format(stats.ganancia.margen) }} de margen
        </p>
        <p v-else class="mt-1 text-xs text-ink-subtle">Sin costos registrados</p>
      </PanelKpi>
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

    <!--
      El bloque financiero.

      La resta de arriba solo significa algo si se sabe sobre qué parte de las
      ventas se hizo, y por eso la cobertura va aquí y no escondida: una
      ganancia calculada sobre la mitad de lo vendido, presentada como si fuera
      la de todo, es un número que engaña a quien confía en él.
    -->
    <!--
      El bloque financiero.

      La resta se muestra SOBRE SU PROPIA BASE, no sobre los ingresos totales.
      Es la diferencia entre un panel en el que se confía y uno que parece roto:
      si arriba dice 56.100, en medio 35.200 y abajo 14.900, quien lo lee ve una
      resta mal hecha y deja de creerle al resto de la pantalla. La base real de
      la resta es solo lo vendido con costo conocido, así que es esa la que se
      nombra y la que aparece en la fila de arriba de la operación.
    -->
    <UiTarjeta titulo="Cuánto queda de verdad" class="mb-5">
      <div class="grid gap-5 sm:grid-cols-[1fr_auto] sm:items-start">
        <div>
          <p class="text-xs font-semibold text-ink-muted">Ingresos totales</p>
          <p class="tabular mt-1 text-2xl font-extrabold">
            {{ formatoMoneda(stats?.ganancia.ingresos ?? 0) }}
          </p>
          <p class="mt-1 text-2xs text-ink-subtle">
            Todo lo que entró: {{ stats?.resumen.ventas ?? 0 }}
            {{ (stats?.resumen.ventas ?? 0) === 1 ? 'venta' : 'ventas' }}.
          </p>
        </div>

        <!-- La operación, cuadrada. Se lee de arriba abajo como en un cuaderno. -->
        <dl class="clay-hundido grid w-full gap-1.5 rounded-(--radius) bg-sunken px-4 py-3.5 sm:w-72">
          <div class="flex items-baseline justify-between gap-4">
            <dt class="text-xs text-ink-muted">
              {{ coberturaCompleta ? 'Tus ventas' : 'Ventas con costo conocido' }}
            </dt>
            <dd class="tabular text-sm font-semibold">
              {{ formatoMoneda(stats?.ganancia.ingresosConCosto ?? 0) }}
            </dd>
          </div>
          <div class="flex items-baseline justify-between gap-4">
            <dt class="text-xs text-ink-muted">Costo de la mercancía</dt>
            <dd class="tabular text-sm font-semibold text-ink-muted">
              − {{ formatoMoneda(stats?.ganancia.costo ?? 0) }}
            </dd>
          </div>
          <div
            class="mt-1 flex items-baseline justify-between gap-4 border-t-2 border-line-strong/50 pt-2"
          >
            <dt class="text-xs font-bold">Te queda</dt>
            <dd
              class="tabular text-lg font-extrabold"
              :class="(stats?.ganancia.ganancia ?? 0) >= 0 ? 'text-success' : 'text-danger'"
            >
              {{ formatoMoneda(stats?.ganancia.ganancia ?? 0) }}
            </dd>
          </div>
          <p v-if="stats?.ganancia.margen != null" class="tabular text-2xs text-ink-subtle">
            {{ porcentaje.format(stats.ganancia.margen) }} de margen
          </p>
        </dl>
      </div>

      <!-- El aviso solo aparece cuando hace falta. Un banner permanente se
           vuelve parte del decorado y deja de leerse. -->
      <div
        v-if="stats?.ganancia.cobertura != null && !coberturaCompleta"
        class="clay-hundido mt-4 rounded-(--radius) bg-warning-subtle px-4 py-3"
      >
        <p class="text-xs font-bold text-warning-subtle-fg">
          La cuenta cubre {{ porcentaje.format(stats.ganancia.cobertura) }} de tus ventas.
        </p>
        <p class="mt-1 text-2xs text-warning-subtle-fg">
          Quedan {{ formatoMoneda(stats.ganancia.ingresos - stats.ganancia.ingresosConCosto) }} por
          fuera: {{ stats.ganancia.unidadesSinCosto }} unidades de productos sin costo registrado.
          Ponles el costo en <NuxtLink to="/panel/menu" class="underline">Menú</NuxtLink> y esta
          cuenta pasa a ser la de todo.
        </p>
      </div>

      <p v-else-if="stats?.ganancia.cobertura === null" class="mt-4 text-xs text-ink-subtle">
        Todavía no hay ventas en este rango.
      </p>

      <!-- La ganancia incluye los fiados: el producto salió y el costo ya se
           pagó, así que dejarlos fuera ignoraría ventas reales. Pero esa parte
           todavía no está en la caja, y eso hay que decirlo aquí. -->
      <p
        v-if="(stats?.resumen.porCobrar.monto ?? 0) > 0"
        class="mt-4 text-2xs text-warning-subtle-fg"
      >
        Incluye {{ formatoMoneda(stats!.resumen.porCobrar.monto) }} en fiados que todavía no te han
        pagado.
      </p>

      <p class="mt-4 text-2xs text-ink-subtle">
        Es lo que queda después de pagar la mercancía. No descuenta transporte, empaques ni tu
        tiempo.
      </p>
    </UiTarjeta>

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

      <!--
        Lo que más factura no es lo que más deja.

        Por eso la barra mide la GANANCIA y no los ingresos: ordenar por ingresos
        pone arriba el panzerotti de 5.500 aunque de él queden 1.500, y esconde
        la chocolatina de 1.500 de la que quedan 800. La cifra grande sigue
        siendo el ingreso porque es la que ella reconoce, pero la comparación
        visual es la que decide qué vale la pena reponer.
      -->
      <UiTarjeta titulo="Qué deja cada producto" sin-relleno>
        <ul class="divide-y divide-line/60">
          <li
            v-for="p in productosPorGanancia"
            :key="p.productoId"
            class="grid gap-1.5 px-5 py-3"
          >
            <div class="flex items-baseline justify-between gap-3 text-sm">
              <span class="min-w-0 truncate font-semibold">{{ p.nombre }}</span>
              <span class="tabular shrink-0 font-bold">{{ formatoMoneda(p.ingresos) }}</span>
            </div>
            <div class="clay-hundido h-2 overflow-hidden rounded-full bg-sunken">
              <div
                class="h-full rounded-full"
                :class="p.ganancia >= 0 ? 'bg-success' : 'bg-danger'"
                :style="{ width: `${((Math.abs(p.ganancia) / maxGanancia) * 100).toFixed(1)}%` }"
              />
            </div>
            <p class="tabular text-2xs text-ink-subtle">
              {{ p.unidades }} unidades
              <template v-if="p.margen != null">
                · deja {{ formatoMoneda(p.ganancia) }} ({{ porcentaje.format(p.margen) }})
              </template>
              <span v-else class="text-warning-subtle-fg">· sin costo registrado</span>
              <span v-if="p.margen != null && p.unidadesSinCosto > 0" class="text-warning-subtle-fg">
                · {{ p.unidadesSinCosto }} sin costo
              </span>
            </p>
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
