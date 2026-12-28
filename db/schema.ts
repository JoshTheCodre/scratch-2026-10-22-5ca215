// House4Rent database schema (Lakebase Postgres on Neon), managed with Drizzle.
// Change tables here, then `npm run db:generate` to write a migration and
// `npm run db:migrate` to apply it. Never edit the database by hand.
import { sql, type SQL } from 'drizzle-orm'
import {
  bigint,
  boolean,
  check,
  date,
  doublePrecision,
  index,
  integer,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core'
import type { BookingStatus, CategorySlug, Condition, Furnishing, PlaceLabel, PriceUnit, SellerType, Tier } from '../src/types'
import {
  FLATMATE_KINDS,
  FLATMATE_LIMITS as FM,
  FLATMATE_STATUSES,
  FLATMATE_TAGS,
  GENDERS,
  OCCUPATIONS,
  OFFER_SPACES,
  RENT_UNITS,
  SPACES,
  WANTED_GENDERS,
} from '../src/lib/flatmates'

// ── Allowed values. Kept in step with src/types.ts: a missing or extra value fails the type-check. ──

export const CATEGORY_SLUGS = [
  'houses-apartments-for-rent',
  'houses-apartments-for-sale',
  'land-plots-for-sale',
  'land-plots-for-rent',
  'short-let',
  'commercial-property-for-rent',
  'event-centres-venues',
] as const satisfies readonly CategorySlug[]
export const PRICE_UNITS = ['total', 'per annum', 'per month', 'per day', 'per plot', 'per sqm'] as const satisfies readonly PriceUnit[]
export const FURNISHINGS = ['Furnished', 'Semi-Furnished', 'Unfurnished'] as const satisfies readonly Furnishing[]
export const CONDITIONS = ['Newly-Built', 'Renovated', 'Fairly Used', 'Off-Plan'] as const satisfies readonly Condition[]
export const SELLER_TYPES = ['Agent', 'Developer', 'Owner', 'Company'] as const satisfies readonly SellerType[]
export const TIERS = ['featured', 'top', 'boost'] as const satisfies readonly Tier[]
export const PLACE_LABELS = ['Church', 'Mosque', 'Work', 'School', 'Family', 'Gym', 'Other'] as const satisfies readonly PlaceLabel[]
/** `declined` is new: the owner can turn a request down. */
export const INSPECTION_STATUSES = ['requested', 'confirmed', 'declined', 'cancelled'] as const satisfies readonly (BookingStatus | 'declined')[]
/** `pending` adverts wait for moderation; only `active` ones are public. */
export const LISTING_STATUSES = ['pending', 'active', 'unavailable', 'rejected', 'removed'] as const
export const REPORT_STATUSES = ['open', 'actioned', 'dismissed'] as const

type Exhaustive<All, Listed> = [Exclude<All, Listed>] extends [never] ? true : never
const exhaustive: [
  Exhaustive<CategorySlug, (typeof CATEGORY_SLUGS)[number]>,
  Exhaustive<PriceUnit, (typeof PRICE_UNITS)[number]>,
  Exhaustive<Furnishing, (typeof FURNISHINGS)[number]>,
  Exhaustive<Condition, (typeof CONDITIONS)[number]>,
  Exhaustive<SellerType, (typeof SELLER_TYPES)[number]>,
  Exhaustive<Tier, (typeof TIERS)[number]>,
  Exhaustive<PlaceLabel, (typeof PLACE_LABELS)[number]>,
  Exhaustive<BookingStatus, (typeof INSPECTION_STATUSES)[number]>,
] = [true, true, true, true, true, true, true, true]
void exhaustive

/** `col IN ('a', 'b', …)` for a CHECK constraint. */
const oneOf = (col: AnyPgColumn, values: readonly string[]): SQL =>
  sql`${col} in (${sql.raw(values.map((v) => `'${v.replace(/'/g, "''")}'`).join(', '))})`
const optionalOneOf = (col: AnyPgColumn, values: readonly string[]): SQL => sql`${col} is null or ${oneOf(col, values)}`
/** A text[] literal for CHECK constraints. */
const textArray = (values: readonly string[]): SQL => sql.raw(`array[${values.map((v) => `'${v.replace(/'/g, "''")}'`).join(', ')}]::text[]`)

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date())
const id = () => bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity()
const naira = (name: string) => bigint(name, { mode: 'number' })

// ── Accounts ──

/** One row per signed-in person. `id` is the sign-in provider's user id (Neon Auth ids are text). */
export const profiles = pgTable(
  'profiles',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    phone: text('phone'),
    email: text('email'),
    /** Set once someone posts adverts; null for people who only browse. */
    sellerType: text('seller_type'),
    city: text('city'),
    bio: text('bio'),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    enterprise: boolean('enterprise').notNull().default(false),
    isAdmin: boolean('is_admin').notNull().default(false),
    bannedAt: timestamp('banned_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('profiles_name_length', sql`char_length(${t.name}) between 2 and 80`),
    check('profiles_seller_type', optionalOneOf(t.sellerType, SELLER_TYPES)),
    check('profiles_bio_length', sql`${t.bio} is null or char_length(${t.bio}) <= 1000`),
    uniqueIndex('profiles_phone_key').on(t.phone),
    uniqueIndex('profiles_email_key').on(sql`lower(${t.email})`),
  ],
)

// ── Adverts ──

export const listings = pgTable(
  'listings',
  {
    id: id(),
    sellerId: text('seller_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    category: text('category').notNull(),
    propertyType: text('property_type').notNull(),
    price: naira('price').notNull(),
    priceUnit: text('price_unit').notNull(),
    negotiable: boolean('negotiable').notNull().default(false),
    /** City slug from src/data/locations.ts. */
    city: text('city').notNull(),
    area: text('area').notNull(),
    address: text('address'),
    estate: text('estate'),
    bedrooms: smallint('bedrooms'),
    bathrooms: smallint('bathrooms'),
    toilets: smallint('toilets'),
    parking: smallint('parking'),
    sizeSqm: doublePrecision('size_sqm'),
    plots: doublePrecision('plots'),
    furnishing: text('furnishing'),
    condition: text('condition'),
    /** Title document, e.g. "C of O". */
    document: text('document'),
    facilities: text('facilities').array().notNull().default(sql`'{}'::text[]`),
    /** Agency fee as a percentage of the rent or price (Nigerian adverts quote e.g. 10%). */
    agentFeePercent: doublePrecision('agent_fee_percent'),
    cautionFee: naira('caution_fee'),
    serviceCharge: naira('service_charge'),
    description: text('description').notNull(),
    /** Photo URLs in object storage, cover first. */
    images: text('images').array().notNull().default(sql`'{}'::text[]`),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    /** Weekly inspection window: days 0 (Sun) – 6 (Sat), hours 24h, `to` exclusive. */
    inspectionDays: smallint('inspection_days').array().notNull().default(sql`'{1,2,3,4,5,6}'::smallint[]`),
    inspectionFrom: smallint('inspection_from').notNull().default(10),
    inspectionTo: smallint('inspection_to').notNull().default(16),
    status: text('status').notNull().default('pending'),
    /** Shown to the seller when moderation rejects the advert. */
    rejectionReason: text('rejection_reason'),
    tier: text('tier'),
    views: integer('views').notNull().default(0),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('listings_category', oneOf(t.category, CATEGORY_SLUGS)),
    check('listings_price_unit', oneOf(t.priceUnit, PRICE_UNITS)),
    check('listings_furnishing', optionalOneOf(t.furnishing, FURNISHINGS)),
    check('listings_condition', optionalOneOf(t.condition, CONDITIONS)),
    check('listings_status', oneOf(t.status, LISTING_STATUSES)),
    check('listings_tier', optionalOneOf(t.tier, TIERS)),
    check('listings_title_length', sql`char_length(${t.title}) between 10 and 150`),
    check('listings_description_length', sql`char_length(${t.description}) between 30 and 5000`),
    check('listings_price', sql`${t.price} > 0`),
    check(
      'listings_fees',
      sql`coalesce(${t.agentFeePercent}, 0) between 0 and 100 and coalesce(${t.cautionFee}, 0) >= 0 and coalesce(${t.serviceCharge}, 0) >= 0`,
    ),
    check(
      'listings_rooms',
      sql`coalesce(${t.bedrooms}, 0) between 0 and 50 and coalesce(${t.bathrooms}, 0) between 0 and 50 and coalesce(${t.toilets}, 0) between 0 and 50 and coalesce(${t.parking}, 0) between 0 and 500`,
    ),
    check('listings_size', sql`coalesce(${t.sizeSqm}, 0) >= 0 and coalesce(${t.plots}, 0) >= 0`),
    check('listings_coordinates', sql`${t.lat} between -90 and 90 and ${t.lng} between -180 and 180`),
    check('listings_images', sql`cardinality(${t.images}) between 1 and 20`),
    check(
      'listings_inspection_window',
      sql`cardinality(${t.inspectionDays}) between 1 and 7 and ${t.inspectionDays} <@ '{0,1,2,3,4,5,6}'::smallint[] and ${t.inspectionFrom} between 0 and 23 and ${t.inspectionTo} between 1 and 24 and ${t.inspectionFrom} < ${t.inspectionTo}`,
    ),
    check('listings_published', sql`${t.status} <> 'active' or ${t.publishedAt} is not null`),
    // Search pages: city + category, newest first, public adverts only.
    index('listings_browse_idx').on(t.city, t.category, t.publishedAt.desc()).where(sql`${t.status} = 'active'`),
    index('listings_seller_idx').on(t.sellerId),
    // Moderation queue.
    index('listings_pending_idx').on(t.createdAt).where(sql`${t.status} = 'pending'`),
  ],
)

export const savedListings = pgTable(
  'saved_listings',
  {
    userId: text('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    listingId: bigint('listing_id', { mode: 'number' })
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.listingId] }), index('saved_listings_listing_idx').on(t.listingId)],
)

// ── Chat ──

/** One conversation per advert per interested person. */
export const threads = pgTable(
  'threads',
  {
    id: id(),
    listingId: bigint('listing_id', { mode: 'number' })
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    buyerId: text('buyer_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    sellerId: text('seller_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    /** Unread = messages from the other side newer than these. */
    buyerReadAt: timestamp('buyer_read_at', { withTimezone: true }),
    sellerReadAt: timestamp('seller_read_at', { withTimezone: true }),
    lastMessageAt: timestamp('last_message_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [
    check('threads_two_people', sql`${t.buyerId} <> ${t.sellerId}`),
    uniqueIndex('threads_listing_buyer_key').on(t.listingId, t.buyerId),
    index('threads_buyer_idx').on(t.buyerId, t.lastMessageAt.desc()),
    index('threads_seller_idx').on(t.sellerId, t.lastMessageAt.desc()),
  ],
)

export const messages = pgTable(
  'messages',
  {
    id: id(),
    threadId: bigint('thread_id', { mode: 'number' })
      .notNull()
      .references(() => threads.id, { onDelete: 'cascade' }),
    senderId: text('sender_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    createdAt: createdAt(),
  },
  (t) => [check('messages_body_length', sql`char_length(${t.body}) between 1 and 4000`), index('messages_thread_idx').on(t.threadId, t.createdAt)],
)

// ── Inspections ──

export const inspections = pgTable(
  'inspections',
  {
    id: id(),
    listingId: bigint('listing_id', { mode: 'number' })
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    buyerId: text('buyer_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    /** The advert's owner at booking time, so owners can list their viewings quickly. */
    sellerId: text('seller_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    /** Local (Africa/Lagos) date and hour of the viewing. */
    date: date('date').notNull(),
    hour: smallint('hour').notNull(),
    contactName: text('contact_name').notNull(),
    contactPhone: text('contact_phone').notNull(),
    note: text('note'),
    status: text('status').notNull().default('requested'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('inspections_status', oneOf(t.status, INSPECTION_STATUSES)),
    check('inspections_hour', sql`${t.hour} between 0 and 23`),
    check('inspections_note_length', sql`${t.note} is null or char_length(${t.note}) <= 500`),
    check('inspections_two_people', sql`${t.buyerId} <> ${t.sellerId}`),
    // A slot can hold only one live booking; cancelled or declined ones free it again.
    uniqueIndex('inspections_slot_key')
      .on(t.listingId, t.date, t.hour)
      .where(sql`${t.status} in ('requested', 'confirmed')`),
    index('inspections_buyer_idx').on(t.buyerId, t.date),
    index('inspections_seller_idx').on(t.sellerId, t.date),
  ],
)

// ── Commute places ──

/** Church, work, school… used for travel times. Private to the person who saved them. */
export const places = pgTable(
  'places',
  {
    id: id(),
    userId: text('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    label: text('label').notNull(),
    name: text('name').notNull(),
    city: text('city').notNull(),
    area: text('area'),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    check('places_label', oneOf(t.label, PLACE_LABELS)),
    check('places_name_length', sql`char_length(${t.name}) between 1 and 80`),
    check('places_coordinates', sql`${t.lat} between -90 and 90 and ${t.lng} between -180 and 180`),
    index('places_user_idx').on(t.userId),
  ],
)

// ── Flatmates ──

/** "I have a room to share" and "I need a room or someone to rent with". Public while active and not expired. */
export const flatmatePosts = pgTable(
  'flatmate_posts',
  {
    id: id(),
    userId: text('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    /** City slug from src/data/locations.ts. */
    city: text('city').notNull(),
    /** Null = anywhere in the city (seekers only). */
    area: text('area'),
    /** Campus slug from src/data/campuses.ts. */
    campus: text('campus'),
    space: text('space').notNull(),
    /** Offers: what the flatmate pays. Seekers: their budget. */
    rent: naira('rent').notNull(),
    rentUnit: text('rent_unit').notNull(),
    moveIn: date('move_in'),
    gender: text('gender').notNull(),
    wantedGender: text('wanted_gender').notNull(),
    occupation: text('occupation').notNull(),
    tags: text('tags').array().notNull().default(sql`'{}'::text[]`),
    about: text('about').notNull(),
    status: text('status').notNull().default('active'),
    /** Newest first by this; renewing a post moves it back up. */
    bumpedAt: timestamp('bumped_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true })
      .notNull()
      .default(sql.raw(`now() + interval '${FM.days} days'`)),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('flatmate_posts_kind', oneOf(t.kind, FLATMATE_KINDS)),
    check('flatmate_posts_space', oneOf(t.space, SPACES)),
    // An offer is a real place: a room or bedspace in a named area.
    check('flatmate_posts_offer', sql`${t.kind} <> 'offer' or (${oneOf(t.space, OFFER_SPACES)} and ${t.area} is not null)`),
    check('flatmate_posts_rent_unit', oneOf(t.rentUnit, RENT_UNITS)),
    check('flatmate_posts_gender', oneOf(t.gender, GENDERS)),
    check('flatmate_posts_wanted_gender', oneOf(t.wantedGender, WANTED_GENDERS)),
    check('flatmate_posts_occupation', oneOf(t.occupation, OCCUPATIONS)),
    check('flatmate_posts_status', oneOf(t.status, FLATMATE_STATUSES)),
    check('flatmate_posts_rent', sql`${t.rent} between ${sql.raw(String(FM.rentMin))} and ${sql.raw(String(FM.rentMax))}`),
    check('flatmate_posts_about_length', sql`char_length(${t.about}) between ${sql.raw(String(FM.aboutMin))} and ${sql.raw(String(FM.aboutMax))}`),
    check('flatmate_posts_tags', sql`cardinality(${t.tags}) <= ${sql.raw(String(FM.maxTags))} and ${t.tags} <@ ${textArray(FLATMATE_TAGS)}`),
    index('flatmate_posts_browse_idx').on(t.city, t.bumpedAt.desc()).where(sql`${t.status} = 'active'`),
    index('flatmate_posts_user_idx').on(t.userId),
  ],
)

/** Who has asked for a poster's number: shown to the poster, and used to limit scraping. */
export const flatmateContacts = pgTable(
  'flatmate_contacts',
  {
    postId: bigint('post_id', { mode: 'number' })
      .notNull()
      .references(() => flatmatePosts.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.postId, t.userId] }), index('flatmate_contacts_user_idx').on(t.userId, t.createdAt)],
)

// ── Moderation ──

export const reports = pgTable(
  'reports',
  {
    id: id(),
    /** A report is about one advert or one flatmate post. */
    listingId: bigint('listing_id', { mode: 'number' }).references(() => listings.id, { onDelete: 'cascade' }),
    flatmatePostId: bigint('flatmate_post_id', { mode: 'number' }).references(() => flatmatePosts.id, { onDelete: 'cascade' }),
    /** Null when the reporter later deletes their account. */
    reporterId: text('reporter_id').references(() => profiles.id, { onDelete: 'set null' }),
    /** One of the reasons on the advert page, e.g. "Scam or fraud". */
    reason: text('reason').notNull(),
    details: text('details'),
    status: text('status').notNull().default('open'),
    resolvedBy: text('resolved_by').references(() => profiles.id, { onDelete: 'set null' }),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    check('reports_status', oneOf(t.status, REPORT_STATUSES)),
    check('reports_target', sql`num_nonnulls(${t.listingId}, ${t.flatmatePostId}) = 1`),
    check('reports_reason_length', sql`char_length(${t.reason}) between 2 and 80`),
    check('reports_details_length', sql`${t.details} is null or char_length(${t.details}) <= 1000`),
    index('reports_open_idx').on(t.createdAt).where(sql`${t.status} = 'open'`),
    index('reports_listing_idx').on(t.listingId),
    index('reports_flatmate_post_idx').on(t.flatmatePostId),
  ],
)
