<script setup lang="ts">
import { CLASE_ESTADO, ETIQUETA_ESTADO, type EstadoPedido } from '~~/shared/pedido'

/**
 * El estado del pedido, siempre con su etiqueta escrita.
 *
 * El color acompaña pero no carga el dato: un daltonico distingue "Verificada"
 * de "Anulada" leyendo, no adivinando el matiz. Los cuatro pares de color estan
 * verificados a 4.5:1 en `verificar-paleta`.
 */
defineProps<{ estado: EstadoPedido }>()
</script>

<template>
  <span
    class="inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-2xs font-bold whitespace-nowrap"
    :class="CLASE_ESTADO[estado]"
  >
    {{ ETIQUETA_ESTADO[estado] }}
  </span>
</template>
