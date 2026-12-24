# The storefront's font files

Loaded by `../fonts.ts` with `next/font/local`. They are the exact files Google Fonts served when the
approved homepage pictures were made (`e2e/__snapshots__`). Builds used to download them from Google
Fonts, which sometimes served another version of the two Cormorant Garamond files; the pictures then
failed in CI (PRs #35 and #37). Kept here, every build uses the same bytes and needs no network.

Each family keeps the one subset the shop's text uses (the pages fetch nothing else):

| File                                    | Family, Google Fonts version | Subset, weights           |
| --------------------------------------- | ---------------------------- | ------------------------- |
| `cormorant-garamond-latin.woff2`        | Cormorant Garamond, v21      | latin, 300–500 (one file) |
| `cormorant-garamond-italic-latin.woff2` | Cormorant Garamond, v21      | latin italic, 300–500     |
| `hanken-grotesk-latin.woff2`            | Hanken Grotesk, v12          | latin, 300–500            |
| `ibm-plex-sans-arabic-300-arabic.woff2` | IBM Plex Sans Arabic, v15    | arabic, 300               |
| `ibm-plex-sans-arabic-400-arabic.woff2` | IBM Plex Sans Arabic, v15    | arabic, 400               |

All three families are under the SIL Open Font License 1.1, which allows bundling them with the
site; each licence is in its `OFL-*.txt` beside the files.

To change a font, replace its file here and approve the homepage pictures again.
