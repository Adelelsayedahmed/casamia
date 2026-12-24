import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { redirectOf, useAccountBackend } from "@/test/account-pages";
import { renderIn, testRouter } from "@/test/intl";
import { testFees, testOrder } from "@/test/order";
import { isNotFound } from "@/test/shop-page";
import AccountOrderPage, { generateMetadata } from "./page";

// T111, FR-024, FR-034, contracts/routes.md /account/orders/{id}: the order page's parts, checked
// by the session, with the way back to the orders; another account's order is not found; "Ask to
// cancel" sends to the account's route.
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
  backend.answer("/store/customers/me/orders/order_01", 200, testOrder());
  backend.answer("/store/delivery-fees", 200, { fees: testFees() });
});
const props = (locale: string, id = "order_01", search: Record<string, string> = {}) => ({
  params: Promise.resolve({ locale, id }),
  searchParams: Promise.resolve(search),
});

describe("one of the account's orders", () => {
  it("is private: never indexed", async () => {
    expect(await generateMetadata(props("en"))).toMatchObject({
      title: "Your order",
      robots: { index: false },
    });
  });

  it("shows the order with the way back, and asks to cancel through the account", async () => {
    const refresh = vi.fn();
    renderIn("en", await AccountOrderPage(props("en")), "/en/account/orders/order_01", {
      ...testRouter(),
      refresh,
    });
    expect(screen.getByRole("link", { name: "Your orders" }).getAttribute("href")).toBe(
      "/en/account",
    );
    expect(screen.getByRole("heading", { level: 1, name: "Order 1042" })).toBeTruthy();
    expect(screen.getByText("Smouha, Alexandria")).toBeTruthy();
    backend.answer("/api/account/orders/order_01/cancel-request", 201, {});
    await userEvent.click(screen.getByRole("button", { name: "Ask to cancel this order" }));
    await userEvent.click(screen.getByRole("button", { name: "Send request" }));
    const asked = backend.fetchMock.mock.calls.at(-1)?.[0];
    expect(asked).toBe("/api/account/orders/order_01/cancel-request?locale=en");
  });

  it("names the governorate in Arabic on an Arabic page", async () => {
    renderIn("ar", await AccountOrderPage(props("ar")));
    expect(screen.getByText("Smouha، الإسكندرية")).toBeTruthy();
    expect(screen.getByRole("link", { name: "طلباتك" }).getAttribute("href")).toBe("/ar/account");
  });

  it("names a governorate it can't find by its code", async () => {
    backend.answer("/store/delivery-fees", 500, {});
    renderIn("ar", await AccountOrderPage(props("ar")));
    expect(screen.getByText("Smouha، eg-alx")).toBeTruthy();
  });

  it("shows the not-found page for another account's order", async () => {
    backend.answer("/store/customers/me/orders/order_other", 404, { code: "not_found" });
    const error = await AccountOrderPage(props("en", "order_other")).catch((e: unknown) => e);
    expect(isNotFound(error)).toBe(true);
  });

  it("goes to sign in and back when signed out, or once the session has ended", async () => {
    cookie.session = undefined;
    let error = await AccountOrderPage(props("en")).catch((e: unknown) => e);
    expect(redirectOf(error)).toBe("/en/account/sign-in?next=%2Fen%2Faccount%2Forders%2Forder_01");
    cookie.session = "old";
    backend.answer("/store/customers/me/orders/order_01", 401, {});
    error = await AccountOrderPage(props("en")).catch((e: unknown) => e);
    expect(redirectOf(error)).toBe("/en/account/sign-in?next=%2Fen%2Faccount%2Forders%2Forder_01");
  });

  it("says the account can't be shown when the shop can't answer", async () => {
    backend.answer("/store/customers/me/orders/order_01", 500, {});
    renderIn("en", await AccountOrderPage(props("en")));
    expect(
      screen.getByText("Your account can't be shown right now. Please try again in a moment."),
    ).toBeTruthy();
  });

  it("sends a review to the account's route, and opens the one the email asked for", async () => {
    backend.answer(
      "/store/customers/me/orders/order_01",
      200,
      testOrder({
        status: "delivered",
        statusAt: "2027-02-01T22:30:00.000Z",
        lines: testOrder().lines.map((line) => ({ ...line, review: "can_write" as const })),
      }),
    );
    renderIn("en", await AccountOrderPage(props("en", "order_01", { review: "prod_sofa" })));
    expect(await screen.findByRole("dialog", { name: "Review the Nile sofa" })).toBeTruthy();
    await userEvent.type(
      screen.getByRole("textbox", { name: "Your review" }),
      "Beautifully made, soft linen.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Send review" }));
    expect(backend.fetchMock.mock.calls.at(-1)?.[0]).toBe(
      "/api/account/orders/order_01/reviews?locale=en",
    );
  });
});
