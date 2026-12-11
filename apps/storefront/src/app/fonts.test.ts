import { describe, expect, it } from "vitest";
import { fontCalls } from "../test/next-font-google.ts";
import { fontVariables } from "./fonts.ts";

// research R7: the three families of the design, the weights it uses, shown at once (swap). The
// Arabic family is not preloaded, so it does not slow the hero photo (SC-003).
describe("fonts", () => {
  it("loads Cormorant Garamond 300/400/500 with italics, Hanken Grotesk 300/400/500 and IBM Plex Sans Arabic 300/400", () => {
    expect(fontCalls).toEqual([
      {
        family: "Cormorant Garamond",
        options: {
          subsets: ["latin"],
          weight: ["300", "400", "500"],
          style: ["normal", "italic"],
          display: "swap",
          variable: "--font-cormorant",
        },
      },
      {
        family: "Hanken Grotesk",
        options: {
          subsets: ["latin"],
          weight: ["300", "400", "500"],
          display: "swap",
          variable: "--font-hanken",
        },
      },
      {
        family: "IBM Plex Sans Arabic",
        options: {
          subsets: ["arabic"],
          weight: ["300", "400"],
          display: "swap",
          preload: false,
          variable: "--font-plex-arabic",
        },
      },
    ]);
  });

  it("gives the page all three font variables", () => {
    expect(fontVariables.split(" ")).toEqual([
      "var---font-cormorant",
      "var---font-hanken",
      "var---font-plex-arabic",
    ]);
  });
});
