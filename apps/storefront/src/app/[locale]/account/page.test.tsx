import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { redirectOf, useAccountBackend } from "@/test/account-pages";
import { renderIn } from "@/test/intl";
import AccountPage, { generateMetadata } from "./page";

// T111, FR-034, contracts/routes.md /account: the account's orders, newest first; signed out, or
// once the session has ended, it goes to `/account/sign-in?next=…`.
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
  backend.answer("/store/customers/me/orders-all", 200, [
    {
      id: "order_2",
      number: 1045,
      placedAt: "2026-12-23T08:00:00.000Z",
      status: "placed",
      total: 23_220,
    },
  ]);
  backend.answer("/store/customers/me", 200, { customer: { email: "mona@example.com" } });
});
const props = (locale: string) => ({ params: Promise.resolve({ locale }) });

describe("the account page", () => {
  it("is private: never indexed", async () => {
    expect(await generateMetadata(props("ar"))).toMatchObject({
      title: "حسابك",
      robots: { index: false },
    });
  });

  it("shows the orders in the account's frame, with the token", async () => {
    renderIn("en", await AccountPage(props("en")), "/en/account");
    expect(screen.getByRole("heading", { level: 1, name: "Your account" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Order 1045" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Orders" }).getAttribute("aria-current")).toBe("page");
    const asked = backend.fetchMock.mock.calls.map(([url]) => url as string);
    expect(asked).toContain("http://localhost:9000/store/customers/me/orders-all");
    const headers = new Headers(backend.fetchMock.mock.calls[0]?.[1]?.headers);
    expect(headers.get("authorization")).toBe("Bearer t0ken");
  });

  it("goes to sign in and back when signed out, or once the session has ended", async () => {
    cookie.session = undefined;
    let error = await AccountPage(props("ar")).catch((e: unknown) => e);
    expect(redirectOf(error)).toBe("/ar/account/sign-in?next=%2Far%2Faccount");
    cookie.session = "old";
    backend.answer("/store/customers/me", 401, {});
    error = await AccountPage(props("ar")).catch((e: unknown) => e);
    expect(redirectOf(error)).toBe("/ar/account/sign-in?next=%2Far%2Faccount");
  });

  it("says the account can't be shown when the shop can't answer", async () => {
    backend.answer("/store/customers/me/orders-all", 500, {});
    renderIn("en", await AccountPage(props("en")));
    expect(
      screen.getByText("Your account can't be shown right now. Please try again in a moment."),
    ).toBeTruthy();
  });
});
