<script setup lang="ts">
import { formatoMoneda, formatoNumero } from '~~/shared/formato'

export interface Barra {
  etiqueta: string
  /** Version larga para el lector de pantalla y el tooltip ("2 p.m.", "lunes"). */
  etiquetaLarga?: string
  valor: number
  /** Dato secundario del tooltip: cuantas ventas hubo, no cuanta plata. */
  ventas?: number
}

const {
  barras,
  color = 'primary',
  moneda = true
} = defineProps<{
  barras: Barra[]
  titulo: string
  color?: 'primary' | 'autoservicio' | 'mostrador'
  /** Los valores son plata. Con `false` se muestran como numero pelado. */
  moneda?: boolean
}>()

/**
 * Grafica de barras en SVG a mano, sin libreria.
 *
 * Son tres graficas de una decena de barras cada una: chart.js son ~200 KB
 * para eso, y el cliente de este proyecto entra con datos moviles. Ademas una
 * libreria de canvas no deja el dato en el DOM, y aqui cada barra tiene que ser
 * legible por un lector de pantalla y alcanzable con el tabulador.
 */
const maximo = computed(() => Math.max(...barras.map((b) => b.valor), 1))

const activa = ref<number | null>(null)

function formatear(v: number) {
  return moneda ? formatoMoneda(v) : formatoNumero(v)
}
</script>

<template>
  <UiTarjeta :titulo="titulo">
    <p v-if="!barras.length" class="py-8 text-center text-sm text-ink-muted">
      Todavía no hay datos.
    </p>

    <div v-else class="relative">
      <!--
        `role="list"` y una etiqueta por barra: la grafica no es una imagen
        decorativa, es la tabla de datos dibujada. Quien la escuche oye
        "2 p.m., 12.000 pesos, 3 ventas".
      -->
      <div class="flex h-44 items-end gap-1" role="list" :aria-label="titulo">
        <div
          v-for="(b, i) in barras"
          :key="b.etiqueta"
          role="listitem"
          class="group relative flex h-full flex-1 flex-col justify-end"
          :aria-label="`${b.etiquetaLarga ?? b.etiqueta}: ${formatear(b.valor)}${b.ventas != null ? `, ${b.ventas} ventas` : ''}`"
          tabindex="0"
          @mouseenter="activa = i"
          @mouseleave="activa = null"
          @focus="activa = i"
          @blur="activa = null"
        >
          <!-- Altura minima de 2px: una barra de valor cero que desaparece del
               todo se confunde con una hora que no existe en el eje. -->
          <div
            class="w-full rounded-t-(--radius-sm) transition-[height] duration-300"
            :class="[
              color === 'primary' && 'bg-primary',
              color === 'autoservicio' && 'bg-autoservicio',
              color === 'mostrador' && 'bg-mostrador',
              activa === i ? 'opacity-100' : 'opacity-85'
            ]"
            :style="{ height: `${Math.max((b.valor / maximo) * 100, b.valor > 0 ? 3 : 0.8)}%` }"
          />
        </div>
      </div>

      <div class="mt-2 flex gap-1 border-t border-line/60 pt-1.5">
        <span
          v-for="(b, i) in barras"
          :key="b.etiqueta"
          class="tabular flex-1 text-center text-2xs whitespace-nowrap"
          :class="activa === i ? 'font-bold text-ink' : 'text-ink-subtle'"
        >
          {{ b.etiqueta }}
        </span>
      </div>

      <!-- El tooltip vive fuera del flujo y sobre la ficha: `clay-alto` porque es
           lo unico de la pantalla que de verdad flota. -->
      <div
        v-if="activa !== null"
        class="clay-alto pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 rounded-(--radius) border border-line/60 bg-surface px-3 py-1.5 text-center"
      >
        <p class="text-2xs font-semibold text-ink-muted">
          {{ barras[activa]!.etiquetaLarga ?? barras[activa]!.etiqueta }}
        </p>
        <p class="tabular text-sm font-extrabold">{{ formatear(barras[activa]!.valor) }}</p>
        <p v-if="barras[activa]!.ventas != null" class="tabular text-2xs text-ink-subtle">
          {{ barras[activa]!.ventas }} {{ barras[activa]!.ventas === 1 ? 'venta' : 'ventas' }}
        </p>
      </div>
    </div>
  </UiTarjeta>
</template>
