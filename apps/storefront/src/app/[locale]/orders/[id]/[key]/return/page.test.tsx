import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import { redirectOf } from "@/test/account-pages";
import { renderIn } from "@/test/intl";
import { deliveredOrder, testOrder } from "@/test/order";
import { isNotFound, useTestShop } from "@/test/shop-page";
import OrderReturnPage, { generateMetadata } from "./page";

// T104 (feature 005, FR-034 to FR-036), contracts/routes.md /orders/{id}/{key}/return: the pieces
// that can go back for the order's link; with nothing to return, the order's page.
const answer = { status: 200, body: deliveredOrder() as unknown };
const fetchMock = vi.fn<typeof fetch>(() =>
  Promise.resolve(Response.json(answer.body, { status: answer.status })),
);
useTestShop();
beforeEach(() => {
  Object.assign(answer, { status: 200, body: deliveredOrder() });
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  fetchMock.mockClear();
});
const props = (locale: Locale) => ({
  params: Promise.resolve({ locale, id: "order_01", key: "key_01" }),
});
const thrown = (locale: Locale) => OrderReturnPage(props(locale)).catch((e: unknown) => e);

describe("Ask to return, from the order's private page", () => {
  it("is private: never indexed", async () => {
    expect(await generateMetadata(props("en"))).toMatchObject({
      title: "Ask to return",
      robots: { index: false },
    });
  });

  it("shows the order's pieces, with the way back to its page", async () => {
    renderIn("en", await OrderReturnPage(props("en")));
    expect(screen.getByRole("heading", { level: 1, name: "Ask to return" })).toBeTruthy();
    expect(screen.getByText("Order 1042")).toBeTruthy();
    expect(screen.getAllByRole("checkbox")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Back to your order" }).getAttribute("href")).toBe(
      "/en/orders/order_01/key_01",
    );
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://localhost:9000/store/order-pages/order_01/key_01");
    expect(new Headers(init.headers).get("x-medusa-locale")).toBe("en-US");
  });

  it("is in Arabic too", async () => {
    renderIn("ar", await OrderReturnPage(props("ar")));
    expect(screen.getByRole("heading", { level: 1, name: "طلب إرجاع" })).toBeTruthy();
    expect(screen.getByText("طلب 1042")).toBeTruthy();
  });

  it("goes to the order's page when nothing can be returned", async () => {
    answer.body = testOrder();
    expect(redirectOf(await thrown("ar"))).toBe("/ar/orders/order_01/key_01");
  });

  it("shows the not-found page for a wrong link", async () => {
    Object.assign(answer, { status: 404, body: { code: "not_found" } });
    expect(isNotFound(await thrown("en"))).toBe(true);
  });

  it("says the order can't be shown when the shop can't answer", async () => {
    answer.status = 503;
    renderIn("en", await OrderReturnPage(props("en")));
    expect(
      screen.getByText("Your order can't be shown right now. Please try again in a moment."),
    ).toBeTruthy();
  });
});
