/**
 * Casamia design tokens as typed constants (Constitution IV). Keep in step with tokens.css.
 */
export const colors = {
  paper: "#f3efe9",
  paper2: "#ebe6de",
  ink: "#1d1b18",
  /** Darkened from the mockup's #77716a to meet WCAG AA (Adel, 2026-12-05). */
  mute: "#6b655f",
  line: "#d9d2c7",
} as const;

export const fonts = {
  serif: "Cormorant Garamond",
  sans: "Hanken Grotesk",
  arabic: "IBM Plex Sans Arabic",
} as const;

export const ease = "cubic-bezier(.22,.61,.36,1)";

export const breakpoints = {
  /** Phones: up to and including this width. */
  mobileMax: 1000,
  /** Large screens: from this width. */
  large: 1800,
} as const;

export const gutter = { desktop: 48, mobile: 18 } as const;

export const contentMax = 1800;
