// Renders a component the way the site does: inside next-intl's provider with the real messages,
// at an address (Next's own contexts, which usePathname() and useRouter() read).
import { render } from "@testing-library/react";
import {
  AppRouterContext,
  type AppRouterInstance,
} from "next/dist/shared/lib/app-router-context.shared-runtime.js";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement } from "react";
import type { Locale } from "@/i18n/locales";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

export const messages = { en, ar };

/** A router that does nothing but call `push`, which a test that goes somewhere gives. */
export const testRouter = (push?: AppRouterInstance["push"]) => ({ push }) as AppRouterInstance;

export function renderIn(
  locale: Locale,
  ui: ReactElement,
  pathname = `/${locale}`,
  router = testRouter(),
) {
  return render(
    <AppRouterContext.Provider value={router}>
      <PathnameContext.Provider value={pathname}>
        <NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="Africa/Cairo">
          {ui}
        </NextIntlClientProvider>
      </PathnameContext.Provider>
    </AppRouterContext.Provider>,
  );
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
