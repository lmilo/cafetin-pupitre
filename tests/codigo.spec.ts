import { describe, expect, it } from 'vitest'
import {
  ALFABETO,
  LARGO_CODIGO,
  codigoLegible,
  esCodigoValido,
  generarCodigo,
  normalizarCodigo
} from '~~/shared/codigo'

describe('alfabeto', () => {
  it('no contiene ningún carácter ambiguo', () => {
    // El codigo se dicta en voz alta y se compara a ojo contra una lista. Un 0
    // que se lee como O manda a Mara al pedido equivocado.
    for (const c of '0O1IL') {
      expect(ALFABETO, `el alfabeto no debería contener "${c}"`).not.toContain(c)
    }
  })

  it('tiene suficientes combinaciones para no colisionar en la práctica', () => {
    expect(ALFABETO.length ** LARGO_CODIGO).toBeGreaterThan(500_000)
  })
})

describe('generarCodigo', () => {
  it('genera códigos del largo correcto y con el alfabeto válido', () => {
    for (let i = 0; i < 500; i++) {
      const c = generarCodigo()
      expect(c).toHaveLength(LARGO_CODIGO)
      expect(esCodigoValido(c)).toBe(true)
    }
  })

  it('usa el primer símbolo del alfabeto cuando el azar devuelve 0', () => {
    // La fuente de azar se inyecta justo para poder fijar el resultado y no
    // dejar el test a merced del azar.
    expect(generarCodigo(() => 0)).toBe(ALFABETO[0]!.repeat(LARGO_CODIGO))
  })

  it('nunca se sale del alfabeto aunque el azar devuelva casi 1', () => {
    // `Math.random()` es exclusivo en 1, pero 0.9999… no puede desbordar el
    // índice: sería `undefined` concatenado como "undefined".
    const c = generarCodigo(() => 0.999999999)
    expect(c).toBe(ALFABETO.at(-1)!.repeat(LARGO_CODIGO))
    expect(c).not.toContain('undefined')
  })
})

describe('esCodigoValido', () => {
  it('rechaza largos distintos y caracteres fuera del alfabeto', () => {
    expect(esCodigoValido('ABC')).toBe(false)
    expect(esCodigoValido('ABCDE')).toBe(false)
    expect(esCodigoValido('AB0C')).toBe(false)
    expect(esCodigoValido('abcd')).toBe(false)
    expect(esCodigoValido('ABCD')).toBe(true)
  })
})

describe('normalizarCodigo', () => {
  it('quita el # y los espacios, y sube a mayúsculas', () => {
    expect(normalizarCodigo('  #k7f2 ')).toBe('K7F2')
    expect(normalizarCodigo('k 7 f 2')).toBe('K7F2')
  })

  it('no inventa correcciones para caracteres ambiguos', () => {
    // Adivinar llevaría a Mara a un pedido equivocado con cara de acierto, que es
    // peor que decirle que no encontró nada.
    expect(normalizarCodigo('K0F2')).toBe('K0F2')
    expect(esCodigoValido(normalizarCodigo('K0F2'))).toBe(false)
  })

  it('corta lo que sobra en vez de devolver algo inválido por largo', () => {
    expect(normalizarCodigo('K7F2XXXX')).toBe('K7F2')
  })
})

describe('codigoLegible', () => {
  it('antepone el # con el que se muestra y viaja en el mensaje', () => {
    expect(codigoLegible('K7F2')).toBe('#K7F2')
  })
})
