import { calcularTotal, contarUnidades } from '~~/shared/pedido'

export interface ItemCarrito {
  productoId: number
  nombre: string
  emoji: string | null
  precioUnit: number
  cantidad: number
}

const CLAVE = 'cafetin-pupitre-carrito'

/**
 * Estado a nivel de modulo, no dentro del composable.
 *
 * El carrito lo tocan tres sitios a la vez —la lista del menu, la barra de
 * abajo y la pantalla de confirmacion— y tienen que ver el mismo. Un `ref`
 * creado dentro de la funcion daria un carrito distinto por componente.
 */
const items = ref<ItemCarrito[]>([])
let hidratado = false

/**
 * Carrito del cliente, persistido en `localStorage`.
 *
 * La persistencia no es una comodidad, es lo que hace que el sistema funcione.
 * El cliente arma su pedido, sale a la app de Nequi a transferir y vuelve al
 * navegador: en movil eso muchas veces recarga la pestaña. Sin esto vuelve a un
 * carrito vacio, y nadie lo arma dos veces — se va y compra en la cafeteria.
 *
 * (Una vez creado el pedido el carrito deja de importar: a partir de ahi el
 * estado vive en el servidor y la URL lleva el codigo. Esto solo cubre el tramo
 * anterior a confirmar.)
 */
export function useCarrito() {
  function hidratar() {
    // `localStorage` no existe en el servidor, y en modo privado o con las
    // cookies bloqueadas el acceso lanza. Que el carrito no se recuerde es
    // aceptable; que la pagina no cargue, no.
    if (hidratado || !import.meta.client) return
    hidratado = true
    try {
      const crudo = localStorage.getItem(CLAVE)
      if (!crudo) return
      const datos = JSON.parse(crudo)
      if (Array.isArray(datos)) items.value = datos.filter(esItemValido)
    } catch {
      // Un carrito corrupto se descarta en silencio: no hay nada que decirle al
      // cliente sobre esto.
    }
  }

  function guardar() {
    if (!import.meta.client) return
    try {
      if (items.value.length === 0) localStorage.removeItem(CLAVE)
      else localStorage.setItem(CLAVE, JSON.stringify(items.value))
    } catch {
      // Cuota llena o almacenamiento bloqueado: se sigue con el carrito en
      // memoria, que cubre la sesion actual.
    }
  }

  function agregar(producto: { id: number; nombre: string; emoji: string | null; precio: number }) {
    const actual = items.value.find((i) => i.productoId === producto.id)
    if (actual) {
      // El tope coincide con el del esquema de validacion del servidor: llegar
      // al limite en pantalla es mejor que un error al confirmar.
      if (actual.cantidad < 50) actual.cantidad++
    } else {
      items.value.push({
        productoId: producto.id,
        nombre: producto.nombre,
        emoji: producto.emoji,
        precioUnit: producto.precio,
        cantidad: 1
      })
    }
    guardar()
  }

  function quitar(productoId: number) {
    const i = items.value.findIndex((x) => x.productoId === productoId)
    if (i === -1) return
    const item = items.value[i]!
    if (item.cantidad > 1) item.cantidad--
    else items.value.splice(i, 1)
    guardar()
  }

  function eliminar(productoId: number) {
    items.value = items.value.filter((i) => i.productoId !== productoId)
    guardar()
  }

  function vaciar() {
    items.value = []
    guardar()
  }

  function cantidadDe(productoId: number): number {
    return items.value.find((i) => i.productoId === productoId)?.cantidad ?? 0
  }

  return {
    items: readonly(items),
    total: computed(() => calcularTotal(items.value)),
    unidades: computed(() => contarUnidades(items.value)),
    vacio: computed(() => items.value.length === 0),
    hidratar,
    agregar,
    quitar,
    eliminar,
    vaciar,
    cantidadDe,
    /** Lo unico que viaja al servidor: que producto y cuantos. Nunca precios. */
    aLineas: () => items.value.map((i) => ({ productoId: i.productoId, cantidad: i.cantidad }))
  }
}

function esItemValido(x: unknown): x is ItemCarrito {
  if (typeof x !== 'object' || x === null) return false
  const i = x as Record<string, unknown>
  return (
    typeof i.productoId === 'number' &&
    typeof i.nombre === 'string' &&
    typeof i.precioUnit === 'number' &&
    typeof i.cantidad === 'number' &&
    i.cantidad > 0
  )
}
