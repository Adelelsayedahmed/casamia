"use client";

import { useEffect } from "react";
import { prefersReducedMotion } from "./usePrefersReducedMotion";

/**
 * Gentle fade-in on scroll, as in the mockup: `.up`, `.banner` and `.fword` get `in` when 15% is
 * visible (6% bottom margin); a `.card` reveals its photo (`.reveal`) at 12%. Stagger delays are
 * set in the markup. Under reduced motion everything is shown at once (FR-004).
 * `key` re-runs the observers after a client-side page change.
 */
export function useReveal(key: string) {
  useEffect(() => {
    const ups = Array.from(document.querySelectorAll<HTMLElement>(".up, .banner, .fword"));
    const cards = Array.from(document.querySelectorAll<HTMLElement>(".card"));
    const show = (el: Element) => el.classList.add("in");

    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      ups.forEach(show);
      document.querySelectorAll(".reveal").forEach(show);
      return;
    }

    const rise = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            show(e.target);
            rise.unobserve(e.target);
          }
        }),
      { threshold: 0.15, rootMargin: "0px 0px -6% 0px" },
    );
    const reveal = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.querySelectorAll(".reveal").forEach(show);
            reveal.unobserve(e.target);
          }
        }),
      { threshold: 0.12 },
    );

    ups.filter((el) => !el.classList.contains("in")).forEach((el) => rise.observe(el));
    cards.forEach((el) => reveal.observe(el));
    return () => {
      rise.disconnect();
      reveal.disconnect();
    };
  }, [key]);
}
