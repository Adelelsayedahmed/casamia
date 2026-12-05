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
