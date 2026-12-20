// Renders a component the way the site does: inside next-intl's provider with the real messages
// and the bag's "added" panel (SiteShell), at an address (Next's own contexts, which usePathname()
// and useRouter() read).
import { render } from "@testing-library/react";
import {
  AppRouterContext,
  type AppRouterInstance,
} from "next/dist/shared/lib/app-router-context.shared-runtime.js";
import {
  PathnameContext,
  SearchParamsContext,
} from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { NextIntlClientProvider } from "next-intl";
import { BagProvider } from "@/components/bag/BagProvider";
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
  search = "",
) {
  const at = new URLSearchParams(search);
  return render(ui, {
    wrapper: ({ children }) => (
      <AppRouterContext.Provider value={router}>
        <PathnameContext.Provider value={pathname}>
          <SearchParamsContext.Provider value={at}>
            <NextIntlClientProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="Africa/Cairo"
            >
              <BagProvider>{children}</BagProvider>
            </NextIntlClientProvider>
          </SearchParamsContext.Provider>
        </PathnameContext.Provider>
      </AppRouterContext.Provider>
    ),
  });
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
