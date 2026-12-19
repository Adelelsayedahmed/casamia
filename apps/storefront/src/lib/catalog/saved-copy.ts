// The saved copy every reader of the backend's catalogue uses (research 001 R11 and 002 R3,
// data-model.md "Catalogue snapshot"): a copy for each language, or for each key a reader names
// (a product's reviews: lib/catalog/reviews.ts). Once a language has a good copy,
// it is read again in the background a little more often than every CATALOG_CACHE_SECONDS, so a
// change the owner makes shows within that time and no visit waits for a read (code review of
// 16 Dec 2026, Adel's pick). Only the very first read of a language, after the server starts, is
// waited for. When a read fails, the last good copy is served; while the backend is failing,
// visits do not wait for it: one request at a time checks whether it is back.
import type { Locale } from "@/i18n/locales";

export interface SavedCopy<T, K extends string = Locale> {
  /** The copy in one language; `none` when the backend fails before any good copy. */
  get: (locale: K) => Promise<T>;
}

export function createSavedCopy<T, K extends string = Locale>(options: {
  /** Reads a new copy (each of its requests has its own time limit: pages.ts). */
  read: (locale: K) => Promise<T>;
  /** What a visit gets when the backend fails before any good copy. */
  none: T;
  freshSeconds: number;
  /** Logged with the error, once per outage. */
  failure: string;
}): SavedCopy<T, K> {
  const copies = new Map<K, { value: T; readAt: number }>();
  /** The read under way for each language; visits and background reads share it. */
  const reads = new Map<K, Promise<T>>();
  /** The languages read again in the background. */
  const refreshed = new Set<K>();
  const freshMs = options.freshSeconds * 1000;
  let failing = false;

  /** Asks the backend, once at a time per language; on failure, the last good copy or none. */
  const read = (locale: K): Promise<T> => {
    const running = reads.get(locale);
    if (running) return running;
    const next = options
      .read(locale)
      .then(
        (value) => {
          copies.set(locale, { value, readAt: Date.now() });
          failing = false;
          refreshInBackground(locale);
          return value;
        },
        (error: unknown) => {
          // Once per outage: the next failure is logged only after a success.
          if (!failing) {
            failing = true;
            console.error(options.failure, error);
          }
          return copies.get(locale)?.value ?? options.none;
        },
      )
      .finally(() => {
        reads.delete(locale);
      });
    reads.set(locale, next);
    return next;
  };

  /**
   * Reads the language again every 4/5 of CATALOG_CACHE_SECONDS (at least once a second), for as
   * long as the server runs; the timer does not keep the server from stopping.
   */
  const refreshInBackground = (locale: K) => {
    if (refreshed.has(locale)) return;
    refreshed.add(locale);
    setInterval(
      () => {
        void read(locale);
      },
      Math.max(1000, freshMs * 0.8),
    ).unref();
  };

  return {
    get: async (locale) => {
      const saved = copies.get(locale);
      if (saved) {
        // Older than it should be (the background reads are failing or were held up): a visit
        // still gets it at once, and a read starts behind it.
        if (Date.now() - saved.readAt >= freshMs) void read(locale);
        return saved.value;
      }
      // While the backend is failing, a visit gets nothing at once and one read checks it.
      if (failing) {
        void read(locale);
        return options.none;
      }
      return read(locale);
    },
  };
}
