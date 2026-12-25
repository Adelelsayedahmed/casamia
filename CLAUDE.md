# Casamia – notes for Claude Code

Casamia is an online store for a furniture brand with its own workshop (Egypt, Arabic + English,
EGP). Build it with the Spec Kit skills in `.claude/skills/` (/speckit-constitution,
/speckit-specify, /speckit-clarify, /speckit-plan, /speckit-tasks, /speckit-analyze,
/speckit-implement). Adel runs each step himself; do only the step asked for.

## Read before any /speckit-* step

1. `docs/decisions.md` – confirmed decisions. Highest priority after Adel's own words.
2. `docs/tech-spec.md` – stack, architecture, order flow, payments, delivery, hosting, phases.
3. `docs/homepage-design.md` – the approved design, taste rules, tokens, motion, homepage copy.
4. `design/homepage-mockup.html` + `design/img/` – the approved homepage. Storefront UI follows
   its direction and style; it is not a 100% match requirement.
5. `docs/plan.md` – the early plan (feature lists, market). Older; decisions/tech-spec win.
6. `docs/phases.md` – the 7 phases for feature 001; plan, tasks and implement follow them, one phase per PR.
7. `docs/constitution-draft.md` – a draft for /speckit-constitution; Adel may change it.

## Rules that are easy to miss

- Never mention Cairo in brand copy.
- Checkout follows ariika.com (Adel, 13 Dec 2026): every product is paid in full, online
  through Paymob or cash on delivery; no deposit or review. The team may ask for a payment
  before a cash-on-delivery order proceeds. Only Paymob marks online money paid: a verified
  Paymob webhook, or Paymob's answer to the backend's own authenticated question (Adel, 24 Dec
  2026); never the customer's return page.
- Custom SIZE only (no custom fabrics), set up as size rules in the admin; each product picks a
  rule or none (never by category). To start: Sofa (size = volume, L × W × H; between two
  standard sizes the price moves in a straight line; smaller than the smallest keeps its price;
  bigger than the biggest scales it) and Mattress (size = area, W × L; between two standard
  sizes, the bigger one's price; bigger than the biggest scales by area; each side 70–300 cm).
  See `docs/decisions.md`, Products. A payment asked for first is 30% by default.
- Arabic is RTL from day one; use CSS logical properties.
- Ask business questions one at a time; Adel likes being shown options and picking one.
- Mockup photos are placeholders; replace before launch.
- Every phase ships many tests (unit, integration, Playwright e2e, accessibility) in the same PR;
  see the Tests lists in `docs/phases.md`. Nothing merges with a failing or skipped test.
- Coverage ≥ 99% (100% on money code), enforced in CI. NO workarounds or hacks to pass tests: no
  skipping/weakening tests, no changing expected values to fit, no coverage-ignore comments or
  exclusions, no mocking the code under test, no test-only branches. If stuck, stop and ask Adel.
- Admin-editable or fixed: for every text, image, link, promotion or setting in the front end,
  ask Adel whether it must be editable from the admin. Record answers in `docs/content-model.md`.
- Categories (groups and rooms) and collections are created in the admin. Never hard-code them in
  the storefront; layouts must handle any number of them.
- Database design: Adel decides. Show him any new or changed data model (tables, fields,
  relations, migrations, metadata) with options and wait for approval before writing it.
- Front-end work: Adel decides the look. Before building or visibly changing a section or page,
  show him the options (short description, sketch or screenshot) and wait for his pick.

## Design research and photos

Adel wants the agent to look for high-end, premium, elegant references and photos when a design
or section needs them.

- Search the web for inspiration: Pinterest, luxury furniture brands (e.g. Soho Home, Liaigre,
  Arhaus, Coco Republic, Poliform, B&B Italia), interior magazines. Use WebSearch/WebFetch, or a
  browser tool if one is available. Pinterest pages often block plain fetches; image files on
  `i.pinimg.com` and `images.unsplash.com` usually download fine.
- Pick real photographs. Reject AI-generated and 3D-render images (most "premium interior" results
  are renders); say which ones look real and why.
- Pinterest, brand and free-licence photos (Unsplash, Pexels) can all be used as placeholders,
  including on the open staging site (Adel, 5 Dec 2026). List every downloaded photo with its
  source URL in `design/PHOTO-SOURCES.md`; all of them get replaced by Casamia's own photoshoot
  before launch.
- Show Adel the options (2–5, with thumbnails or links) and let him pick before using one.
