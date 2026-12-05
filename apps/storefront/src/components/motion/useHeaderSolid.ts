"use client";

import { useEffect, useState } from "react";
import { usePathname } from "@/i18n/navigation";

/** Only the homepage has a full-screen hero photo in this feature. */
export function pageHasHero(pathname: string): boolean {
  return pathname === "/" || pathname === "";
}

export type HeaderState = {
  /** Solid paper with ink text (the mockup's `header.solid`). */
  solid: boolean;
  /** At the very top of the window, above the top bar's line. */
  docked: boolean;
};

const TOP_BAR = 36;

/**
 * On the homepage the header turns solid once the visitor scrolls past 70% of the hero (the
 * mockup's `sol()`), and the WhatsApp button appears with it. Pages without a hero start solid,
 * below the top bar, and dock to the top once the bar scrolls away (spec Edge cases).
 */
export function useHeaderSolid(): HeaderState {
  const hasHero = pageHasHero(usePathname());
  const [state, setState] = useState<HeaderState>({ solid: !hasHero, docked: false });

  useEffect(() => {
    const update = () => {
      const y = window.scrollY;
      if (hasHero) {
        const solid = y > window.innerHeight * 0.7;
        setState({ solid, docked: solid });
      } else {
        setState({ solid: true, docked: y >= TOP_BAR });
      }
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [hasHero]);

  return state;
}
