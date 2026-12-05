# Data Model: Store Foundation

Phase 1 output. Two kinds of data: records the Egypt setup creates in the commerce backend, and
storefront data that lives in files and settings (nothing is stored for visitors in this feature).

The setup is idempotent: each record has a **natural key**. The setup looks the key up first,
creates the record only if it is missing, and never updates an existing one (FR-023).

## Backend records (created by the Egypt setup)

### Store

| Field | Value | Rule |
|---|---|---|
| name | `Casamia` | key: the single default store |
| supported currencies | `egp` only, default | no other currency |
| supported locales | English and Arabic (Medusa locale codes for `en` and `ar`; confirm the exact codes against the store's locale list, e.g. `en-US`, `ar-EG`) | English is the default |
| default sales channel | Casamia storefront | see below |
| default region | Egypt | see below |

### Sales channel and publishable key

| Record | Natural key | Notes |
|---|---|---|
| Sales channel | name `Casamia storefront` | the only channel |
| Publishable API key | title `Casamia storefront` | linked to the channel; its token goes into the storefront's settings for later phases |

### Region

| Field | Value |
|---|---|
| natural key | name `Egypt` |
| countries | `eg` |
| currency | `egp` |
| prices include tax | yes (`is_tax_inclusive`) |
| automatic taxes | yes |
| translations | `ar`: name "مصر" |

### Tax region and rate

| Field | Value |
|---|---|
| natural key | country `eg` |
| tax provider | system provider |
| default rate | name `VAT`, code `VAT`, rate `14` |
| translations | rate name `ar`: "ضريبة القيمة المضافة" |

### Stock location and delivery zones

```text
Stock location "Casamia workshop" (country EG)
 ├─ linked to sales channel "Casamia storefront"
 ├─ linked to fulfillment provider "manual"
 └─ Fulfillment set "Delivery in Egypt" (type: shipping)
     └─ Service zone × 27 (one per governorate)
         └─ Geo zone: type province, country eg, province_code = ISO code in lower case (EG-C → eg-c)
```

| Record | Natural key | Fields |
|---|---|---|
| Stock location | name `Casamia workshop` | address: country EG only (the address is not decided) |
| Fulfillment set | name `Delivery in Egypt` | type `shipping` |
| Service zone | name = English governorate name | metadata: `name_ar`, `iso` (e.g. `EG-C`); one province geo zone whose `province_code` is the ISO code in lower case (e.g. `eg-c`, `eg-alx`) |
| Shipping options | none in this feature | fees come when the delivery fee rule is decided |
| Shipping profile | the default profile | created by Medusa if missing |

Governorates (source of truth: `packages/egypt/src/governorates.ts`; ISO 3166-2:EG; English as
shown, Arabic for review by Adel):

| ISO | English | Arabic | ISO | English | Arabic |
|---|---|---|---|---|---|
| EG-C | Cairo | القاهرة | EG-SIN | North Sinai | شمال سيناء |
| EG-GZ | Giza | الجيزة | EG-JS | South Sinai | جنوب سيناء |
| EG-ALX | Alexandria | الإسكندرية | EG-BA | Red Sea | البحر الأحمر |
| EG-KB | Qalyubia | القليوبية | EG-FYM | Faiyum | الفيوم |
| EG-SHR | Sharqia | الشرقية | EG-BNS | Beni Suef | بني سويف |
| EG-DK | Dakahlia | الدقهلية | EG-MN | Minya | المنيا |
| EG-GH | Gharbia | الغربية | EG-AST | Asyut | أسيوط |
| EG-MNF | Monufia | المنوفية | EG-SHG | Sohag | سوهاج |
| EG-BH | Beheira | البحيرة | EG-KN | Qena | قنا |
| EG-KFS | Kafr El Sheikh | كفر الشيخ | EG-LX | Luxor | الأقصر |
| EG-DT | Damietta | دمياط | EG-ASN | Aswan | أسوان |
| EG-PTS | Port Said | بورسعيد | EG-WAD | New Valley | الوادي الجديد |
| EG-IS | Ismailia | الإسماعيلية | EG-MT | Matrouh | مطروح |
| EG-SUZ | Suez | السويس | | | |

Validation (unit tests on the data file): exactly 27 entries; ISO codes unique and matching
`^EG-[A-Z]{1,3}$`; every entry has a non-empty Arabic name. "Cairo" here is address data, not
brand copy (Constitution IV).

### Product categories

| Rank | Handle (natural key) | English | Arabic (draft for review) |
|---|---|---|---|
| 1 | `living` | Living | المعيشة |
| 2 | `bedroom` | Bedroom | غرف النوم |
| 3 | `dining` | Dining | السفرة |
| 4 | `outdoor` | Outdoor | الأثاث الخارجي |
| 5 | `storage` | Storage | التخزين |
| 6 | `textiles` | Textiles | المفروشات |
| 7 | `decor` | Decor | الديكور |

All top-level (no parent), active and public. Arabic names are stored as Translation Module
translations of `ProductCategory.name`. Subcategories come with the catalogue feature.

### Owner admin

| Field | Rule |
|---|---|
| natural key | email = `OWNER_EMAIL` setting |
| password | `OWNER_INITIAL_PASSWORD` setting, used only when the user is first created |
| auth | Medusa email-and-password identity |
| role | none yet (staff roles come with the back office); this is the only user |

If a user with that email exists, the setup does nothing to it, so a changed password is never
reset. The setup fails with a clear message if either setting is missing on the first run.

## Storefront data (files and settings, no database)

### Copy catalogue

- `apps/storefront/messages/en.json` and `ar.json`, nested by section: `topBar`, `header`,
  `hero`, `sale`, `rooms`, `storage`, `textilesDecor`, `picked`, `madeToMeasure`, `showroom`,
  `footer`, `booking`, `newsletter`, `comingSoon`, `notFound`, `common` (price literals, photo
  descriptions).
- Rules: identical key sets in both files; no empty values; no "Cairo"/"القاهرة"; prices are stored
  as numbers and formatted by `formatPrice`, never as text.

### Site settings (from the settings file)

| Setting | Used for | Default until decided |
|---|---|---|
| `WHATSAPP_NUMBER` | floating button, footer | placeholder, button links to `#` |
| `INSTAGRAM_URL` | footer | placeholder |
| showroom address and hours | showroom section | copy placeholders in messages, one key each |
| `ROBOTS_NOINDEX` | staging noindex | `true` |

(Full list in [contracts/settings.md](contracts/settings.md).)

### Booking request (in the browser only; not saved)

| Field | Rule |
|---|---|
| meet at | one of `showroom`, `home`, `video`; default `showroom` |
| planning | one of `piece`, `room`, `home`; default `piece` |
| day | one of the next 12 days from tomorrow (Egypt time), Fridays included, so always 12 choices; default the 2nd day |
| time | one of 11:00, 13:00, 15:00, 17:00, 19:00; default 15:00 |
| full name | required, trimmed, at least 2 characters |
| mobile | required; after removing spaces: optional leading `0`, then `1[0125]` and 8 digits |
| email | optional; valid email if given |
| note | optional, up to 500 characters |

State flow: `closed → open → (invalid → open) → sent (thank-you) → closed`. Sending only shows
the thank-you state; nothing leaves the browser.

### Newsletter sign-up (in the browser only; not saved)

`email` required and valid → field replaced by a thank-you line. Nothing leaves the browser.

## Backups (external object storage)

| Field | Rule |
|---|---|
| object name | `postgres/YYYY/MM/casamia-<YYYYMMDDTHHMMSSZ>.dump` |
| format | PostgreSQL custom format (`pg_dump -Fc`) |
| schedule | daily, 03:00 Egypt time |
| retention | objects older than 30 days are deleted after each successful backup |
| signal | success or failure ping to the backup heartbeat URL |
