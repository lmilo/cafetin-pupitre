<script setup lang="ts">
type Variante = 'primario' | 'secundario' | 'fantasma' | 'peligro' | 'exito'
type Tamano = 'sm' | 'md' | 'lg'

const {
  variante = 'primario',
  tamano = 'md',
  cargando = false,
  disabled = false
} = defineProps<{
  variante?: Variante
  tamano?: Tamano
  cargando?: boolean
  disabled?: boolean
  type?: 'button' | 'submit'
}>()

/**
 * Solo las variantes con cuerpo llevan arcilla.
 *
 * `fantasma` es texto que responde, no un objeto: darle relieve pondria a
 * competir por atencion a los tres botones de cada fila de la bandeja.
 *
 * Los primarios llevan relleno saturado y texto claro, nunca pastel sobre
 * pastel. Es la regla que salva al claymorfismo de reprobar AA: el material
 * vive en la sombra, no en el contraste del texto.
 */
const VARIANTES: Record<Variante, string> = {
  primario: 'clay clay-boton bg-primary text-primary-fg hover:bg-primary-hover border-transparent',
  secundario: 'clay clay-boton bg-surface text-ink border-line/60 hover:bg-sunken',
  fantasma: 'bg-transparent text-ink-muted border-transparent hover:bg-sunken hover:text-ink',
  peligro: 'clay clay-boton bg-surface text-danger border-line/60 hover:bg-danger-subtle hover:border-danger/50',
  exito: 'clay clay-boton bg-success text-primary-fg border-transparent hover:opacity-90'
}

const TAMANOS: Record<Tamano, string> = {
  sm: 'h-9 px-3.5 text-xs gap-1.5 rounded-(--radius-sm)',
  md: 'h-11 px-5 text-sm gap-2',
  // 56px de alto. Es el boton que se toca de pie, con una mano, con el celular
  // en la otra: muy por encima de los 44px minimos de area tactil.
  lg: 'h-14 px-6 text-base gap-2.5 rounded-(--radius-lg) font-bold'
}
</script>

<template>
  <button
    :type="type ?? 'button'"
    :disabled="disabled || cargando"
    :aria-busy="cargando"
    class="pressable inline-flex items-center justify-center rounded-(--radius) border font-semibold disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
    :class="[VARIANTES[variante], TAMANOS[tamano]]"
  >
    <span
      v-if="cargando"
      class="size-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
    />
    <slot />
  </button>
</template>
