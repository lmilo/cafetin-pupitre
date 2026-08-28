import { describe, expect, it } from 'vitest'
import {
  celularCrudo,
  celularLegible,
  diaEnBogota,
  diasEntre,
  enlaceWhatsapp,
  finDiaBogota,
  formatoMoneda,
  inicioDiaBogota,
  sumarDias
} from '~~/shared/formato'

describe('formatoMoneda', () => {
  it('no muestra centavos: Colombia no los usa', () => {
    expect(formatoMoneda(3000)).not.toContain(',00')
    expect(formatoMoneda(3000)).toContain('3.000')
  })

  it('un valor nulo vale cero, no "NaN"', () => {
    expect(formatoMoneda(null)).toContain('0')
    expect(formatoMoneda(undefined)).toContain('0')
    expect(formatoMoneda(null)).not.toContain('NaN')
  })

  it('usa el punto como separador de miles, como se escribe aquí', () => {
    expect(formatoMoneda(1234567)).toContain('1.234.567')
  })
})

describe('celular', () => {
  it('deja solo los dígitos para pegar en Nequi', () => {
    expect(celularCrudo('300 123 4567')).toBe('3001234567')
    expect(celularCrudo('+57 300 123 4567')).toBe('3001234567')
  })

  it('agrupa para leerlo de un vistazo', () => {
    expect(celularLegible('3001234567')).toBe('300 123 4567')
  })
})

describe('enlaceWhatsapp', () => {
  it('agrega el indicativo 57 a un celular de 10 dígitos', () => {
    // Sin indicativo, `wa.me` abre un chat con un número que no existe.
    expect(enlaceWhatsapp('3001234567')).toBe('https://wa.me/573001234567')
  })

  it('no duplica el indicativo si ya viene', () => {
    expect(enlaceWhatsapp('+57 300 123 4567')).toBe('https://wa.me/573001234567')
  })

  it('codifica el mensaje para que los saltos de línea sobrevivan', () => {
    const url = enlaceWhatsapp('3001234567', 'Hola\nPedido #K7F2')
    expect(url).toContain('%0A')
    expect(url).toContain('%23K7F2')
  })
})

/**
 * El bloque que importa: Colombia es UTC-5 y a las 7 p.m. hora local el reloj
 * UTC ya está en el día siguiente. Un "hoy" mal calculado deja la pantalla
 * vacía justo en la franja de más ventas.
 */
describe('días en Bogotá', () => {
  it('a las 7 p.m. de Colombia sigue siendo el mismo día, aunque en UTC ya no', () => {
    // 2026-08-28T00:34Z es 2026-08-27 19:34 en Bogotá.
    const momento = new Date('2026-08-28T00:34:00Z')
    expect(momento.toISOString().slice(0, 10)).toBe('2026-08-28')
    expect(diaEnBogota(momento)).toBe('2026-08-27')
  })

  it('a las 11:59 p.m. de Colombia todavía es el mismo día', () => {
    expect(diaEnBogota(new Date('2026-08-28T04:59:00Z'))).toBe('2026-08-27')
  })

  it('a medianoche de Colombia ya cambió el día', () => {
    expect(diaEnBogota(new Date('2026-08-28T05:00:00Z'))).toBe('2026-08-28')
  })

  it('el día empieza a las 05:00 UTC y termina 24 horas después', () => {
    expect(inicioDiaBogota('2026-08-27').toISOString()).toBe('2026-08-27T05:00:00.000Z')
    expect(finDiaBogota('2026-08-27').toISOString()).toBe('2026-08-28T05:00:00.000Z')
  })

  it('un pedido de las 11:59 p.m. cae dentro del día que le toca', () => {
    const pedido = new Date('2026-08-28T04:59:00Z')
    expect(pedido >= inicioDiaBogota('2026-08-27')).toBe(true)
    expect(pedido < finDiaBogota('2026-08-27')).toBe(true)
  })
})

describe('aritmética de días', () => {
  it('suma y resta sin corrimientos', () => {
    expect(sumarDias('2026-08-27', 1)).toBe('2026-08-28')
    expect(sumarDias('2026-08-27', -1)).toBe('2026-08-26')
  })

  it('cruza fin de mes y fin de año', () => {
    expect(sumarDias('2026-08-31', 1)).toBe('2026-09-01')
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01')
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('cuenta la diferencia entre dos días', () => {
    expect(diasEntre('2026-08-27', '2026-08-27')).toBe(0)
    expect(diasEntre('2026-08-01', '2026-08-31')).toBe(30)
  })
})
