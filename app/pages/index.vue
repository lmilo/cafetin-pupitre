<script setup lang="ts">
import { formatoMoneda } from '~~/shared/formato'
import { mensajeError } from '~/utils/errores'

/**
 * El menu. La primera y casi siempre unica pantalla que ve el cliente.
 *
 * Se sirve con `swr: 60` desde `nuxt.config.ts`: el primer viaje no toca la
 * base y la pagina aparece en menos de un segundo con datos moviles en un
 * campus. Si tarda seis segundos, la gente se va a la cafeteria y el sistema
 * entero deja de existir.
 */

interface ProductoMenu {
  id: number
  nombre: string
  emoji: string | null
  precio: number
  categoria: string | null
}

const { data: menu } = await useFetch('/api/publico/menu')

const carrito = useCarrito()
onMounted(carrito.hidratar)

useHead({ title: 'Menú' })

/**
 * Agrupado por categoria, conservando el orden que Mara le dio a los productos.
 * Las categorias aparecen en el orden en que aparece su primer producto: asi
 * "lo que mas vendo" queda arriba sin tener que ordenar categorias aparte.
 */
const porCategoria = computed(() => {
  const grupos = new Map<string, ProductoMenu[]>()
  for (const p of menu.value?.productos ?? []) {
    const clave = p.categoria || 'Otros'
    const lista = grupos.get(clave)
    if (lista) lista.push(p)
    else grupos.set(clave, [p])
  }
  return [...grupos.entries()]
})

const enviando = ref(false)
const error = ref('')

async function confirmar() {
  if (carrito.vacio.value || enviando.value) return
  enviando.value = true
  error.value = ''
  try {
    const pedido = await $fetch('/api/publico/pedidos', {
      method: 'POST',
      body: { lineas: carrito.aLineas() }
    })
    // A partir de aqui el estado vive en el servidor y el codigo va en la URL.
    // Eso es lo que hace que salir a Nequi y volver no pierda nada: aunque el
    // navegador recargue la pestaña, la direccion sigue siendo la del pedido.
    carrito.vaciar()
    await navigateTo(`/pedido/${pedido.codigo}`)
  } catch (e) {
    error.value = mensajeError(e, 'No se pudo crear el pedido. Revisa tu conexión.')
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <div class="pb-40">
    <!-- La marca va primero y el nombre de quien atiende, debajo. Quien escanea
         llega desde un QR pegado en una pared: lo primero que necesita es saber
         que está en el sitio correcto. Quién atiende viene después. -->
    <header class="pt-10 pb-6">
      <h1 class="text-2xl">Cafetín Pupitre</h1>
      <p class="mt-1.5 text-sm text-ink-muted">
        La tiendita de {{ menu?.vendedora.nombreVendedora }}. Toca lo que te llevas y sigue al
        pago.
      </p>
    </header>

    <p
      v-if="!menu?.productos.length"
      class="clay rounded-(--radius-lg) border border-line/60 bg-surface p-8 text-center text-sm text-ink-muted"
    >
      El menú está vacío por ahora.
    </p>

    <div v-for="[categoria, productos] in porCategoria" :key="categoria" class="mb-7">
      <h2 class="mb-2.5 px-1 text-xs font-bold tracking-wide text-ink-muted uppercase">
        {{ categoria }}
      </h2>

      <!--
        La ficha de arcilla es la lista entera, no cada producto.

        Inflar cada fila pondria cuatro capas de sombra por item y el scroll se
        arrastra en un celular de gama media. Es la misma regla del sistema: lo
        que se toca tiene volumen, y aqui el objeto es la lista; las filas de
        dentro se quedan planas.
      -->
      <ul class="clay divide-y divide-line/60 overflow-hidden rounded-(--radius-lg) border border-line/60 bg-surface">
        <li
          v-for="p in productos"
          :key="p.id"
          class="flex items-center gap-3.5 px-4 py-3"
          :class="carrito.cantidadDe(p.id) > 0 && 'bg-primary-subtle/35'"
        >
          <span class="grid size-11 shrink-0 place-items-center rounded-(--radius) bg-sunken text-xl" aria-hidden="true">
            {{ p.emoji || '🛒' }}
          </span>

          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-semibold">{{ p.nombre }}</p>
            <p class="tabular text-sm text-ink-muted">{{ formatoMoneda(p.precio) }}</p>
          </div>

          <!-- Menos / cantidad / mas. El menos solo aparece cuando hay algo que
               quitar: un boton deshabilitado permanente es ruido en una fila que
               se repite diez veces. -->
          <div class="flex shrink-0 items-center gap-1">
            <button
              v-if="carrito.cantidadDe(p.id) > 0"
              type="button"
              class="pressable clay clay-boton grid size-10 place-items-center rounded-(--radius) border border-line/60 bg-surface text-lg font-bold"
              :aria-label="`Quitar un ${p.nombre}`"
              @click="carrito.quitar(p.id)"
            >
              −
            </button>
            <span
              v-if="carrito.cantidadDe(p.id) > 0"
              class="tabular w-7 text-center text-sm font-bold"
              aria-live="polite"
              :aria-label="`${carrito.cantidadDe(p.id)} en el carrito`"
            >
              {{ carrito.cantidadDe(p.id) }}
            </span>
            <button
              type="button"
              class="pressable clay clay-boton grid size-10 place-items-center rounded-(--radius) border border-transparent bg-primary text-lg font-bold text-primary-fg"
              :aria-label="`Agregar un ${p.nombre}`"
              @click="carrito.agregar(p)"
            >
              +
            </button>
          </div>
        </li>
      </ul>
    </div>

    <!--
      La barra del carrito flota de verdad, y por eso lleva `clay-alto`: es la
      unica pieza que no esta apoyada en la mesa. Se queda pegada al borde de
      abajo, que es donde llega el pulgar.
    -->
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="translate-y-full opacity-0"
      leave-active-class="transition duration-150 ease-in"
      leave-to-class="translate-y-full opacity-0"
    >
      <div
        v-if="!carrito.vacio.value"
        class="fixed inset-x-0 bottom-0 z-(--z-sticky) px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        <div class="mx-auto w-full max-w-(--container-cliente)">
          <p
            v-if="error"
            class="clay mb-2 rounded-(--radius) bg-danger-subtle px-4 py-2.5 text-xs font-semibold text-danger-subtle-fg"
            role="alert"
          >
            {{ error }}
          </p>

          <div class="clay-alto rounded-(--radius-clay) border border-line/60 bg-surface p-3">
            <div class="mb-2.5 flex items-baseline justify-between px-2 pt-1">
              <span class="text-xs font-semibold text-ink-muted">
                {{ carrito.unidades.value }} {{ carrito.unidades.value === 1 ? 'cosa' : 'cosas' }}
              </span>
              <span class="tabular text-xl font-extrabold">{{ formatoMoneda(carrito.total.value) }}</span>
            </div>
            <div class="flex gap-2">
              <UiBoton variante="fantasma" tamano="lg" class="px-4" @click="carrito.vaciar()">
                Vaciar
              </UiBoton>
              <UiBoton tamano="lg" class="flex-1" :cargando="enviando" @click="confirmar">
                Continuar
              </UiBoton>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>
