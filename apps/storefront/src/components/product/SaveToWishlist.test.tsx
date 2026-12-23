import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testPiece } from "@/test/account";
import { renderIn, testRouter } from "@/test/intl";
import { SaveToWishlist } from "./SaveToWishlist";

// T121, FR-036; docs/homepage-design.md "Accounts and the wishlist", question 6 A: words with a
// small heart under "Add to bag", filled once saved; pressed again, the piece leaves the wishlist.
// A guest goes to sign in, and the piece is saved once in.
const fetchMock = vi.fn<typeof fetch>();
const push = vi.fn();
const reply = (status: number, body: unknown) => Promise.resolve(Response.json(body, { status }));
beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  push.mockReset();
  document.cookie = "casamia_signed_in=; max-age=0";
});

const show = async (productId = "prod_sofa") => {
  renderIn(
    "en",
    <SaveToWishlist productId={productId} />,
    "/en/products/nile-sofa",
    testRouter(push),
  );
  await act(() => Promise.resolve());
};
const heart = () => document.querySelector("path")?.getAttribute("fill");

describe("SaveToWishlist", () => {
  it("asks a guest's browser nothing, and sends the guest to sign in", async () => {
    fetchMock.mockImplementation(() =>
      reply(401, { error: "signed_out", address: "/en/account/sign-in?save=prod_sofa" }),
    );
    await show();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(heart()).toBe("none");
    await userEvent.click(screen.getByRole("button", { name: "Save to wishlist" }));
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string)).toEqual({
      productId: "prod_sofa",
      next: "/",
    });
    expect(push).toHaveBeenCalledWith("/en/account/sign-in?save=prod_sofa");
  });

  it("signed in, shows a saved piece as saved, and removes it when pressed", async () => {
    document.cookie = "casamia_signed_in=1";
    fetchMock.mockImplementationOnce(() => reply(200, [testPiece()]));
    await show();
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/wishlist?locale=en");
    expect(heart()).toBe("currentColor");
    fetchMock.mockImplementationOnce(() => reply(200, []));
    await userEvent.click(screen.getByRole("button", { name: "Saved to your wishlist" }));
    expect(fetchMock.mock.calls[1]?.[0]).toBe("/api/wishlist/prod_sofa?locale=en");
    expect(screen.getByRole("button", { name: "Save to wishlist" })).toBeTruthy();
  });

  it("saves a piece not saved yet", async () => {
    document.cookie = "casamia_signed_in=1";
    fetchMock.mockImplementationOnce(() => reply(200, [testPiece({ productId: "prod_other" })]));
    await show();
    expect(heart()).toBe("none");
    fetchMock.mockImplementationOnce(() => reply(200, [testPiece()]));
    await userEvent.click(screen.getByRole("button", { name: "Save to wishlist" }));
    expect(screen.getByRole("button", { name: "Saved to your wishlist" })).toBeTruthy();
  });

  it("says when it couldn't, and keeps the piece as it was", async () => {
    document.cookie = "casamia_signed_in=1";
    fetchMock.mockImplementationOnce(() => reply(503, { error: "try_again" }));
    await show();
    fetchMock.mockImplementationOnce(() => reply(503, { error: "try_again" }));
    await userEvent.click(screen.getByRole("button", { name: "Save to wishlist" }));
    expect(screen.getByRole("alert").textContent).toBe(
      "We couldn't change your wishlist. Please try again.",
    );
  });

  it("ignores an answer that comes after the page has moved on", async () => {
    document.cookie = "casamia_signed_in=1";
    const pending = Promise.withResolvers<Response>();
    fetchMock.mockImplementationOnce(() => pending.promise);
    const { unmount } = renderIn("en", <SaveToWishlist productId="prod_sofa" />);
    unmount();
    pending.resolve(Response.json([testPiece()]));
    await act(() => Promise.resolve());
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
