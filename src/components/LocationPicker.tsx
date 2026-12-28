import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, GraduationCap, MapPin, Search } from 'lucide-react'
import type { Listing } from '../types'
import { ALL_CITIES, CITIES, STATES, cityBySlug, groupByState, placeName, stateBySlug } from '../data/locations'
import { countBy } from '../lib/filters'
import { CAMPUSES, CAMPUS_KEYS, campusesIn, type Campus } from '../data/campuses'
import { Modal } from './ui'

interface Props {
  open: boolean
  onClose: () => void
  /** Listings already narrowed to the current category (any place). Omit to hide ad counts. */
  pool?: Listing[]
  /** Current place: "nigeria", a state slug or a city slug. */
  city: string
  /** Current area within the city, if any. */
  area?: string
  /** Current campus slug, if any. */
  campus?: string
  onSelect: (place: string, area?: string, campus?: string) => void
  /** "area" (default) drills into a city's areas; "city" picks the city itself. */
  depth?: 'area' | 'city'
  /** Open straight on the campus list (the "Near a campus" filter). */
  start?: 'campuses'
}

type View = { level: 'states' } | { level: 'campuses' } | { level: 'state'; slug: string } | { level: 'city'; slug: string }

/** Shown first when there are no ad counts to rank states by. */
const POPULAR_STATES = ['lagos-state', 'fct-abuja', 'rivers-state', 'oyo-state', 'ogun-state']
/** Lists shorter than this stay as one list, busiest first. */
const GROUP_FROM = 8

/** Long lists: up to 5 popular (most ads) then the rest A–Z. Short lists: one list, busiest first, original order on ties. */
function grouped<T>(items: T[], name: (t: T) => string, count: (t: T) => number, fallback?: (t: T) => boolean) {
  if (items.length < GROUP_FROM) {
    return { popular: [] as T[], other: items.map((t, i) => [t, i] as const).sort((a, b) => count(b[0]) - count(a[0]) || a[1] - b[1]).map(([t]) => t) }
  }
  let popular = items.filter((t) => count(t) > 0).sort((a, b) => count(b) - count(a)).slice(0, 5)
  if (popular.length === 0 && fallback) popular = items.filter(fallback)
  const other = items.filter((t) => !popular.includes(t)).sort((a, b) => name(a).localeCompare(name(b)))
  return { popular, other }
}

function Row({ label, sub, count, more, current, onClick }: { label: ReactNode; sub?: string; count?: number; more?: boolean; current?: boolean; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} aria-current={current ? 'true' : undefined}>
        <span className="loc-name">
          {label}
          {sub && <small> {sub}</small>}
          {count !== undefined && <span className="loc-count"> · {count.toLocaleString('en-NG')} {count === 1 ? 'ad' : 'ads'}</span>}
        </span>
        {more && <ChevronRight size={18} />}
      </button>
    </li>
  )
}

const Section = ({ children }: { children: ReactNode }) => (
  <li className="loc-section" role="presentation">
    {children}
  </li>
)

export function LocationPicker({ open, onClose, pool, city, area, campus, onSelect, depth = 'area', start }: Props) {
  const [view, setView] = useState<View>({ level: 'states' })
  const [q, setQ] = useState('')
  useEffect(() => {
    if (!open) return
    setQ('')
    const c = cityBySlug(city)
    if (start === 'campuses') setView({ level: 'campuses' })
    else if (c) setView(depth === 'area' ? { level: 'city', slug: city } : { level: 'state', slug: c.stateSlug })
    else if (stateBySlug(city)) setView({ level: 'state', slug: city })
    else setView({ level: 'states' })
  }, [open, city, depth, start])

  const byCity = useMemo(() => countBy(pool ?? [], (l) => l.city), [pool])
  const byState = useMemo(() => countBy(pool ?? [], (l) => cityBySlug(l.city)?.stateSlug), [pool])
  const byArea = useMemo(() => countBy(pool ?? [], (l) => `${l.city}|${l.area}`), [pool])
  /** An ad count to show, or undefined when no pool was given. */
  const n = (v: number | undefined) => (pool ? (v ?? 0) : undefined)
  const drill = depth === 'area'
  /** Campus search and "near a campus" only where areas are picked (the listings filter). */
  const withCampuses = drill
  const campusCount = (c: Campus) => (pool ? pool.filter((l) => l.city === c.city && c.areas.includes(l.area)).length : 0)
  const campusRow = (c: Campus, showCity = true, key = 'campus') => (
    <Row
      key={`${key}-${c.slug}`}
      label={
        <>
          <GraduationCap size={15} className="loc-icon" /> Near {c.short}
        </>
      }
      sub={showCity ? [c.site, c.name.replace(/,.*$/, ''), placeName(c.city)].filter(Boolean).join(' · ') : [c.site, c.areas.join(', ')].filter(Boolean).join(' · ')}
      count={n(campusCount(c))}
      current={campus === c.slug}
      onClick={() => onSelect(c.city, undefined, c.slug)}
    />
  )
  const go = (v: View) => {
    setQ('')
    setView(v)
  }
  /** Picking a city: select it, or open its areas. */
  const pickCity = (slug: string) => (drill ? go({ level: 'city', slug }) : onSelect(slug))
  const term = q.trim().toLowerCase()

  const search = (placeholder: string) => (
    <label className="input-icon loc-search">
      <Search size={16} />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </label>
  )

  if (view.level === 'city') {
    const cityObj = cityBySlug(view.slug)!
    const st = stateBySlug(cityObj.stateSlug)!
    const areaCount = (a: string) => byArea.get(`${cityObj.slug}|${a}`) ?? 0
    const matches = cityObj.areas.filter((a) => a.toLowerCase().includes(term))
    const { popular, other } = grouped(matches, (a) => a, areaCount)
    const areaRow = (a: string) => <Row key={a} label={a} count={n(areaCount(a))} current={city === cityObj.slug && area === a} onClick={() => onSelect(cityObj.slug, a)} />
    return (
      <Modal open={open} onClose={onClose} title={cityObj.name}>
        <button type="button" className="link-btn back-link" onClick={() => go({ level: 'state', slug: st.slug })}>
          <ChevronLeft size={16} /> {st.label}
        </button>
        {cityObj.areas.length >= GROUP_FROM && search(`Find an area in ${cityObj.name}`)}
        <ul className="loc-list">
          {!term && <Row label={<strong>All {cityObj.name}</strong>} count={n(byCity.get(cityObj.slug))} current={city === cityObj.slug && !area && !campus} onClick={() => onSelect(cityObj.slug)} />}
          {!term && withCampuses && campusesIn(cityObj.slug).length > 0 && (
            <>
              <Section>Near a campus</Section>
              {campusesIn(cityObj.slug).map((c) => campusRow(c, false))}
            </>
          )}
          {!term && popular.length > 0 && <Section>Popular</Section>}
          {(term ? matches : popular).map(areaRow)}
          {!term && popular.length > 0 && other.length > 0 && <Section>Other areas</Section>}
          {!term && other.map(areaRow)}
          {term && matches.length === 0 && <li className="loc-empty muted">No area in {cityObj.name} matches “{q}”.</li>}
        </ul>
      </Modal>
    )
  }

  if (view.level === 'campuses') {
    // Every campus by state, the state being browsed first; search covers names, campuses and towns.
    const words = (c: Campus) => [c.short, c.name, c.site ?? '', cityBySlug(c.city)?.name ?? '', ...(c.aliases ?? [])].join(' ').toLowerCase()
    const matches = term ? CAMPUSES.filter((c) => words(c).includes(term)) : CAMPUSES
    const here = cityBySlug(city)?.stateSlug ?? (stateBySlug(city) ? city : undefined)
    const popular = term || !pool ? [] : CAMPUSES.filter((c) => campusCount(c) > 0).sort((a, b) => campusCount(b) - campusCount(a)).slice(0, 5)
    return (
      <Modal open={open} onClose={onClose} title="Near a campus">
        <button type="button" className="link-btn back-link" onClick={() => go({ level: 'states' })}>
          <ChevronLeft size={16} /> All states
        </button>
        <p className="muted small loc-note">Adverts in the neighbourhoods students usually rent in. Universities with more than one campus list each campus.</p>
        {search('Find a university, polytechnic or town')}
        <ul className="loc-list">
          {popular.length > 0 && <Section>Popular</Section>}
          {popular.map((c) => campusRow(c, true, 'popular'))}
          {groupByState(matches, (c) => c.city, here).map(([st, list]) => (
            <Fragment key={st.slug}>
              <Section>{st.label}</Section>
              {list.map((c) => campusRow(c))}
            </Fragment>
          ))}
          {term && matches.length === 0 && <li className="loc-empty muted">No campus matches “{q}”.</li>}
        </ul>
      </Modal>
    )
  }

  if (view.level === 'state') {
    const st = stateBySlug(view.slug)!
    const { popular, other } = grouped(st.cities, (s) => cityBySlug(s)!.name, (s) => byCity.get(s) ?? 0)
    const cityRow = (slug: string) => (
      <Row key={slug} label={cityBySlug(slug)!.name} count={n(byCity.get(slug))} more={drill} current={city === slug} onClick={() => pickCity(slug)} />
    )
    return (
      <Modal open={open} onClose={onClose} title={st.label}>
        <button type="button" className="link-btn back-link" onClick={() => go({ level: 'states' })}>
          <ChevronLeft size={16} /> All states
        </button>
        <ul className="loc-list">
          <Row label={<strong>All {st.label}</strong>} count={n(byState.get(st.slug))} current={city === st.slug} onClick={() => onSelect(st.slug)} />
          {popular.length > 0 && <Section>Popular</Section>}
          {popular.map(cityRow)}
          {popular.length > 0 && <Section>Other cities</Section>}
          {other.map(cityRow)}
        </ul>
      </Modal>
    )
  }

  // Top level: All Nigeria, popular states, then every other state A–Z. Search finds states, cities and areas.
  const { popular, other } = grouped(STATES, (s) => s.label, (s) => byState.get(s.slug) ?? 0, (s) => POPULAR_STATES.includes(s.slug))
  const stateRow = (s: (typeof STATES)[number]) => (
    <Row key={s.slug} label={s.label} count={n(byState.get(s.slug))} more current={city === s.slug || cityBySlug(city)?.stateSlug === s.slug} onClick={() => go({ level: 'state', slug: s.slug })} />
  )
  const campusHits =
    withCampuses && term.length >= 2 ? [...new Map(CAMPUS_KEYS.filter((k) => k.key.includes(term)).map((k) => [k.campus.slug, k.campus])).values()].slice(0, 6) : []
  const stateHits = term ? STATES.filter((s) => s.name.toLowerCase().includes(term) || s.label.toLowerCase().includes(term)) : []
  const cityHits = term ? CITIES.filter((x) => x.name.toLowerCase().includes(term)).slice(0, 8) : []
  const areaHits =
    term && drill && term.length >= 2
      ? CITIES.flatMap((x) => x.areas.filter((a) => a.toLowerCase().includes(term)).map((a) => ({ city: x, area: a }))).slice(0, 8)
      : []
  return (
    <Modal open={open} onClose={onClose} title="Choose location">
      {search(drill ? 'Find a state, city, area or campus' : 'Find a state or city')}
      <ul className="loc-list">
        {!term && (
          <>
            <Row
              label={
                <strong>
                  <MapPin size={15} /> All Nigeria
                </strong>
              }
              count={pool ? pool.length : undefined}
              current={city === ALL_CITIES}
              onClick={() => onSelect(ALL_CITIES)}
            />
            {withCampuses && (
              <Row
                label={
                  <strong>
                    <GraduationCap size={15} /> Near a university or polytechnic
                  </strong>
                }
                more
                current={!!campus}
                onClick={() => go({ level: 'campuses' })}
              />
            )}
            <Section>Popular</Section>
            {popular.map(stateRow)}
            <Section>Other states</Section>
            {other.map(stateRow)}
          </>
        )}
        {campusHits.map((c) => campusRow(c))}
        {stateHits.map(stateRow)}
        {cityHits.map((x) => (
          <Row key={`city-${x.slug}`} label={x.name} sub={x.state === 'FCT' ? 'FCT' : `${x.state} State`} count={n(byCity.get(x.slug))} more={drill} onClick={() => pickCity(x.slug)} />
        ))}
        {areaHits.map(({ city: x, area: a }) => (
          <Row key={`area-${x.slug}-${a}`} label={a} sub={x.name} count={n(byArea.get(`${x.slug}|${a}`))} onClick={() => onSelect(x.slug, a)} />
        ))}
        {term && campusHits.length + stateHits.length + cityHits.length + areaHits.length === 0 && <li className="loc-empty muted">Nothing matches “{q}”.</li>}
      </ul>
    </Modal>
  )
}

/** A field that shows the chosen place and opens the state → city picker. */
export function PlaceField({
  value,
  onChange,
  pool,
  className = 'place-field',
  label = 'Location',
}: {
  value: string
  onChange: (place: string) => void
  pool?: Listing[]
  className?: string
  label?: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`${label}: ${placeName(value)}`}>
        <span>{value === ALL_CITIES ? 'All Nigeria' : placeName(value)}</span>
        <ChevronDown size={16} />
      </button>
      <LocationPicker
        open={open}
        onClose={() => setOpen(false)}
        pool={pool}
        city={value}
        depth="city"
        onSelect={(p) => {
          setOpen(false)
          onChange(p)
        }}
      />
    </>
  )
}
