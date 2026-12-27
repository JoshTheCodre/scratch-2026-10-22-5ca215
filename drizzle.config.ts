import { defineConfig } from 'drizzle-kit'

// Migrations need the direct (non-pooled) connection. Locally it comes from
// .env.local, which `neon link` / `neon checkout` write; elsewhere set it in the environment.
if (!process.env.DATABASE_URL_UNPOOLED) {
  try {
    process.loadEnvFile('.env.local')
  } catch {
    // No .env.local: `generate` still works offline.
  }
}
const url = process.env.DATABASE_URL_UNPOOLED

export default defineConfig({
  dialect: 'postgresql',
  schema: './db/schema.ts',
  out: './db/migrations',
  ...(url ? { dbCredentials: { url } } : {}),
  strict: true,
  verbose: true,
})
