import bcrypt from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { useDb } from '../../db/cliente'
import { usuarios } from '../../db/esquema'
import { loginEntrada } from '../../../shared/esquemas'

/**
 * Hash de descarte con el que se compara cuando el correo no existe.
 *
 * Sin esto, un correo desconocido responde en 2 ms y uno real en 100 ms, y esa
 * diferencia dice cual de los dos es la cuenta de verdad. Comparar siempre
 * contra algo iguala los tiempos.
 */
const HASH_FANTASMA = '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy'

export default defineEventHandler(async (event) => {
  frenarAbuso(event, 'login')

  const { email, clave } = await leerCuerpo(event, loginEntrada)

  const db = useDb()
  const [usuario] = await db.select().from(usuarios).where(eq(usuarios.email, email)).limit(1)

  const coincide = await bcrypt.compare(clave, usuario?.hashClave ?? HASH_FANTASMA)

  // Un solo mensaje para los dos casos: decir "ese correo no existe" le regala a
  // quien prueba la mitad del trabajo.
  if (!usuario || !coincide) {
    throw errorApp(401, 'Correo o contraseña incorrectos')
  }

  await setUserSession(event, {
    user: {
      id: usuario.id,
      nombre: usuario.nombre,
      email: usuario.email,
      versionSesion: usuario.versionSesion
    }
  })

  olvidarIntentos(event, 'login')

  return { nombre: usuario.nombre }
})
