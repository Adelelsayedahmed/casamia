// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { useTestShop } from "@/test/shop-page";
import { GET } from "./route";

// T062, FR-049, SC-009: the index of the sitemaps. "Wait for the visit" needs a real request,
// which a unit test has none of.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: () => Promise.resolve(),
}));
useTestShop();

describe("/sitemap.xml", () => {
  it("lists one sitemap per language, at the site's own address", async () => {
    const answer = await GET();
    expect(answer.headers.get("content-type")).toBe("application/xml; charset=utf-8");
    const text = await answer.text();
    expect(text).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>\n<sitemapindex /);
    expect([...text.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, loc]) => loc)).toEqual([
      "https://staging.casamia.example/en/sitemap.xml",
      "https://staging.casamia.example/ar/sitemap.xml",
    ]);
    // Only the two language sitemaps: no page for one shopper (feature 003, FR-045).
    expect(text).not.toMatch(/\/(bag|checkout|orders|account|newsletter)\b/);
  });
});
