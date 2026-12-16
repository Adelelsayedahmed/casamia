import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import GlobalError from "./global-error";

// When the page's frame itself fails, the quiet error page draws its own document, in the
// address's language (Adel, 12 Dec 2026, review choices).
const draw = (pathname: string) => {
  const html = renderToStaticMarkup(
    <PathnameContext.Provider value={pathname}>
      <GlobalError error={new Error("boom")} retry={() => undefined} />
    </PathnameContext.Provider>,
  );
  return new DOMParser().parseFromString(html, "text/html");
};

describe("the quiet error page", () => {
  it("is in Arabic, right to left, at an Arabic address", () => {
    const page = draw("/ar/shop/living");
    expect(page.documentElement.lang).toBe("ar");
    expect(page.documentElement.dir).toBe("rtl");
    expect(page.querySelector("h1")?.textContent).toBe("حدث خطأ ما");
    expect(page.querySelector("button")?.textContent).toBe("حاول مرة أخرى");
    expect(page.querySelector("a")?.getAttribute("href")).toBe("/ar");
  });

  it.each(["/en", "/", "/arabic", "/fr/x"])("is in English at %s", (pathname) => {
    const page = draw(pathname);
    expect(page.documentElement.lang).toBe("en");
    expect(page.documentElement.dir).toBe("ltr");
    expect(page.querySelector("h1")?.textContent).toBe("Something went wrong");
    expect(page.title).toBe("Something went wrong · Casamia");
  });

  it("shows only the wordmark, the message and Try again: no header or footer", () => {
    const page = draw("/en");
    expect(page.querySelector("header, footer, nav")).toBeNull();
    expect(page.querySelector("a")?.textContent).toBe("CASAMIA");
  });
});
