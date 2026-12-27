// Server-only database client. Never import this from src/ (the browser bundle).
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import * as schema from './schema'

/** App traffic uses the pooled DATABASE_URL; one pool per server process. */
export function createDb(url = process.env.DATABASE_URL) {
  if (!url) throw new Error('DATABASE_URL is not set. Run `neon env pull` or set it in the environment.')
  const pool = new pg.Pool({ connectionString: url, max: 5 })
  return { db: drizzle(pool, { schema }), pool }
}

export type Db = ReturnType<typeof createDb>['db']
export { schema }
