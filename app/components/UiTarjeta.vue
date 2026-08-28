<script setup lang="ts">
/**
 * La ficha de arcilla: la unidad de contenido del sistema.
 *
 * Lleva relieve porque es un objeto que se toma; lo que va dentro —una tabla, un
 * formulario— se queda plano encima. El borde se afina a la mitad de opaco
 * porque con volumen ya no tiene que hacer el trabajo de separar del fondo: ahi
 * solo define el canto de la pieza.
 */
defineProps<{ titulo?: string; sinRelleno?: boolean }>()
</script>

<template>
  <section class="clay rounded-(--radius-lg) border border-line/60 bg-surface">
    <header
      v-if="titulo || $slots.acciones"
      class="flex items-center justify-between gap-3 border-b border-line/70 px-5 py-4"
    >
      <h2 v-if="titulo" class="text-sm font-bold">{{ titulo }}</h2>
      <slot name="acciones" />
    </header>
    <div :class="sinRelleno ? '' : 'p-5'">
      <slot />
    </div>
  </section>
</template>
