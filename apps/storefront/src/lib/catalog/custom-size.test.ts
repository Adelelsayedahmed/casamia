import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  askPrice,
  type CustomSize,
  PRICE_PATH,
  queryFor,
  sidesOf,
  sizeFrom,
  type SizeRule,
  startFrom,
} from "./custom-size.ts";

// T082, FR-020 to FR-023, contracts/routes.md "Product page query".
const SOFA: SizeRule = {
  lengthCm: { min: 130, max: 320 },
  widthCm: { min: 75, max: 120 },
  heightCm: { min: 65, max: 100 },
};
const MATTRESS: SizeRule = {
  lengthCm: { min: 70, max: 300 },
  widthCm: { min: 70, max: 300 },
  heightCm: null,
};
const size: CustomSize = { lengthCm: 240, widthCm: 95, heightCm: 80 };

describe("the sides a customer sets", () => {
  it("are length, depth and height on a sofa, width and length on a mattress", () => {
    expect(sidesOf(SOFA)).toEqual(["lengthCm", "widthCm", "heightCm"]);
    expect(sidesOf(MATTRESS)).toEqual(["widthCm", "lengthCm"]);
  });
});

describe("the size in the page address", () => {
  const from = (rule: SizeRule | null, query: string) => sizeFrom(rule, new URLSearchParams(query));

  it("is read for a product with a rule, also beyond its limits", () => {
    expect(from(SOFA, "v=x&l=240&w=95&h=80")).toEqual(size);
    expect(from(SOFA, "l=999&w=1&h=0")).toEqual({ lengthCm: 999, widthCm: 1, heightCm: 0 });
    expect(from(MATTRESS, "l=195&w=130")).toEqual({ lengthCm: 195, widthCm: 130, heightCm: null });
    expect(from(MATTRESS, "l=195&w=130&h=25")?.heightCm).toBeNull(); // the mattress keeps its own
  });

  it.each([
    "",
    "l=240&w=95",
    "l=240.5&w=95&h=80",
    "l=-240&w=95&h=80",
    "l=24000&w=95&h=80",
    "l=a&w=95&h=80",
  ])("is ignored when a side is missing or not whole (%j)", (query) => {
    expect(from(SOFA, query)).toBeNull();
  });

  it("is ignored on a product without a rule", () => {
    expect(from(null, "l=240&w=95&h=80")).toBeNull();
  });

  it("is written beside the choice", () => {
    expect(queryFor("variant_1", size)).toBe("?v=variant_1&l=240&w=95&h=80");
    expect(queryFor("variant_1", { ...size, heightCm: null })).toBe("?v=variant_1&l=240&w=95");
    expect(queryFor("a&b", null)).toBe("?v=a%26b");
  });
});

describe("where the sliders start", () => {
  const sides = (lengthCm: number | null, widthCm: number | null, heightCm: number | null) => ({
    lengthCm,
    widthCm,
    heightCm,
  });

  it("is the standard size, in whole cm within the limits", () => {
    expect(startFrom(SOFA, sides(220, 95, 80))).toEqual(sides(220, 95, 80));
    expect(startFrom(SOFA, sides(220.5, 94.4, 80))).toEqual(sides(221, 94, 80));
    expect(startFrom(SOFA, sides(400, 60, 80))).toEqual(sides(320, 75, 80));
    expect(startFrom(MATTRESS, sides(200, 160, 25))).toEqual(sides(200, 160, null));
  });

  it("is the smallest size for a side nobody has typed yet", () => {
    expect(startFrom(SOFA, sides(null, 95, null))).toEqual(sides(130, 95, 65));
  });
});

describe("askPrice", () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    fetchMock.mockReset();
  });
  const ask = () => askPrice({ productId: "prod_1", choiceId: "variant_1", size });

  it("asks the site for the size with the customer's choice, and keeps nothing", async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(Response.json({ status: "priced", amount: 74_000 })),
    );
    expect(await ask()).toEqual({ status: "priced", amount: 74_000 });
    const [path, init] = fetchMock.mock.calls[0] ?? [];
    expect(path).toBe(PRICE_PATH);
    expect(init).toMatchObject({ method: "POST", cache: "no-store" });
    expect(JSON.parse(init?.body as string)).toEqual({
      productId: "prod_1",
      choiceId: "variant_1",
      ...size,
    });
    await ask();
    expect(fetchMock).toHaveBeenCalledTimes(2); // asked again, not remembered
  });

  it.each([{ status: "outside_limits" }, { status: "no_rule" }, { status: "failed" }])(
    "passes the answer on: $status",
    async (answer) => {
      fetchMock.mockResolvedValue(Response.json(answer));
      expect(await ask()).toEqual(answer);
    },
  );

  it("has failed when the site cannot be reached or answers with a page of its own", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    expect(await ask()).toEqual({ status: "failed" });
    fetchMock.mockResolvedValueOnce(new Response("<h1>Bad gateway</h1>", { status: 502 }));
    expect(await ask()).toEqual({ status: "failed" });
  });

  it("has failed after 2.5 seconds without an answer", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(
      (_, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        }),
    );
    const settled = vi.fn();
    const asked = ask().then(settled);
    await vi.advanceTimersByTimeAsync(2_499);
    expect(settled).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await asked;
    expect(settled).toHaveBeenCalledWith({ status: "failed" });
  });
});
