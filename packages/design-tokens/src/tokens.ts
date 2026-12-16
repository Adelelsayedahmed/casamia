// Casamia's design tokens, from the approved homepage (docs/homepage-design.md "Tokens").
// tokens.css declares the same values as CSS variables for Tailwind; tokens.test.ts keeps the two
// in step with each other and with the design doc.

export const tokens = {
  color: {
    paper: "#f3efe9",
    paper2: "#ebe6de",
    /** The solid background every piece stands on in the shop (Adel, 16 Dec 2026). */
    tile: "#e9e1d5",
    ink: "#1d1b18",
    mute: "#716b64",
    line: "#d9d2c7",
  },
  /** Page side margins, px. */
  gutter: { desktop: 48, mobile: 18 },
  /** Content is capped at this width on large screens, px. */
  contentMax: 1800,
  /** Phone and tablet layouts up to `mobileMax` px; larger type from `large` px. */
  breakpoint: { mobileMax: 1000, large: 1800 },
  /** Body text size, px: normal and from the large breakpoint. */
  fontSize: { body: 15, bodyLarge: 16.5 },
  ease: "cubic-bezier(.22,.61,.36,1)",
  /** Type families; the storefront loads them with next/font. */
  font: {
    serif: "Cormorant Garamond",
    sans: "Hanken Grotesk",
    arabic: "IBM Plex Sans Arabic",
  },
} as const;

/** The CSS variables tokens.css must declare, in Tailwind 4 theme names. */
export function cssVariables(): Record<string, string> {
  const px = (n: number) => `${String(n)}px`;
  return {
    "--color-paper": tokens.color.paper,
    "--color-paper2": tokens.color.paper2,
    "--color-tile": tokens.color.tile,
    "--color-ink": tokens.color.ink,
    "--color-mute": tokens.color.mute,
    "--color-line": tokens.color.line,
    "--spacing-gutter": px(tokens.gutter.desktop),
    "--spacing-gutter-mobile": px(tokens.gutter.mobile),
    "--container-content": px(tokens.contentMax),
    "--breakpoint-desktop": px(tokens.breakpoint.mobileMax + 1),
    "--breakpoint-large": px(tokens.breakpoint.large),
    "--text-body": px(tokens.fontSize.body),
    "--text-body-large": px(tokens.fontSize.bodyLarge),
    "--ease-casamia": tokens.ease,
  };
}
