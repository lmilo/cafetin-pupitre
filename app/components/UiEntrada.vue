<script setup lang="ts">
const modelo = defineModel<string | number | null>()
defineProps<{
  id?: string
  invalido?: boolean
  type?: string
  placeholder?: string
  disabled?: boolean
  inputmode?: 'text' | 'numeric' | 'decimal' | 'tel' | 'email'
  min?: number | string
  max?: number | string
  step?: number | string
  autocomplete?: string
}>()
</script>

<template>
  <input
    :id="id"
    v-model="modelo"
    :type="type ?? 'text'"
    :placeholder="placeholder"
    :disabled="disabled"
    :inputmode="inputmode"
    :min="min"
    :max="max"
    :step="step"
    :autocomplete="autocomplete"
    :aria-invalid="invalido || undefined"
    class="clay-hundido h-11 w-full rounded-(--radius) border bg-sunken px-3.5 text-sm text-ink placeholder:text-ink-placeholder focus:border-primary focus:outline-none focus:ring-3 focus:ring-primary/20 disabled:opacity-60"
    :class="invalido ? 'border-danger' : 'border-line'"
  >
</template>
