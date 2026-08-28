<script setup lang="ts">
const {
  anterior = null,
  actual = null,
  invertido = false
} = defineProps<{
  etiqueta: string
  /** Ya formateado: quien llama sabe si son pesos, unidades o un porcentaje. */
  valor: string
  /** Valor crudo del periodo actual, solo para calcular el delta. */
  actual?: number | null
  /** Valor crudo del periodo anterior. `null` oculta el delta. */
  anterior?: number | null
  /** Cuando subir es malo (abandono, anuladas), el color se invierte. */
  invertido?: boolean
  acento?: 'normal' | 'aviso'
}>()

/**
 * El delta en porcentaje contra el periodo anterior.
 *
 * `null` cuando no hay base con que comparar: un "+100%" desde cero no informa
 * de nada, solo hace ruido la primera semana de uso.
 */
const delta = computed(() => {
  if (anterior == null || actual == null || anterior === 0) return null
  return (actual - anterior) / anterior
})

const bueno = computed(() => {
  if (delta.value == null || delta.value === 0) return null
  return invertido ? delta.value < 0 : delta.value > 0
})

const porcentaje = new Intl.NumberFormat('es-CO', {
  style: 'percent',
  maximumFractionDigits: 0,
  signDisplay: 'exceptZero'
})
</script>

<template>
  <div class="clay rounded-(--radius-lg) border border-line/60 bg-surface p-4">
    <p class="text-xs font-semibold text-ink-muted">{{ etiqueta }}</p>
    <p
      class="tabular mt-1.5 text-xl font-extrabold"
      :class="acento === 'aviso' && 'text-warning-subtle-fg'"
    >
      {{ valor }}
    </p>

    <p
      v-if="delta !== null"
      class="tabular mt-1 text-xs font-semibold"
      :class="bueno === null ? 'text-ink-subtle' : bueno ? 'text-success' : 'text-danger'"
    >
      {{ porcentaje.format(delta) }}
      <span class="font-normal text-ink-subtle">vs. antes</span>
    </p>
    <p v-else-if="anterior !== null" class="mt-1 text-xs text-ink-subtle">Sin comparación</p>
    <slot />
  </div>
</template>
