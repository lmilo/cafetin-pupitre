import { useDb } from '../db/cliente'
import { config } from '../db/esquema'
import { PLANTILLA_POR_DEFECTO } from '../../shared/mensaje'

export default defineEventHandler(async (event) => {
  await exigirSesion(event)

  const [ajustes] = await useDb().select().from(config).limit(1)

  // Si la fila no existe todavia, se devuelven los valores por defecto en vez de
  // un 404: la pantalla de ajustes tiene que poder abrirse para crearla.
  return (
    ajustes ?? {
      id: 1,
      nombreVendedora: 'Mara',
      celularNequi: '',
      instruccionEfectivo: 'Deja la plata en la cajita de las monedas.',
      permiteCredito: true,
      mensajePlantilla: PLANTILLA_POR_DEFECTO,
      actualizadoEn: new Date()
    }
  )
})
