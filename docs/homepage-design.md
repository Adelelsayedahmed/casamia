# Casamia homepage design

The approved homepage is `design/homepage-mockup.html` (photos in `design/img/`), also online at
https://claude.ai/artifact/MVJJxLhGcDjmwzdQebnX27. Adel approved it on 4–5 Dec 2026 ("very very
very good"). The storefront MUST reproduce it. This file records what it contains and the taste
rules behind it, so new pages match.

## Taste rules (from Adel's feedback)

- Quiet luxury, "very very elegant", airy: lots of white space, little text, large photos.
- Must NOT look "AI generated" or templated. Rejected: icon trust strips, list-style sections,
  a small label + giant title on every section, Playfair Display, 3D-render photos, giant hero
  headlines, split-text/photo blocks with rule lines, paragraphs of "about us" copy.
- New sections reuse the page's own grammar: a head row (serif title left, small underlined link
  right) + a photo grid + short captions under each photo. Never lists, rules or text blocks.
- Real photos only (no drawings, no renders). Mockup photos are Unsplash/Pinterest placeholders,
  replaced by Casamia's own photoshoot before launch.
- Never mention Cairo in brand copy.
- Adel views on a ~2560 px screen: content capped at 1800 px, larger type above 1800 px.

## Tokens

| Token | Value |
|---|---|
| paper (background) | `#f3efe9` |
| paper2 (alt background) | `#ebe6de` |
| ink (text) | `#1d1b18` |
| mute (secondary text) | `#6b655f` (the mockup's `#77716a`, darkened on 5 Dec 2026 to meet WCAG AA contrast) |
| line (hairlines) | `#d9d2c7` |
| gutter | 48 px desktop, 18 px mobile |
| ease | `cubic-bezier(.22,.61,.36,1)` |
| breakpoints | mobile ≤ 1000 px; large ≥ 1800 px |

Type: **Cormorant Garamond** (light 300 for headings, italic 300 accents; 400/500), **Hanken
Grotesk** (300/400/500) for text and UI, **IBM Plex Sans Arabic** (300/400) for Arabic. Body
around 15–17 px. Logo is the wordmark "CASAMIA" in Cormorant, wide letter-spacing (.42em).
Text links are underlined with a 1 px bottom border (`.u`). Navigation is words, not icons
(Search, Account, Bag (0)).

## Motion

- Quiet everywhere: slow fades (1–2 s), gentle zoom on image hover (scale 1.03 over 1.6 s), soft
  parallax. A dramatic curtain/wipe version was rejected.
- Hero: one full-screen photo slideshow, cross-fade about every 8 s (the mockup's own code; 6.5 s
  is the sale banner), small caption bottom-left and 01/04 counter. In the build the first photo
  shows at once (no script-gated fade) so it loads fastest.
- Sale banner is the ONE livelier place: cinematic 3-photo slideshow with slow zoom/pan, the
  frame expands from inset to full-bleed on scroll, text lines rise in, counter + progress bars.
- Announcement bar lines fade one into the next.
- Header: transparent white text over the hero, turns solid paper with ink text on scroll.
- Everything respects `prefers-reduced-motion` (no slideshow/zoom/parallax).

## Sections, in order

1. **Top bar** (36 px, hairline under it): sale line "The Winter Sale: up to 20% off · Shop the
   sale", then rotating lines: "Delivered and installed anywhere in Egypt", "Made to order in our
   own workshop", "Pay in installments with valU", "No payment until we review your order".
2. **Header**: left nav Rooms, Storage, Textiles & Decor, Made to measure (the mockup said
   "Bespoke"), Showroom, Sale; centre logo
   CASAMIA; right العربية, Search, Account, Bag (0). Mobile: "Menu" and "Bag (0)".
3. **Hero**: full-screen slideshow (photos v5-living, v4-hero1, v4-hero2, v4-hero-bed), caption
   "The living room, in linen and oak", two-line serif line "Made by hand, / for the way you
   live.", counter 01/04. No intro section after it (Adel chose to go straight to rooms).
4. **Sale banner** (cinematic, see Motion): label "The Winter Sale", "Up to 20% off selected
   pieces.", "Shop the sale", "Until 31 January", photos sh-main, sale-2, sale-3.
5. **Rooms**: head "Rooms" + "All furniture"; 4 photo cards Living (38 pieces), Bedroom (24),
   Dining (19), Outdoor (12).
6. **Storage**: head "Storage" + "Shop all"; 2 large cards Shoe cabinets ("Oak, walnut,
   lacquer"), Bookcases ("Freestanding and built-in", walnut bookcase photo pk-3).
7. **Textiles & Decor**: head + "Shop all"; 2 large cards Textiles ("Cushions, throws, bed
   linen"), Decor ("Mirrors, vases, lighting").
8. **Picked for you** (paper2 background): head + "View all"; 4 product cards with name,
   material line, price: Nile sofa (Washed linen, oak, EGP 48,000), Zamalek lounge chair (Bouclé,
   EGP 24,500), Maadi bed (Upholstered, oak frame, EGP 42,000), Heliopolis chair (Solid oak, linen
   seat, EGP 6,800). Product names are placeholders.
9. **Made to measure**: full-width workshop photo with only "Made to measure, designed with you."
   (no label, no link; Adel didn't want a "Bespoke" section). Then the designer spread: big
   designer photo, italic quote "We begin with how you live, then draw a piece that belongs only
   to your home." — Head of Design, Casamia; text that every bespoke piece starts with a
   consultation and "it is 100% free" (meet at the showroom, at home or by video; choose size,
   wood and fabric together; the workshop makes it); outlined button "Book a free consultation".
10. **The showroom**: centred title "The showroom" + "Every piece, in person. Sit on it, touch the
    fabrics, and choose with our designer."; one 16:9 editorial photo (so-editorial; 1:1 on
    mobile); info row Address | Opening hours (placeholders "Your showroom address",
    "Saturday to Thursday, ...").
11. **Footer** (ivory): newsletter + Subscribe; columns Shop (Living, Bedroom, Dining, Outdoor,
    Storage, Textiles & Decor), Help (Delivery, Payment & deposits, Made-to-measure orders, Care),
    Contact (WhatsApp, Instagram, Showroom, العربية); huge "CASAMIA" wordmark; bottom row
    "© 2026 Casamia", payment badges (Visa, Mastercard, meeza, Apple Pay, valU; small monochrome
    outlined), "Privacy · Terms".

Also on every page: floating WhatsApp button.

## Booking drawer

Opens from the right on any "Book a free consultation" link. Title "Book a free consultation",
sub "100% free, with no commitment. About one hour with our designer." Questions: Where shall we
meet? (At the showroom / In your home / By video call); What are you planning? (One piece / A
room / A whole home); Choose a day (the next 12 days from tomorrow, Fridays included, per
decisions.md) + time (11:00, 13:00, 15:00, 17:00, 19:00); Your details (Full
name, Mobile with +20, Email optional, Anything we should know?). Button "Request appointment",
note "We call you within a day to confirm. The consultation is free, there is nothing to pay."
Then a "Thank you" state. In the mockup it sends nothing; in the real build it creates a booking in
the admin.

## Open design items

- Decided (5 Dec 2026): the menu says "Made to measure" and the footer Help link
  "Made-to-measure orders"; all homepage copy may be refined, Adel approves it with the page.
- Decided (5 Dec 2026): the build may improve on the mockup where clearly better; each difference
  is listed for Adel's approval. Examples so far: the darker `mute` grey (WCAG AA), self-hosted
  unhinted fonts, the footer wordmark fitting 320 px phones, the first hero photo shown at once.
- Eastern/Arab models in designer and showroom photos: revisit with the real photoshoot.
- Product page, category page, cart and checkout are not designed yet; they must follow these
  rules.
