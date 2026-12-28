// Flatmate finder routes, mounted at /flatmates.
// Browsing is public. Posting, revealing a number and reporting need a signed-in user,
// and every write is scoped to the token's user id, never to an id in the request.
import { and, count, desc, eq, gt, inArray, isNull, ne, or, sql, type SQL } from 'drizzle-orm'
import { Hono } from 'hono'
import { flatmateContacts, flatmatePosts, profiles, reports } from '../db/schema'
import { campusBySlug } from '../src/data/campuses'
import { ALL_CITIES, cityBySlug, stateBySlug } from '../src/data/locations'
import {
  FLATMATE_KINDS,
  FLATMATE_LIMITS as FM,
  FLATMATE_REPORT_REASONS,
  GENDERS,
  validateFlatmate,
  type FlatmatePost,
} from '../src/lib/flatmates'
import { db, optionalUser, pgError, requireUser, uid, type Vars } from './core'

const PAGE = 24
const ID = '/:id{[0-9]{1,15}}'
const r = new Hono<Vars>()

const cols = {
  p: flatmatePosts,
  name: profiles.name,
  memberSince: profiles.createdAt,
  verifiedAt: profiles.verifiedAt,
  bannedAt: profiles.bannedAt,
}
type Row = { p: typeof flatmatePosts.$inferSelect; name: string; memberSince: Date; verifiedAt: Date | null; bannedAt: Date | null }

const base = () => db.select(cols).from(flatmatePosts).innerJoin(profiles, eq(profiles.id, flatmatePosts.userId))
/** Public posts: open, not expired, poster not banned. */
const live = () => and(eq(flatmatePosts.status, 'active'), gt(flatmatePosts.expiresAt, sql`now()`), isNull(profiles.bannedAt))
const renewSql = { status: 'active', bumpedAt: sql`now()`, expiresAt: sql.raw(`now() + interval '${FM.days} days'`), updatedAt: sql`now()` }

function toPost(row: Row, viewer?: string): FlatmatePost {
  const p = row.p
  return {
    id: p.id,
    kind: p.kind as FlatmatePost['kind'],
    city: p.city,
    area: p.area,
    campus: p.campus,
    space: p.space as FlatmatePost['space'],
    rent: p.rent,
    rentUnit: p.rentUnit as FlatmatePost['rentUnit'],
    moveIn: p.moveIn,
    gender: p.gender as FlatmatePost['gender'],
    wantedGender: p.wantedGender as FlatmatePost['wantedGender'],
    occupation: p.occupation as FlatmatePost['occupation'],
    tags: p.tags,
    about: p.about,
    status: p.status as FlatmatePost['status'],
    expired: p.expiresAt.getTime() <= Date.now(),
    createdAt: p.createdAt.toISOString(),
    bumpedAt: p.bumpedAt.toISOString(),
    expiresAt: p.expiresAt.toISOString(),
    poster: { firstName: row.name.split(' ')[0] ?? row.name, memberSince: row.memberSince.toISOString(), verified: row.verifiedAt !== null },
    ...(viewer && viewer === p.userId ? { mine: true } : {}),
  }
}

const invalid = (errors: Record<string, string | undefined>) => ({ error: 'invalid', errors, message: Object.values(errors).find(Boolean) ?? 'Check the form.' })

/** The caller's live posts other than `except`. */
async function liveCount(userId: string, except?: number) {
  const [row] = await db
    .select({ n: count() })
    .from(flatmatePosts)
    .where(
      and(
        eq(flatmatePosts.userId, userId),
        eq(flatmatePosts.status, 'active'),
        gt(flatmatePosts.expiresAt, sql`now()`),
        except === undefined ? undefined : ne(flatmatePosts.id, except),
      ),
    )
  return row?.n ?? 0
}

const tooMany = { error: 'too_many_posts', message: `You can have ${FM.maxActive} live posts at a time. Close one first.` }

// ── Browse ──

r.get('/', async (c) => {
  const q = c.req.query()
  const conds: (SQL | undefined)[] = [live()]

  const place = q.place || ALL_CITIES
  if (place !== ALL_CITIES) {
    const city = cityBySlug(place)
    const state = stateBySlug(place)
    if (city) conds.push(eq(flatmatePosts.city, city.slug))
    else if (state) conds.push(inArray(flatmatePosts.city, state.cities))
    else return c.json({ error: 'invalid_place' }, 400)
  }
  if (q.campus) {
    const campus = campusBySlug(q.campus)
    if (!campus) return c.json({ error: 'invalid_campus' }, 400)
    // Tagged with the campus, or in one of the areas its students rent in.
    conds.push(or(eq(flatmatePosts.campus, campus.slug), and(eq(flatmatePosts.city, campus.city), inArray(flatmatePosts.area, campus.areas))))
  }
  if (q.kind) {
    if (!(FLATMATE_KINDS as readonly string[]).includes(q.kind)) return c.json({ error: 'invalid_kind' }, 400)
    conds.push(eq(flatmatePosts.kind, q.kind))
  }
  if (q.fits) {
    // "I'm female": posts open to women or to anyone.
    if (!(GENDERS as readonly string[]).includes(q.fits)) return c.json({ error: 'invalid_fits' }, 400)
    conds.push(inArray(flatmatePosts.wantedGender, [q.fits, 'any']))
  }
  if (q.max) {
    const max = Number(q.max)
    if (!Number.isFinite(max) || max <= 0) return c.json({ error: 'invalid_max' }, 400)
    // Budgets are per year; monthly rents count as 12 months.
    conds.push(sql`(case when ${flatmatePosts.rentUnit} = 'per month' then ${flatmatePosts.rent} * 12 else ${flatmatePosts.rent} end) <= ${Math.round(max)}`)
  }
  const page = Math.min(Math.max(Number.parseInt(q.page ?? '0', 10) || 0, 0), 100)
  const where = and(...conds)

  const [rows, totals] = await Promise.all([
    base()
      .where(where)
      .orderBy(desc(flatmatePosts.bumpedAt), desc(flatmatePosts.id))
      .limit(PAGE + 1)
      .offset(page * PAGE),
    db.select({ n: count() }).from(flatmatePosts).innerJoin(profiles, eq(profiles.id, flatmatePosts.userId)).where(where),
  ])
  return c.json({ posts: rows.slice(0, PAGE).map((x) => toPost(x)), total: totals[0]?.n ?? 0, next: rows.length > PAGE ? page + 1 : null })
})

/** The caller's own posts, any status, with how many people asked for the number. */
r.get('/mine', requireUser, async (c) => {
  const me = uid(c)
  const rows = await db
    .select({ ...cols, contacts: sql<number>`(select count(*)::int from ${flatmateContacts} where ${flatmateContacts.postId} = ${flatmatePosts.id})` })
    .from(flatmatePosts)
    .innerJoin(profiles, eq(profiles.id, flatmatePosts.userId))
    .where(eq(flatmatePosts.userId, me))
    .orderBy(desc(flatmatePosts.createdAt))
  return c.json({ posts: rows.map((x) => ({ ...toPost(x, me), contacts: x.contacts })) })
})

r.get(ID, optionalUser, async (c) => {
  const viewer = c.get('userId')
  const [row] = await base().where(eq(flatmatePosts.id, Number(c.req.param('id')))).limit(1)
  const mine = Boolean(row && viewer === row.p.userId)
  // Closed and expired posts still open from old links, marked as such; removed ones don't.
  if (!row || (!mine && (row.p.status === 'removed' || row.bannedAt))) return c.json({ error: 'not_found' }, 404)
  return c.json(toPost(row, viewer))
})

// ── Post and manage ──

r.post('/', requireUser, async (c) => {
  const v = validateFlatmate(await c.req.json().catch(() => null))
  if (!v.ok) return c.json(invalid(v.errors), 400)
  const me = uid(c)
  const [prof] = await db
    .select({ name: profiles.name, memberSince: profiles.createdAt, verifiedAt: profiles.verifiedAt, bannedAt: profiles.bannedAt, phone: profiles.phone })
    .from(profiles)
    .where(eq(profiles.id, me))
  if (!prof) return c.json({ error: 'no_profile', message: 'Your account isn’t set up yet. Reload the page and try again.' }, 409)
  if (prof.bannedAt) return c.json({ error: 'banned' }, 403)
  if (!prof.phone) return c.json({ error: 'phone_required', message: 'Add a phone number so people can reach you.' }, 400)
  if ((await liveCount(me)) >= FM.maxActive) return c.json(tooMany, 409)
  const [p] = await db
    .insert(flatmatePosts)
    .values({ userId: me, ...v.value })
    .returning()
  return c.json(toPost({ p: p!, ...prof }, me), 201)
})

/** Edit your own post. Editing doesn't move it up the list; renewing does. */
r.put(ID, requireUser, async (c) => {
  const v = validateFlatmate(await c.req.json().catch(() => null))
  if (!v.ok) return c.json(invalid(v.errors), 400)
  const me = uid(c)
  const id = Number(c.req.param('id'))
  const [row] = await base().where(and(eq(flatmatePosts.id, id), eq(flatmatePosts.userId, me))).limit(1)
  if (!row) return c.json({ error: 'not_found' }, 404)
  if (row.p.status === 'removed') return c.json({ error: 'removed', message: 'House4Rent took this post down, so it can’t be edited.' }, 403)
  const [p] = await db
    .update(flatmatePosts)
    .set({ ...v.value, updatedAt: sql`now()` })
    .where(and(eq(flatmatePosts.id, id), eq(flatmatePosts.userId, me)))
    .returning()
  return c.json(toPost({ ...row, p: p! }, me))
})

/** { status: 'closed' } when you've found someone; { status: 'active' } to reopen or renew for another 30 days. */
r.patch(ID, requireUser, async (c) => {
  const body = (await c.req.json().catch(() => null)) as { status?: unknown } | null
  const status = body?.status
  if (status !== 'active' && status !== 'closed') return c.json({ error: 'invalid_status' }, 400)
  const me = uid(c)
  const id = Number(c.req.param('id'))
  const [row] = await base().where(and(eq(flatmatePosts.id, id), eq(flatmatePosts.userId, me))).limit(1)
  if (!row) return c.json({ error: 'not_found' }, 404)
  if (row.p.status === 'removed') return c.json({ error: 'removed', message: 'House4Rent took this post down.' }, 403)

  if (status === 'active') {
    // Renewing bumps the post to the top, so it's allowed only near the end of its 30 days.
    const nearEnd = row.p.expiresAt.getTime() - Date.now() < 7 * 864e5
    if (row.p.status === 'active' && !nearEnd)
      return c.json({ error: 'not_yet', message: 'You can renew this post in its last week.' }, 409)
    if ((await liveCount(me, id)) >= FM.maxActive) return c.json(tooMany, 409)
  }
  const [p] = await db
    .update(flatmatePosts)
    .set(status === 'active' ? renewSql : { status: 'closed', updatedAt: sql`now()` })
    .where(and(eq(flatmatePosts.id, id), eq(flatmatePosts.userId, me)))
    .returning()
  return c.json(toPost({ ...row, p: p! }, me))
})

r.delete(ID, requireUser, async (c) => {
  const me = uid(c)
  const gone = await db
    .delete(flatmatePosts)
    .where(and(eq(flatmatePosts.id, Number(c.req.param('id'))), eq(flatmatePosts.userId, me)))
    .returning({ id: flatmatePosts.id })
  if (gone.length === 0) return c.json({ error: 'not_found' }, 404)
  return c.json({ ok: true })
})

// ── Contact and report ──

/** The poster's number, for signed-in people only, a limited number per day. */
r.post(`${ID}/contact`, requireUser, async (c) => {
  const me = uid(c)
  const id = Number(c.req.param('id'))
  const [row] = await db
    .select({ ...cols, phone: profiles.phone })
    .from(flatmatePosts)
    .innerJoin(profiles, eq(profiles.id, flatmatePosts.userId))
    .where(eq(flatmatePosts.id, id))
    .limit(1)
  if (!row || (row.p.userId !== me && (row.p.status === 'removed' || row.bannedAt))) return c.json({ error: 'not_found' }, 404)
  const firstName = row.name.split(' ')[0] ?? row.name
  if (row.p.userId === me) return c.json({ name: firstName, phone: row.phone })
  if (row.p.status !== 'active' || row.p.expiresAt.getTime() <= Date.now())
    return c.json({ error: 'closed', message: 'This post is no longer open.' }, 410)
  if (!row.phone) return c.json({ error: 'no_phone', message: 'This person hasn’t added a phone number yet.' }, 409)

  const [viewer] = await db.select({ bannedAt: profiles.bannedAt }).from(profiles).where(eq(profiles.id, me))
  if (!viewer) return c.json({ error: 'no_profile', message: 'Your account isn’t set up yet. Reload the page and try again.' }, 409)
  if (viewer.bannedAt) return c.json({ error: 'banned' }, 403)
  const [recent] = await db
    .select({ n: count() })
    .from(flatmateContacts)
    .where(and(eq(flatmateContacts.userId, me), gt(flatmateContacts.createdAt, sql`now() - interval '1 day'`), ne(flatmateContacts.postId, id)))
  if ((recent?.n ?? 0) >= FM.contactsPerDay)
    return c.json({ error: 'too_many', message: 'You’ve opened a lot of numbers today. Try again tomorrow.' }, 429)
  await db.insert(flatmateContacts).values({ postId: id, userId: me }).onConflictDoNothing()
  return c.json({ name: firstName, phone: row.phone })
})

r.post(`${ID}/report`, requireUser, async (c) => {
  const body = (await c.req.json().catch(() => null)) as { reason?: unknown; details?: unknown } | null
  const reason = body?.reason
  if (typeof reason !== 'string' || !(FLATMATE_REPORT_REASONS as readonly string[]).includes(reason)) return c.json({ error: 'invalid_reason' }, 400)
  const details = typeof body?.details === 'string' && body.details.trim() ? body.details.trim().slice(0, 1000) : null
  const me = uid(c)
  const id = Number(c.req.param('id'))
  const [post] = await db.select({ userId: flatmatePosts.userId }).from(flatmatePosts).where(eq(flatmatePosts.id, id))
  if (!post) return c.json({ error: 'not_found' }, 404)
  if (post.userId === me) return c.json({ error: 'own_post' }, 400)
  // One open report per person per post is enough.
  const [open] = await db
    .select({ id: reports.id })
    .from(reports)
    .where(and(eq(reports.flatmatePostId, id), eq(reports.reporterId, me), eq(reports.status, 'open')))
    .limit(1)
  if (open) return c.json({ ok: true })
  try {
    await db.insert(reports).values({ flatmatePostId: id, reporterId: me, reason, details })
  } catch (e) {
    if (pgError(e).code === '23503') return c.json({ error: 'no_profile', message: 'Your account isn’t set up yet. Reload the page and try again.' }, 409)
    throw e
  }
  return c.json({ ok: true }, 201)
})

export default r
