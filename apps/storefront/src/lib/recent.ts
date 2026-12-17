// The pieces a shopper opened last (FR-043, research R14): their ids, newest first, in the
// shopper's own browser only. A browser that keeps nothing (storage turned off) simply has none.
export const RECENT_KEY = "casamia:recent";

/** How many are kept, and shown at most. */
export const MOST_RECENT = 8;

export function readRecent(): string[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    const ids = kept as unknown[];
    return Array.isArray(kept) && ids.every((id) => typeof id === "string") ? ids : [];
  } catch {
    return [];
  }
}

/** Puts a piece first. */
export function remember(id: string): void {
  const ids = [id, ...readRecent().filter((other) => other !== id)].slice(0, MOST_RECENT);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(ids));
  } catch {
    // Nothing is kept, and nothing shows.
  }
}
