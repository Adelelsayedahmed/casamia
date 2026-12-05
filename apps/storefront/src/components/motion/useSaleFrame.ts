"use client";

import { type RefObject, useEffect, useState } from "react";
import { prefersReducedMotion } from "./usePrefersReducedMotion";

/**
 * The sale banner's cinematic entrance (the mockup's second script): `inView` turns true at 40%
 * visibility (the lines rise in), and while scrolling the frame opens from an inset to the full
 * width, the photos settle from a slight zoom and the text lifts. Under reduced motion only
 * `inView` is used and the frame stays full (FR-004).
 */
export function useSaleFrame(sectionRef: RefObject<HTMLElement | null>): boolean {
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setInView(true)),
      { threshold: 0.4 },
    );
    io.observe(section);
    if (prefersReducedMotion()) return () => io.disconnect();

    const frameEl = section.querySelector<HTMLElement>(".sv");
    const zoomEl = section.querySelector<HTMLElement>(".sv-z");
    const textEl = section.querySelector<HTMLElement>(".sv-in");
    let ticking = false;

    const frame = () => {
      ticking = false;
      const r = section.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, (vh - r.top) / vh));
      const e = 1 - Math.pow(1 - p, 3);
      const phone = window.innerWidth <= 1000;
      const cy = (phone ? 6 : 12) * (1 - e);
      const cx = (phone ? 5 : 9) * (1 - e);
      if (frameEl) frameEl.style.clipPath = `inset(${cy.toFixed(2)}% ${cx.toFixed(2)}%)`;
      if (zoomEl) zoomEl.style.transform = `scale(${(1 + 0.16 * (1 - e)).toFixed(4)})`;
      if (textEl) textEl.style.transform = `translate3d(0,${((1 - e) * 70).toFixed(1)}px,0)`;
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(frame);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", frame);
    frame();
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", frame);
    };
  }, [sectionRef]);

  return inView;
}
