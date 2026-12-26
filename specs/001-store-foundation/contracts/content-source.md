# Contract: the storefront content source

FR-039. Homepage sections read admin-editable content only through this interface. In feature
001 the implementation is a typed file (`src/content/home.ts`). The admin content page (feature
005) replaces the implementation, not the sections.
Since feature 005 the shapes and the starting words are in `packages/site-content`, and the content is
read from the backend (`specs/005-back-office/contracts/store-api.md`, "Homepage content").

```ts
type Locale = "en" | "ar"
type Localized = { en: string; ar: string }
type Img = {
  src: string
  alt: Localized                                     // required (FR-037)
  focus?: string                                     // optional crop point, CSS object-position
}                                                    // ("50% 72%", each 0–100%): what stays in view

type Link = { label: Localized; href: string }       // href: a site path ("/showroom") or https URL
type PaymentBadge = "visa" | "mastercard" | "meeza" | "applepay" | "valu"

// Site-wide content of the shell (top bar, header, footer); Adel, 5 Dec 2026.
interface SiteContent {
  topBar: { saleLine: Localized | null; lines: Localized[] }
  headerLinks: Link[]               // after the category words: Made to measure, Showroom, Sale
                                    // ("/#made-to-measure", "/#showroom" until their pages exist)
  helpLinks: Link[]                 // footer Help column
  footerShopLinks: Link[]           // after the groups in the footer More column: Sale
  contact: { whatsapp: string; instagram: string }   // digits with country code / handle; "" hides
  showroom: { address: Localized | null; hours: Localized | null } // null leaves it out; a line break ("\n") splits it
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
  // Phase 5 (Adel, 11 Dec 2026, docs/content-model.md): the made-to-measure banner, the designer
  // spread and the showroom's line and photo. Their headings and buttons are in messages.
  madeToMeasure: { image: Img; line: Localized }
  designer: { image: Img; quote: Localized; by: Localized; text: Localized }
  showroom: { image: Img; line: Localized }
  reviews: { name: string; text: string; lang: Locale }[]   // placeholders in 001, which say so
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
- Categories are not content: since phase 5 the homepage cards and the navigation read them from
  the backend (`src/lib/catalog/navigation.ts`, `contracts/store-api.md`). The `categories` key that
  held them until then is gone, and the storefront has no category list of its own (FR-042; a
  source scan test, `src/content/no-categories.test.ts`, keeps it that way).
- Copy that is fixed in code (headings, button labels, form messages) lives in
  `messages/en.json` and `messages/ar.json`, not here. Which items are admin-editable is recorded
  in `docs/content-model.md`.
- A unit test validates the file against a zod schema and checks every image path exists in
  `public/`.
