<script setup lang="ts">
import { formatoMoneda } from '~~/shared/formato'
import { mensajeError } from '~/utils/errores'

definePageMeta({ layout: 'panel', middleware: 'auth' })
useHead({ title: 'Menú' })

interface Producto {
  id: number
  nombre: string
  descripcion: string | null
  emoji: string | null
  precio: number
  costo: number | null
  categoria: string | null
  orden: number
  activo: boolean
}

interface Categoria {
  id: number
  nombre: string
  descripcion: string | null
  orden: number
}

const { data: productos, refresh } = await useFetch<Producto[]>('/api/productos')
const { data: cats, refresh: refrescarCats } = await useFetch<Categoria[]>('/api/categorias')

/**
 * Nota y orden por categoría.
 *
 * Se edita aquí y no en cada producto porque es un dato de la categoría, no de
 * cada cosa que hay dentro: escribir "puedes elegirla en agua o aguapanela"
 * cinco veces, una por bebida caliente, sería repetir lo mismo cinco veces y
 * dejar cinco sitios donde se puede desincronizar.
 */
const porcentaje = new Intl.NumberFormat('es-CO', { style: 'percent', maximumFractionDigits: 0 })

/** El margen mientras se escribe: ver la resta evita guardar un costo tecleado mal. */
const margenFormulario = computed(() => {
  const precio = Number(formulario.precio.replace(/\D/g, ''))
  if (formulario.costo.trim() === '' || !precio) return null
  const costo = Number(formulario.costo.replace(/\D/g, ''))
  return (precio - costo) / precio
})

const catAbierta = ref<string | null>(null)
const catForm = reactive({ descripcion: '', orden: 0 })

function abrirCategoria(c: Categoria) {
  catAbierta.value = c.nombre
  catForm.descripcion = c.descripcion ?? ''
  // Las que aún no tienen fila llegan con un orden centinela enorme: mostrarlo
  // sería ruido, así que se ofrece el final de la lista.
  catForm.orden = c.orden > 9999 ? (cats.value?.length ?? 0) : c.orden
}

async function guardarCategoria() {
  if (!catAbierta.value) return
  error.value = ''
  try {
    await $fetch('/api/categorias', {
      method: 'PUT',
      body: {
        nombre: catAbierta.value,
        descripcion: catForm.descripcion,
        orden: catForm.orden
      }
    })
    await refrescarCats()
    catAbierta.value = null
  } catch (e) {
    error.value = mensajeError(e)
  }
}

const error = ref('')
const trabajando = ref(false)
const editando = ref<Producto | null>(null)
const creando = ref(false)

const formulario = reactive({ nombre: '', descripcion: '', emoji: '', precio: '', costo: '', categoria: '' })

function abrirNuevo() {
  creando.value = true
  editando.value = null
  Object.assign(formulario, { nombre: '', descripcion: '', emoji: '', precio: '', costo: '', categoria: '' })
}

function abrirEdicion(p: Producto) {
  editando.value = p
  creando.value = false
  Object.assign(formulario, {
    nombre: p.nombre,
    descripcion: p.descripcion ?? '',
    emoji: p.emoji ?? '',
    precio: String(p.precio),
    costo: p.costo == null ? '' : String(p.costo),
    categoria: p.categoria ?? ''
  })
}

function cerrar() {
  creando.value = false
  editando.value = null
  error.value = ''
}

async function guardar() {
  if (trabajando.value) return
  trabajando.value = true
  error.value = ''
  const cuerpo = {
    nombre: formulario.nombre,
    descripcion: formulario.descripcion,
    emoji: formulario.emoji || null,
    // El campo es de texto para poder escribir "3.000" o "3000"; al servidor va
    // un entero, que es lo unico que el esquema acepta.
    precio: Number(formulario.precio.replace(/\D/g, '')),
    // Vacío es null, no cero: "no sé cuánto me cuesta" y "me cuesta cero" son
    // cosas distintas, y confundirlas convertiría un dato faltante en un margen
    // del 100 %.
    costo: formulario.costo.trim() === '' ? null : Number(formulario.costo.replace(/\D/g, '')),
    categoria: formulario.categoria || null
  }
  try {
    if (editando.value) {
      await $fetch(`/api/productos/${editando.value.id}`, { method: 'PATCH', body: cuerpo })
    } else {
      await $fetch('/api/productos', { method: 'POST', body: cuerpo })
    }
    await refresh()
    cerrar()
  } catch (e) {
    error.value = mensajeError(e)
  } finally {
    trabajando.value = false
  }
}

async function alternarActivo(p: Producto) {
  error.value = ''
  try {
    await $fetch(`/api/productos/${p.id}`, { method: 'PATCH', body: { activo: !p.activo } })
    await refresh()
  } catch (e) {
    error.value = mensajeError(e)
  }
}

async function borrar(p: Producto) {
  if (!confirm(`¿Borrar "${p.nombre}" del menú?`)) return
  error.value = ''
  try {
    await $fetch(`/api/productos/${p.id}`, { method: 'DELETE' })
    await refresh()
  } catch (e) {
    // El servidor responde 409 con la instruccion cuando el producto ya se
    // vendio: se muestra tal cual, porque dice exactamente qué hacer.
    error.value = mensajeError(e)
  }
}

/**
 * Reordenar con flechas, no arrastrando.
 *
 * Mara ordena el menu desde el celular, de pie. Arrastrar en tactil dentro de una
 * lista que ya scrollea es pelear con el gesto de scroll; dos botones no fallan.
 * El orden completo se manda en una sola peticion.
 */
async function mover(indice: number, direccion: -1 | 1) {
  const lista = [...(productos.value ?? [])]
  const destino = indice + direccion
  if (destino < 0 || destino >= lista.length) return

  const [movido] = lista.splice(indice, 1)
  lista.splice(destino, 0, movido!)
  productos.value = lista

  try {
    await $fetch('/api/productos/reordenar', {
      method: 'POST',
      body: { ids: lista.map((p) => p.id) }
    })
  } catch (e) {
    error.value = mensajeError(e)
    await refresh()
  }
}
</script>

<template>
  <div>
    <div class="mb-5 flex items-center justify-between gap-3">
      <h1 class="text-xl">Menú</h1>
      <UiBoton @click="abrirNuevo">Agregar</UiBoton>
    </div>

    <p
      v-if="error"
      class="clay mb-4 rounded-(--radius) bg-danger-subtle px-4 py-3 text-xs font-semibold text-danger-subtle-fg"
      role="alert"
    >
      {{ error }}
    </p>

    <!-- ───────── Formulario ───────── -->
    <UiTarjeta
      v-if="creando || editando"
      :titulo="editando ? `Editar ${editando.nombre}` : 'Nuevo producto'"
      class="mb-5"
    >
      <form class="grid gap-4" @submit.prevent="guardar">
        <div class="grid grid-cols-[4.5rem_1fr] gap-3">
          <div class="grid gap-1.5">
            <label for="emoji" class="text-xs font-semibold text-ink-muted">Emoji</label>
            <UiEntrada id="emoji" v-model="formulario.emoji" placeholder="🍫" class="text-center text-lg" />
          </div>
          <div class="grid gap-1.5">
            <label for="nombre" class="text-xs font-semibold text-ink-muted">Nombre</label>
            <UiEntrada id="nombre" v-model="formulario.nombre" placeholder="Brownie" />
          </div>
        </div>

        <div class="grid gap-1.5">
          <label for="descripcion" class="text-xs font-semibold text-ink-muted">
            Variantes <span class="font-normal text-ink-subtle">(opcional)</span>
          </label>
          <UiEntrada
            id="descripcion"
            v-model="formulario.descripcion"
            placeholder="Ranchero, maíz con tocineta o hawaiano"
          />
          <p class="text-2xs text-ink-subtle">
            Los sabores o presentaciones. Se ven bajo el nombre, en letra pequeña.
          </p>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="grid gap-1.5">
            <label for="precio" class="text-xs font-semibold text-ink-muted">Precio de venta</label>
            <UiEntrada id="precio" v-model="formulario.precio" inputmode="numeric" placeholder="3000" />
          </div>
          <div class="grid gap-1.5">
            <label for="costo" class="text-xs font-semibold text-ink-muted">
              Te cuesta <span class="font-normal text-ink-subtle">(opcional)</span>
            </label>
            <UiEntrada id="costo" v-model="formulario.costo" inputmode="numeric" placeholder="2200" />
          </div>
        </div>

        <p v-if="margenFormulario !== null" class="tabular -mt-1 text-2xs" :class="margenFormulario >= 0 ? 'text-success' : 'text-danger'">
          Ganas {{ formatoMoneda(Number(formulario.precio.replace(/\D/g, '')) - Number(formulario.costo.replace(/\D/g, ''))) }}
          por unidad ({{ porcentaje.format(margenFormulario) }} de margen)
        </p>
        <p v-else class="-mt-1 text-2xs text-ink-subtle">
          Sin el costo, este producto no entra en el cálculo de ganancias.
        </p>

        <div class="grid gap-1.5">
          <label for="categoria" class="text-xs font-semibold text-ink-muted">Categoría</label>
          <UiEntrada id="categoria" v-model="formulario.categoria" placeholder="Dulce" />
        </div>

        <div class="flex gap-2">
          <UiBoton variante="fantasma" @click="cerrar">Cancelar</UiBoton>
          <UiBoton type="submit" class="flex-1" :cargando="trabajando">Guardar</UiBoton>
        </div>
      </form>
    </UiTarjeta>

    <!-- ───────── Categorías ───────── -->
    <UiTarjeta titulo="Categorías" sin-relleno class="mb-5">
      <ul class="divide-y divide-line/60">
        <li v-for="c in cats ?? []" :key="c.nombre" class="px-5 py-3">
          <div class="flex items-center gap-3">
            <div class="min-w-0 flex-1">
              <p class="text-sm font-semibold">{{ c.nombre }}</p>
              <p v-if="c.descripcion" class="text-xs text-ink-subtle">{{ c.descripcion }}</p>
              <p v-else class="text-xs text-ink-subtle">Sin nota</p>
            </div>
            <UiBoton variante="fantasma" tamano="sm" @click="abrirCategoria(c)">Editar</UiBoton>
          </div>

          <div v-if="catAbierta === c.nombre" class="mt-3 grid gap-3">
            <div class="grid gap-1.5">
              <label class="text-xs font-semibold text-ink-muted">
                Nota para el cliente <span class="font-normal text-ink-subtle">(opcional)</span>
              </label>
              <UiEntrada
                v-model="catForm.descripcion"
                placeholder="Puedes elegir tu bebida en agua o en aguapanela: valen lo mismo."
              />
            </div>
            <div class="grid gap-1.5">
              <label class="text-xs font-semibold text-ink-muted">Orden en el menú</label>
              <UiEntrada v-model.number="catForm.orden" type="number" min="0" />
            </div>
            <div class="flex gap-2">
              <UiBoton variante="fantasma" tamano="sm" @click="catAbierta = null">Cancelar</UiBoton>
              <UiBoton tamano="sm" class="flex-1" @click="guardarCategoria">Guardar</UiBoton>
            </div>
          </div>
        </li>
        <li v-if="!cats?.length" class="px-5 py-6 text-center text-sm text-ink-muted">
          Aún no hay categorías. Se crean solas al escribirlas en un producto.
        </li>
      </ul>
    </UiTarjeta>

    <!-- ───────── Lista ───────── -->
    <ul class="clay divide-y divide-line/60 overflow-hidden rounded-(--radius-lg) border border-line/60 bg-surface">
      <li
        v-for="(p, i) in productos ?? []"
        :key="p.id"
        class="flex items-center gap-3 px-3 py-3"
        :class="!p.activo && 'opacity-55'"
      >
        <div class="flex shrink-0 flex-col">
          <button
            type="button"
            class="pressable grid size-6 place-items-center rounded text-ink-subtle hover:bg-sunken hover:text-ink disabled:opacity-30"
            :disabled="i === 0"
            :aria-label="`Subir ${p.nombre}`"
            @click="mover(i, -1)"
          >
            ▲
          </button>
          <button
            type="button"
            class="pressable grid size-6 place-items-center rounded text-ink-subtle hover:bg-sunken hover:text-ink disabled:opacity-30"
            :disabled="i === (productos?.length ?? 0) - 1"
            :aria-label="`Bajar ${p.nombre}`"
            @click="mover(i, 1)"
          >
            ▼
          </button>
        </div>

        <span class="grid size-10 shrink-0 place-items-center rounded-(--radius) bg-sunken text-lg" aria-hidden="true">
          {{ p.emoji || '🛒' }}
        </span>

        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-semibold">
            {{ p.nombre }}
            <span v-if="!p.activo" class="text-2xs font-normal text-ink-subtle">(fuera del menú)</span>
          </p>
          <p v-if="p.descripcion" class="truncate text-xs text-ink-subtle">
            {{ p.descripcion }}
          </p>
          <p class="tabular text-xs text-ink-muted">
            {{ formatoMoneda(p.precio) }}
            <template v-if="p.costo != null">
              · te cuesta {{ formatoMoneda(p.costo) }}
              <span :class="p.precio - p.costo >= 0 ? 'text-success' : 'text-danger'">
                (+{{ formatoMoneda(p.precio - p.costo) }})
              </span>
            </template>
            <span v-else class="text-warning-subtle-fg">· sin costo</span>
            <span v-if="p.categoria"> · {{ p.categoria }}</span>
          </p>
        </div>

        <div class="flex shrink-0 gap-1">
          <UiBoton variante="fantasma" tamano="sm" @click="abrirEdicion(p)">Editar</UiBoton>
          <UiBoton variante="fantasma" tamano="sm" @click="alternarActivo(p)">
            {{ p.activo ? 'Ocultar' : 'Mostrar' }}
          </UiBoton>
          <UiBoton variante="fantasma" tamano="sm" @click="borrar(p)">🗑</UiBoton>
        </div>
      </li>
    </ul>
  </div>
</template>
