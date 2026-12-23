import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderIn, testRouter } from "@/test/intl";
import { AccountFrame } from "./AccountFrame";

// T110, FR-034 to FR-036; docs/homepage-design.md "Accounts and the wishlist", question 2 A: the
// title and the email signed in, the menu (Orders, Addresses, Wishlist, Sign out) with the part
// shown marked; "Sign out" leaves the device signed out.
const fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(Response.json({})));
const replace = vi.fn();
beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockClear();
  replace.mockReset();
});

describe("AccountFrame", () => {
  it("shows who is signed in, and the menu with the part shown", () => {
    renderIn(
      "en",
      <AccountFrame email="mona@example.com" current="addresses">
        <p>The addresses</p>
      </AccountFrame>,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Your account" })).toBeTruthy();
    expect(screen.getByText("Signed in as \u2066mona@example.com\u2069")).toBeTruthy();
    const menu = within(screen.getByRole("navigation", { name: "Your account" }));
    expect(
      menu.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual([
      ["Orders", "/en/account"],
      ["Addresses", "/en/account/addresses"],
      ["Wishlist", "/en/account/wishlist"],
    ]);
    expect(menu.getByRole("link", { name: "Addresses" }).getAttribute("aria-current")).toBe("page");
    expect(menu.getByRole("link", { name: "Orders" }).hasAttribute("aria-current")).toBe(false);
    expect(screen.getByText("The addresses")).toBeTruthy();
  });

  it("signs out, then says so on the sign-in page, in Arabic", async () => {
    renderIn(
      "ar",
      <AccountFrame email="mona@example.com" current="orders">
        <p />
      </AccountFrame>,
      "/ar/account",
      { ...testRouter(), replace },
    );
    await userEvent.click(screen.getByRole("button", { name: "تسجيل الخروج" }));
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/account/sign-out?locale=ar");
    expect(replace).toHaveBeenCalledWith("/ar/account/sign-in?out=1");
  });
});
