import { unstable_getResponseFromNextConfig as answerTo } from "next/experimental/testing/server";
import { describe, expect, it } from "vitest";
import nextConfig from "../next.config.ts";
import { privatePages, securityHeaders } from "./headers.ts";

// contracts/routes.md, "Every response" (T181), and feature 003's pages for one shopper (FR-045).
// Feature 004 (T023) adds the page Paymob sends the shopper back to, and leaves the five headers as
// they are: Paymob's page is its own, never a frame or a script on the shop's pages.
describe("security headers", () => {
  it("are the five the contract lists", () => {
    expect(securityHeaders).toEqual([
      { key: "Strict-Transport-Security", value: "max-age=31536000" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ]);
  });

  it("go with every response of the storefront", async () => {
    expect(await nextConfig.headers?.()).toContainEqual({
      source: "/:path*",
      headers: securityHeaders,
    });
    for (const url of ["/en", "/ar/shop", "/en/bag", "/en/checkout/paying", "/robots.txt"]) {
      const { headers } = await answerTo({ url: `https://casamia.example${url}`, nextConfig });
      for (const { key, value } of securityHeaders) expect(headers.get(key)).toBe(value);
    }
  });
});

// Feature 006 T036, FR-019: the address of these pages is their key.
describe("pages whose address is told to nobody", () => {
  it.each(["en", "ar"])("tell neither the next site nor the next page (%s)", async (locale) => {
    for (const path of [
      "/orders/order_01/k3y",
      "/orders/order_01/k3y/return",
      "/pay/preq_01/k3y/done",
      "/account",
      "/account/sign-in/link",
      "/newsletter/unsubscribe",
    ]) {
      const url = `https://casamia.example/${locale}${path}`;
      const { headers } = await answerTo({ url, nextConfig });
      expect(headers.get("referrer-policy"), path).toBe("no-referrer");
      // The other four stay.
      expect(headers.get("x-frame-options"), path).toBe("SAMEORIGIN");
    }
  });
});

describe("pages for one shopper (FR-045)", () => {
  const cacheOf = async (path: string) =>
    (await answerTo({ url: `https://casamia.example${path}`, nextConfig })).headers.get(
      "cache-control",
    );

  it.each(["en", "ar"])("are never kept by a cache (%s)", async (locale) => {
    for (const path of [
      "/bag",
      "/checkout",
      "/checkout/paying",
      "/orders/order_01/k3y",
      "/pay/preq_01/k3y",
      "/pay/preq_01/k3y/done",
      "/account",
      "/account/sign-in",
      "/account/sign-in/link",
      "/account/orders/order_01",
      "/account/addresses",
      "/account/wishlist",
      "/newsletter/unsubscribe",
    ]) {
      expect(await cacheOf(`/${locale}${path}`), path).toBe("private, no-store");
    }
  });

  it("leave the catalogue pages' caching as it was", async () => {
    for (const path of [
      "/en",
      "/ar",
      "/en/shop",
      "/ar/shop/sofas",
      "/en/products/nile-sofa",
      "/en/collections/new-in",
      "/en/looks",
      "/en/sale",
      "/en/search",
      "/en/newsletter",
      "/en/bags",
      "/fr/bag",
    ]) {
      expect(await cacheOf(path), path).toBeNull();
    }
  });

  it("are the pages contracts/routes.md lists", () => {
    expect(privatePages).toEqual([
      "/:locale(en|ar)/bag",
      "/:locale(en|ar)/checkout",
      "/:locale(en|ar)/checkout/paying",
      "/:locale(en|ar)/orders/:rest*",
      "/:locale(en|ar)/pay/:rest*",
      "/:locale(en|ar)/account/:rest*",
      "/:locale(en|ar)/newsletter/unsubscribe",
    ]);
  });
});
