import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CardProduct } from "@/components/catalogue/ProductCard";
import { readRecent, remember } from "@/lib/recent";
import { renderIn } from "@/test/intl";
import { RecentlyViewed } from "./RecentlyViewed";

// T125, FR-043, option A (Adel, 17 Dec 2026): the last pieces the shopper opened, as the shop's cards
// in a row that slides, at the end of a product's page.
const card = (id: string): CardProduct => ({
  handle: id,
  name: `Piece ${id}`,
  materialLine: null,
  photo: null,
  price: { priceEgp: 1_000, regularPriceEgp: 1_000, onSale: false },
});
const asked: string[] = [];
let answer: (ids: string[]) => Response | Promise<Response>;
beforeEach(() => {
  localStorage.clear();
  asked.length = 0;
  answer = (ids) => Response.json(ids.filter((id) => id !== "gone").map(card));
  vi.stubGlobal("fetch", (input: string) => {
    asked.push(input);
    const ids = new URL(input, "http://localhost").searchParams.get("ids") ?? "";
    return Promise.resolve(answer(ids.split(",")));
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});
const names = () =>
  within(screen.getByRole("region", { name: /^(Recently viewed|شاهدته مؤخرًا)$/ }))
    .getAllByRole("listitem")
    .map((li) => li.querySelector(".font-serif")?.textContent);

describe("RecentlyViewed", () => {
  it("shows the pieces opened before this one, newest first, and remembers this one", async () => {
    for (const id of ["bed", "sofa", "gone", "table"]) remember(id);
    renderIn("en", <RecentlyViewed productId="sofa" />);
    await waitFor(() => {
      expect(names()).toEqual(["Piece table", "Piece bed"]);
    });
    expect(asked).toEqual(["/api/recent?locale=en&ids=table,gone,bed"]);
    expect(readRecent()).toEqual(["sofa", "table", "gone", "bed"]);
    expect(screen.getAllByText("EGP 1,000")).toHaveLength(2);
  });

  it("speaks Arabic", async () => {
    remember("bed");
    renderIn("ar", <RecentlyViewed productId="sofa" />);
    await waitFor(() => {
      expect(names()).toHaveLength(1);
    });
    expect(asked[0]).toContain("locale=ar");
  });

  it("shows no row, and asks nothing, on a first visit", () => {
    const { container } = renderIn("en", <RecentlyViewed productId="sofa" />);
    expect(container.innerHTML).toBe("");
    expect(asked).toEqual([]);
    expect(readRecent()).toEqual(["sofa"]);
  });

  it.each([
    ["none of them is in the shop any more", () => Response.json([])],
    ["the site cannot say", () => new Response("", { status: 503 })],
    ["the connection is lost", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("shows no row when %s", async (_, reply) => {
    remember("bed");
    answer = reply;
    const { container } = renderIn("en", <RecentlyViewed productId="sofa" />);
    await waitFor(() => {
      expect(asked).toHaveLength(1);
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(container.innerHTML).toBe("");
  });
});
