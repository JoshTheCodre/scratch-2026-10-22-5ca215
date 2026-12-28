# House4Rent.ng — property marketplace (front-end prototype)

A property-only classifieds site: houses & apartments for rent and sale, land & plots, short lets, new builds, commercial property and event spaces. Layout follows the familiar classifieds pattern (filter sidebar + card grid + detail page), with its own brand, copy and demo data.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build to dist/
```

## Screens

| Route | Screen |
| --- | --- |
| `/` | Home: hero search, category tiles, featured / rentals / land / short-let shelves, popular areas |
| `/:city/:category` | Listings, e.g. `/port-harcourt/real-estate`, `/lagos/land-plots-for-sale`. Sidebar filters (category counts, location picker, price bands, type, bedrooms, bathrooms, furnishing, condition, title document, facilities, verified sellers), quick price chips, type tiles, active-filter chips, sort, posted-within, grid/list, pagination, mobile filter sheet. All state lives in the URL. |
| `/listing/:id/:slug` | Detail: gallery + full-screen viewer, key facts, attributes, description, facilities, move-in / mortgage / booking / land cost calculator, map, price card, call-back request, seller card, show contact, start chat, report / mark unavailable, safety tips, similar + recently viewed |
| `/sell` | 5-step post-ad wizard (category & location → details → photos → price & contact → review). `?edit=<id>` edits your ad |
| `/seller/:id` | Seller profile with adverts, feedback and about tabs |
| `/agents` | Trusted agents directory |
| `/price-check` | Asking-price stats by city, category, type, bedrooms and area |
| `/saved`, `/messages`, `/my-ads` | Saved adverts, chat with sellers, manage your adverts |
| `/login`, `/register` | Mock auth |
| `/about`, `/safety`, `/terms`, `/privacy` | Info pages (placeholder legal text) |

## Where things live

- `src/data/` — categories, cities/areas, sellers, image pools and the seeded listing generator (`listings.ts`).
- `src/data/campuses.ts` — universities and polytechnics. Each campus is its own entry with the neighbourhoods its students rent in; `uni` links a university's campuses (UNN Nsukka and UNN Enugu). The neighbourhood lists are a first pass: check them with local agents. A new university town goes in `STUDENT_TOWNS` in `locations.ts`, whose demo adverts are made last so existing ones never change. The API checks campus names, so redeploy it after editing this file.
- `src/lib/store.tsx` — client state (user, saved, posted ads, chats, recently viewed) persisted to `localStorage`.
- `src/lib/filters.ts` — URL ↔ filter parsing, filtering, sorting, facet counts and price bands.
- `src/components/`, `src/pages/` — UI.

## Database (Lakebase Postgres on Neon)

Project `house4rent` in `aws-eu-central-1` (Frankfurt). Branch `main` is production; `dev` is for local work and testing changes first.

- `db/schema.ts`: tables and rules (profiles, listings, saved_listings, threads, messages, inspections, places, reports), managed with Drizzle.
- `db/migrations/`: generated SQL. Change the schema, then:

```bash
npm run db:generate   # write a migration from db/schema.ts
npm run db:migrate    # apply it to the branch in .env.local (dev)
npm run db:studio     # browse the data
```

`neon link` / `neon checkout <branch>` write `.env.local` (`DATABASE_URL` pooled for the app, `DATABASE_URL_UNPOOLED` for migrations). `.env*` and `.neon` are git-ignored. `db/client.ts` is server-only: never import it from `src/`.

## Sign-in and API

- **Neon Auth** (Managed Better Auth) holds accounts: email + password, password reset by emailed 6-digit code. Each Neon branch has its own users. Client: `src/lib/auth.ts`.
- **API**: `api/index.ts`, a Neon Function (Hono) declared in `neon.ts`. Routes that touch private data verify the caller's Neon Auth JWT and only touch that user's rows; browsing flatmate posts is public. Allowed browser origins are `ALLOWED_ORIGINS` in `neon.ts`.
- **Profiles**: signing up calls `PUT /me`, which creates the `profiles` row (name, optional phone stored as `+234…`).
- **Flatmates** (`/flatmates` pages, `api/flatmates.ts`): real posts in Postgres. Rules shared by the form, API and database live in `src/lib/flatmates.ts`.
  - Anyone can browse open posts; posting, "Show number" and reporting need an account. Posting needs a phone number on the profile.
  - A post stays live 30 days and can be renewed in its last week; one person can have 3 live posts.
  - Numbers are revealed to signed-in members only, at most 30 a day each, and each reveal is counted for the poster (`flatmate_contacts`).
  - Reports go to the `reports` table (`flatmate_post_id`). Setting a post's `status` to `removed` takes it down.
- **Public URLs** the browser needs live in `.env.development` (dev branch, `npm run dev`) and `.env.production` (main branch, Vercel builds). They are not secrets.

```bash
npm run neon:plan                              # dry run of neon.ts on the linked branch (dev)
npm run neon:deploy                            # apply neon.ts to dev and refresh .env.local
npx neon deploy --branch main --no-env-pull    # production; keeps .env.local on dev
npx neon neon-auth domain add https://example.com --branch main   # allow a new site origin
```

## Going to production

1. Replace `SEED_LISTINGS` and the store actions with API calls (listings, sellers, auth, chat, uploads).
2. Upload photos to object storage instead of storing data URLs in `localStorage`.
3. Move filtering/pagination server-side once inventory grows.
4. Replace the Unsplash demo photos and placeholder legal pages.
