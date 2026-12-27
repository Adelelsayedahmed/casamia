import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { redirectOf, useAccountBackend } from "@/test/account-pages";
import { renderIn } from "@/test/intl";
import { deliveredOrder, testOrder } from "@/test/order";
import { isNotFound } from "@/test/shop-page";
import AccountReturnPage, { generateMetadata } from "./page";

// T104 (feature 005, FR-034 to FR-036), contracts/routes.md /account/orders/{id}/return: as from the
// order's private page, checked by the session.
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
const ORDER = "/store/customers/me/orders/order_01";
beforeEach(() => {
  cookie.session = "t0ken";
  backend.answer(ORDER, 200, deliveredOrder());
});
const props = (locale: string, id = "order_01") => ({ params: Promise.resolve({ locale, id }) });
const thrown = (locale: string, id?: string) =>
  AccountReturnPage(props(locale, id)).catch((e: unknown) => e);

describe("Ask to return, from the account", () => {
  it("is private: never indexed", async () => {
    expect(await generateMetadata(props("ar"))).toMatchObject({
      title: "طلب إرجاع",
      robots: { index: false },
    });
  });

  it("shows the order's pieces, and asks the account's route what comes back", async () => {
    renderIn("en", await AccountReturnPage(props("en")));
    expect(screen.getByRole("heading", { level: 1, name: "Ask to return" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to your order" }).getAttribute("href")).toBe(
      "/en/account/orders/order_01",
    );
    backend.answer("/api/account/orders/order_01/returns/quote", 200, {
      ...{ pieces: 68_000, tripFee: 0, delivery: 0, offered: 68_000 },
    });
    await userEvent.click(screen.getByRole("checkbox", { name: /Nile sofa/ }));
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Why" }), "faulty");
    await waitFor(() => {
      expect(backend.fetchMock.mock.calls.at(-1)?.[0]).toBe(
        "/api/account/orders/order_01/returns/quote?locale=en",
      );
    });
  });

  it("goes to the order's page when nothing can be returned", async () => {
    backend.answer(ORDER, 200, testOrder());
    expect(redirectOf(await thrown("en"))).toBe("/en/account/orders/order_01");
  });

  it("shows the not-found page for another account's order", async () => {
    backend.answer("/store/customers/me/orders/order_other", 404, { code: "not_found" });
    expect(isNotFound(await thrown("en", "order_other"))).toBe(true);
  });

  it("goes to sign in and back when signed out, or once the session has ended", async () => {
    const signIn = "/en/account/sign-in?next=%2Fen%2Faccount%2Forders%2Forder_01%2Freturn";
    cookie.session = undefined;
    expect(redirectOf(await thrown("en"))).toBe(signIn);
    cookie.session = "old";
    backend.answer(ORDER, 401, {});
    expect(redirectOf(await thrown("en"))).toBe(signIn);
  });

  it("says the order can't be shown when the shop can't answer", async () => {
    backend.answer(ORDER, 500, {});
    renderIn("en", await AccountReturnPage(props("en")));
    expect(
      screen.getByText("Your order can't be shown right now. Please try again in a moment."),
    ).toBeTruthy();
  });
});
