import { afterEach, describe, expect, it, vi } from "vitest";
import { countedPiece, forget, worth } from "./events";

// Feature 006 T030.
describe("a piece that is counted", () => {
  it("is known by its page, or by its name once that page is gone", () => {
    const line = { handle: "nile-sofa", title: "Nile sofa", unitPrice: 68_000, quantity: 2 };
    const piece = { id: "nile-sofa", name: "Nile sofa", price: 68_000, quantity: 2 };
    expect(countedPiece(line)).toEqual(piece);
    expect(countedPiece({ ...line, handle: null })).toEqual({ ...piece, id: "Nile sofa" });
    expect(worth([piece, { ...piece, price: 1_200, quantity: 1 }])).toBe(137_200);
  });
});

describe("forgetting cookies", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("removes them for this host and for each domain above it", () => {
    vi.stubGlobal("location", { hostname: "www.casamia.example" });
    vi.spyOn(document, "cookie", "get").mockReturnValue("_ga=1; casamia_count=2");
    const written = vi.spyOn(document, "cookie", "set");
    forget(/^_ga/);
    const gone = "_ga=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT";
    expect(written.mock.calls.map(([cookie]) => cookie)).toEqual([
      gone,
      `${gone}; Domain=www.casamia.example`,
      `${gone}; Domain=casamia.example`,
      `${gone}; Domain=example`,
    ]);
  });
});
