// The saved copy every reader of the backend's catalogue uses (research 001 R11 and 002 R3,
// data-model.md "Catalogue snapshot"): a copy for each language, fresh for CATALOG_CACHE_SECONDS;
// after that, the backend is asked again and, when it fails or takes more than 2.5 s, the last
// good copy is served. While the backend is failing, visits do not wait for it: one request at a
// time checks whether it is back.
import type { Locale } from "@/i18n/locales";

/** A slower backend counts as down: the time for every request of one read together. */
const TIMEOUT_MS = 2_500;

export interface SavedCopy<T> {
  /** The copy in one language; `none` when the backend fails before any good copy. */
  get: (locale: Locale) => Promise<T>;
}

export function createSavedCopy<T>(options: {
  /** Reads a new copy; the signal ends the requests when the read takes too long. */
  read: (locale: Locale, signal: AbortSignal) => Promise<T>;
  /** What a visit gets when the backend fails before any good copy. */
  none: T;
  freshSeconds: number;
  /** Logged with the error, once per outage. */
  failure: string;
}): SavedCopy<T> {
  const copies = new Map<Locale, { value: T; fetchedAt: number }>();
  /** The request under way for each language; visits at the same time share it. */
  const checks = new Map<Locale, Promise<T>>();
  let failing = false;

  /** Asks the backend, once at a time per language; on failure, the last good copy or none. */
  const check = (locale: Locale): Promise<T> => {
    const running = checks.get(locale);
    if (running) return running;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, TIMEOUT_MS);
    const next = options
      .read(locale, controller.signal)
      .then(
        (value) => {
          copies.set(locale, { value, fetchedAt: Date.now() });
          failing = false;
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
        clearTimeout(timer);
        checks.delete(locale);
      });
    checks.set(locale, next);
    return next;
  };

  return {
    get: async (locale) => {
      const saved = copies.get(locale);
      const fresh = saved && Date.now() - saved.fetchedAt < options.freshSeconds * 1000;
      if (fresh) return saved.value;
      // A hung backend must not slow every visit by the timeout: once it has failed, a visit
      // gets what the site has at once, and the check goes on without it.
      if (failing) {
        void check(locale);
        return saved?.value ?? options.none;
      }
      return check(locale);
    },
  };
}
