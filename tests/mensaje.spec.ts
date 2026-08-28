import { describe, expect, it } from 'vitest'
import { PLANTILLA_POR_DEFECTO, armarMensaje } from '~~/shared/mensaje'
import { formatoMoneda } from '~~/shared/formato'

/** `formatoMoneda` usa espacio duro; escribirlo a mano no coincide nunca. */
const NUEVE_MIL = formatoMoneda(9000)

const DATOS = {
  nombreVendedora: 'Mara',
  codigo: 'K7F2',
  lineas: [
    { nombre: 'Brownie', cantidad: 2, precioUnit: 3000 },
    { nombre: 'Gaseosa', cantidad: 1, precioUnit: 3000 }
  ],
  total: 9000,
  metodoPago: 'transferencia' as const
}

describe('armarMensaje', () => {
  it('incluye el código: sin él Mara no puede conciliar nada', () => {
    // Es la razón de existir del código. Sin esta línea, Mara recibe "compré unos
    // productos" y tiene que buscar a mano cuál de los pedidos de la última hora es.
    expect(armarMensaje(DATOS)).toContain('#K7F2')
  })

  it('lista cada producto con su cantidad y su subtotal', () => {
    const m = armarMensaje(DATOS)
    expect(m).toContain('2× Brownie')
    expect(m).toContain('6.000')
    expect(m).toContain('1× Gaseosa')
  })

  it('dice el total y el método de pago', () => {
    const m = armarMensaje(DATOS)
    expect(m).toContain('9.000')
    expect(m).toContain('Transferencia')
  })

  it('saluda con el nombre de la vendedora', () => {
    expect(armarMensaje({ ...DATOS, nombreVendedora: 'Sofi' })).toContain('Sofi')
  })

  it('dice "Efectivo" cuando se paga en efectivo', () => {
    expect(armarMensaje({ ...DATOS, metodoPago: 'efectivo' })).toContain('Efectivo')
  })

  it('un fiado no dice que pagó: diría lo contrario de lo que pasó', () => {
    const m = armarMensaje({ ...DATOS, metodoPago: 'credito', deudorNombre: 'Ana Ruiz' })
    expect(m).not.toContain('Pagué en')
    expect(m).toContain('fiado')
    expect(m).toContain('Ana Ruiz')
  })

  it('respeta una plantilla propia', () => {
    const m = armarMensaje(DATOS, 'Pagué {total} de {codigo} por {metodo}')
    expect(m).toBe('Pagué $ 9.000 de #K7F2 por Transferencia')
  })

  it('reemplaza un marcador repetido en toda la plantilla', () => {
    expect(armarMensaje(DATOS, '{codigo} y otra vez {codigo}')).toBe('#K7F2 y otra vez #K7F2')
  })

  it('una plantilla propia SIN {deudor} no se usa para un fiado', () => {
    // El bug que esto fija: la siembra guardaba la plantilla por defecto como si
    // fuera personalizada, así que el fiado terminaba diciendo "Pagué en: Fiado"
    // —lo contrario de lo que pasó— y Mara habría dado por cobrada una deuda.
    const suya = 'Hola {vendedora}, pagué {total} de {codigo} por {metodo}'
    const fiado = armarMensaje(
      { ...DATOS, metodoPago: 'credito', deudorNombre: 'Ana Ruiz' },
      suya
    )
    expect(fiado).not.toContain('pagué')
    expect(fiado).toContain('fiado')
    expect(fiado).toContain('Ana Ruiz')

    // Y para un pago de verdad su plantilla se respeta.
    expect(armarMensaje(DATOS, suya)).toBe(
      `Hola Mara, pagué ${NUEVE_MIL} de #K7F2 por Transferencia`
    )
  })

  it('una plantilla propia CON {deudor} sí manda: pensó en el fiado', () => {
    const suya = '{deudor} debe {total} del pedido {codigo}'
    expect(
      armarMensaje({ ...DATOS, metodoPago: 'credito', deudorNombre: 'Ana Ruiz' }, suya)
    ).toBe(`Ana Ruiz debe ${NUEVE_MIL} del pedido #K7F2`)
  })

  it('una plantilla vacía significa "sin personalizar", no "mensaje vacío"', () => {
    // Mara puede borrar el campo en ajustes; eso no puede dejar al cliente
    // mandando un WhatsApp en blanco.
    expect(armarMensaje(DATOS, '')).toBe(armarMensaje(DATOS, PLANTILLA_POR_DEFECTO))
    expect(armarMensaje(DATOS, '   ')).toContain('#K7F2')
    expect(armarMensaje(DATOS, null)).toContain('#K7F2')
  })

  it('no deja marcadores sin reemplazar', () => {
    expect(armarMensaje(DATOS)).not.toMatch(/\{[a-z]+\}/)
  })
})
