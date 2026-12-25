// T169, US7 scenario 1, FR-044, FR-045: with the stack up, every service is healthy, and the
// storefront, the admin and the Store API answer over HTTPS through Caddy.
import { describe, expect, inject, it } from "vitest";
import { composeOk, HTTPS_PORT, httpsGet } from "./stack.ts";

const shop = `https://shop.localhost:${String(HTTPS_PORT)}`;
const backend = `https://api.localhost:${String(HTTPS_PORT)}`;

describe("the store from one compose file", () => {
  it("reports every service healthy", async () => {
    const lines = (await composeOk(["ps", "--all", "--format", "json"])).trim().split("\n");
    const services = lines.map((line) => JSON.parse(line) as { Service: string; Health: string });
    expect(services.map((s) => s.Service).sort()).toEqual(
      [
        "backup",
        "caddy",
        // The test stack's mail catcher, which emails.test.ts reads.
        "mailpit",
        "medusa-server",
        "medusa-worker",
        // The test stack's stand-in for Paymob (feature 004).
        "paymob",
        "postgres",
        "redis",
        // The test stack's stand-in for Cloudflare R2.
        "s3",
        "storefront",
      ].sort(),
    );
    for (const service of services) {
      expect({ service: service.Service, health: service.Health }).toEqual({
        service: service.Service,
        health: "healthy",
      });
    }
  });

  it.each([
    ["en", 'lang="en" dir="ltr"'],
    ["ar", 'lang="ar" dir="rtl"'],
  ])("serves the storefront in /%s over HTTPS", async (locale, html) => {
    const page = await httpsGet(`${shop}/${locale}`, inject("caddyRootCa"));
    expect(page.status).toBe(200);
    expect(page.body).toContain(html);
  });

  it("serves the admin at /app on the backend's address, and sends its bare address there", async () => {
    const ca = inject("caddyRootCa");
    const admin = await httpsGet(`${backend}/app`, ca);
    expect(admin.status).toBe(200);
    expect(admin.body).toContain("<html");
    const bare = await httpsGet(`${backend}/`, ca);
    expect(bare.status).toBe(302);
    expect(bare.headers.location).toBe("/app");
  });

  it("answers the Store API with the starting categories, and refuses it without the key", async () => {
    const ca = inject("caddyRootCa");
    const url = `${backend}/store/product-categories?limit=50`;
    const categories = await httpsGet(url, ca, {
      "x-publishable-api-key": inject("publishableKey"),
    });
    expect(categories.status).toBe(200);
    const body = JSON.parse(categories.body) as { product_categories: { handle: string }[] };
    expect(body.product_categories.map((c) => c.handle)).toEqual(
      expect.arrayContaining(["furniture", "mattresses", "living", "bedroom"]),
    );
    expect((await httpsGet(url, ca)).status).toBe(400);
  });

  // contracts/routes.md, "Every response" (T181).
  it("sends the security headers with the storefront's pages", async () => {
    const page = await httpsGet(`${shop}/en`, inject("caddyRootCa"));
    expect(page.headers).toMatchObject({
      "strict-transport-security": "max-age=31536000",
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
      "x-frame-options": "SAMEORIGIN",
      "permissions-policy": "camera=(), microphone=(), geolocation=()",
    });
  });
});
