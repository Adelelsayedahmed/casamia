"use client";

import { useEffect } from "react";
import { usePathname } from "@/i18n/navigation";
import { useParallax } from "./useParallax";
import { useReveal } from "./useReveal";

/**
 * Runs the quiet motion on every page: reveal on scroll, parallax, and the `loaded` flag that
 * fades the hero in (the mockup's `body.loaded`, on window load or after 900 ms at most).
 */
export function SiteMotion() {
  const pathname = usePathname();
  useReveal(pathname);
  useParallax(pathname);

  useEffect(() => {
    const root = document.documentElement;
    const done = () => root.classList.add("loaded");
    if (document.readyState === "complete") done();
    else window.addEventListener("load", done, { once: true });
    const timer = window.setTimeout(done, 900);
    return () => {
      window.removeEventListener("load", done);
      window.clearTimeout(timer);
    };
  }, []);

  return null;
}
