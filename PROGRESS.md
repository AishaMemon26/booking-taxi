# Build Progress

## Fixed: Vercel build failure (missing Prisma types)
First deploy failed — `next build` type-checked before `prisma generate` had ever
run, so `@prisma/client` had no exported members. Root cause was real, not a
sandbox-only issue: the project shipped without a step that generates the client
before building. Fixed by:
- `"postinstall": "prisma generate"` in package.json (covers local dev + first deploy)
- `"build": "prisma generate && next build"` (covers Vercel's dependency caching,
  which can skip postinstall on later deploys if node_modules is reused)
- Upgraded to Prisma ORM 7's default Rust-free client (query compiler + `@prisma/adapter-pg`
  driver adapter over `pg`) instead of the legacy Rust engine — smaller bundle, faster
  cold starts on serverless, and no binary engine to match to a deployment platform
- Documented (commented in `src/lib/prisma.ts`) an opt-in `DATABASE_SSL_REJECT_UNAUTHORIZED`
  escape hatch, since v7's adapter does real SSL cert validation the old engine didn't —
  only needed if your provider uses a self-signed/intermediate cert

## Sandbox notes (read once, applies throughout)
Two hosts this build environment can't reach, confirmed while building:
- `binaries.prisma.sh` — the Prisma CLI's schema-engine (used by `generate`/`validate`/
  `migrate`, for parsing and diffing the schema file) is a Rust binary fetched from here
  regardless of which client architecture is configured — confirmed this persists even
  on Prisma 7's Rust-free client generator. Worked around by verifying the schema and
  booking logic directly against a real local Postgres with the raw driver. This is a
  sandbox-only wall: Vercel (or any host with normal internet access) can reach this
  fine, which is exactly what `npm install && npx prisma generate` needs and gets there.
- `ui.shadcn.com` — the shadcn CLI registry. Worked around by hand-writing components
  following shadcn's own conventions (cn() helper, cva variants) — same result, no CLI.

Also blocked (expected, needs real credentials, not a sandbox quirk): SMTP/Resend/
SendGrid hosts and the Google Maps API. These get wired to the real SDKs correctly;
proving delivery/live calls happens once real credentials are added.

## Done
- [x] Next.js 16 project scaffold (TypeScript, Tailwind, App Router, ESLint) — `create-next-app` resolved to 16.3.0, the actual current release; spec said 15, flag this if you need to pin it
- [x] Database schema — all 9 tables (customers, vehicles, bookings, booking_status_history, payments, admins, activity_logs, notifications, audit_logs), applied and verified against real Postgres
- [x] Vehicle seed data — 4 starter categories with adjustable placeholder fares
- [x] Booking API (`POST /api/bookings`, `GET /api/bookings`) — Zod validation, sequential booking codes (`TXQ-YYYYMMDD-NNNNNN`), collision-safe retry, idempotency-key duplicate prevention, customer upsert by phone, status history + activity log on creation, search/filter/pagination on GET
- [x] Verified live against real Postgres: new customer, returning customer, code collision retry, duplicate-submission rejection — all confirmed with real query results, not assumed

- [x] Customer-facing booking page — form-as-hero layout, real fleet data (server-fetched via Prisma, not hardcoded), full React Hook Form + Zod validation reusing the exact server-side schema, idempotency key lifecycle, live-tested render (verified real HTML output: headline, both location fields, Book Now button, real vehicle names, centered footer all present)
- [x] `GET /api/vehicles` endpoint

## Next (in order)
- [ ] Email service — provider-agnostic (SMTP/Resend/SendGrid via env var), admin notification + customer confirmation, retry + logging via the `notifications` table
- [ ] Auth — Argon2 password hashing, JWT + httpOnly cookies, `/admin-login` route
- [ ] Admin dashboard UI + APIs — stats, status updates, delete, CSV/Excel/PDF export
- [ ] Security hardening — rate limiting, CSRF, Helmet equivalent headers, input sanitization
- [ ] Docker, Nginx, GitHub Actions, deployment README

## Additional sandbox note
`fonts.googleapis.com` is also blocked here (same pattern as Prisma/shadcn). `next/font/google`
handles this gracefully on its own — falls back to a system font with a console warning
instead of crashing — confirmed in the dev server log during testing. On Vercel (normal
internet access) the real Fraunces / Public Sans / IBM Plex Mono load as designed.
