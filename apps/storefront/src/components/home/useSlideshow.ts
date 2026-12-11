// The slideshow behind the hero and the sale banner (FR-028, FR-029): which photo is on show, the
// timer that moves to the next one, and the visitor's pause button (Adel, 11 Dec 2026; WCAG
// 2.2.2). The timer stops while paused, while the tab is hidden, and for visitors who ask for less
// motion. After a pause it goes on from where it stopped, so it keeps time with the progress bar,
// which the page holds still meanwhile ([data-paused] in globals.css).
import { useEffect, useRef, useState } from "react";
import { usePageVisible } from "@/components/ui/usePageVisible";
import { useReducedMotion } from "@/components/ui/useReducedMotion";

export function useSlideshow(count: number, ms: number) {
  const reduced = useReducedMotion();
  const visible = usePageVisible();
  const [shown, setShown] = useState(0);
  const [paused, setPaused] = useState(false);
  // How long the photo on show has played so far, in ms.
  const played = useRef(0);
  const frozen = paused || !visible;
  const playing = !reduced && !frozen && count > 1;

  // Each photo starts with its full time.
  useEffect(() => {
    played.current = 0;
  }, [shown]);

  useEffect(() => {
    if (!playing) return;
    const start = Date.now();
    const timer = setTimeout(() => {
      setShown((i) => (i + 1) % count);
    }, ms - played.current);
    return () => {
      clearTimeout(timer);
      played.current += Date.now() - start;
    };
  }, [playing, shown, count, ms]);

  return {
    /** The photo on show. */
    shown,
    /** Shows the chosen photo (the photo buttons). */
    show: setShown,
    /** The visitor asked for less motion: nothing moves, and there is no pause button. */
    reduced,
    /** The visitor paused the slideshow. */
    paused,
    togglePaused: () => {
      setPaused((p) => !p);
    },
    /** The bars, zoom and pans hold still where they are: paused, or the tab is hidden. */
    frozen,
  };
}
