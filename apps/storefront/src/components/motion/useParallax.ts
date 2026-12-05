"use client";

import { useEffect } from "react";
import { prefersReducedMotion } from "./usePrefersReducedMotion";

/**
 * Soft parallax on large photos (`.plx`: the first child moves up to 6% against the scroll) and
 * `.drift` elements, as in the mockup. Uses requestAnimationFrame on a passive scroll listener.
 * Off under reduced motion (FR-004). `key` re-runs it after a client-side page change.
 */
export function useParallax(key: string) {
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const photos = Array.from(document.querySelectorAll<HTMLElement>(".plx"));
    const drifts = Array.from(document.querySelectorAll<HTMLElement>(".drift"));
    if (photos.length === 0 && drifts.length === 0) return;

    let ticking = false;
    const frame = () => {
      const vh = window.innerHeight;
      for (const el of photos) {
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) continue;
        const p = (r.top + r.height / 2 - vh / 2) / (vh + r.height);
        const inner = el.firstElementChild as HTMLElement | null;
        if (inner) inner.style.transform = `translate3d(0,${(p * -6).toFixed(3)}%,0)`;
      }
      for (const el of drifts) {
        const r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) continue;
        const p = (r.top + r.height / 2 - vh / 2) / (vh + r.height);
        el.style.transform = `translate3d(0,${(p * 70).toFixed(1)}px,0)`;
      }
      ticking = false;
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(frame);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    frame();
    return () => window.removeEventListener("scroll", onScroll);
  }, [key]);
}
