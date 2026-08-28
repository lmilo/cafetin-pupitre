import { migrate } from 'drizzle-orm/postgres-js/migrator'
import { closeDb, useDb } from './cliente'

/**
 * Se corre a mano antes de desplegar, NO en el arranque de la app.
 *
 * gestor-fincas migra en un plugin de Nitro porque corre en un contenedor de
 * vida larga que arranca una vez. Aqui cada peticion puede arrancar una funcion
 * nueva: migrar en el arranque seria intentar migrar en cada arranque en frio,
 * con varias instancias compitiendo por el mismo lock.
 */
await migrate(useDb(), { migrationsFolder: './server/db/migraciones' })
console.log('Migraciones aplicadas')
await closeDb()
