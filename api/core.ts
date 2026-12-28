// Shared pieces of the API: the database pool and sign-in checks.
import { attachDatabasePool } from '@neon/functions'
import { drizzle } from 'drizzle-orm/node-postgres'
import type { Context } from 'hono'
import { createMiddleware } from 'hono/factory'
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose'
import pg from 'pg'

function required(name: string) {
  const v = process.env[name]
  if (!v) throw new Error(`${name} is not set. Is Neon Auth enabled on this branch?`)
  return v
}

export const pool = new pg.Pool({ connectionString: required('DATABASE_URL'), max: 5 })
attachDatabasePool(pool)
export const db = drizzle(pool)

const jwks = createRemoteJWKSet(new URL(required('NEON_AUTH_JWKS_URL')))
const issuer = new URL(required('NEON_AUTH_BASE_URL')).origin

export type Claims = JWTPayload & { email?: unknown; name?: unknown }
/** `userId` is set by requireUser, and by optionalUser when a valid token came with the request. */
export type Vars = { Variables: { userId: string | undefined; claims: Claims | undefined } }

async function verify(header: string | undefined): Promise<{ ok: true; payload: Claims & { sub: string } } | { ok: false; status: 401 | 403; error: string }> {
  if (!header?.toLowerCase().startsWith('bearer ')) return { ok: false, status: 401, error: 'unauthorized' }
  try {
    const { payload } = await jwtVerify(header.slice(7), jwks, { issuer })
    if (!payload.sub) return { ok: false, status: 401, error: 'unauthorized' }
    // Banned in Neon Auth (admin plugin): refuse before touching data.
    if (payload.banned === true) return { ok: false, status: 403, error: 'banned' }
    return { ok: true, payload: payload as Claims & { sub: string } }
  } catch {
    return { ok: false, status: 401, error: 'unauthorized' }
  }
}

export const requireUser = createMiddleware<Vars>(async (c, next) => {
  const r = await verify(c.req.header('authorization'))
  if (!r.ok) return c.json({ error: r.error }, r.status)
  c.set('userId', r.payload.sub)
  c.set('claims', r.payload)
  await next()
})

/** Public routes that say a little more to a signed-in viewer (e.g. "this is your post"). A bad token is an error, not "signed out". */
export const optionalUser = createMiddleware<Vars>(async (c, next) => {
  if (c.req.header('authorization')) {
    const r = await verify(c.req.header('authorization'))
    if (!r.ok) return c.json({ error: r.error }, r.status)
    c.set('userId', r.payload.sub)
    c.set('claims', r.payload)
  }
  await next()
})

/** The signed-in user's id. Only call behind requireUser. */
export const uid = (c: Context<Vars>) => {
  const id = c.get('userId')
  if (!id) throw new Error('uid() used without requireUser')
  return id
}

/** Drizzle wraps driver errors; the Postgres code and constraint are on `cause`. */
export const pgError = (e: unknown) => ((e as { cause?: unknown }).cause ?? e) as { code?: string; constraint?: string }
