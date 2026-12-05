// The three type families of the design (research R7), served from the site itself and exposed
// as CSS variables that globals.css maps to Tailwind's font-serif and font-sans.
import { Cormorant_Garamond, Hanken_Grotesk, IBM_Plex_Sans_Arabic } from "next/font/google";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-cormorant",
});

const hanken = Hanken_Grotesk({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  display: "swap",
  variable: "--font-hanken",
});

const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["300", "400"],
  display: "swap",
  variable: "--font-plex-arabic",
});

/** The class names that define the three font variables, for the <html> element. */
export const fontVariables = [cormorant.variable, hanken.variable, plexArabic.variable].join(" ");
