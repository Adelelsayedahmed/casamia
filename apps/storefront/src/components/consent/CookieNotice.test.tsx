import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { NextIntlClientProvider } from "next-intl";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import { messages, renderIn } from "@/test/intl";
import { forgetMeasuring, googleEvents, holdGoogleScript, metaImages } from "@/test/measure";
import { ConsentProvider } from "./ConsentProvider";
import { CookieChoices } from "./CookieChoices";
import { CookieNotice } from "./CookieNotice";
import { Telling } from "./Telling";

// Feature 006 T031, FR-013 to FR-017, FR-020, contracts/measuring.md "The notice".
const both = { google: "G-TEST12345", meta: "1234567890" };
const notice = (locale: Locale = "en") =>
  screen.queryByRole("region", { name: messages[locale].cookies.title });
const names = (role: "button" | "switch") =>
  within(notice() as HTMLElement)
    .queryAllByRole(role)
    .map(
      (one) =>
        one.getAttribute("aria-label") ?? one.closest("label")?.textContent ?? one.textContent,
    );
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));

function draw(accounts = both, locale: Locale = "en", path = "") {
  window.history.replaceState(null, "", `/${locale}${path}`);
  return renderIn(
    locale,
    <ConsentProvider accounts={accounts}>
      <a href="#main">Skip to content</a>
      <CookieNotice />
      <main id="main" tabIndex={-1}>
        <Telling what={{ kind: "search", words: "linen" }} />
      </main>
      <CookieChoices before=" · " className="choices" />
    </ConsentProvider>,
    `/${locale}${path}`,
  );
}

let images: ReturnType<typeof metaImages>;
beforeEach(() => {
  holdGoogleScript();
  images = metaImages();
  vi.stubGlobal("Image", images.Image);
  vi.stubGlobal("requestIdleCallback", vi.fn());
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(Response.json({}))),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  forgetMeasuring();
});

describe("the notice", () => {
  it.each([
    ["en", "Accept", "Decline", "Choose", "/en/privacy"],
    ["ar", "موافق", "رفض", "اختيار", "/ar/privacy"],
  ] as const)(
    "asks on a first visit, its two answers alike, with a link to Privacy (%s)",
    (locale, accept, decline, chooseWord, privacy) => {
      draw(both, locale);
      const region = within(notice(locale) as HTMLElement);
      expect(region.getAllByRole("button").map((one) => one.textContent)).toEqual([
        accept,
        decline,
        chooseWord,
      ]);
      const [yes, no] = region.getAllByRole("button");
      expect(yes?.className).toBe(no?.className);
      expect(region.getByRole("link").getAttribute("href")).toBe(privacy);
      expect(region.getByText(/Google Analytics/).textContent).toContain("Meta");
      expect([googleEvents(), images.names()]).toEqual([[], []]);
    },
  );

  it("comes right after Skip to content for the keyboard", async () => {
    draw();
    await userEvent.tab();
    expect(document.activeElement?.textContent).toBe("Skip to content");
    await userEvent.tab();
    expect(notice()?.contains(document.activeElement)).toBe(true);
  });

  it("is not in the page as the server sends it: nobody is asked who may have answered", () => {
    const page = renderToString(
      <PathnameContext.Provider value="/en">
        <NextIntlClientProvider locale="en" messages={messages.en} timeZone="Africa/Cairo">
          <ConsentProvider accounts={both}>
            <CookieNotice />
            <CookieChoices />
          </ConsentProvider>
        </NextIntlClientProvider>
      </PathnameContext.Provider>,
    );
    expect(page).toBe('<button type="button">Cookie choices</button>');
  });

  it("speaks only of what is set up", () => {
    const { unmount } = draw({ google: "G-TEST12345", meta: "" });
    expect(notice()?.textContent).not.toContain("Meta");
    unmount();
    draw({ google: "", meta: "1234567890" });
    expect(notice()?.textContent).not.toContain("Google");
  });

  it("is nowhere while no account is set up, nor is Cookie choices", () => {
    draw({ google: "", meta: "" });
    expect(notice()).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(document.body.textContent).not.toContain("·");
  });

  it("tells each page the visitor goes on to, and where they were before", () => {
    document.cookie = "casamia_consent=1.01.2027-01-15; Path=/";
    const at = (path: string) => {
      window.history.replaceState(null, "", path);
      return (
        <PathnameContext.Provider value={path}>
          <NextIntlClientProvider locale="en" messages={messages.en} timeZone="Africa/Cairo">
            <ConsentProvider accounts={both}>
              <CookieNotice />
            </ConsentProvider>
          </NextIntlClientProvider>
        </PathnameContext.Provider>
      );
    };
    const { rerender } = render(at("/en/shop"));
    rerender(at("/en/sale"));
    rerender(at("/en/sale"));
    const pages = images.asked.map(({ searchParams }) => [
      new URL(searchParams.get("dl") as string).pathname,
      searchParams.get("rl"),
    ]);
    expect(pages).toEqual([
      ["/en/shop", ""],
      ["/en/sale", `${window.location.origin}/en/shop`],
    ]);
  });

  it("does not ask who answered before, nor on a page for one customer", () => {
    document.cookie = "casamia_consent=1.00.2027-01-15; Path=/";
    const { unmount } = draw();
    expect(notice()).toBeNull();
    unmount();
    document.cookie = "casamia_consent=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT";
    draw(both, "en", "/orders/order_1/k3y");
    expect(notice()).toBeNull();
  });
});

describe("the answer", () => {
  it("Accept allows both from this page on, and the focus goes to the page", async () => {
    draw();
    await press("Accept");
    expect(notice()).toBeNull();
    expect(document.activeElement).toBe(document.getElementById("main"));
    expect(document.cookie).toMatch(/casamia_consent=1\.11\./);
    expect(googleEvents().map(([name]) => name)).toEqual(["page_view", "search"]);
    expect(images.names()).toEqual(["PageView", "Search"]);
  });

  it("Accept allows only what is set up", async () => {
    draw({ google: "", meta: "1234567890" });
    await press("Accept");
    expect(document.cookie).toMatch(/casamia_consent=1\.01\./);
  });

  it("Decline allows nothing, and is kept", async () => {
    draw();
    await press("Decline");
    expect(notice()).toBeNull();
    expect(document.cookie).toMatch(/^casamia_consent=1\.00\./);
    expect([googleEvents(), images.names()]).toEqual([[], []]);
  });

  it("Choose has a switch for each, off at first, and the focus goes to the first", async () => {
    draw();
    await press("Choose");
    expect(names("switch")).toEqual([
      "Measure visits (Google Analytics)",
      "Show our adverts (Meta)",
    ]);
    const [measuring, adverts] = screen.getAllByRole<HTMLInputElement>("switch");
    expect([measuring?.checked, adverts?.checked]).toEqual([false, false]);
    expect(document.activeElement).toBe(measuring);
    expect(names("button")).toEqual(["Save"]);
    await userEvent.click(adverts as HTMLInputElement);
    await press("Save");
    expect(document.cookie).toMatch(/casamia_consent=1\.01\./);
    expect([googleEvents(), images.names()]).toEqual([[], ["PageView", "Search"]]);
  });
});

describe("Cookie choices", () => {
  it("opens the switches as they were chosen, also on a page for one customer, and a yes is taken back", async () => {
    document.cookie = "casamia_consent=1.10.2027-01-15; Path=/";
    draw(both, "en", "/account");
    await press("Cookie choices");
    const [measuring, adverts] = screen.getAllByRole<HTMLInputElement>("switch");
    expect([measuring?.checked, adverts?.checked]).toEqual([true, false]);
    expect(document.activeElement).toBe(measuring);
    await userEvent.click(measuring as HTMLInputElement);
    await press("Save");
    expect(notice()).toBeNull();
    expect(document.cookie).toMatch(/^casamia_consent=1\.00\./);
  });

  it("counts the page once, however often it is opened", async () => {
    draw(both, "en", "/shop");
    await press("Cookie choices");
    await press("Save");
    await press("Cookie choices");
    await userEvent.click(screen.getByRole("switch", { name: /Meta/ }));
    await press("Save");
    expect(images.names()).toEqual(["PageView", "Search"]);
  });

  it("brings the notice that still asks to its switches", async () => {
    draw();
    await press("Cookie choices");
    expect(screen.getAllByRole("switch")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Accept" })).toBeNull();
  });
});

describe("the page under the notice", () => {
  it("ends above it, while it shows", async () => {
    let measure: () => void = () => undefined;
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(work: () => void) {
          measure = work;
        }
        observe() {
          return undefined;
        }
        disconnect() {
          return undefined;
        }
      },
    );
    draw();
    vi.spyOn(notice() as HTMLElement, "offsetHeight", "get").mockReturnValue(121);
    act(measure);
    const { style } = document.documentElement;
    expect(style.getPropertyValue("--cookie-notice")).toBe("121px");
    await press("Decline");
    expect(style.getPropertyValue("--cookie-notice")).toBe("");
  });
});
