import type { H3Event } from 'h3'
import type { ZodType } from 'zod'

export interface SesionUsuario {
  id: number
  nombre: string
  email: string
}

/**
 * Hay sesion o no la hay.
 *
 * En este sistema alcanza como unica guarda: la app tiene una sola usuaria, asi
 * que no existe el concepto de "acceso a un recurso ajeno". El dia que haya dos
 * vendedoras, esta funcion es el sitio donde entra el filtro por vendedor.
 */
export async function exigirSesion(event: H3Event): Promise<SesionUsuario> {
  const { user } = await requireUserSession(event)
  return user as unknown as SesionUsuario
}

/** Valida el cuerpo con Zod y devuelve un 400 legible cuando no cuadra */
export async function leerCuerpo<T>(event: H3Event, esquema: ZodType<T>): Promise<T> {
  const crudo = await readBody(event)
  const r = esquema.safeParse(crudo)
  if (!r.success) {
    throw errorApp(400, primerMensaje(r.error.issues), {
      campos: r.error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message }))
    })
  }
  return r.data
}

/** Igual que `leerCuerpo` pero sobre la query string */
export function leerQuery<T>(event: H3Event, esquema: ZodType<T>): T {
  const crudo = getQuery(event)
  const r = esquema.safeParse(crudo)
  if (!r.success) {
    throw errorApp(400, primerMensaje(r.error.issues), {
      campos: r.error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message }))
    })
  }
  return r.data
}

/**
 * El primer mensaje concreto, no un "revisa los datos" genérico.
 *
 * Los formularios de este sistema son de tres o cuatro campos y se llenan de
 * pie: decir exactamente qué está mal ahorra el viaje de ida y vuelta.
 */
function primerMensaje(issues: { message: string }[]): string {
  return issues[0]?.message ?? 'Revisa los datos del formulario'
}

/** Parametro de ruta numerico, o 400 */
export function idDeRuta(event: H3Event, nombre = 'id'): number {
  const crudo = getRouterParam(event, nombre)
  const id = Number(crudo)
  if (!Number.isInteger(id) || id <= 0) {
    throw errorApp(400, `Identificador inválido: ${crudo}`)
  }
  return id
}

/** Parametro de ruta validado con un esquema (el codigo del pedido) */
export function paramConEsquema<T>(event: H3Event, nombre: string, esquema: ZodType<T>): T {
  const crudo = getRouterParam(event, nombre)
  const r = esquema.safeParse(crudo)
  if (!r.success) throw errorApp(400, primerMensaje(r.error.issues))
  return r.data
}

export function noEncontrado(que: string): never {
  throw errorApp(404, `No existe ${que}`)
}
