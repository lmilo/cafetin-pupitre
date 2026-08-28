<script setup lang="ts">
import { diaEnBogota, formatoHora, formatoMoneda } from '~~/shared/formato'
import { codigoLegible } from '~~/shared/codigo'
import { ETIQUETA_METODO } from '~~/shared/pedido'

definePageMeta({ layout: 'panel', middleware: 'auth' })
useHead({ title: 'Resumen' })

/**
 * El dia de hoy, en hora de Bogota.
 *
 * Se calcula con `diaEnBogota()` y no con `new Date().toISOString()`: a las
 * 7 p.m. hora local el reloj UTC ya esta en el dia siguiente, y el resumen del
 * dia saldria vacio justo en la franja de mas movimiento.
 */
const hoy = diaEnBogota()

const { data: stats } = await useFetch('/api/estadisticas', {
  query: { desde: hoy, hasta: hoy }
})

// Lo unico que pide accion: plata que alguien dice haber mandado y que Mara
// todavia no ha confirmado.
const { data: porVerificar } = await useFetch('/api/pedidos', {
  query: { estado: 'reportada', limite: 5 },
  key: 'resumen-por-verificar'
})

const porcentaje = new Intl.NumberFormat('es-CO', { style: 'percent', maximumFractionDigits: 0 })

/** Un KPI en cero permanente es decorado. Solo aparece cuando hay algo que cobrar. */
const hayDeuda = computed(() => (stats.value?.resumen.porCobrar.n ?? 0) > 0)
</script>

<template>
  <div>
    <h1 class="mb-1 text-xl">Hoy</h1>
    <p class="mb-5 text-sm text-ink-muted">Lo que lleva la tienda en el día.</p>

    <div class="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <PanelKpi
        etiqueta="Vendiste"
        :valor="formatoMoneda(stats?.resumen.ingresos ?? 0)"
        :actual="stats?.resumen.ingresos"
        :anterior="stats?.resumen.ingresosAnterior"
      >
        <!-- Cuando hay fiados, "vendiste" y "tienes" no son lo mismo, y decirlo
             aquí evita que planee gastos con plata que le deben. -->
        <p v-if="hayDeuda" class="tabular mt-1 text-xs text-ink-subtle">
          En caja: {{ formatoMoneda(stats!.resumen.cobrado) }}
        </p>
      </PanelKpi>

      <PanelKpi
        v-if="hayDeuda"
        etiqueta="Te deben"
        :valor="formatoMoneda(stats!.resumen.porCobrar.monto)"
        acento="aviso"
      >
        <p class="mt-1 text-xs text-ink-subtle">
          {{ stats!.resumen.porCobrar.n }}
          {{ stats!.resumen.porCobrar.n === 1 ? 'fiado' : 'fiados' }} sin cobrar
        </p>
      </PanelKpi>
      <PanelKpi
        etiqueta="Ventas"
        :valor="String(stats?.resumen.ventas ?? 0)"
        :actual="stats?.resumen.ventas"
        :anterior="stats?.resumen.ventasAnterior"
      />
      <PanelKpi
        etiqueta="Te queda"
        :valor="formatoMoneda(stats?.ganancia.ganancia ?? 0)"
        :actual="stats?.ganancia.ganancia"
        :anterior="stats?.ganancia.gananciaAnterior"
      >
        <!-- Si la cobertura no es completa se dice aquí mismo. Un "te queda" que
             ignora la mitad de lo vendido es peor que no mostrarlo. -->
        <p
          v-if="stats?.ganancia.cobertura != null && stats.ganancia.cobertura < 0.999"
          class="mt-1 text-xs text-warning-subtle-fg"
        >
          Parcial: falta costo
        </p>
        <p v-else-if="stats?.ganancia.margen != null" class="tabular mt-1 text-xs text-ink-subtle">
          {{ porcentaje.format(stats.ganancia.margen) }} de margen
        </p>
      </PanelKpi>
      <!-- Los dos KPIs de acción solo existen cuando hay acción. Un "$ 0"
           permanente ocupa sitio para no decir nada, y con el tiempo el ojo deja
           de leer esa esquina de la pantalla justo cuando por fin trae algo. -->
      <PanelKpi
        v-if="(stats?.resumen.porVerificar.n ?? 0) > 0"
        etiqueta="Por verificar"
        :valor="formatoMoneda(stats!.resumen.porVerificar.monto)"
        acento="aviso"
      >
        <p class="mt-1 text-xs text-ink-subtle">
          {{ stats!.resumen.porVerificar.n }}
          {{ stats!.resumen.porVerificar.n === 1 ? 'pedido' : 'pedidos' }}
        </p>
      </PanelKpi>
    </div>

    <!-- ───────── Lo que hay que hacer ───────── -->
    <UiTarjeta
      v-if="porVerificar?.pedidos.length"
      titulo="Pendiente de verificar o cobrar"
      sin-relleno
      class="mb-6"
    >
      <template #acciones>
        <NuxtLink
          to="/panel/pedidos"
          class="text-xs font-semibold text-primary hover:underline"
        >
          Ver todos
        </NuxtLink>
      </template>

      <ul class="divide-y divide-line/60">
        <li
          v-for="p in porVerificar.pedidos"
          :key="p.id"
          class="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3"
        >
          <span class="codigo text-xs text-primary">{{ codigoLegible(p.codigo) }}</span>
          <span v-if="p.deudorNombre" class="text-xs font-bold">{{ p.deudorNombre }}</span>
          <span class="text-2xs text-ink-subtle">
            {{ formatoHora(p.creadoEn) }}
            <template v-if="p.metodoPago"> · {{ ETIQUETA_METODO[p.metodoPago] }}</template>
          </span>
          <span class="tabular ml-auto text-sm font-bold">{{ formatoMoneda(p.total) }}</span>
        </li>
      </ul>
    </UiTarjeta>

    <UiTarjeta v-else class="mb-6 text-center">
      <p class="text-3xl" aria-hidden="true">✨</p>
      <p class="mt-2 text-sm font-semibold">No hay nada por verificar</p>
      <p class="mt-1 text-xs text-ink-muted">
        Todo lo que reportaron está revisado y no te deben nada.
      </p>
    </UiTarjeta>

    <div class="grid gap-3 sm:grid-cols-2">
      <NuxtLink to="/panel/nueva-venta" class="clay clay-levanta pressable rounded-(--radius-lg) border border-line/60 bg-surface p-5">
        <p class="text-2xl" aria-hidden="true">🛒</p>
        <p class="mt-2 font-bold">Registrar una venta</p>
        <p class="mt-0.5 text-xs text-ink-muted">Cuando le vendes a alguien en persona.</p>
      </NuxtLink>

      <NuxtLink to="/panel/menu" class="clay clay-levanta pressable rounded-(--radius-lg) border border-line/60 bg-surface p-5">
        <p class="text-2xl" aria-hidden="true">🍫</p>
        <p class="mt-2 font-bold">Cambiar el menú</p>
        <p class="mt-0.5 text-xs text-ink-muted">Precios, productos y orden.</p>
      </NuxtLink>
    </div>

    <!-- La tasa de cumplimiento solo se muestra cuando hay algo revisado con que
         calcularla. Un "0%" el primer dia no es un dato, es un susto. -->
    <UiTarjeta
      v-if="stats?.cumplimiento.tasa !== null && stats?.cumplimiento.revisadas"
      titulo="Cumplimiento de hoy"
      class="mt-6"
    >
      <p class="tabular text-2xl font-extrabold">
        {{ porcentaje.format(stats.cumplimiento.tasa!) }}
      </p>
      <p class="mt-1 text-xs text-ink-muted">
        {{ stats.cumplimiento.verificadas }} de {{ stats.cumplimiento.revisadas }} pedidos que
        revisaste sí llegaron.
      </p>
    </UiTarjeta>
  </div>
</template>
