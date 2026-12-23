import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { testPiece } from "@/test/account";
import { redirectOf, useAccountBackend } from "@/test/account-pages";
import { renderIn } from "@/test/intl";
import WishlistPage, { generateMetadata } from "./page";

// T121, FR-036, contracts/routes.md /account/wishlist: the saved pieces at today's prices;
// signed out, it goes to sign in and back.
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
  backend.answer("/store/customers/me/wishlist", 200, [testPiece()]);
  backend.answer("/store/customers/me", 200, { customer: { email: "mona@example.com" } });
});
const props = (locale: string) => ({ params: Promise.resolve({ locale }) });

describe("the wishlist page", () => {
  it("is private: never indexed", async () => {
    expect(await generateMetadata(props("ar"))).toMatchObject({
      title: "المفضلة",
      robots: { index: false },
    });
  });

  it("shows the saved pieces in the page's language", async () => {
    renderIn("en", await WishlistPage(props("en")), "/en/account/wishlist");
    expect(screen.getByRole("link", { name: /Nile sofa/ }).getAttribute("href")).toBe(
      "/en/products/nile-sofa",
    );
    expect(screen.getByRole("link", { name: "Wishlist" }).getAttribute("aria-current")).toBe(
      "page",
    );
    const asked = backend.fetchMock.mock.calls.find(([url]) =>
      (url as string).includes("/wishlist"),
    );
    expect(new Headers(asked?.[1]?.headers).get("x-medusa-locale")).toBe("en-US");
  });

  it("goes to sign in and back once the session has ended", async () => {
    backend.answer("/store/customers/me/wishlist", 401, {});
    const error = await WishlistPage(props("en")).catch((e: unknown) => e);
    expect(redirectOf(error)).toBe("/en/account/sign-in?next=%2Fen%2Faccount%2Fwishlist");
  });

  it("says the account can't be shown when the shop can't answer", async () => {
    backend.answer("/store/customers/me/wishlist", 500, {});
    renderIn("en", await WishlistPage(props("en")));
    expect(
      screen.getByText("Your account can't be shown right now. Please try again in a moment."),
    ).toBeTruthy();
  });
});
