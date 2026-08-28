<script setup lang="ts">
const modo = useColorMode()

function alternar() {
  modo.preference = modo.value === 'dark' ? 'light' : 'dark'
}
</script>

<template>
  <button
    type="button"
    class="pressable grid size-9 place-items-center rounded-(--radius-sm) text-ink-muted hover:bg-sunken hover:text-ink"
    :aria-label="modo.value === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
    @click="alternar"
  >
    <ClientOnly>
      <svg v-if="modo.value === 'dark'" viewBox="0 0 24 24" class="size-4.5" fill="none" stroke="currentColor" stroke-width="1.8">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" stroke-linecap="round" />
      </svg>
      <svg v-else viewBox="0 0 24 24" class="size-4.5" fill="none" stroke="currentColor" stroke-width="1.8">
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" stroke-linejoin="round" />
      </svg>
      <template #fallback><span class="size-4.5" /></template>
    </ClientOnly>
  </button>
</template>
