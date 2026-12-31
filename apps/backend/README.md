# Casamia backend

Medusa 2.23.2: the commerce backend, the Store API and the admin dashboard.

## Run it locally

From the repository root:

```bash
docker compose -f docker-compose.dev.yml up -d   # Postgres 16, Redis 7, Mailpit (a test mailbox)
                                                 # and a stand-in for Paymob
cp apps/backend/.env.example apps/backend/.env   # then fill in JWT_SECRET, COOKIE_SECRET,
                                                 # ADMIN_EMAIL and ADMIN_PASSWORD; for emails and
                                                 # paying online, the values its comments give
pnpm --filter @casamia/backend run migrate
pnpm --filter @casamia/backend seed              # prints MEDUSA_PUBLISHABLE_KEY
pnpm --filter @casamia/backend dev               # http://localhost:9000/app
```

Sign in at `http://localhost:9000/app` with `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

## The seed

`pnpm --filter @casamia/backend seed` sets the store up for Egypt:

| What            | Value                                                                                                                                                                |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Store           | "Casamia", EGP, English (`en-US`) and Arabic (`ar-EG`)                                                                                                               |
| Sales channel   | "Casamia web"                                                                                                                                                        |
| Publishable key | "Casamia storefront", printed at the end (`MEDUSA_PUBLISHABLE_KEY`)                                                                                                  |
| Region          | "Egypt", EGP, country `eg`; VAT 14%, inside the prices; cash on delivery, and paying online through Paymob                                                           |
| Stock location  | "Workshop"                                                                                                                                                           |
| Delivery zones  | fulfillment set "Egypt delivery" with one zone per governorate (27), Arabic name and ISO code in the zone's metadata; the fees are typed on the "Delivery fees" page |
| Categories      | Furniture, Mattresses, Tableware, Textiles, Decor; inside Furniture: Living, Bedroom, Dining, Entrance, Outdoor; Arabic names as `ar-EG` translations                |
| Choices         | the shared "Fabric" option; the custom size rules "Sofa" and "Mattress"                                                                                              |
| Owner           | the admin account from `ADMIN_EMAIL` / `ADMIN_PASSWORD`: the Owner from its first sign-in, who adds everyone else on the "Team" page                                 |

Run it as often as you like. The starting categories, delivery zones and their Arabic names are
set up once per database (Adel, 13 Dec 2026): the first run notes the day in the store's metadata
(`seeded_at`), and later runs leave them alone, so a category, zone or Arabic name the owner
deleted never comes back. Every run makes sure the store, its sales channel and publishable key,
the Egypt region, the Workshop and the owner's login exist, adding only what is missing, and
prints "nothing to add" when nothing is. A database set up before the note existed (the Egypt
region and some categories or a delivery set are there, the note is not) gets the note and nothing
else; one with only a hand-made Egypt region is set up as new. When the Egypt region was deleted,
the seed makes it again and makes it the store's default. The seed never changes a record
that exists, so names, order or a password the owner changed in the admin are kept. Without
`ADMIN_EMAIL` or `ADMIN_PASSWORD` it stops before writing anything.

Renaming is safe. The seed finds the sales channel and the Workshop through the store's defaults,
the key through its link to the channel, and the region by its country.

If an email/password sign-in for `ADMIN_EMAIL` exists but is not the owner's (left by a deleted
admin user, or a customer's), the seed stops and says so instead of linking it.

The starting categories and governorates live in `src/scripts/seed-data/`.

## Settings

Every setting is in `.env.example`. Required: `DATABASE_URL`, `JWT_SECRET`, `COOKIE_SECRET`,
`STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS`; the backend stops at start with a message naming any
that is missing. With `REDIS_URL` the backend uses Redis for events, workflows, locks and cache;
without it, Medusa's in-memory modules. `WORKER_MODE` (`shared`, `server`, `worker`) and
`ADMIN_DISABLED` (`true` or `false`) split the server and the worker in production; `server`
and `worker` need `REDIS_URL`, and the backend stops at start without it. `?ssl_mode=disable` at the
end of `DATABASE_URL` turns SSL off for every database connection (the deploy's Postgres, beside
the backend, has none).

The production image (`Dockerfile`, built from the repository root) and its start are described
in `deploy/README.md`.

## Tests

```bash
pnpm --filter @casamia/backend test                   # everything, with coverage (≥ 99%)
pnpm --filter @casamia/backend test:unit              # unit tests only, no database
pnpm --filter @casamia/backend test:integration:http  # integration tests only
```

Integration tests need the Postgres and Redis from `docker-compose.dev.yml`. Their settings are in
`.env.test` (throwaway values, committed), which wins over your `.env`; Medusa's test runner makes
a temporary database for each test file.
