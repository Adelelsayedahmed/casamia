import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderIn } from "@/test/intl";
import { pageProps } from "@/test/shop-page";
import PayingPage, { generateMetadata } from "./page";

// T035 (feature 004, contracts/routes.md): the return page from Paymob, private, in the visitor's
// language; Paying.test.tsx follows what it asks.
describe("the page Paymob sends the shopper back to", () => {
  it("is private: never indexed", async () => {
    expect(await generateMetadata(pageProps("ar"))).toMatchObject({
      title: "تأكيد الدفع",
      robots: { index: false },
    });
  });

  it("says the payment is being confirmed", () => {
    vi.stubGlobal("fetch", () => new Promise(() => undefined));
    renderIn("en", PayingPage());
    expect(
      screen.getByRole("heading", { level: 1, name: "Confirming your payment…" }),
    ).toBeTruthy();
    vi.unstubAllGlobals();
  });
});
