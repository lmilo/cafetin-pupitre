<script setup lang="ts">
import {
  CLASE_ESTADO,
  esDeuda,
  etiquetaEstado,
  type EstadoPedido,
  type MetodoPago
} from '~~/shared/pedido'

/**
 * El estado del pedido, siempre con su etiqueta escrita.
 *
 * El color acompaña pero no carga el dato: un daltonico distingue "Verificada"
 * de "Anulada" leyendo, no adivinando el matiz. Los cuatro pares de color estan
 * verificados a 4.5:1 en `verificar-paleta`.
 */
const { estado, metodoPago = null } = defineProps<{
  estado: EstadoPedido
  /** Con `credito`, "reportada" significa por cobrar, no por verificar. */
  metodoPago?: MetodoPago | null
}>()
</script>

<template>
  <span
    class="inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-2xs font-bold whitespace-nowrap"
    :class="CLASE_ESTADO[estado]"
  >
    {{ etiquetaEstado(estado, metodoPago) }}
  </span>
</template>
