"use client";
// Tells the measuring what this page is (feature 006, FR-018), once each time it opens: a piece, the
// checkout, a search. Draws nothing. The page itself is told by the notice, which comes before it.
import { useEffect, useRef } from "react";
import { tell } from "@/lib/measure";
import type { Happening } from "@/lib/measure/events";

export function Telling({ what }: { what: Happening }) {
  const first = useRef(what);
  useEffect(() => {
    void tell(first.current);
  }, []);
  return null;
}
