<script setup lang="ts">
const { user, clear } = useUserSession()

const SECCIONES = [
  { ruta: '/panel', etiqueta: 'Resumen', icono: '📊' },
  { ruta: '/panel/pedidos', etiqueta: 'Pedidos', icono: '🧾' },
  { ruta: '/panel/nueva-venta', etiqueta: 'Vender', icono: '🛒' },
  { ruta: '/panel/menu', etiqueta: 'Menú', icono: '🍫' },
  { ruta: '/panel/estadisticas', etiqueta: 'Números', icono: '📈' },
  { ruta: '/panel/ajustes', etiqueta: 'Ajustes', icono: '⚙️' }
]

const ruta = useRoute()

/**
 * `/panel` casaria con todo si se comparara por prefijo. Se compara exacto para
 * la raiz y por prefijo para el resto, o el resumen quedaria marcado como activo
 * estando en cualquier otra seccion.
 */
function esActiva(destino: string) {
  return destino === '/panel' ? ruta.path === '/panel' : ruta.path.startsWith(destino)
}

async function salir() {
  await clear()
  await navigateTo('/entrar')
}

/**
 * Cuenta de pedidos por verificar, para el punto rojo de la navegacion.
 *
 * Es lo unico del panel que pide accion, asi que es lo unico que se anuncia sin
 * que Mara entre a mirarlo. Se refresca al cambiar de ruta, no en un intervalo:
 * un sondeo cada treinta segundos para una tienda que vende cinco veces al dia
 * es gastar bateria por nada.
 */
const { data: porVerificar, refresh: refrescarPendientes } = await useFetch('/api/pedidos', {
  query: { estado: 'reportada', limite: 1 },
  key: 'por-verificar'
})
watch(() => ruta.path, () => refrescarPendientes())
</script>

<template>
  <div class="relative isolate min-h-dvh">
    <header class="sticky top-0 z-(--z-sticky) border-b border-line/60 bg-paper/85 backdrop-blur-sm">
      <div class="mx-auto flex h-16 w-full max-w-(--container-panel) items-center gap-3 px-4">
        <NuxtLink to="/panel" class="font-display text-lg font-extrabold">Cafetín Pupitre</NuxtLink>
        <span class="hidden text-xs text-ink-subtle sm:inline">{{ user?.nombre }}</span>
        <div class="ml-auto flex items-center gap-1">
          <UiModoColor />
          <UiBoton variante="fantasma" tamano="sm" @click="salir">Salir</UiBoton>
        </div>
      </div>

      <!-- Navegacion desplazable en horizontal. En movil son seis secciones que
           no caben: apilarlas en un menu escondido añadiria un toque a cada
           cambio de seccion, y esto se usa de pie entre clase y clase. -->
      <nav class="mx-auto w-full max-w-(--container-panel) overflow-x-auto px-4">
        <ul class="flex gap-1 pb-2">
          <li v-for="s in SECCIONES" :key="s.ruta">
            <NuxtLink
              :to="s.ruta"
              class="pressable flex items-center gap-1.5 rounded-(--radius) px-3 py-2 text-xs font-semibold whitespace-nowrap"
              :class="
                esActiva(s.ruta)
                  ? 'clay bg-primary text-primary-fg'
                  : 'text-ink-muted hover:bg-sunken hover:text-ink'
              "
            >
              <span aria-hidden="true">{{ s.icono }}</span>
              {{ s.etiqueta }}
              <span
                v-if="s.ruta === '/panel/pedidos' && (porVerificar?.total ?? 0) > 0"
                class="tabular ml-0.5 rounded-full bg-warning-subtle px-1.5 py-0.5 text-2xs font-bold text-warning-subtle-fg"
                :aria-label="`${porVerificar!.total} por verificar`"
              >
                {{ porVerificar!.total }}
              </span>
            </NuxtLink>
          </li>
        </ul>
      </nav>
    </header>

    <main class="mx-auto w-full max-w-(--container-panel) px-4 py-7">
      <slot />
    </main>
  </div>
</template>
