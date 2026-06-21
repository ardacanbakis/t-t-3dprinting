# T&T Printing — Backend + Admin CMS

Backend and friendly admin panel for **T&T Printing**, a bilingual (Turkish
default / English) 3D-printing marketplace. It powers the existing frontend
(`T&T Printing.dc.html`) and gives the two-person shop a clear web admin to
manage products, gallery, reviews, custom-order requests and orders.

- **Stack:** Node + TypeScript, Fastify, Postgres via Prisma, Zod validation.
- **Auth:** email + password admin login (max 2 accounts), JWT cookie session,
  change-password screen.
- **Uploads:** multiple ordered images per product. Local disk `/uploads` by
  default, S3-compatible when `S3_*` env vars are set. Returns public URLs.
- **Payments:** iyzico Checkout Form / 3DS, behind a swappable `PaymentProvider`
  interface. A built-in **mock provider** runs when no iyzico keys are set, so
  the whole order flow is testable end to end today.
- **Bilingual rule:** every user-facing text field is stored and returned as
  `{ tr, en }`, matching the frontend's seed arrays exactly. Technical fields
  (material, dims, weight, ratio) are single strings.

---

## Quick start (Docker)

```bash
cp .env.example .env
# edit .env: set JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD (and PUBLIC_URL for prod)

docker compose up --build -d           # starts postgres + app, runs migrations
docker compose exec app npm run seed:prod  # seed products/gallery (+ first admin from env)
```

> In the Docker image use the `:prod` scripts (`seed:prod`, `create-admin:prod`)
> — they run the compiled JS. The plain `npm run seed` / `npm run create-admin`
> use `tsx` and are for local development. To add a second admin in Docker:
> `docker compose exec app npm run create-admin:prod -- --email a@b.co --password "strongpass" --name "Name"`

- Backend/API: <http://localhost:4000>
- Admin panel: <http://localhost:4000/admin>
- Health check: <http://localhost:4000/health>

Then open `T&T Printing.dc.html` in a browser — `API_BASE` is already set to
`http://localhost:4000`, so the shop loads its data from this backend.

---

## Local development (without Docker)

Requires Node 20+ and a Postgres instance.

```bash
npm install
cp .env.example .env                 # set DATABASE_URL to your Postgres

npm run prisma:generate              # generate Prisma client
npm run migrate:dev                  # create the schema (dev migrations)
npm run seed                         # seed p1..p8 + gallery + reviews

# create the first / second admin (max 2 accounts):
npm run create-admin -- --email owner@ttprinting.co --password "a-strong-pass" --name "Owner"

npm run dev                          # start the API with hot reload on :4000
```

### Useful scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start API with hot reload (`tsx watch`) |
| `npm run build` / `npm start` | Compile TypeScript / run compiled server |
| `npm run migrate` | Apply migrations (production) |
| `npm run migrate:dev` | Create + apply a dev migration |
| `npm run seed` | Seed DB from the canonical seed arrays |
| `npm run create-admin -- --email .. --password ..` | Create/update an admin |

---

## First-admin creation

Two ways, both enforce a **maximum of 2 admin accounts**:

1. **Via env + seed:** set `ADMIN_EMAIL` / `ADMIN_PASSWORD` (and optional
   `ADMIN_NAME`) in `.env`, then `npm run seed`. Creates the first admin if none
   exist.
2. **Via script:** `npm run create-admin -- --email a@b.co --password "secret123" --name "Name"`.
   Re-running with an existing email resets that admin's password.

Sign in at `/admin`, then use **Hesap / Account → Şifre değiştir** to change the
password from inside the panel.

---

## Seeding

`npm run seed` reads the canonical seed data in `src/seed-data.ts` — mirrored
**exactly** from `T&T Printing.dc.html`'s `seedProducts` / `seedGallery` arrays —
and writes it to the DB:

- Products `p1`–`p8` with bilingual name/desc/colors/lead, prices, materials,
  dimensions, ratings (`rating` + `reviewsN` preserved from the seed).
- Per-product reviews, seeded **approved** so they show on the shop.
- 8 gallery items (including pieces not for sale) in order.

Seeding is idempotent — products are upserted by id, gallery/reviews are only
seeded when empty.

---

## API (consumed by the frontend)

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/products?category=&featured=` | active products, seed shape |
| GET | `/api/products/:id` | product + approved reviews + `related` |
| GET | `/api/gallery` | ordered gallery items |
| POST | `/api/products/:id/reviews` | submit review (lands **unapproved**) |
| POST | `/api/custom-orders` | multipart, optional reference image |
| POST | `/api/orders` | create order + init payment → `{ id, paymentUrl }` |
| GET/POST | `/api/payments/callback` | iyzico callback → marks order `paid` |

All bilingual fields are returned as `{ tr, en }`. Prices are integers (TRY).
Order prices are always recomputed server-side from the DB (client prices are
never trusted).

### Admin API (behind login, used by `/admin`)

`/admin/api/login`, `/admin/api/logout`, `/admin/api/me`,
`/admin/api/change-password`, plus CRUD + reorder + image upload for
`products`, `gallery`, and moderation/status endpoints for `reviews`,
`custom-orders`, `orders`.

---

## Payments — iyzico

Payment logic lives behind the `PaymentProvider` interface
(`src/payments/provider.ts`):

- `IyzicoProvider` (`src/payments/iyzico.ts`) — implements the iyzico **Checkout
  Form (3DS)** flow with the IYZWSv2 auth header.
- `StubProvider` (`src/payments/stub.ts`) — a local mock checkout used **when no
  iyzico keys are configured**, so you can test the full order → pay → `paid`
  flow today.

Selection is automatic in `src/payments/index.ts` based on whether
`IYZICO_API_KEY` / `IYZICO_SECRET_KEY` are present.

**Flow:** `POST /api/orders` creates the order and an iyzico payment, returns a
hosted `paymentUrl`; the frontend redirects the buyer there. After payment
iyzico calls `GET/POST /api/payments/callback?token=...`, which verifies the
payment, marks the order `paid`, and redirects the buyer back to the shop with
`?order=<id>&status=paid`.

### Sandbox test instructions

1. Create an iyzico **sandbox** merchant at <https://sandbox-merchant.iyzipay.com>
   and copy the API key + secret.
2. In `.env` set:
   ```
   IYZICO_API_KEY=sandbox-...
   IYZICO_SECRET_KEY=sandbox-...
   IYZICO_BASE_URL=https://sandbox-api.iyzipay.com
   PUBLIC_URL=http://localhost:4000   # iyzico must be able to reach the callback
   ```
3. Restart the app, add items to the cart on the shop, and check out. You'll be
   redirected to iyzico's sandbox Checkout Form.
4. Use iyzico's sandbox **test cards** (e.g. `5528790000000008`, any future
   expiry, any CVC). Complete 3DS to return to the shop as `paid`.
5. Going to production: switch `IYZICO_BASE_URL` to `https://api.iyzipay.com`
   and use live keys.

> Until you provide iyzico keys, leave them blank — the shop uses the mock
> checkout and orders still complete and appear in the admin as `paid`.

---

## Image uploads

- **Disk (default):** files are written to `UPLOAD_DIR` (default `uploads/`) and
  served at `/uploads/<file>`. URLs are made absolute via `PUBLIC_URL`.
- **S3-compatible:** set `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`,
  `S3_SECRET_ACCESS_KEY` (and optional `S3_REGION`, `S3_PUBLIC_BASE_URL`).
  Uploads then go to the bucket and public URLs are returned.

In the admin, product images support **drag-and-drop upload and drag reordering**;
the order is what the API returns in `images[]`.

---

## Connecting the frontend

`T&T Printing.dc.html`'s logic class has `API_BASE`. It is set to
`http://localhost:4000` for local dev. For production set it to your deployed
backend URL (e.g. `https://api.ttprinting.co`) and set `CORS_ORIGIN` /
`PUBLIC_URL` on the backend accordingly. No other frontend changes are needed —
design, theming and the TR/EN toggle are untouched.

---

## Deploy notes

- Set strong `JWT_SECRET`, real `PUBLIC_URL` (https), and `CORS_ORIGIN` to the
  shop's domain.
- Run behind TLS (reverse proxy). iyzico must be able to reach
  `PUBLIC_URL/api/payments/callback`.
- Persist the Postgres volume and the uploads volume (or use S3).
- `docker compose up -d --build` then `docker compose exec app npm run seed`
  once. Migrations run automatically on container start
  (`prisma migrate deploy`).
- Back up Postgres regularly; product images live in the uploads volume / S3.

---

## Project layout

```
prisma/schema.prisma     # data model (bilingual fields stored as *Tr/*En)
prisma/seed.ts           # seeds from src/seed-data.ts
src/seed-data.ts         # canonical seed (mirrors the frontend arrays)
src/app.ts, server.ts    # Fastify app + entrypoint
src/modules/public.ts    # public API consumed by the frontend
src/modules/admin-*.ts   # admin auth + admin CRUD API
src/payments/*           # PaymentProvider interface, iyzico, stub
src/lib/*                # storage (disk/S3), email, auth, serialize, ratings
admin/                   # the admin CMS (static SPA: index.html, app.js, style.css)
```
