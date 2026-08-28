/**
 * Formato de moneda y fechas colombianas.
 *
 * Los formateadores se crean una vez a nivel de modulo: construir un
 * `Intl.NumberFormat` es caro y aqui se llaman una vez por linea de pedido en
 * listas que pueden tener cientos de filas.
 */

export const ZONA = 'America/Bogota'

/**
 * Sin decimales. Colombia no usa centavos, y `$3.500,00` en una tienda de
 * escaleras es ruido que no dice nada.
 */
const cop = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0
})

const numero = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 })

export function formatoMoneda(valor: number | null | undefined): string {
  return cop.format(valor ?? 0)
}

export function formatoNumero(valor: number | null | undefined): string {
  return numero.format(valor ?? 0)
}

/**
 * Solo los digitos, para pegar en Nequi. La app de Nequi no acepta el numero
 * con espacios ni con el prefijo del pais.
 */
export function celularCrudo(celular: string): string {
  return celular.replace(/\D/g, '').slice(-10)
}

/** `300 123 4567` — se lee y se compara de un ojeada, no se pega asi. */
export function celularLegible(celular: string): string {
  const d = celularCrudo(celular)
  if (d.length !== 10) return celular
  return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`
}

/**
 * Enlace de WhatsApp con mensaje pre-escrito.
 *
 * Portado de `motila/web/app/utils/format.ts`: normaliza el celular colombiano
 * a prefijo 57, porque `wa.me` sin indicativo abre un chat con un numero que no
 * existe y el cliente no entiende por que.
 */
export function enlaceWhatsapp(celular: string, texto = ''): string {
  const limpio = celular.replace(/\D/g, '')
  const completo = limpio.length === 10 ? `57${limpio}` : limpio
  return `https://wa.me/${completo}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`
}

const hora = new Intl.DateTimeFormat('es-CO', {
  timeZone: ZONA,
  hour: '2-digit',
  minute: '2-digit',
  hour12: true
})

const fechaCorta = new Intl.DateTimeFormat('es-CO', {
  timeZone: ZONA,
  day: '2-digit',
  month: 'short'
})

const fechaHora = new Intl.DateTimeFormat('es-CO', {
  timeZone: ZONA,
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true
})

export function formatoHora(fecha: Date | string): string {
  return hora.format(new Date(fecha))
}

export function formatoFechaCorta(fecha: Date | string): string {
  return fechaCorta.format(new Date(fecha))
}

export function formatoFechaHora(fecha: Date | string): string {
  return fechaHora.format(new Date(fecha))
}

/**
 * `YYYY-MM-DD` del dia en Bogota, no en UTC.
 *
 * Es el bug clasico de este pais: a las 7 p.m. de Colombia ya es el dia
 * siguiente en UTC, asi que un filtro de "hoy" calculado en UTC sale vacio
 * justo en la franja en la que mas se vende.
 */
export function diaEnBogota(momento: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(momento)
}

/**
 * Instante UTC en el que empieza un dia de Bogota.
 *
 * Colombia es UTC-5 fijo y no tiene horario de verano, asi que el desplazamiento
 * es constante y no hace falta una libreria de zonas horarias para esto.
 */
export function inicioDiaBogota(dia: string): Date {
  return new Date(`${dia}T00:00:00-05:00`)
}

/** Instante UTC en el que termina un dia de Bogota (exclusivo). */
export function finDiaBogota(dia: string): Date {
  const d = inicioDiaBogota(dia)
  d.setUTCDate(d.getUTCDate() + 1)
  return d
}

/** `dia + n` en el calendario, sin tocar zonas horarias. */
export function sumarDias(dia: string, n: number): string {
  const d = new Date(`${dia}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function diasEntre(desde: string, hasta: string): number {
  const a = new Date(`${desde}T12:00:00Z`).getTime()
  const b = new Date(`${hasta}T12:00:00Z`).getTime()
  return Math.round((b - a) / 86_400_000)
}
