// T191, FR-053, FR-054, quickstart Phase 7: after a deploy, the shop and the admin answer over a
// valid HTTPS certificate, carry the security headers and the "do not index" signal, and ask for
// no password; the shop, the sale and a piece's page answer (feature 002, T144), and the bag and
// checkout (feature 003, T148). Against staging:
//   STAGING_URL=https://<ip>.sslip.io pnpm test:post-deploy
// The backend is at https://api.<the same host> unless STAGING_BACKEND_URL says otherwise
// (deploy/README.md). `pnpm test:deploy` runs the same checks against the test stack, so they are
// known to pass on a correct deploy before any server exists.
import { describe, expect, inject, it } from "vitest";
import {
  HTTPS_PORT,
  httpsGet,
  httpsGetPublic,
  httpsPost,
  httpsPostPublic,
  type HttpsResponse,
} from "./stack.ts";

interface Target {
  site: string;
  backend: string;
  get: (url: string) => Promise<HttpsResponse>;
  post: (url: string, json: unknown) => Promise<HttpsResponse>;
}

function target(): Target {
  const staging = process.env.STAGING_URL?.trim().replace(/\/+$/, "");
  if (staging) {
    const backend =
      process.env.STAGING_BACKEND_URL?.trim().replace(/\/+$/, "") ??
      `https://api.${new URL(staging).host}`;
    return { site: staging, backend, get: httpsGetPublic, post: httpsPostPublic };
  }
  // The test stack of `pnpm test:deploy`: its setup provides Caddy's local authority.
  const ca = inject("caddyRootCa") as string | undefined;
  if (ca === undefined) {
    throw new Error(
      "Set STAGING_URL, e.g. STAGING_URL=https://<ip>.sslip.io pnpm test:post-deploy",
    );
  }
  return {
    site: `https://shop.localhost:${String(HTTPS_PORT)}`,
    backend: `https://api.localhost:${String(HTTPS_PORT)}`,
    get: (url) => httpsGet(url, ca),
    post: (url, json) => httpsPost(url, ca, json),
  };
}

const { site, backend, get, post } = target();

describe(`after a deploy (${site})`, () => {
  it("serves the shop and the backend over HTTPS with a trusted certificate", async () => {
    for (const url of [site, backend]) expect(new URL(url).protocol, url).toBe("https:");
    for (const url of [`${site}/en`, `${backend}/health`]) {
      const response = await get(url);
      expect({ url, authorized: response.authorized }).toEqual({ url, authorized: true });
    }
  });

  it.each([
    ["en", 'lang="en" dir="ltr"'],
    ["ar", 'lang="ar" dir="rtl"'],
  ])("answers /%s", async (locale, html) => {
    const page = await get(`${site}/${locale}`);
    expect(page.status).toBe(200);
    expect(page.body).toContain(html);
  });

  // Feature 002 (T144): the shop's pages answer, with the catalogue the backend serves.
  it.each(["shop", "sale"])("answers /en/%s", async (path) => {
    const page = await get(`${site}/en/${path}`);
    expect(page.status).toBe(200);
    expect(page.body).toContain("<h1");
  });

  it("answers the page of a piece the shop lists", async () => {
    const shop = await get(`${site}/en/shop`);
    const handle = /href="\/en\/products\/([^"?#]+)"/.exec(shop.body)?.[1];
    expect(handle, "a piece on /en/shop").toBeDefined();
    const page = await get(`${site}/en/products/${String(handle)}`);
    expect(page.status).toBe(200);
    expect(page.body).toContain("<h1");
  });

  // Feature 003 (T148): the bag answers, empty for a visitor without one, and checkout without a
  // bag goes back to it.
  it("answers /en/bag, which is empty for a new visitor", async () => {
    const page = await get(`${site}/en/bag`);
    expect(page.status).toBe(200);
    expect(page.body).toContain("Your bag is empty.");
  });

  it("sends /en/checkout without a bag to the bag", async () => {
    const page = await get(`${site}/en/checkout`);
    expect(page.status).toBe(307);
    expect(page.headers.location).toBe("/en/bag");
  });

  // Feature 004 (T113, SC-002): anyone can call the address Paymob sends its notices to; one that
  // Paymob did not sign is refused, whether paying online is switched on or not. It is whole, so
  // that only its signature can be what is wrong, and of a declined payment of no order here, so
  // it would change nothing even if it were taken.
  it.each([
    ["with a made-up signature", `?hmac=${"0".repeat(128)}`],
    ["with none", ""],
  ])("refuses a notice of a payment %s", async (_what, query) => {
    const forged = {
      type: "TRANSACTION",
      obj: {
        id: 1,
        pending: false,
        success: false,
        amount_cents: 100,
        currency: "EGP",
        created_at: "2026-12-26T00:00:00.000000",
        error_occured: false,
        has_parent_transaction: false,
        integration_id: 1,
        is_3d_secure: true,
        is_auth: false,
        is_capture: false,
        is_refunded: false,
        is_standalone_payment: true,
        is_voided: false,
        owner: 1,
        order: { id: 1, merchant_order_id: "forged" },
        source_data: { pan: "0000", sub_type: "MasterCard", type: "card" },
      },
    };
    const answer = await post(`${backend}/hooks/paymob${query}`, forged);
    expect(answer.status).toBe(401);
    expect(JSON.parse(answer.body)).toMatchObject({ code: "unverified" });
  });

  it("answers the admin's sign-in page", async () => {
    const page = await get(`${backend}/app/login`);
    expect(page.status).toBe(200);
    expect(page.body).toContain("<html");
  });

  it("carries the security headers", async () => {
    const page = await get(`${site}/en`);
    expect(page.headers).toMatchObject({
      "strict-transport-security": "max-age=31536000",
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
      "x-frame-options": "SAMEORIGIN",
      "permissions-policy": "camera=(), microphone=(), geolocation=()",
    });
  });

  it("tells search engines not to index it", async () => {
    for (const locale of ["en", "ar"]) {
      const page = await get(`${site}/${locale}`);
      expect(page.headers["x-robots-tag"], locale).toContain("noindex");
      expect(page.body, locale).toContain('<meta name="robots" content="noindex, nofollow"');
    }
    const robots = await get(`${site}/robots.txt`);
    expect(robots.status).toBe(200);
    expect(robots.body).toMatch(/^Disallow: \/$/m);
  });

  it("asks for no password", async () => {
    for (const url of [`${site}/en`, `${site}/ar`, `${backend}/app/login`]) {
      const response = await get(url);
      expect({
        url,
        status: response.status,
        prompt: response.headers["www-authenticate"],
      }).toEqual({ url, status: 200, prompt: undefined });
    }
  });
});
