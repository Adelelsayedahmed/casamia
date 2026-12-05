"use client";

import { useEffect, useState } from "react";

/**
 * True once the window has finished loading (the first hero photo, fonts and scripts). Photos
 * the visitor sees later (the other hero slides, the sale banner's slides) wait for it, so they
 * never compete with the first photo, the page's Largest Contentful Paint (SC-003).
 */
export function useWindowLoaded(): boolean {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (document.readyState === "complete") {
      setLoaded(true);
      return;
    }
    const done = () => setLoaded(true);
    window.addEventListener("load", done, { once: true });
    return () => window.removeEventListener("load", done);
  }, []);
  return loaded;
}
