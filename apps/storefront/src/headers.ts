// The security headers every storefront response carries (contracts/routes.md, "Every response";
// T181), set in next.config.ts. Strict-Transport-Security has effect only over HTTPS, which Caddy
// serves in deploy.
import { QUIET_PAGES } from "./lib/measure/address";

export const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

/**
 * The pages drawn for one shopper: the bag, checkout, orders, the account and unsubscribing
 * (feature 003, FR-045, contracts/routes.md). No cache may keep them.
 */
export const privatePages = [
  "/:locale(en|ar)/bag",
  "/:locale(en|ar)/checkout",
  // The page Paymob sends the shopper back to (feature 004).
  "/:locale(en|ar)/checkout/paying",
  "/:locale(en|ar)/orders/:rest*",
  // A payment the team asked for, and its return page (feature 004).
  "/:locale(en|ar)/pay/:rest*",
  "/:locale(en|ar)/account/:rest*",
  "/:locale(en|ar)/newsletter/unsubscribe",
];

/** Every response's headers, and the private pages' cache rule (next.config.ts). */
export const responseHeaders = [
  { source: "/:path*", headers: securityHeaders },
  ...privatePages.map((source) => ({
    source,
    headers: [{ key: "Cache-Control", value: "private, no-store" }],
  })),
  // The address of an order's page or a payment's is its key: the next site is not told it, and
  // neither is the next page (feature 006, FR-019). Last, so it replaces the rule above.
  ...QUIET_PAGES.map((name) => ({
    source: `/:locale(en|ar)/${name}/:rest*`,
    headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
  })),
];
