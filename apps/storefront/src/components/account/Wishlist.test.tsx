import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testPiece } from "@/test/account";
import { renderIn } from "@/test/intl";
import { Wishlist } from "./Wishlist";

// T121, FR-036; docs/homepage-design.md "Accounts and the wishlist", question 7 A: a grid like the
// shop's at today's prices, the sale price with the regular one struck through, "Remove" under
// each piece.
const fetchMock = vi.fn<typeof fetch>();
const reply = (status: number, body: unknown) => Promise.resolve(Response.json(body, { status }));
beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

const chair = testPiece({
  productId: "prod_chair",
  handle: "aswan-armchair",
  title: "Aswan armchair",
  thumbnail: null,
  price: 40_792,
  regularPrice: 47_990,
});

describe("Wishlist", () => {
  it("shows each piece as the shop does, a sale with its regular price struck through", () => {
    renderIn("en", <Wishlist start={[testPiece(), chair]} />);
    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/en/products/nile-sofa",
      "/en/products/aswan-armchair",
    ]);
    expect(links[0]?.textContent).toContain("EGP 68,000");
    expect(links[1]?.querySelector("s")?.textContent).toContain("EGP 47,990");
  });

  it("removes a piece, the list as the shop answers it, focus on the title", async () => {
    fetchMock.mockImplementation(() => reply(200, [chair]));
    renderIn("en", <Wishlist start={[testPiece(), chair]} />);
    await userEvent.click(
      screen.getByRole("button", { name: "Remove Nile sofa from your wishlist" }),
    );
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/wishlist/prod_sofa?locale=en");
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe("DELETE");
    expect(screen.queryByText("Nile sofa")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Your wishlist" }));
  });

  it("says when it couldn't, and keeps the piece", async () => {
    fetchMock.mockImplementation(() => reply(503, { error: "try_again" }));
    renderIn("en", <Wishlist start={[testPiece()]} />);
    await userEvent.click(
      screen.getByRole("button", { name: "Remove Nile sofa from your wishlist" }),
    );
    expect(screen.getByRole("alert").textContent).toBe(
      "We couldn't change your wishlist. Please try again.",
    );
    expect(screen.getByText("Nile sofa")).toBeTruthy();
  });

  it("says how to save when nothing is saved, in Arabic", () => {
    renderIn("ar", <Wishlist start={[]} />);
    expect(
      screen.getByText("لا شيء محفوظ بعد. اضغط «أضف إلى المفضلة» على أي قطعة لتحفظها هنا."),
    ).toBeTruthy();
  });
});
