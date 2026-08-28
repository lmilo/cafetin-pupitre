import bcrypt from 'bcryptjs'
import { eq, sql } from 'drizzle-orm'
import { useDb } from '../../db/cliente'
import { usuarios } from '../../db/esquema'
import { cambiarClaveEntrada } from '../../../shared/esquemas'

/**
 * Cambiar la contraseña.
 *
 * Pide la actual aunque ya haya sesion. No es burocracia: si alguien se sienta
 * frente a un panel abierto, sin este paso puede cambiar la clave y quedarse con
 * la cuenta. Tener la sesion prueba que entraste; escribir la clave actual
 * prueba que eres tu.
 */
export default defineEventHandler(async (event) => {
  const sesion = await exigirSesion(event)
  // El mismo freno del login: sin el, un panel abierto y desatendido es un sitio
  // donde probar contraseñas sin coste.
  frenarAbuso(event, 'login')

  const { claveActual, claveNueva } = await leerCuerpo(event, cambiarClaveEntrada)

  const db = useDb()
  const [usuario] = await db.select().from(usuarios).where(eq(usuarios.id, sesion.id)).limit(1)
  if (!usuario) noEncontrado('la cuenta')

  if (!(await bcrypt.compare(claveActual, usuario.hashClave))) {
    throw errorApp(401, 'La contraseña actual no es correcta')
  }

  if (await bcrypt.compare(claveNueva, usuario.hashClave)) {
    throw errorApp(400, 'La contraseña nueva es igual a la actual')
  }

  /**
   * Subir `version_sesion` en la misma sentencia que el hash.
   *
   * Es lo que echa a todas las sesiones abiertas, incluida la de quien está
   * haciendo el cambio. Va junto al hash a proposito: dos sentencias abren una
   * ventana en la que la clave ya cambio pero las sesiones viejas siguen
   * valiendo, que es exactamente el hueco que esto viene a cerrar.
   */
  await db
    .update(usuarios)
    .set({
      hashClave: await bcrypt.hash(claveNueva, 10),
      versionSesion: sql`${usuarios.versionSesion} + 1`
    })
    .where(eq(usuarios.id, sesion.id))

  olvidarIntentos(event, 'login')

  // La sesion propia tambien muere: hay que volver a entrar con la nueva. Es
  // ademas la confirmacion mas clara de que el cambio surtio efecto.
  await clearUserSession(event)

  return { ok: true }
})
