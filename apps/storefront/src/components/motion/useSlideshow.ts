"use client";

import { useCallback, useEffect, useState } from "react";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";

/**
 * A slideshow index that advances every `intervalMs` (8000 hero, 6500 sale; FR-003).
 * Choosing a slide restarts the timer. Nothing advances under reduced motion (FR-004).
 */
export function useSlideshow(count: number, intervalMs: number) {
  const reduced = usePrefersReducedMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (reduced || count < 2) return;
    const timer = window.setTimeout(() => setIndex((i) => (i + 1) % count), intervalMs);
    return () => window.clearTimeout(timer);
  }, [index, reduced, count, intervalMs]);

  const go = useCallback((n: number) => setIndex(((n % count) + count) % count), [count]);

  return { index, go };
}
