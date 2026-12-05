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

| Folder                   | What it is                                              |
| ------------------------ | ------------------------------------------------------- |
| `apps/backend`           | Medusa backend and admin (see `apps/backend/README.md`) |
| `apps/storefront`        | Next.js storefront (placeholder until phase 3)          |
| `packages/design-tokens` | colours, type, spacing (filled in phase 3)              |
| `packages/eslint-config` | the shared ESLint rules                                 |
| `packages/tsconfig`      | the shared strict TypeScript settings                   |
| `scripts/`               | repository checks and their tests                       |

### Commands (run from the root)

| Command          | What it does                                                  |
| ---------------- | ------------------------------------------------------------- |
| `pnpm install`   | installs every workspace (checks the Node version first)      |
| `pnpm lint`      | ESLint (type-aware, zero warnings allowed) and Prettier check |
| `pnpm typecheck` | TypeScript in strict mode, every workspace                    |
| `pnpm test`      | all tests with coverage; fails below 99% in any workspace     |
| `pnpm build`     | builds every workspace in dependency order                    |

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

Not set yet. GitHub allows branch protection on a private repository only with GitHub Pro (or
on a public repository). Until then CI runs on every pull request and marks failures with a red ✗,
but GitHub does not block the merge button, so **merge only when `ci` is green**. When the
account has Pro, make `ci` a required check on `main` (up to date with `main`, no force-pushes,
no branch deletion) and update this section (task T022).
