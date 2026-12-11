# Contract: the storefront content source

FR-039. Homepage sections read admin-editable content only through this interface. In feature
001 the implementation is a typed file (`src/content/home.ts`). The admin content page (feature
005) replaces the implementation, not the sections.

```ts
type Locale = "en" | "ar"
type Localized = { en: string; ar: string }
type Img = {
  src: string
  alt: Localized                                     // required (FR-037)
  focus?: string                                     // optional crop point, CSS object-position
}                                                    // ("50% 72%"): what stays in view when cropped

type Link = { label: Localized; href: string }       // href: a site path ("/showroom") or https URL
type PaymentBadge = "visa" | "mastercard" | "meeza" | "applepay" | "valu"

// Site-wide content of the shell (top bar, header, footer, WhatsApp button); Adel, 5 Dec 2026.
interface SiteContent {
  topBar: { saleLine: Localized | null; lines: Localized[] }
  headerLinks: Link[]               // after the category words: Made to measure, Showroom, Sale
  helpLinks: Link[]                 // footer Help column
  footerShopLinks: Link[]           // after the groups in the footer Shop column: Sale
  contact: { whatsapp: string; instagram: string }   // digits with country code / handle; "" hides
  newsletterLine: Localized
  paymentBadges: PaymentBadge[]     // shown in this order; empty hides the row's badges
}

interface HomeContent {
  hero: { slides: { image: Img; caption: Localized }[]; line: Localized }  // 4 slides in the mockup
  sale: {
    label: Localized; title: Localized; linkText: Localized; href: string
    photos: Img[]                     // 3 in the mockup
    endDate: string | null            // "YYYY-MM-DD", Egypt time; null = no end date (FR-029)
  } | null
  pickedForYou: { name: Localized; material: Localized; priceEgp: number; image: Img; href: string }[]
  reviews: { name: string; text: string; lang: Locale }[]   // placeholders in 001
}

interface ContentSource {
  getSiteContent(): Promise<SiteContent>
  getHomeContent(): Promise<HomeContent>
}
```

Rules:
- Sections receive already-chosen strings for the current locale through a small helper
  (`pick(localized, locale)`); a section never reads the other language.
- `priceEgp` is an integer number of pounds; formatting happens only in the price formatter
  (FR-019), which has 100% coverage.
- Until phase 5, categories and collections for the homepage cards and navigation also come from
  this file (`categories` key, same `NavCategory` shape as `contracts/store-api.md`). Phase 5
  deletes that key and reads them from the backend; after phase 5 the storefront has no category
  list of its own (FR-042).
- Copy that is fixed in code (headings, button labels, form messages) lives in
  `messages/en.json` and `messages/ar.json`, not here. Which items are admin-editable is recorded
  in `docs/content-model.md`.
- A unit test validates the file against a zod schema and checks every image path exists in
  `public/`.
