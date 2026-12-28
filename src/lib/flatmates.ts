// Flatmate finder: one set of rules for the database, the API and the pages.
// "offer" = I already rent a place and have a room or bedspace to share.
// "seek"  = I need a room, or someone to rent a new place with.
import { campusBySlug } from '../data/campuses'
import { cityBySlug, placeName } from '../data/locations'
import { naira } from './format'

export const FLATMATE_KINDS = ['offer', 'seek'] as const
export type FlatmateKind = (typeof FLATMATE_KINDS)[number]

/** room = own bedroom; bedspace = share a bedroom; flat = rent a new place together. */
export const SPACES = ['room', 'bedspace', 'flat', 'any'] as const
export type Space = (typeof SPACES)[number]
export const OFFER_SPACES: readonly Space[] = ['room', 'bedspace']
export const SEEK_SPACES: readonly Space[] = ['room', 'bedspace', 'flat', 'any']

export const GENDERS = ['male', 'female'] as const
export type Gender = (typeof GENDERS)[number]
export const WANTED_GENDERS = ['male', 'female', 'any'] as const
export type WantedGender = (typeof WANTED_GENDERS)[number]

export const OCCUPATIONS = ['student', 'working', 'corper', 'other'] as const
export type Occupation = (typeof OCCUPATIONS)[number]

export const RENT_UNITS = ['per annum', 'per month'] as const
export type RentUnit = (typeof RENT_UNITS)[number]

export const FLATMATE_TAGS = [
  'Non-smoker',
  'Clean and tidy',
  'Quiet',
  'Early riser',
  'Night owl',
  'Cooks often',
  'Works from home',
  'Pet-friendly',
  'Furnished',
  'Inverter or solar',
  'Running water',
  'Gated compound',
] as const

/** closed = the poster found someone; removed = taken down by House4Rent. */
export const FLATMATE_STATUSES = ['active', 'closed', 'removed'] as const
export type FlatmateStatus = (typeof FLATMATE_STATUSES)[number]

export const FLATMATE_REPORT_REASONS = [
  'Asked for money before a viewing',
  'Fake or misleading',
  'Offensive or discriminatory',
  'Already taken',
  'Something else',
] as const

export const FLATMATE_LIMITS = {
  aboutMin: 30,
  aboutMax: 1000,
  rentMin: 1_000,
  rentMax: 100_000_000,
  maxTags: 8,
  /** Live posts one person can have at once. */
  maxActive: 3,
  /** A post stays up this long, then the poster renews it. */
  days: 30,
  /** Phone numbers one person can reveal per day, to stop scraping. */
  contactsPerDay: 30,
} as const

export interface FlatmateInput {
  kind: FlatmateKind
  city: string
  /** Null for "anywhere in the city" (seekers only). */
  area: string | null
  campus: string | null
  space: Space
  /** Naira. For offers: what the flatmate pays. For seekers: their most. */
  rent: number
  rentUnit: RentUnit
  /** YYYY-MM-DD, or null for "as soon as possible". */
  moveIn: string | null
  gender: Gender
  wantedGender: WantedGender
  occupation: Occupation
  tags: string[]
  about: string
}

export interface FlatmatePost extends FlatmateInput {
  id: number
  status: FlatmateStatus
  expired: boolean
  createdAt: string
  bumpedAt: string
  expiresAt: string
  poster: { firstName: string; memberSince: string; verified: boolean }
  /** Present when the signed-in viewer wrote it. */
  mine?: boolean
  /** Only on your own posts: how many people asked for your number. */
  contacts?: number
}

export type FlatmateErrors = Partial<Record<keyof FlatmateInput, string>>

const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === 'string' && (list as readonly string[]).includes(v)

// Contact goes through "Show number" (signed in, rate limited), so numbers and links stay out of the text.
// Prices ("150,000") and sessions ("2025 - 2026") are fine; Nigerian mobile numbers, emails and links are not.
function hasContactDetails(text: string) {
  if (/[a-z0-9._-]+@[a-z0-9-]+\.[a-z]{2,}|https?:\/\/|www\./i.test(text)) return true
  return (text.match(/\+?\d[\d\s().-]*\d/g) ?? []).some((run) => {
    const d = run.replace(/\D/g, '')
    return d.length >= 10 && /(^|234|0)[789][01]\d{8}/.test(d)
  })
}

/** Checks a post from the form or the API. The API runs the same checks before saving. */
export function validateFlatmate(raw: unknown): { ok: true; value: FlatmateInput } | { ok: false; errors: FlatmateErrors } {
  const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const errors: FlatmateErrors = {}

  const kind = oneOf(FLATMATE_KINDS, b.kind) ? b.kind : null
  if (!kind) errors.kind = 'Choose whether you have a room or need one.'

  const city = typeof b.city === 'string' ? cityBySlug(b.city) : undefined
  if (!city) errors.city = 'Choose a city.'

  const areaRaw = typeof b.area === 'string' ? b.area.trim() : ''
  const area = areaRaw || null
  if (city && area && !city.areas.includes(area)) errors.area = 'Choose an area from the list.'
  if (kind === 'offer' && !area) errors.area = 'Choose the area your place is in.'

  const campusRaw = typeof b.campus === 'string' && b.campus ? b.campus : null
  const campus = campusRaw ? campusBySlug(campusRaw) : undefined
  if (campusRaw && (!campus || (city && campus.city !== city.slug))) errors.campus = 'Choose a campus in this city.'

  const space = oneOf(SPACES, b.space) ? b.space : null
  if (!space || (kind === 'offer' && !OFFER_SPACES.includes(space))) errors.space = kind === 'offer' ? 'Say whether it’s a room or a bedspace.' : 'Choose what you’re looking for.'

  const rent = typeof b.rent === 'number' ? b.rent : Number.NaN
  if (!Number.isInteger(rent) || rent < FLATMATE_LIMITS.rentMin || rent > FLATMATE_LIMITS.rentMax)
    errors.rent = kind === 'seek' ? 'Enter your budget in naira, e.g. 150000.' : 'Enter the rent in naira, e.g. 150000.'
  const rentUnit = oneOf(RENT_UNITS, b.rentUnit) ? b.rentUnit : null
  if (!rentUnit) errors.rent = errors.rent ?? 'Choose per year or per month.'

  let moveIn: string | null = null
  if (typeof b.moveIn === 'string' && b.moveIn) {
    const t = Date.parse(`${b.moveIn}T00:00:00Z`)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.moveIn) || Number.isNaN(t)) errors.moveIn = 'Enter a valid date.'
    else if (t > Date.now() + 366 * 864e5) errors.moveIn = 'Pick a date within the next year.'
    else moveIn = b.moveIn
  }

  const gender = oneOf(GENDERS, b.gender) ? b.gender : null
  if (!gender) errors.gender = 'Choose your gender.'
  const wantedGender = oneOf(WANTED_GENDERS, b.wantedGender) ? b.wantedGender : null
  if (!wantedGender) errors.wantedGender = 'Choose who you’d share with.'
  const occupation = oneOf(OCCUPATIONS, b.occupation) ? b.occupation : null
  if (!occupation) errors.occupation = 'Choose what you do.'

  const tagsIn = Array.isArray(b.tags) ? b.tags : []
  const tags = [...new Set(tagsIn.filter((t): t is string => oneOf(FLATMATE_TAGS, t)))]
  if (tagsIn.length !== tags.length) errors.tags = 'Pick tags from the list.'
  else if (tags.length > FLATMATE_LIMITS.maxTags) errors.tags = `Pick up to ${FLATMATE_LIMITS.maxTags}.`

  const about = typeof b.about === 'string' ? b.about.trim().replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n') : ''
  if (about.length < FLATMATE_LIMITS.aboutMin) errors.about = `Write at least ${FLATMATE_LIMITS.aboutMin} characters.`
  else if (about.length > FLATMATE_LIMITS.aboutMax) errors.about = `Keep it under ${FLATMATE_LIMITS.aboutMax} characters.`
  else if (hasContactDetails(about)) errors.about = 'Leave out phone numbers, emails and links. People tap “Show number” to reach you.'

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return {
    ok: true,
    value: {
      kind: kind!,
      city: city!.slug,
      area,
      campus: campus?.slug ?? null,
      space: space!,
      rent,
      rentUnit: rentUnit!,
      moveIn,
      gender: gender!,
      wantedGender: wantedGender!,
      occupation: occupation!,
      tags,
      about,
    },
  }
}

// ── Wording ──

export const SPACE_LABEL: Record<Space, string> = {
  room: 'Own room',
  bedspace: 'Bedspace (shared room)',
  flat: 'Rent a place together',
  any: 'Room or bedspace',
}
export const GENDER_LABEL: Record<Gender, string> = { male: 'Male', female: 'Female' }
export const WANTED_LABEL: Record<WantedGender, string> = { male: 'Male flatmate', female: 'Female flatmate', any: 'Male or female' }
export const OCCUPATION_LABEL: Record<Occupation, string> = { student: 'Student', working: 'Working', corper: 'Corps member', other: 'Other' }
const OCCUPATION_NOUN: Record<Occupation, string> = { student: 'student', working: 'professional', corper: 'corps member', other: '' }

/** "Female student", "Male corps member", or just "Female". */
export const posterDescription = (p: Pick<FlatmateInput, 'gender' | 'occupation'>) => [GENDER_LABEL[p.gender], OCCUPATION_NOUN[p.occupation]].filter(Boolean).join(' ')

export const annualRent = (p: Pick<FlatmateInput, 'rent' | 'rentUnit'>) => (p.rentUnit === 'per month' ? p.rent * 12 : p.rent)

export const rentLabel = (p: Pick<FlatmateInput, 'rent' | 'rentUnit'>) => `${naira(p.rent)} ${p.rentUnit === 'per month' ? '/month' : '/year'}`

/** "Choba, Port Harcourt" or "Anywhere in Port Harcourt". */
export function flatmatePlace(p: Pick<FlatmateInput, 'city' | 'area'>) {
  const city = placeName(p.city)
  return p.area ? `${p.area}, ${city}` : `Anywhere in ${city}`
}

/** One line that says what the post is. */
export function flatmateHeadline(p: Pick<FlatmateInput, 'kind' | 'space' | 'area' | 'city' | 'campus'>) {
  const where = p.area ?? placeName(p.city)
  const campus = campusBySlug(p.campus)
  const near = campus ? ` near ${campus.short}` : ''
  if (p.kind === 'offer') return `${p.space === 'bedspace' ? 'Bedspace' : 'Room'} to share in ${where}${near}`
  if (p.space === 'flat') return `Looking for someone to rent with in ${where}${near}`
  if (p.space === 'bedspace') return `Looking for a bedspace in ${where}${near}`
  return `Looking for a room in ${where}${near}`
}

export function moveInLabel(moveIn: string | null) {
  if (!moveIn) return 'Move in now'
  const d = new Date(`${moveIn}T12:00:00`)
  if (d.getTime() <= Date.now()) return 'Move in now'
  return `From ${d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })}`
}

export const FLATMATE_SAFETY = [
  'Never pay a “deposit” to hold a room before you have seen it and met the person.',
  'Meet first in a public place, and bring a friend to the viewing.',
  'Ask to see the tenancy agreement, and check the landlord allows sharing.',
  'Agree in writing how rent, bills and the caution fee are split.',
  'Report any post that asks for money upfront.',
]
