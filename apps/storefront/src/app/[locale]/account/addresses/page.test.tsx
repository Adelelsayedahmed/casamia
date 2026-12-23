import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { medusaAddress } from "@/test/account";
import { redirectOf, useAccountBackend } from "@/test/account-pages";
import { renderIn } from "@/test/intl";
import { testFees } from "@/test/order";
import AddressesPage, { generateMetadata } from "./page";

// T111, FR-035, contracts/routes.md /account/addresses: the saved addresses with the
// governorates' names in the page's language; signed out, it goes to sign in and back.
const cookie = vi.hoisted(() => ({ session: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: () =>
    Promise.resolve({
      get: (name: string) =>
        name === "casamia_session" && cookie.session !== undefined
          ? { value: cookie.session }
          : undefined,
    }),
}));
const backend = useAccountBackend();
beforeEach(() => {
  cookie.session = "t0ken";
  backend.answer("/store/customers/me/addresses", 200, { addresses: [medusaAddress()] });
  backend.answer("/store/customers/me", 200, { customer: { email: "mona@example.com" } });
  backend.answer("/store/delivery-fees", 200, { fees: testFees() });
});
const props = (locale: string) => ({ params: Promise.resolve({ locale }) });

describe("the addresses page", () => {
  it("is private: never indexed", async () => {
    expect(await generateMetadata(props("en"))).toMatchObject({
      title: "Your addresses",
      robots: { index: false },
    });
  });

  it("shows the saved addresses with the governorates in the page's language", async () => {
    renderIn("ar", await AddressesPage(props("ar")), "/ar/account/addresses");
    expect(screen.getByRole("heading", { level: 2, name: "عناوينك" })).toBeTruthy();
    expect(screen.getByText(/Smouha، الإسكندرية/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "العناوين" }).getAttribute("aria-current")).toBe(
      "page",
    );
  });

  it("names the governorates in English on an English page", async () => {
    renderIn("en", await AddressesPage(props("en")));
    expect(screen.getByText(/Smouha, Alexandria/)).toBeTruthy();
  });

  it("goes to sign in and back when signed out", async () => {
    cookie.session = undefined;
    const error = await AddressesPage(props("en")).catch((e: unknown) => e);
    expect(redirectOf(error)).toBe("/en/account/sign-in?next=%2Fen%2Faccount%2Faddresses");
  });

  it("says the account can't be shown when the fees can't be read", async () => {
    backend.answer("/store/delivery-fees", 500, {});
    renderIn("en", await AddressesPage(props("en")));
    expect(
      screen.getByText("Your account can't be shown right now. Please try again in a moment."),
    ).toBeTruthy();
  });
});
