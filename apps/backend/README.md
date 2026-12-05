# Casamia backend

Medusa 2.23.2: the commerce backend, the Store API and the admin dashboard.

## Run it locally

From the repository root:

```bash
docker compose -f docker-compose.dev.yml up -d   # Postgres 16 + Redis 7
cp apps/backend/.env.example apps/backend/.env   # then fill in JWT_SECRET, COOKIE_SECRET,
                                                 # ADMIN_EMAIL and ADMIN_PASSWORD
pnpm --filter @casamia/backend exec medusa db:migrate
pnpm --filter @casamia/backend seed              # prints MEDUSA_PUBLISHABLE_KEY
pnpm --filter @casamia/backend dev               # http://localhost:9000/app
```

Sign in at `http://localhost:9000/app` with `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

## The seed

`pnpm --filter @casamia/backend seed` sets the store up for Egypt:

| What            | Value                                                                                                                                                 |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Store           | "Casamia", EGP, English (`en-US`) and Arabic (`ar-EG`)                                                                                                |
| Sales channel   | "Casamia web"                                                                                                                                         |
| Publishable key | "Casamia storefront", printed at the end (`MEDUSA_PUBLISHABLE_KEY`)                                                                                   |
| Region          | "Egypt", EGP, country `eg`                                                                                                                            |
| Stock location  | "Workshop"                                                                                                                                            |
| Delivery zones  | fulfillment set "Egypt delivery" with one zone per governorate (27), Arabic name and ISO code in the zone's metadata; no shipping options or fees yet |
| Categories      | Furniture, Mattresses, Tableware, Textiles, Decor; inside Furniture: Living, Bedroom, Dining, Outdoor, Storage; Arabic names as `ar-EG` translations  |
| Owner           | the admin account from `ADMIN_EMAIL` / `ADMIN_PASSWORD`                                                                                               |

Run it as often as you like: it adds only what is missing and prints "nothing to add" when the
store is already set up. It never changes a record that exists, so names, order or a password the
owner changed in the admin are kept. Without `ADMIN_EMAIL` or `ADMIN_PASSWORD` it stops before
writing anything.

The starting categories and governorates live in `src/scripts/seed-data/`.

## Settings

Every setting is in `.env.example`. Required: `DATABASE_URL`, `JWT_SECRET`, `COOKIE_SECRET`,
`STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS`; the backend stops at start with a message naming any
that is missing. With `REDIS_URL` the backend uses Redis for events, workflows, locks and cache;
without it, Medusa's in-memory modules. `WORKER_MODE` (`shared`, `server`, `worker`) and
`ADMIN_DISABLED` split the server and the worker in production.

## Tests

```bash
pnpm --filter @casamia/backend test                   # everything, with coverage (≥ 99%)
pnpm --filter @casamia/backend test:unit              # unit tests only, no database
pnpm --filter @casamia/backend test:integration:http  # integration tests only
```

Integration tests need the Postgres and Redis from `docker-compose.dev.yml`. Their settings are in
`.env.test` (throwaway values, committed), which wins over your `.env`; Medusa's test runner makes
a temporary database for each test file.
