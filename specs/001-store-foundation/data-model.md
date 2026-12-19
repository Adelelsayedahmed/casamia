# Data model: Store foundation (feature 001)

Phase 1 of `/speckit-plan`, 2026-12-05.

**Status: approved by Adel on 5 Dec 2026**: the recommended option in each decision (D1 A, D2 B,
D3 A, D4 A, D5 A, D6 A). The other options stay below for the record. Any change to this design
goes back to Adel first (constitution, Data Model Decisions).

**Reviewed on 11 Dec 2026** (Adel, https://claude.ai/artifact/AyqcFJemL9RoiCJDSEkM4M): unchanged, except that
collections (reading them, their photo link, order and visibility) and product counts wait for
feature 002, and the homepage section is picked from a list in the photo panel.

Feature 001 adds **one small custom module** (`category_media`, D2) in phase 5. Everything else
uses Medusa 2.23.2's own models.

## Entities that use Medusa's own models

| Spec entity | Medusa model (module) | Seeded values |
|---|---|---|
| Store | `Store` (store) | name "Casamia", supported currency `egp` (default), default sales channel, default region and location; `metadata.seeded_at` (`YYYY-MM-DD`), written by the seed's first run (Adel, 13 Dec 2026, T216); `metadata.fabric_option_id`, the fabric library's option id (feature 002 D9, Adel, 19 Dec 2026) |
| Sales channel | `SalesChannel` (sales channel) | "Casamia web" |
| Storefront access key | `ApiKey` type `publishable` (api key), linked to the sales channel | title "Casamia storefront" |
| Region | `Region` (region) | "Egypt", currency `egp`, country `eg` |
| Stock location | `StockLocation` (stock location), linked to the sales channel | "Workshop" |
| Delivery zones | `FulfillmentSet` "Egypt delivery" (type `shipping`) with 27 `ServiceZone`s, each with one `GeoZone` `{ type: "province", country_code: "eg", province_code: <ISO code> }` | see Governorates below |
| Category | `ProductCategory` (product): `name`, `handle`, `description`, `rank`, `is_active`, `is_internal`, `parent_category_id`, `metadata` | see Categories below |
| Collection | `ProductCollection` (product): `title`, `handle`, `metadata` | none seeded; the storefront reads them from feature 002 |
| Owner account | `User` (user) + `AuthIdentity` with email/password provider (auth) | from `ADMIN_EMAIL` / `ADMIN_PASSWORD` |
| Arabic text | `Translation` (translation, on by default since 2.22.7), locale `ar-EG` | Arabic names of the starting categories (D1); their Arabic captions come from the placeholder catalogue (`pnpm --filter backend placeholder-catalogue`) |
| Category photo | `CategoryImage` (custom module `category_media`, D2) | none from the seed; the placeholder catalogue adds placeholder photos, captions and homepage sections; the owner changes them in the admin (collection photos from feature 002) |

No shipping options or fees are created: the fee rule is not decided (decisions.md, Delivery).

## Validation rules (from the spec)

- Category handles are unique, lowercase, `a-z0-9-`. Ranks are unique among siblings and start at 0.
- Every starting category has a non-empty English and Arabic name (unit test over the data file).
- 27 governorates, ISO 3166-2 codes unique, English and Arabic names non-empty (unit test).
- Re-running the seed changes no counts (FR-008, SC-008).
- After its first run, the seed never re-creates a starting category, delivery zone or Arabic
  name the owner deleted (`metadata.seeded_at`, Adel, 13 Dec 2026).
- A category that the storefront receives without a photo or Arabic name still renders (FR-043).
  The photo falls back to a plain paper2 tile, the Arabic name to the English name.

## Starting categories (D5)

To start, from `docs/decisions.md` "Shop structure". Adel may change it after the design samples.

| Handle | EN name | AR name (draft, Adel reviews) | Parent | Rank |
|---|---|---|---|---|
| furniture | Furniture | الأثاث | none | 0 |
| mattresses | Mattresses | المراتب | none | 1 |
| tableware | Tableware | أدوات المائدة | none | 2 |
| textiles | Textiles | المفروشات | none | 3 |
| decor | Decor | الديكور | none | 4 |
| living | Living | المعيشة | furniture | 0 |
| bedroom | Bedroom | غرفة النوم | furniture | 1 |
| dining | Dining | السفرة | furniture | 2 |
| entrance | Entrance | المدخل | furniture | 3 |
| outdoor | Outdoor | الخارجي | furniture | 4 |

Entrance replaced Storage (Adel, 11 Dec 2026, shop structure A in `docs/decisions.md`): storage
is a kind of furniture, not a room, so storage pieces sit in their rooms.

All are `is_active: true`, `is_internal: false`. The captions ("Sofas, armchairs, TV units") go
in `description` (D3).

## Governorates (D4)

27 entries in a typed data file: ISO 3166-2 code, English name, Arabic name, e.g.
`EG-C` Cairo القاهرة, `EG-GZ` Giza الجيزة, `EG-ALX` Alexandria الإسكندرية … `EG-SUZ` Suez السويس. The
full list is written and unit-tested in phase 2. Cairo appears here only as address data, which
is not brand copy (constitution IV).

## Decisions (approved by Adel, 5 Dec 2026)

### D1. Arabic names of categories and collections (phase 2)

| Option | How | Good | Less good |
|---|---|---|---|
| **A (approved)** | Medusa's Translation Module: locale `ar-EG` translations of category `name` and `description`, and collection `title` | Built in and stable; the admin has a translation editor; the Store API returns Arabic when asked (`x-medusa-locale: ar-EG`), falling back to English; product names in feature 002 work the same way | One more request header to set; the seed writes translations through a workflow |
| B | `metadata.name_ar` (and `metadata.description_ar`) on each category/collection | Simple; visible in the admin's metadata editor | Hand-typed JSON keys, no fallback, a second pattern again for products in 002 |

### D2. Photo for a category or collection (phase 5)

| Option | How | Good | Less good |
|---|---|---|---|
| A | `metadata.image_url`: a URL pasted into the admin's metadata editor | No new table, no migration | No upload button; the owner must upload elsewhere and paste a link |
| **B (approved)** | Small custom module `category_media` (one table `category_image`: `id`, `url`, `file_id`, `alt_en`, `alt_ar`, timestamps), linked 1-to-1 to `ProductCategory` and to `ProductCollection` with module links, plus an admin widget with an upload button (files go to R2 through Medusa's file module) | Proper upload in the admin; alt text in both languages (FR-037); Medusa's own tutorial pattern | One migration and an admin widget to build and test |

Phase 5 links the photo to categories only; the collection link comes with collections in
feature 002. The alt text stays as two fields, `alt_en` and `alt_ar`, typed in the photo panel
(Adel, 11 Dec 2026).

Deleting a category soft-deletes its photo link and photo record (`deleteCascade`), and a
subscriber (`apps/backend/src/subscribers/category-photo-file.ts`) deletes the photo's file from
storage (Adel, 12 Dec 2026, option C): a backup restored later brings the category back with a
broken photo. `url` keeps the full address (option A of the same day); the final media address is
set before the first real upload (T214).

### D3. Homepage section, caption and order (phase 5)

| Item | Option A (approved) | Option B |
|---|---|---|
| Which homepage section a category/collection appears in | `metadata.home_section`, one of `rooms`, `storage`, `table`, `textiles_decor`, `mattress_banner`, or empty (not on the homepage); validated by the storefront, unknown values ignored | A field on the D2 module |
| Caption ("Sofas, armchairs, TV units") | Category `description`, translated (D1) | `metadata.caption_en/_ar` |
| Order and visibility of categories | Native `rank`, `is_active`, `is_internal` | same |
| Order and visibility of collections (no native fields) | `metadata.rank` (number) and `metadata.hidden` (boolean) | Fields on the D2 module |

The owner picks the section from a list in the photo panel, which writes
`metadata.home_section`, so no key is typed by hand (Adel, 11 Dec 2026). Collection order and
visibility wait for feature 002.

The list of section keys is a small enum in the storefront; the sections themselves stay in code
(decisions.md: section order and design in code). If Adel drops the Mattresses banner or
"For the table" after the samples, its key is removed from the enum.

### D4. Governorate Arabic names and codes (phase 2)

| Option | How | Good | Less good |
|---|---|---|---|
| **A (approved)** | Service zone `name` = English name; `metadata` = `{ iso_code, name_ar }`; geo zone carries the ISO code as `province_code` | All in Medusa; checkout (feature 003) reads one place | Arabic in metadata (service zones are not translatable) |
| B | Shared package `packages/egypt-geo` with the 27 entries, used by the seed and later the storefront address form | Typed, one source for both apps | Data outside the database; the admin can't edit it (it rarely changes) |

### D5. Category tree and handles (phase 2)

| Option | How |
|---|---|
| **A (approved)** | Groups are top-level categories; rooms are children of `furniture` (`parent_category_id`), as in the table above. Product types (sofas, TV units, plates) wait for feature 002. |
| B | All 10 flat at top level, with `metadata.group` naming the parent |

A is Medusa's native tree, which the admin shows and reorders by drag and drop.

### D6. "Shoe cabinets" and "Bookcases" cards in the Storage section (phase 5)

> Changed on 16 Dec 2026 (Adel, feature 002 PR 2): both are child categories of a Storage category
> beside the rooms, not of Living and Entrance (`docs/decisions.md`, Shop structure).

| Option | How |
|---|---|
| **A (approved)** | Child categories created in the admin (not seeded, so the seed keeps exactly 10 categories, SC-008), with `home_section` = `storage`. Since shop structure A (Adel, 11 Dec 2026) they sit in their rooms: `bookcases` in `living`, `shoe-cabinets` in `entrance` (first approved as children of a `storage` room) |
| B | Collections placed in the `storage` homepage section |

A keeps "what a thing is" in categories and leaves collections for edits and campaigns.

## Storefront-only data (not stored in this feature)

| Entity | Fields | Where it lives in 001 |
|---|---|---|
| Homepage content | hero slides (photo, alt EN/AR, caption EN/AR); sale (photos, title, text, link, optional `endDate` as `YYYY-MM-DD`); top-bar lines; "Picked for you" products (name, material, price in EGP, photo, link); the made-to-measure banner (photo, line), the designer spread (photo, quote, who says it, text), the showroom (photo, line; its address and opening hours with the site's contact details); homepage reviews (Adel, 11 Dec 2026) | `apps/storefront/src/content/home.ts` behind `ContentSource` (`contracts/content-source.md`) |
| Review (placeholder) | name or initials, text, language (`en` / `ar`) | content file |
| Consultation request | place (`showroom` / `home` / `video`), plan (`piece` / `room` / `home`), day (`YYYY-MM-DD`), time (`11:00` … `19:00`, shown as "11 am" … "7 pm"), full name, mobile (E.164), optional email, note | form state only; nothing sent |
| Newsletter sign-up | email, locale | form state only; nothing sent |
| Saved copy of categories (collections from feature 002) | last good Store API response per locale, fetched-at time | storefront server memory (`research.md` R11) |

## State transitions

- **Sale banner**: `hidden` when no sale content; `showing` when there is no end date or today
  (Egypt time) ≤ end date; `ended` (removed, with the top-bar sale line) from the day after the
  end date.
- **Saved catalogue copy**: `none` → `fresh` (success, < 5 min) → `stale` (after 5 min; the next
  request refetches, waiting at most 2.5 s) → `fresh` on success. On failure the copy stays
  `stale` and is served, or stays `none` and the sections leave their cards out. A failure is
  logged once, then not again until a success. While the backend is failing, requests do not
  wait for it: they get the stale copy (or none) at once, and one request at a time per language
  checks whether it is back (review of 12 Dec 2026, finding 2).
- **Booking drawer**: `closed` → `open` → `submitted` (thank-you) → `closed`.
