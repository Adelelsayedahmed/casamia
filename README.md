# Casamia

Online store for Casamia furniture. Built with GitHub Spec Kit (v1.4.8) and Claude Code.

## Spec Kit workflow

Open this folder in Claude Code and run, in order:

1. `/speckit-constitution` – project principles (writes `.specify/memory/constitution.md`)
2. `/speckit-specify <feature description>` – creates `specs/NNN-name/spec.md`
3. `/speckit-clarify` (optional) – asks questions about gaps in the spec
4. `/speckit-plan <tech choices>` – plan, research, data model, contracts, quickstart
5. `/speckit-tasks` – `tasks.md`
6. `/speckit-analyze` (optional) – consistency check across spec, plan and tasks
7. `/speckit-implement` – builds the tasks

The skills live in `.claude/skills/`; scripts and templates in `.specify/`.

## Context

- `docs/` – decisions, technical spec, homepage design notes, early plan and a constitution draft. Start with `docs/README.md`.
- `CLAUDE.md` – tells Claude Code to read `docs/` and `design/` before each step.

- `design/homepage-mockup.html` – the approved homepage mockup, with its placeholder photos in
  `design/img/` (Unsplash/Pinterest, mockup only, replace before launch).

## Development

### Requirements

- **Node 24** (the exact version is in `.node-version`; `fnm use` or `nvm use` picks it up).
  `pnpm install` stops with a clear message on an older Node.
- **pnpm 12.26.0** through Corepack: run `corepack enable` once; the version comes from
  `packageManager` in `package.json`.

### Layout

| Folder                   | What it is                                               |
| ------------------------ | -------------------------------------------------------- |
| `apps/backend`           | Medusa backend and admin (see `apps/backend/README.md`)  |
| `apps/storefront`        | Next.js storefront, English and Arabic                   |
| `packages/design-tokens` | colours, type, spacing                                   |
| `packages/phone`         | mobile number checks, shared by the shop and the backend |
| `packages/site-content`  | the homepage's editable content, shared the same way     |
| `packages/eslint-config` | the shared ESLint rules                                  |
| `packages/tsconfig`      | the shared strict TypeScript settings                    |
| `tools/paymob-stand-in`  | a stand-in for Paymob, for development and the tests     |
| `tools/words`            | the sheet of words: every text, English beside Arabic    |
| `deploy/`                | the server's stack and its guide (`deploy/README.md`)    |
| `scripts/`               | repository checks and their tests                        |

### Commands (run from the root)

| Command          | What it does                                                  |
| ---------------- | ------------------------------------------------------------- |
| `pnpm install`   | installs every workspace (checks the Node version first)      |
| `pnpm lint`      | ESLint (type-aware, zero warnings allowed) and Prettier check |
| `pnpm typecheck` | TypeScript in strict mode, every workspace                    |
| `pnpm test`      | all tests with coverage; fails below 99% in any workspace     |
| `pnpm build`     | builds every workspace in dependency order                    |
| `pnpm words`     | writes `words.html`, the sheet of words, to read and correct  |

`pnpm format` rewrites files with Prettier.

### How the CI gates work

Every pull request and every push to `main` runs `.github/workflows/ci.yml`: actionlint on the
workflows, then a frozen install, `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`.
The check is called `ci`. Any of these makes it fail:

- a lint error or warning, including a skipped or focused test (`it.skip`, `it.only`) and an
  `eslint-disable` comment (inline rule changes are switched off);
- a type error;
- a failing test, or coverage below 99% for lines, branches, functions or statements;
- a coverage-ignore comment anywhere in the code;
- a broken build.

`scripts/gates.test.ts` proves this: it runs the gates on small broken packages in
`scripts/fixtures/` and expects each one to fail at the right step.

### Branch protection on `main`

On since 11 Dec 2026 (Adel; task T022). A pull request can merge into `main` only when its
required checks pass on a branch that is up to date with `main`: `ci` and `e2e`, and since
15 Dec 2026 (Adel) `deploy (amd64)` and `deploy (arm64)`. `e2e` passes when both parts of the browser
tests do, `browser (site)` and `browser (orders)`. The rule applies to admins too. No review is required, and nobody can force-push to `main` or delete it.

The repository has to stay public (Adel, 2 Jan 2027). Only on a public one are the checks and this rule free. Around 1 Jan
2027 it stood private for a while: no check could start, and the rule was gone afterwards and had to be set again. If checks
ever refuse to start, look at **Settings** → **General** → **Danger Zone** first.

Two more settings are on since 2 Jan 2027 (Adel): GitHub asks before it runs the checks on an outside contributor's pull
request, and it refuses a push that holds a secret key it knows.
