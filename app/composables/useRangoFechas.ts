import { diaEnBogota, sumarDias } from '~~/shared/formato'

export type Preset = 'hoy' | '7d' | '30d' | 'mes' | 'libre'

export const PRESETS: { valor: Preset; etiqueta: string }[] = [
  { valor: 'hoy', etiqueta: 'Hoy' },
  { valor: '7d', etiqueta: '7 días' },
  { valor: '30d', etiqueta: '30 días' },
  { valor: 'mes', etiqueta: 'Este mes' }
]

/**
 * Rango de fechas del panel, siempre en dias del calendario de Bogota.
 *
 * Los presets se calculan sobre `diaEnBogota()` y no sobre `new Date()`: a las
 * 7 p.m. hora local el navegador ya podria estar en el dia siguiente segun UTC,
 * y "Hoy" mostraria una pantalla vacia justo en la franja de mas ventas.
 */
export function useRangoFechas(inicial: Preset = 'hoy') {
  const preset = ref<Preset>(inicial)
  const desde = ref(diaEnBogota())
  const hasta = ref(diaEnBogota())

  function aplicar(p: Preset) {
    preset.value = p
    const hoy = diaEnBogota()
    if (p === 'hoy') {
      desde.value = hoy
      hasta.value = hoy
    } else if (p === '7d') {
      desde.value = sumarDias(hoy, -6)
      hasta.value = hoy
    } else if (p === '30d') {
      desde.value = sumarDias(hoy, -29)
      hasta.value = hoy
    } else if (p === 'mes') {
      desde.value = `${hoy.slice(0, 7)}-01`
      hasta.value = hoy
    }
  }

  aplicar(inicial)

  /** Editar una fecha a mano saca del preset: ya no es "los últimos 7 días". */
  function marcarLibre() {
    preset.value = 'libre'
  }

  return { preset, desde, hasta, aplicar, marcarLibre }
}
