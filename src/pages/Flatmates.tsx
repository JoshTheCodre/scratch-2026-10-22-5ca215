import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus, RefreshCw, Users } from 'lucide-react'
import { CAMPUSES, campusBySlug } from '../data/campuses'
import { ALL_CITIES, cityBySlug, groupByState, inPlace, placeName, stateBySlug } from '../data/locations'
import type { FlatmatePost } from '../lib/flatmates'
import { listFlatmates } from '../lib/flatmatesApi'
import { plural } from '../lib/format'
import { useStore } from '../lib/store'
import { PlaceField } from '../components/LocationPicker'
import { FlatmateCard, FlatmateSafety } from '../components/Flatmates'
import { Breadcrumbs, EmptyState } from '../components/ui'

const KINDS = [
  { value: '', label: 'All' },
  { value: 'offer', label: 'Rooms to share' },
  { value: 'seek', label: 'People looking' },
]
const BUDGETS = [100_000, 200_000, 300_000, 500_000, 800_000, 1_200_000]
const budgetLabel = (n: number) => (n >= 1_000_000 ? `₦${n / 1_000_000}m` : `₦${n / 1000}k`)

type Load = { status: 'loading' | 'ok' | 'error'; posts: FlatmatePost[]; total: number; next: number | null; error?: string }

export default function Flatmates() {
  const { user } = useStore()
  const [sp, setSp] = useSearchParams()
  const campus = campusBySlug(sp.get('campus'))
  const rawPlace = sp.get('place') ?? ''
  const place = campus?.city ?? (cityBySlug(rawPlace) || stateBySlug(rawPlace) ? rawPlace : ALL_CITIES)
  const kind = sp.get('kind') === 'offer' || sp.get('kind') === 'seek' ? sp.get('kind')! : ''
  const fits = sp.get('fits') === 'male' || sp.get('fits') === 'female' ? sp.get('fits')! : ''
  const max = kind === 'seek' ? 0 : Number(sp.get('max')) || 0

  const [load, setLoad] = useState<Load>({ status: 'loading', posts: [], total: 0, next: null })
  const [more, setMore] = useState(false)
  const [retry, setRetry] = useState(0)
  const query = { place, campus: campus?.slug, kind, fits, max }
  const key = JSON.stringify(query)

  useEffect(() => {
    let cancelled = false
    setLoad((l) => ({ ...l, status: 'loading' }))
    listFlatmates(query)
      .then((r) => !cancelled && setLoad({ status: 'ok', ...r }))
      .catch((e: Error) => !cancelled && setLoad({ status: 'error', posts: [], total: 0, next: null, error: e.message }))
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, retry])

  const loadMore = async () => {
    if (load.next === null) return
    setMore(true)
    try {
      const r = await listFlatmates({ ...query, page: load.next })
      setLoad((l) => ({ ...l, posts: [...l.posts, ...r.posts.filter((p) => !l.posts.some((x) => x.id === p.id))], next: r.next }))
    } catch {
      /* the button stays for another try */
    } finally {
      setMore(false)
    }
  }

  const set = (changes: Record<string, string>) => {
    const next = new URLSearchParams(sp)
    for (const [k, v] of Object.entries(changes)) if (v) next.set(k, v)
    else next.delete(k)
    setSp(next, { replace: true })
  }

  const campusOptions = CAMPUSES.filter((c) => inPlace(c.city, place))
  const where = campus ? `near ${campus.short}` : `in ${place === ALL_CITIES ? 'Nigeria' : placeName(place)}`
  const newLink = `/flatmates/new${campus ? `?campus=${campus.slug}` : ''}`

  return (
    <div className="container page-simple fm-page">
      <Breadcrumbs items={[{ label: 'House4Rent', to: '/' }, { label: 'Flatmates' }]} />
      <div className="fm-hero">
        <div>
          <h1 className="page-title">Find a flatmate</h1>
          <p className="muted">Share a room you rent, find a bedspace, or team up with someone to rent a new place together.</p>
        </div>
        <div className="fm-hero-actions">
          <Link to={newLink} className="btn btn-accent">
            <Plus size={18} /> Post a flatmate ad
          </Link>
          {user && (
            <Link to="/flatmates/mine" className="btn btn-ghost">
              Your posts
            </Link>
          )}
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label="Show">
        {KINDS.map((k) => (
          <button key={k.value} type="button" role="tab" aria-selected={kind === k.value} className={kind === k.value ? 'on' : ''} onClick={() => set({ kind: k.value })}>
            {k.label}
          </button>
        ))}
      </div>

      <div className="fm-filters">
        <div className="fm-filter">
          <span>Location</span>
          <PlaceField value={place} onChange={(p) => set({ place: p === ALL_CITIES ? '' : p, campus: '' })} className="place-field" />
        </div>
        <label className="fm-filter">
          <span>Near a campus</span>
          <select value={campus?.slug ?? ''} onChange={(e) => set(e.target.value ? { campus: e.target.value, place: '' } : { campus: '', place: campus?.city ?? '' })}>
            <option value="">Any</option>
            {groupByState(campusOptions, (c) => c.city).map(([st, list]) => (
              <optgroup key={st.slug} label={st.label}>
                {list.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.short} — {c.site ?? cityBySlug(c.city)?.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="fm-filter">
          <span>You are</span>
          <select value={fits} onChange={(e) => set({ fits: e.target.value })}>
            <option value="">Anyone</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
          </select>
        </label>
        {kind !== 'seek' && (
          <label className="fm-filter">
            <span>Rent up to</span>
            <select value={max || ''} onChange={(e) => set({ max: e.target.value })}>
              <option value="">Any</option>
              {BUDGETS.map((b) => (
                <option key={b} value={b}>
                  {budgetLabel(b)} a year
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {load.status === 'error' ? (
        <EmptyState
          icon={RefreshCw}
          title="Couldn’t load flatmate posts"
          text={load.error ?? 'Check your connection and try again.'}
          action={
            <button type="button" className="btn btn-primary" onClick={() => setRetry((n) => n + 1)}>
              Try again
            </button>
          }
        />
      ) : load.status === 'loading' && load.posts.length === 0 ? (
        <div className="fm-grid" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="card fm-card fm-skeleton" />
          ))}
        </div>
      ) : load.posts.length === 0 ? (
        <EmptyState
          icon={Users}
          title={`No flatmate posts ${where} yet`}
          text={kind || fits || max ? 'Try fewer filters, or post your own so others can find you.' : 'Be the first: post your room or what you’re looking for.'}
          action={
            <Link to={newLink} className="btn btn-primary">
              Post a flatmate ad
            </Link>
          }
        />
      ) : (
        <>
          <p className="fm-count" aria-live="polite">
            {load.status === 'loading' ? 'Loading…' : `${plural(load.total, 'post')} ${where}`}
          </p>
          <div className={`fm-grid ${load.status === 'loading' ? 'is-loading' : ''}`}>
            {load.posts.map((p) => (
              <FlatmateCard key={p.id} p={p} />
            ))}
          </div>
          {load.next !== null && (
            <div className="center mt">
              <button type="button" className="btn btn-outline" onClick={loadMore} disabled={more}>
                {more ? 'Loading…' : 'Show more'}
              </button>
            </div>
          )}
        </>
      )}

      <div className="fm-safety">
        <FlatmateSafety />
      </div>
    </div>
  )
}
