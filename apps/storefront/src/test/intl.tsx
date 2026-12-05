// Renders a component the way the site does: inside next-intl's provider with the real messages,
// at an address (Next's own pathname context, which usePathname() reads).
import { render } from "@testing-library/react";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement } from "react";
import { categories as categoryContent } from "@/content/home";
import { toNavCategories } from "@/content/source";
import type { Locale } from "@/i18n/locales";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

export const messages = { en, ar };

export function renderIn(locale: Locale, ui: ReactElement, pathname = `/${locale}`) {
  return render(
    <PathnameContext.Provider value={pathname}>
      <NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="Africa/Cairo">
        {ui}
      </NextIntlClientProvider>
    </PathnameContext.Provider>,
  );
}

/** The starting categories as the header and footer get them. */
export function navCategories(locale: Locale) {
  return toNavCategories(categoryContent, locale);
}

/** Pretends the visitor's device asks for reduced motion (or not), via matchMedia. */
export function prefersReducedMotion(reduce: boolean) {
  const listeners = new Set<() => void>();
  window.matchMedia = (query: string) =>
    ({
      matches: reduce && query === "(prefers-reduced-motion: reduce)",
      media: query,
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    }) as unknown as MediaQueryList;
  return listeners;
}
