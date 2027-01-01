import { defineConfig, devices } from "@playwright/test";
import type { SiteOptions } from "./e2e/fixtures";
import { BASE_URL } from "./e2e/site";

// End-to-end tests against the built site (research R5): `next build`, then `next start`.
// Each spec runs once per language (the en and ar projects) at the widths of e2e/fixtures.ts.
const { port } = new URL(BASE_URL);

export default defineConfig<SiteOptions>({
  testDir: "./e2e",
  // Visual baselines (approved by Adel, T115), one set per language. At most 10 pixels may
  // differ: one changed price digit is 33 pixels (measured 11 Dec 2026), and the pictures repeat
  // exactly from run to run, so 10 leaves room only for small rendering differences between
  // computers.
  snapshotPathTemplate: "{testDir}/__snapshots__/{projectName}/{arg}{ext}",
  expect: { toHaveScreenshot: { maxDiffPixels: 10 } },
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: BASE_URL, ...devices["Desktop Chrome"], trace: "retain-on-failure" },
  projects: [
    // The speed test (SC-003) runs first and on its own, one language after the other, as CI
    // runs it: tests running beside it slow the server and the computer, which a visitor's phone
    // never shares (Adel, 11 Dec 2026). The other tests wait for it.
    { name: "speed-en", testMatch: "**/lcp.spec.ts", use: { siteLocale: "en" } },
    {
      name: "speed-ar",
      testMatch: "**/lcp.spec.ts",
      use: { siteLocale: "ar" },
      dependencies: ["speed-en"],
    },
    {
      name: "en",
      testIgnore: [
        "**/lcp.spec.ts",
        "**/catalogue.spec.ts",
        "**/reviews.spec.ts",
        "**/sold-out.spec.ts",
        "**/checkout.spec.ts",
        "**/order-page.spec.ts",
        "**/coupons.spec.ts",
        "**/account.spec.ts",
        "**/wishlist.spec.ts",
        "**/newsletter.spec.ts",
        "**/order-reviews.spec.ts",
        "**/keyboard-purchase.spec.ts",
        "**/errors.spec.ts",
        "**/pay-online.spec.ts",
        "**/order-payments.spec.ts",
        "**/pay-request.spec.ts",
        "**/refunds.spec.ts",
        "**/staff.spec.ts",
        "**/homepage-content.spec.ts",
        "**/admin-pages.spec.ts",
        "**/stages.spec.ts",
        "**/consultations.spec.ts",
        "**/deliveries.spec.ts",
        "**/returns.spec.ts",
        "**/reports.spec.ts",
        "**/measuring.spec.ts",
        "**/every-page.spec.ts",
      ],
      use: { siteLocale: "en" },
      dependencies: ["speed-ar"],
    },
    {
      name: "ar",
      testIgnore: [
        "**/lcp.spec.ts",
        "**/catalogue.spec.ts",
        "**/reviews.spec.ts",
        "**/sold-out.spec.ts",
        "**/checkout.spec.ts",
        "**/order-page.spec.ts",
        "**/coupons.spec.ts",
        "**/account.spec.ts",
        "**/wishlist.spec.ts",
        "**/newsletter.spec.ts",
        "**/order-reviews.spec.ts",
        "**/keyboard-purchase.spec.ts",
        "**/errors.spec.ts",
        "**/pay-online.spec.ts",
        "**/order-payments.spec.ts",
        "**/pay-request.spec.ts",
        "**/refunds.spec.ts",
        "**/staff.spec.ts",
        "**/homepage-content.spec.ts",
        "**/admin-pages.spec.ts",
        "**/stages.spec.ts",
        "**/consultations.spec.ts",
        "**/deliveries.spec.ts",
        "**/returns.spec.ts",
        "**/reports.spec.ts",
        "**/measuring.spec.ts",
        "**/every-page.spec.ts",
      ],
      use: { siteLocale: "ar" },
      dependencies: ["speed-ar"],
    },
    // T135: approves a test review through the Admin API, on a storefront of its own (port 3204),
    // and puts it back; after the tests that compare the page with the approved pictures.
    { name: "reviews", testMatch: "**/reviews.spec.ts", dependencies: ["en", "ar"] },
    // T018: marks a piece sold out and takes another off the shop through the Admin API, on a
    // storefront of its own (port 3205), and puts them back.
    { name: "sold-out", testMatch: "**/sold-out.spec.ts", dependencies: ["en", "ar"] },
    // Changes the fees and a price in the admin, and reads the emails in Mailpit.
    { name: "checkout", testMatch: "**/checkout.spec.ts", dependencies: ["en", "ar"] },
    // T077: follows orders on their pages: asks to cancel, then the team's answers, capture and
    // delivery through the Admin API, and the emails in Mailpit. After checkout, as both set fees.
    { name: "order-page", testMatch: "**/order-page.spec.ts", dependencies: ["checkout"] },
    // US5: makes codes and a free-delivery offer through the Admin API and deletes them after, and
    // sets Alexandria's fee. After the order pages, as they set fees too.
    { name: "coupons", testMatch: "**/coupons.spec.ts", dependencies: ["order-page"] },
    // US6: signs in with links read in Mailpit, places orders and sets Alexandria's fee; after
    // the codes, as they set it too.
    { name: "account", testMatch: "**/account.spec.ts", dependencies: ["coupons"] },
    // US7: saves pieces signed in, and takes one off the shop through the Admin API for a moment.
    { name: "wishlist", testMatch: "**/wishlist.spec.ts", dependencies: ["account"] },
    // US8: signs up from the footer and unsubscribes, reading the welcome in Mailpit.
    { name: "newsletter", testMatch: "**/newsletter.spec.ts", dependencies: ["en", "ar"] },
    // US9: places and delivers orders, sets Alexandria's fee and approves reviews through the
    // Admin API, on a storefront of its own (port 3206); after the wishlist, as it changes a piece.
    { name: "order-reviews", testMatch: "**/order-reviews.spec.ts", dependencies: ["wishlist"] },
    // SC-010: a whole purchase with the keyboard alone; sets Alexandria's fee, after the reviews.
    {
      name: "keyboard",
      testMatch: "**/keyboard-purchase.spec.ts",
      dependencies: ["order-reviews"],
    },
    // Feature 004 (T025): pays online on the Paymob stand-in, sets Alexandria's fee and changes how
    // the stand-in behaves for a moment; after the keyboard purchase, as both set the fee.
    { name: "pay-online", testMatch: "**/pay-online.spec.ts", dependencies: ["keyboard"] },
    // Feature 004 (T049): the team records, removes and collects payments in the admin's own page;
    // sets Alexandria's fee, so after paying online.
    {
      name: "order-payments",
      testMatch: "**/order-payments.spec.ts",
      dependencies: ["pay-online"],
    },
    // Feature 004 (T072): the team asks for a payment in the admin and the customer pays it on the
    // Paymob stand-in; sets Alexandria's fee, so after the recorded payments.
    {
      name: "pay-request",
      testMatch: "**/pay-request.spec.ts",
      dependencies: ["order-payments"],
    },
    // Feature 004 (T096): the team cancels paid orders and gives money back in the admin, on the
    // Paymob stand-in, which refuses a refund for a moment; sets Alexandria's fee, so after the
    // requested payments.
    { name: "refunds", testMatch: "**/refunds.spec.ts", dependencies: ["pay-request"] },
    // Feature 005 (T015): people added to the team with a role, in the admin's own pages, their
    // invitations and new passwords read in Mailpit; touches nothing the others use.
    { name: "staff", testMatch: "**/staff.spec.ts", dependencies: ["en", "ar"] },
    // Feature 005 (T089): the owner changes the homepage's content in the admin, on storefronts of
    // its own (ports 3207 and 3208), and puts it back; after the tests that compare the page with
    // the approved pictures.
    {
      name: "homepage-content",
      testMatch: "**/homepage-content.spec.ts",
      dependencies: ["en", "ar"],
    },
    // Feature 006 (T010): the owner changes the shop's pages and the seller's details in the admin, on a
    // storefront of its own (port 3209), and puts them back; after the tests that read the pages.
    { name: "admin-pages", testMatch: "**/admin-pages.spec.ts", dependencies: ["en", "ar"] },
    // Feature 006 (T032): what leaves the browser for Google and Meta by each choice, on a storefront
    // of its own with test numbers (port 3210); sets Alexandria's fee, so after the refunds.
    { name: "measuring", testMatch: "**/measuring.spec.ts", dependencies: ["refunds"] },
    // Feature 005 (T038): the workshop and sales move orders on in the admin's own pages, and the
    // customer follows; sets Alexandria's fee, so after the refunds.
    { name: "stages", testMatch: "**/stages.spec.ts", dependencies: ["measuring"] },
    // Feature 005 (T072): consultations booked in the drawer, confirmed and moved in the admin's own
    // page, the emails read in Mailpit; sets how many are held at the same time, and puts it back.
    { name: "consultations", testMatch: "**/consultations.spec.ts", dependencies: ["en", "ar"] },
    // Feature 005 (T057): sales set delivery days in the admin's own pages, and the customer follows;
    // sets Alexandria's fee, so after the stages.
    { name: "deliveries", testMatch: "**/deliveries.spec.ts", dependencies: ["stages"] },
    // Feature 005 (T105): a customer asks to return pieces on the order's page, sales answer and take
    // them back in the admin's own pages, and the owner refunds; sets Alexandria's fee, so after the
    // deliveries.
    { name: "returns", testMatch: "**/returns.spec.ts", dependencies: ["deliveries"] },
    // Feature 006 (T063, T065): every kind of public page, once per language; places orders, asks for
    // payments and sets Alexandria's fee, so one after the other and after the returns.
    {
      name: "every-page-en",
      testMatch: "**/every-page.spec.ts",
      use: { siteLocale: "en" },
      dependencies: ["returns"],
    },
    {
      name: "every-page-ar",
      testMatch: "**/every-page.spec.ts",
      use: { siteLocale: "ar" },
      dependencies: ["every-page-en"],
    },
    // Feature 005 (T118): how much the owner's figures move with three orders of its own. No other
    // test may place an order or pay meanwhile, so after every one that does.
    { name: "reports", testMatch: "**/reports.spec.ts", dependencies: ["every-page-ar"] },
    // T144: adds a room through the backend's Admin API and starts storefronts of its own, then
    // stops the backend, so it runs last.
    {
      name: "catalogue",
      testMatch: "**/catalogue.spec.ts",
      dependencies: [
        "en",
        "ar",
        "reviews",
        "sold-out",
        "checkout",
        "order-page",
        "coupons",
        "account",
        "wishlist",
        "newsletter",
        "order-reviews",
        "keyboard",
        "pay-online",
        "order-payments",
        "pay-request",
        "refunds",
        "staff",
        "homepage-content",
        "admin-pages",
        "measuring",
        "stages",
        "consultations",
        "deliveries",
        "returns",
        "every-page-en",
        "every-page-ar",
        "reports",
      ],
    },
    // The quiet error page, on a storefront of its own with an invalid setting: once per language,
    // one after the other, as both use the same port.
    {
      name: "errors-en",
      testMatch: "**/errors.spec.ts",
      use: { siteLocale: "en" },
      dependencies: ["speed-ar"],
    },
    {
      name: "errors-ar",
      testMatch: "**/errors.spec.ts",
      use: { siteLocale: "ar" },
      dependencies: ["errors-en"],
    },
  ],
  webServer: {
    command: `pnpm exec next start --port ${port}`,
    url: `${BASE_URL}/en`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    env: { SITE_URL: BASE_URL, SITE_INDEXABLE: "false" },
  },
});
