# Admin customisations

Admin widgets and routes go here. Phase 5 adds the category and collection photo widget (D2).

## Catalogue (feature 002)

The owner's guide to the catalogue settings, extended as each phase of feature 002 adds a page
or panel (`specs/002-catalogue/data-model.md`).

Panel designs Adel picked from samples on 16 Dec 2026
(https://claude.ai/artifact/JeH4EvZ9Kwa8CavQsYUJxZ):

- "Casamia details" (D7): option A, in the right column of a product's page.
- "Photo descriptions" (D8): option A, one row per photo. Medusa has no place directly under its
  Media card, so the panel is at the end of the page's main column.
- Fabric photo (D9) and the tag's "Shop filter" (D10): as shown.

### A product's page

- **Casamia details** (right column): the lead time in weeks (0–52, shown while a piece is not
  ready to ship), the delivery (furniture: delivered and installed by Casamia's team; parcel:
  delivered by courier) and the care notes. Arabic care notes are typed in the translation
  editor, like the name.
- **Photo descriptions** (at the end of the page): one row per photo with its English and Arabic
  description, read aloud to people who cannot see it. Left empty, the product's name is used.
- Prices are whole pounds and include VAT; a price with piasters is refused.
- A product is published only with a photo, an English name and a price on every choice.
- Every new choice (variant) is ticked "Allow backorder", so it can be ordered while out of stock
  (made to order). Untick it for a one-off piece that cannot be made again.

### Fabrics (D9)

Fabrics are one shared product option, "Fabric", in Settings → Product options. The seed adds it
once, with no fabrics in it.

- Add a fabric: open the Fabric option and add a value; the value's name is the fabric's name.
- Arabic name: the translation editor, like product names.
- Photo and its English and Arabic descriptions: the photo panel on the fabric's page.
- A product offers fabrics by adding the Fabric option and ticking the fabrics it comes in.
  Medusa makes one choice (variant) per size × fabric, each with its own price.

### Colours and materials (D10)

The shop's colour and material filters list product tags. Each tag has a kind, Colour or
Material, picked in the panel on the tag's page; a tag without a kind is not shown as a filter.
Tag each product with all its colours and materials: a sofa offered in green velvet and beige
linen gets Green, Beige, Velvet and Linen. Arabic tag names come from the translation editor.

### Fabric swatches (D16)

Swatches are a normal product with the web address (handle) `fabric-swatches` and the Fabric
option. Its price is the swatch price; 0 makes swatches free. Product pages with fabrics link to
it while it is published. Keep that exact handle: another one breaks the link.
