import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const raiz = fileURLToPath(new URL('./', import.meta.url))

/**
 * Dos suites con costes muy distintos:
 *
 * - `unit`        funciones puras —totales, codigos, plantilla del mensaje,
 *                 formato de moneda, transiciones de estado—. Milisegundos.
 * - `integracion` levanta la app real contra una base aparte, para comprobar
 *                 que el servidor de verdad ignora el total que manda el
 *                 cliente y que las guardas del panel cierran.
 *
 * `pnpm test` corre las dos; `pnpm test:unit` solo la rapida, para iterar.
 *
 * Ojo: la de integracion no convive con el dev server. Las dos construyen sobre
 * el mismo `.nuxt` y el arranque del servidor de tests se cae con ECONNREFUSED.
 */
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          include: ['tests/*.spec.ts'],
          environment: 'node'
        },
        resolve: { alias: { '~~': raiz } }
      },
      {
        test: {
          name: 'integracion',
          include: ['tests/api/*.spec.ts'],
          environment: 'node',
          testTimeout: 60_000,
          hookTimeout: 180_000,
          // Cada archivo levanta su propia instancia de Nuxt contra una sola
          // base de datos: en paralelo se pisan el puerto y los datos.
          fileParallelism: false,
          pool: 'forks',
          poolOptions: { forks: { singleFork: true } },
          sequence: { concurrent: false },
          env: {
            DATABASE_URL_TEST:
              process.env.DATABASE_URL_TEST ??
              'postgresql://cafetin-pupitre:cafetin-pupitre@localhost:5440/cafetin_pupitre_test'
          }
        },
        resolve: { alias: { '~~': raiz } }
      }
    ]
  }
})
