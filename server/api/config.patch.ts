import { useDb } from '../db/cliente'
import { config } from '../db/esquema'
import { configEntrada } from '../../shared/esquemas'

export default defineEventHandler(async (event) => {
  await exigirSesion(event)
  const datos = await leerCuerpo(event, configEntrada)

  // `id: 1` fijo con upsert: la tabla tiene un CHECK de fila unica, asi que esto
  // crea la configuracion la primera vez y la actualiza siempre despues, sin
  // ramas ni comprobaciones previas.
  const [guardado] = await useDb()
    .insert(config)
    .values({ id: 1, ...datos, actualizadoEn: new Date() })
    .onConflictDoUpdate({
      target: config.id,
      // Sin `permiteCredito` en el cuerpo no se toca: un guardado parcial no
      // puede apagarle el fiado sin que ella lo haya pedido.
      set: { ...datos, actualizadoEn: new Date() }
    })
    .returning()

  return guardado
})
