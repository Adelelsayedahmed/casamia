# Fonts

Self-hosted web fonts, served by the storefront with no runtime request to Google
(research.md R5). They are the **unhinted** files Google Fonts serves to Linux and Android browsers,
the same files the approved mockup loads there. The hinted files Google serves to some other
browsers round glyph widths on Linux and Android (a visible gap after "f" in Hanken Grotesk), and
most Egyptian visitors use Android.

| File                                  | Family                    | Weights            | Subset                         |
| ------------------------------------- | ------------------------- | ------------------ | ------------------------------ |
| cormorant-garamond-latin.woff2        | Cormorant Garamond        | 300–500 (variable) | Latin                          |
| cormorant-garamond-italic-latin.woff2 | Cormorant Garamond italic | 300                | Latin                          |
| hanken-grotesk-latin.woff2            | Hanken Grotesk            | 300–500 (variable) | Latin                          |
| ibm-plex-sans-arabic-300-arabic.woff2 | IBM Plex Sans Arabic      | 300                | Arabic                         |
| ibm-plex-sans-arabic-400-arabic.woff2 | IBM Plex Sans Arabic      | 400                | Arabic                         |
| ibm-plex-sans-arabic-300-latin.woff2  | IBM Plex Sans Arabic      | 300                | Latin (digits on Arabic pages) |
| ibm-plex-sans-arabic-400-latin.woff2  | IBM Plex Sans Arabic      | 400                | Latin (digits on Arabic pages) |
| ibm-plex-sans-arabic-400-word.woff2   | IBM Plex Sans Arabic      | 400                | Only the word "العربية" (4 KB) |

Source: fonts.gstatic.com (Cormorant Garamond v21, Hanken Grotesk v12, IBM Plex Sans Arabic v15),
downloaded on 2026-12-05. All three are licensed under the SIL Open Font License 1.1; the licence
files are next to the fonts (`OFL-*.txt`).

`ibm-plex-sans-arabic-400-word.woff2` is cut from the 400 Arabic file so English pages can show the
language switch "العربية" without downloading the whole Arabic font (61 KB):
`pyftsubset ibm-plex-sans-arabic-400-arabic.woff2 --text="العربية" --layout-features="*"
--flavor=woff2 --output-file=ibm-plex-sans-arabic-400-word.woff2` (fonttools 4.60.1).

To update a font, download the new files with a Linux Chrome user agent from the Google Fonts CSS
API, replace them here and check the homepage screenshots.
