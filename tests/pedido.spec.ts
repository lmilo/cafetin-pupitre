import { describe, expect, it } from 'vitest'
import { calcularTotal, contarUnidades, puedeTransicionar } from '~~/shared/pedido'

describe('calcularTotal', () => {
  it('suma precio por cantidad de cada línea', () => {
    expect(
      calcularTotal([
        { precioUnit: 3000, cantidad: 2 },
        { precioUnit: 3000, cantidad: 1 }
      ])
    ).toBe(9000)
  })

  it('un carrito vacío vale cero, no NaN', () => {
    expect(calcularTotal([])).toBe(0)
  })

  it('no arrastra decimales: en Colombia los precios son enteros', () => {
    expect(calcularTotal([{ precioUnit: 833, cantidad: 3 }])).toBe(2499)
    expect(Number.isInteger(calcularTotal([{ precioUnit: 833, cantidad: 3 }]))).toBe(true)
  })
})

describe('contarUnidades', () => {
  it('cuenta unidades, no líneas', () => {
    expect(contarUnidades([{ cantidad: 2 }, { cantidad: 3 }])).toBe(5)
  })
})

describe('puedeTransicionar', () => {
  it('permite el camino normal del autoservicio', () => {
    expect(puedeTransicionar('pendiente', 'reportada')).toBe(true)
    expect(puedeTransicionar('reportada', 'verificada')).toBe(true)
  })

  it('permite anular desde cualquier estado vivo', () => {
    expect(puedeTransicionar('pendiente', 'anulada')).toBe(true)
    expect(puedeTransicionar('reportada', 'anulada')).toBe(true)
    expect(puedeTransicionar('verificada', 'anulada')).toBe(true)
  })

  it('no deja verificar lo que nadie reportó', () => {
    // Mara no puede confirmar que le llegó plata de un carrito que el cliente
    // abandonó sin decir nunca que había pagado.
    expect(puedeTransicionar('pendiente', 'verificada')).toBe(false)
  })

  it('no resucita un pedido anulado', () => {
    expect(puedeTransicionar('anulada', 'verificada')).toBe(false)
    expect(puedeTransicionar('anulada', 'reportada')).toBe(false)
    expect(puedeTransicionar('anulada', 'pendiente')).toBe(false)
  })

  it('no permite verificar dos veces', () => {
    // Un doble toque en la bandeja no puede pasar por una segunda venta.
    expect(puedeTransicionar('verificada', 'verificada')).toBe(false)
  })

  it('no deja retroceder de verificada a reportada', () => {
    expect(puedeTransicionar('verificada', 'reportada')).toBe(false)
  })
})
