import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Check, DoorOpen, Search } from 'lucide-react'
import { campusBySlug, campusesIn } from '../data/campuses'
import { STATES, cityBySlug, stateBySlug } from '../data/locations'
import { ApiError } from '../lib/auth'
import {
  FLATMATE_LIMITS as FM,
  FLATMATE_TAGS,
  GENDERS,
  GENDER_LABEL,
  OCCUPATIONS,
  OCCUPATION_LABEL,
  OFFER_SPACES,
  SEEK_SPACES,
  SPACE_LABEL,
  WANTED_GENDERS,
  WANTED_LABEL,
  flatmateHeadline,
  validateFlatmate,
  type FlatmateErrors,
  type FlatmateInput,
  type FlatmateKind,
  type FlatmatePost as Post,
  type Gender,
  type Occupation,
  type RentUnit,
  type Space,
  type WantedGender,
} from '../lib/flatmates'
import { createFlatmate, getFlatmate, updateFlatmate } from '../lib/flatmatesApi'
import { displayPhone, normalizePhone } from '../lib/phone'
import { useStore } from '../lib/store'
import { SignInCard } from '../components/Flatmates'
import { Breadcrumbs } from '../components/ui'

interface Draft {
  kind: FlatmateKind | ''
  state: string
  city: string
  area: string
  campus: string
  space: Space | ''
  rent: string
  rentUnit: RentUnit
  moveIn: string
  gender: Gender | ''
  wantedGender: WantedGender | ''
  occupation: Occupation | ''
  tags: string[]
  about: string
  phone: string
}

type Errors = FlatmateErrors & { phone?: string }

const EMPTY: Draft = {
  kind: '', state: '', city: '', area: '', campus: '', space: '', rent: '', rentUnit: 'per annum', moveIn: '',
  gender: '', wantedGender: '', occupation: '', tags: [], about: '', phone: '',
}

const fromPost = (p: Post, phone: string): Draft => ({
  kind: p.kind, state: cityBySlug(p.city)?.stateSlug ?? '', city: p.city, area: p.area ?? '', campus: p.campus ?? '', space: p.space,
  rent: String(p.rent), rentUnit: p.rentUnit, moveIn: p.moveIn ?? '', gender: p.gender, wantedGender: p.wantedGender,
  occupation: p.occupation, tags: p.tags, about: p.about, phone,
})

const toInput = (d: Draft) => ({
  kind: d.kind || undefined, city: d.city, area: d.area || null, campus: d.campus || null, space: d.space || undefined,
  rent: Number(d.rent) || 0, rentUnit: d.rentUnit, moveIn: d.moveIn || null, gender: d.gender || undefined,
  wantedGender: d.wantedGender || undefined, occupation: d.occupation || undefined, tags: d.tags, about: d.about,
})

/** Posting needs an account: contact goes through the poster's number on their profile. */
export default function FlatmatePost() {
  const { user, authReady } = useStore()
  const { id } = useParams()
  const [sp] = useSearchParams()
  if (!authReady) return <div className="container page-simple"><p className="muted center mt">Loading…</p></div>
  if (!user) {
    const next = id ? `/flatmates/${id}/edit` : `/flatmates/new${sp.toString() ? `?${sp}` : ''}`
    return (
      <div className="container page-simple">
        <SignInCard title="Sign in to post a flatmate ad" text="People reach you by phone or WhatsApp, so we need an account with your number." next={next} />
      </div>
    )
  }
  return <FlatmateForm key={id ?? 'new'} editId={id ? Number(id) : undefined} />
}

function FlatmateForm({ editId }: { editId?: number }) {
  const { user, updateProfile, toast } = useStore()
  const navigate = useNavigate()
  const [sp] = useSearchParams()
  const formRef = useRef<HTMLFormElement>(null)
  const [d, setD] = useState<Draft>(() => {
    const campus = campusBySlug(sp.get('campus'))
    const kind = sp.get('kind') === 'offer' || sp.get('kind') === 'seek' ? (sp.get('kind') as FlatmateKind) : ''
    const city = campus ? cityBySlug(campus.city) : undefined
    return { ...EMPTY, kind, campus: campus?.slug ?? '', city: city?.slug ?? '', state: city?.stateSlug ?? '', phone: user?.phone ? displayPhone(user.phone) : '' }
  })
  const [errors, setErrors] = useState<Errors>({})
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(Boolean(editId))

  useEffect(() => {
    if (!editId) return
    let cancelled = false
    getFlatmate(editId, true)
      .then((p) => {
        if (cancelled) return
        if (!p.mine || p.status === 'removed') {
          toast('You can only edit your own posts', 'warn')
          navigate(`/flatmates/${editId}`, { replace: true })
          return
        }
        setD(fromPost(p, user?.phone ? displayPhone(user.phone) : ''))
        setLoading(false)
      })
      .catch((e: Error) => {
        if (cancelled) return
        toast(e.message, 'warn')
        navigate('/flatmates/mine', { replace: true })
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId])

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD((x) => ({ ...x, [k]: v }))
    setErrors((e) => (e[k as keyof Errors] ? { ...e, [k]: undefined } : e))
  }

  const st = stateBySlug(d.state)
  const city = cityBySlug(d.city)
  const areas = useMemo(() => [...(city?.areas ?? [])].sort((a, b) => a.localeCompare(b)), [city])
  const campuses = city ? campusesIn(city.slug) : []
  const spaces = d.kind === 'offer' ? OFFER_SPACES : SEEK_SPACES
  const offer = d.kind === 'offer'
  const preview = d.kind && d.city && d.space ? flatmateHeadline({ kind: d.kind, space: d.space, area: d.area || null, city: d.city, campus: d.campus || null }) : ''
  const today = new Date().toISOString().slice(0, 10)

  const chooseKind = (k: FlatmateKind) => {
    setD((x) => ({ ...x, kind: k, space: k === 'offer' && x.space && !OFFER_SPACES.includes(x.space) ? '' : x.space }))
    setErrors({})
  }
  const chooseState = (slug: string) => {
    const s = stateBySlug(slug)
    const only = s && s.cities.length === 1 ? s.cities[0]! : ''
    setD((x) => ({ ...x, state: slug, city: only, area: '', campus: '' }))
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const v = validateFlatmate(toInput(d))
    const phone = normalizePhone(d.phone)
    const errs: Errors = v.ok ? {} : { ...v.errors }
    if (!phone) errs.phone = 'Enter a number people can call or WhatsApp, e.g. 0803 000 0000.'
    if (!d.state) errs.city = 'Choose a state, then a city.'
    if (!v.ok || !phone) {
      setErrors(errs)
      requestAnimationFrame(() => formRef.current?.querySelector('.field-error')?.closest('.fm-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
      return
    }
    setBusy(true)
    try {
      if (phone !== (user?.phone || null)) {
        try {
          await updateProfile({ name: user!.name, phone })
        } catch (err) {
          if (err instanceof ApiError && (err.code === 'phone_taken' || err.code === 'invalid_phone')) {
            setErrors({ phone: err.message })
            return
          }
          throw err
        }
      }
      const input: FlatmateInput = v.value
      const saved = editId ? await updateFlatmate(editId, input) : await createFlatmate(input)
      toast(editId ? 'Changes saved' : 'Your flatmate ad is live')
      navigate(`/flatmates/${saved.id}`)
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields as Errors)
      toast(err instanceof Error ? err.message : 'Couldn’t save your post', 'warn')
    } finally {
      setBusy(false)
    }
  }

  const Err = ({ k }: { k: keyof Errors }) => (errors[k] ? <span className="field-error">{errors[k]}</span> : null)
  // A plain function, not a component, so the pressed button keeps focus across renders.
  const pills = <T extends string>(k: 'space' | 'gender' | 'wantedGender' | 'occupation', options: readonly T[], label: (v: T) => string) => (
    <div className="pills">
      {options.map((o) => (
        <button key={o} type="button" className={`pill ${d[k] === o ? 'on' : ''}`} aria-pressed={d[k] === o} onClick={() => set(k, o as never)}>
          {label(o)}
        </button>
      ))}
    </div>
  )

  if (loading) return <div className="container page-simple"><p className="muted center mt">Loading…</p></div>

  return (
    <div className="container page-sell fm-form-page">
      <Breadcrumbs items={[{ label: 'House4Rent', to: '/' }, { label: 'Flatmates', to: '/flatmates' }, { label: editId ? 'Edit post' : 'New post' }]} />
      <div className="sell-head">
        <h1>{editId ? 'Edit your flatmate ad' : 'Post a flatmate ad'}</h1>
        <p className="muted">Free. It stays up for {FM.days} days, and you can renew it.</p>
      </div>

      <form ref={formRef} className="card sell-card form fm-form" onSubmit={submit} noValidate>
        <section className="fm-section">
          <h2>What are you posting?</h2>
          <div className="fm-kind-pick">
            <button type="button" className={`fm-kind-opt ${d.kind === 'offer' ? 'on' : ''}`} aria-pressed={d.kind === 'offer'} onClick={() => chooseKind('offer')} disabled={Boolean(editId)}>
              <DoorOpen size={22} />
              <strong>I have a room to share</strong>
              <span>You rent a place and want someone to share it.</span>
              {d.kind === 'offer' && <Check size={16} className="fm-kind-check" />}
            </button>
            <button type="button" className={`fm-kind-opt ${d.kind === 'seek' ? 'on' : ''}`} aria-pressed={d.kind === 'seek'} onClick={() => chooseKind('seek')} disabled={Boolean(editId)}>
              <Search size={22} />
              <strong>I need a room or a flatmate</strong>
              <span>Find a room, or someone to rent a new place with.</span>
              {d.kind === 'seek' && <Check size={16} className="fm-kind-check" />}
            </button>
          </div>
          <Err k="kind" />
        </section>

        {d.kind && (
          <>
            <section className="fm-section">
              <h2>Where?</h2>
              <div className="form-row">
                <label>
                  State
                  <select value={d.state} onChange={(e) => chooseState(e.target.value)}>
                    <option value="">Choose state</option>
                    {STATES.map((s) => (
                      <option key={s.slug} value={s.slug}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  City
                  <select value={d.city} disabled={!st} onChange={(e) => setD((x) => ({ ...x, city: e.target.value, area: '', campus: '' }))}>
                    <option value="">{st ? 'Choose city' : 'Choose a state first'}</option>
                    {st?.cities.map((c) => (
                      <option key={c} value={c}>
                        {cityBySlug(c)?.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <Err k="city" />
              <div className="form-row">
                <label>
                  Area
                  <select value={d.area} disabled={!city} onChange={(e) => set('area', e.target.value)}>
                    <option value="">{offer ? 'Choose area' : `Anywhere in ${city?.name ?? 'the city'}`}</option>
                    {areas.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                  <Err k="area" />
                </label>
                <label>
                  Near a campus <small className="muted">(optional)</small>
                  <select value={d.campus} disabled={campuses.length === 0} onChange={(e) => set('campus', e.target.value)}>
                    <option value="">{campuses.length ? 'Not near a campus' : 'No campuses listed here'}</option>
                    {campuses.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.short} – {c.site ?? c.name}
                      </option>
                    ))}
                  </select>
                  <Err k="campus" />
                </label>
              </div>
            </section>

            <section className="fm-section">
              <h2>{offer ? 'The space' : 'What you need'}</h2>
              <div className="field">
                <span className="field-label">{offer ? 'What are you offering?' : 'What are you looking for?'}</span>
                {pills('space', spaces, (s) => SPACE_LABEL[s])}
                <Err k="space" />
              </div>
              <div className="form-row">
                <label>
                  {offer ? 'Rent your flatmate pays' : 'Your budget (most you can pay)'}
                  <div className="input-icon fm-naira">
                    <span>₦</span>
                    <input
                      inputMode="numeric"
                      value={d.rent ? Number(d.rent).toLocaleString('en-NG') : ''}
                      onChange={(e) => set('rent', e.target.value.replace(/\D/g, '').slice(0, 9))}
                      placeholder={offer ? '150,000' : '200,000'}
                      aria-label={offer ? 'Rent your flatmate pays, in naira' : 'Budget in naira'}
                    />
                  </div>
                  <Err k="rent" />
                </label>
                <label>
                  Per
                  <select value={d.rentUnit} onChange={(e) => set('rentUnit', e.target.value as RentUnit)}>
                    <option value="per annum">Year</option>
                    <option value="per month">Month</option>
                  </select>
                </label>
              </div>
              <label>
                Move-in date <small className="muted">(optional)</small>
                <input type="date" value={d.moveIn} min={editId ? undefined : today} onChange={(e) => set('moveIn', e.target.value)} />
                <span className="field-hint">Leave empty if {offer ? 'it’s free now' : 'you can move in now'}.</span>
                <Err k="moveIn" />
              </label>
            </section>

            <section className="fm-section">
              <h2>About you</h2>
              <div className="field">
                <span className="field-label">You are</span>
                {pills('gender', GENDERS, (g) => GENDER_LABEL[g])}
                <Err k="gender" />
              </div>
              <div className="field">
                <span className="field-label">What you do</span>
                {pills('occupation', OCCUPATIONS, (o) => OCCUPATION_LABEL[o])}
                <Err k="occupation" />
              </div>
              <div className="field">
                <span className="field-label">You’d share with</span>
                {pills('wantedGender', WANTED_GENDERS, (g) => (g === 'any' ? 'Either' : WANTED_LABEL[g]))}
                <Err k="wantedGender" />
              </div>
              <div className="field">
                <span className="field-label">
                  Good to know <small className="muted">(up to {FM.maxTags})</small>
                </span>
                <div className="chip-pick">
                  {FLATMATE_TAGS.map((t) => {
                    const on = d.tags.includes(t)
                    return (
                      <button
                        type="button"
                        key={t}
                        className={`chip ${on ? 'on' : ''}`}
                        aria-pressed={on}
                        disabled={!on && d.tags.length >= FM.maxTags}
                        onClick={() => set('tags', on ? d.tags.filter((x) => x !== t) : [...d.tags, t])}
                      >
                        {on && <Check size={13} />} {t}
                      </button>
                    )
                  })}
                </div>
                <Err k="tags" />
              </div>
              <label>
                {offer ? 'Describe the place and who you’re looking for' : 'Say a little about yourself'}
                <textarea
                  rows={5}
                  maxLength={FM.aboutMax}
                  value={d.about}
                  onChange={(e) => set('about', e.target.value)}
                  placeholder={
                    offer
                      ? 'e.g. Self contain in a quiet compound, 5 minutes to the school gate. Light is steady, water runs. Looking for a tidy final-year student.'
                      : 'e.g. 300-level student, quiet and tidy, home most evenings. Looking for a room close to campus from January.'
                  }
                />
                <span className="field-hint">
                  <span>Leave out phone numbers and links: people tap “Show number”.</span>
                  <span>
                    {d.about.trim().length}/{FM.aboutMax}
                  </span>
                </span>
                <Err k="about" />
              </label>
            </section>

            <section className="fm-section">
              <h2>How people reach you</h2>
              <label>
                Phone number for calls and WhatsApp
                <input type="tel" inputMode="tel" autoComplete="tel" value={d.phone} onChange={(e) => set('phone', e.target.value)} placeholder="0803 000 0000" />
                <span className="field-hint">Only signed-in members see it, after tapping “Show number”. It’s saved to your account.</span>
                <Err k="phone" />
              </label>
            </section>

            {preview && (
              <p className="fm-preview">
                Your post will show as <strong>“{preview}”</strong>
              </p>
            )}
            <p className="muted small">
              By posting you confirm the details are true and you won’t ask anyone for money before a viewing. See our <Link to="/terms">terms</Link>.
            </p>
            <div className="sell-nav">
              <Link to={editId ? `/flatmates/${editId}` : '/flatmates'} className="btn btn-ghost">
                Cancel
              </Link>
              <button type="submit" className="btn btn-accent lg" disabled={busy}>
                {busy ? 'Saving…' : editId ? 'Save changes' : 'Post ad'}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  )
}
