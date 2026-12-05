import type { CSSProperties } from "react";

/** Transition delay for the n-th child of a grid: 0.12 s apart, as in the mockup. */
export function stagger(n: number): CSSProperties {
  return { transitionDelay: `${(n * 0.12).toFixed(2)}s` };
}
