// House4Rent API: a Neon Function (Hono on Node 24) next to the branch's Postgres.
// The URL is public, so routes that touch private data verify the caller's Neon Auth token,
// and data is scoped to the token's user id, never to an id sent in the request.
import { eq, sql } from 'drizzle-orm'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { profiles } from '../db/schema'
import { normalizePhone } from '../src/lib/phone'
import { db, pgError, pool, requireUser, uid, type Vars } from './core'
import flatmates from './flatmates'

export { normalizePhone }

const allowedOrigins = new Set(
  (process.env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
)

const app = new Hono<Vars>()

app.use(
  '*',
  cors({
    origin: (origin) => (allowedOrigins.has(origin) ? origin : null),
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Authorization', 'Content-Type'],
    maxAge: 600,
  }),
)

app.get('/health', (c) => c.json({ ok: true }))

type ProfileRow = typeof profiles.$inferSelect
const publicProfile = (p: ProfileRow) => ({
  id: p.id,
  name: p.name,
  phone: p.phone,
  email: p.email,
  sellerType: p.sellerType,
  verified: p.verifiedAt !== null,
  createdAt: p.createdAt,
})

/** The account email: from the token when present, otherwise from Neon Auth's user table on this branch. */
async function accountEmail(userId: string, claims: Vars['Variables']['claims']): Promise<string | null> {
  if (typeof claims?.email === 'string' && claims.email) return claims.email
  const r = await pool.query<{ email: string }>('select email from neon_auth."user" where id = $1', [userId])
  return r.rows[0]?.email ?? null
}

app.get('/me', requireUser, async (c) => {
  const [p] = await db.select().from(profiles).where(eq(profiles.id, uid(c))).limit(1)
  if (!p) return c.json({ error: 'no_profile' }, 404)
  if (p.bannedAt) return c.json({ error: 'banned' }, 403)
  return c.json(publicProfile(p))
})

/** Create or update the caller's own profile: { name, phone? }. */
app.put('/me', requireUser, async (c) => {
  const body = await c.req.json().catch(() => null)
  if (!body || typeof body !== 'object') return c.json({ error: 'invalid_body' }, 400)
  const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : ''
  if (name.length < 2 || name.length > 80) return c.json({ error: 'invalid_name', message: 'Enter your full name (2 to 80 characters).' }, 400)
  // Omitted phone keeps the saved number; an empty string clears it.
  const phoneGiven = typeof body.phone === 'string'
  let phone: string | null = null
  if (phoneGiven && body.phone.trim()) {
    phone = normalizePhone(body.phone)
    if (!phone) return c.json({ error: 'invalid_phone', message: 'Enter a valid phone number, e.g. 0803 000 0000.' }, 400)
  }

  const userId = uid(c)
  const email = await accountEmail(userId, c.get('claims'))
  try {
    const [p] = await db
      .insert(profiles)
      .values({ id: userId, name, phone, email })
      .onConflictDoUpdate({ target: profiles.id, set: { name, email, ...(phoneGiven ? { phone } : {}), updatedAt: sql`now()` } })
      .returning()
    if (p!.bannedAt) return c.json({ error: 'banned' }, 403)
    return c.json(publicProfile(p!))
  } catch (e) {
    const err = pgError(e)
    if (err.code === '23505' && err.constraint === 'profiles_phone_key')
      return c.json({ error: 'phone_taken', message: 'That phone number is already on another account.' }, 409)
    if (err.code === '23505' && err.constraint === 'profiles_email_key')
      return c.json({ error: 'email_taken', message: 'That email is already on another account.' }, 409)
    throw e
  }
})

app.route('/flatmates', flatmates)

app.notFound((c) => c.json({ error: 'not_found' }, 404))
app.onError((e, c) => {
  console.error(e)
  return c.json({ error: 'server_error' }, 500)
})

export default app
