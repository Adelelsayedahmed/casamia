// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import proxy, { config } from "./proxy.ts";

// T050, contracts/routes.md "Language negotiation", FR-013, FR-014.
const site = "http://localhost:3000";

function request(path: string, headers: Record<string, string> = {}) {
  return proxy(new NextRequest(new URL(path, site), { headers }));
}

/** Where a response redirects to, as a path with its query. */
function redirectTarget(response: Response): string | null {
  const location = response.headers.get("location");
  if (location === null) return null;
  const url = new URL(location, site);
  return url.pathname + url.search;
}

// Feature 006 T036, FR-019: what Paymob puts in the address is read by nobody and told to nobody.
describe("proxy: the page back from Paymob", () => {
  it.each(["en", "ar"])("opens without what Paymob put in its address (%s)", (locale) => {
    const response = request(`/${locale}/checkout/paying?success=true&id=192837&hmac=abc`);
    expect(response.status).toBe(307);
    expect(redirectTarget(response)).toBe(`/${locale}/checkout/paying`);
  });

  it("is served as it is without them, and for Next's own reads", () => {
    for (const response of [
      request("/en/checkout/paying"),
      request("/en/checkout/paying?x=1", { rsc: "1" }),
      request("/en/checkout?payment=failed"),
      request("/en/search?q=sofa"),
    ]) {
      expect(redirectTarget(response)).toBeNull();
    }
  });
});

describe("proxy: the root address", () => {
  it.each(["ar", "en"])("goes to the saved language (cookie NEXT_LOCALE=%s)", (saved) => {
    const response = request("/", { cookie: `NEXT_LOCALE=${saved}`, "accept-language": "fr-FR" });
    expect(response.status).toBe(307);
    expect(redirectTarget(response)).toBe(`/${saved}`);
  });

  it("prefers the saved choice over the browser's language", () => {
    const response = request("/", {
      cookie: "NEXT_LOCALE=en",
      "accept-language": "ar-EG,ar;q=0.9",
    });
    expect(redirectTarget(response)).toBe("/en");
  });

  it.each(["ar-EG,en;q=0.8", "ar", "ar-SA", "fr-FR,ar;q=0.9"])(
    "goes to Arabic when the browser prefers it (Accept-Language %s)",
    (accept) => {
      const response = request("/", { "accept-language": accept });
      expect(response.status).toBe(307);
      expect(redirectTarget(response)).toBe("/ar");
    },
  );

  it.each(["en-US,ar;q=0.5", "fr-FR", "de"])(
    "goes to English for any other browser language (%s)",
    (accept) => {
      expect(redirectTarget(request("/", { "accept-language": accept }))).toBe("/en");
    },
  );

  it("goes to English when the browser sends no language", () => {
    expect(redirectTarget(request("/"))).toBe("/en");
  });

  it.each(["fr", "EN", "", "ar;"])("ignores a cookie with any other value (%j)", (value) => {
    const response = request("/", { cookie: `NEXT_LOCALE=${value}`, "accept-language": "ar-EG" });
    expect(redirectTarget(response)).toBe("/ar");
  });
});

describe("proxy: an address without a language", () => {
  it("goes to the same page with the negotiated language, query kept", () => {
    expect(redirectTarget(request("/showroom?ref=ig", { "accept-language": "ar" }))).toBe(
      "/ar/showroom?ref=ig",
    );
    expect(redirectTarget(request("/shop/living", { cookie: "NEXT_LOCALE=en" }))).toBe(
      "/en/shop/living",
    );
  });
});

describe("proxy: an unsupported language prefix", () => {
  it.each(["/fr/anything", "/de", "/en-gb/x", "/FR/x", "/ar-eg/x"])(
    "shows the English 404 for %s, without a redirect",
    (path) => {
      const response = request(path, { "accept-language": "ar" });
      expect(response.headers.get("location")).toBeNull();
      const rewrite = new URL(response.headers.get("x-middleware-rewrite") ?? "", site);
      expect(rewrite.pathname).toBe(`/en${path}`);
    },
  );
});

describe("proxy: a supported language", () => {
  it.each(["/en", "/ar/coming-soon", "/en/unknown"])("serves %s without a redirect", (path) => {
    const response = request(path, { "accept-language": "ar" });
    expect(response.headers.get("location")).toBeNull();
    expect(response.status).toBe(200);
  });

  it("adds no language links of its own: the page's (x-default /en, contracts/routes.md) are the only ones", () => {
    expect(request("/en").headers.get("link")).toBeNull();
    expect(request("/ar/coming-soon").headers.get("link")).toBeNull();
  });

  it("remembers the language of the page, for one year", () => {
    const cookie = request("/ar", { cookie: "NEXT_LOCALE=en" }).headers.get("set-cookie") ?? "";
    expect(cookie).toContain("NEXT_LOCALE=ar");
    expect(cookie).toMatch(/Max-Age=31536000/i);
    expect(cookie).toMatch(/SameSite=lax/i);
    expect(cookie).toMatch(/Path=\//i);
  });
});

describe("proxy: an address that cannot be read", () => {
  it.each([
    ["/en/shop/%E0%A4%A", "/en/shop/E0A4A"],
    ["/ar/collections/100%", "/ar/collections/100"],
  ])("sends %s to %s, an unknown page's 404, not a server error", (path, to) => {
    expect(redirectTarget(request(path))).toBe(to);
  });

  it("leaves an address with encoded letters as it is", () => {
    expect(redirectTarget(request("/ar/shop/%D9%83%D9%86%D8%A8"))).toBeNull();
  });
});

describe("proxy: what it runs on", () => {
  it("skips Next's own files, the API and files with an extension", () => {
    const [matcher] = config.matcher;
    const runsOn = (path: string) => new RegExp(`^${matcher ?? ""}$`).test(path);
    expect(runsOn("/")).toBe(true);
    expect(runsOn("/fr/x")).toBe(true);
    expect(runsOn("/_next/static/chunk.js")).toBe(false);
    expect(runsOn("/api/health")).toBe(false);
    expect(runsOn("/robots.txt")).toBe(false);
  });
});
