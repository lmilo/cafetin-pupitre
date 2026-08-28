import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  schema: './server/db/esquema.ts',
  out: './server/db/migraciones',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL!
  },
  verbose: true,
  strict: true
})
