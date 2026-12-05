# Docs

| File | What it is |
|---|---|
| [decisions.md](decisions.md) | Every confirmed decision, in one list. Wins over the others. |
| [tech-spec.md](tech-spec.md) | Technical spec (stack, order flow, Paymob, delivery, hosting, build phases). |
| [homepage-design.md](homepage-design.md) | Approved homepage: sections, copy, tokens, motion, taste rules. |
| [plan.md](plan.md) | Early store plan: market, product range, feature lists for shoppers and admin. |
| [constitution-draft.md](constitution-draft.md) | Draft principles to feed into `/speckit-constitution`. |
| [runbook.md](runbook.md) | Run, deploy, update, back up, monitor and move the store. |

The approved homepage mockup itself is in [`../design/`](../design/). Feature specs, plans and
tasks live in [`../specs/`](../specs/) (the first one: `001-store-foundation`).

## Develop locally

Node.js 24 and pnpm (`corepack enable`; the version is pinned in `package.json`).

```bash
pnpm install
pnpm --filter @casamia/egypt build          # shared Egypt data, used by the backend
pnpm --filter storefront dev                # http://localhost:3000/en
pnpm --filter backend dev                   # needs Postgres and Redis, see apps/backend/.env
pnpm lint && pnpm typecheck && pnpm test    # what the `checks` job runs
pnpm --filter storefront test:e2e:docker    # browser tests (Chromium in the pinned container)
```

The whole store in containers (`docker compose up -d --build`) and everything about servers is in
[runbook.md](runbook.md).
