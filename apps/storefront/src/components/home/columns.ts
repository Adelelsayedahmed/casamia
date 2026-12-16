/**
 * How many cards share a desktop row (Adel, 6 Dec 2026, balanced rows C): as few rows as possible,
 * up to 4 in a row, filled evenly (5 → 3 + 2, 6 → 3 + 3, 7 → 4 + 3), never fewer than 3 columns, so
 * one or two cards do not stretch across the page.
 */
export function columns(count: number): number {
  const rows = Math.ceil(count / 4);
  return Math.max(3, Math.ceil(count / rows));
}
