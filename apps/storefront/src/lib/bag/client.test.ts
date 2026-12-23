import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testBag } from "@/test/bag";
import { addLine, applyCode, changeQuantity, problemOf, readBag, removeCode } from "./client";

// T016, contracts/routes.md: the page's calls to the bag's routes. Only the choice, a custom size's
// measurements and a quantity are sent, never a price (SC-003); each answer is the whole bag.
const fetchMock = vi.fn<typeof fetch>();
const changed = vi.fn();
beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  window.addEventListener("casamia:bag", changed);
});
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  changed.mockReset();
  window.removeEventListener("casamia:bag", changed);
});
const answers = (status: number, body: unknown) => {
  fetchMock.mockResolvedValue(Response.json(body, { status }));
};
const sent = () =>
  fetchMock.mock.calls.map(([url, init]) => ({
    url,
    method: init?.method,
    type: (init?.headers as Record<string, string> | undefined)?.["content-type"],
    body: init?.body === undefined ? undefined : (JSON.parse(init.body as string) as unknown),
  }));

describe("addLine", () => {
  it("sends the choice alone, and tells Bag (n) of the new bag", async () => {
    answers(200, testBag());
    expect(await addLine("ar", "variant_sofa_220", null)).toEqual({ bag: testBag() });
    expect(sent()).toEqual([
      {
        url: "/api/bag/lines?locale=ar",
        method: "POST",
        type: "application/json",
        body: { variantId: "variant_sofa_220" },
      },
    ]);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it("sends a custom size's measurements", async () => {
    answers(200, testBag());
    const size = { lengthCm: 242, widthCm: 100, heightCm: 85 };
    await addLine("en", "variant_sofa_220", size);
    expect(sent()[0]?.body).toEqual({ variantId: "variant_sofa_220", customSize: size });
  });

  it("answers what went wrong, and leaves Bag (n) alone", async () => {
    answers(400, { error: "sold_out" });
    expect(await addLine("en", "variant_one_off", null)).toEqual({ error: "sold_out" });
    expect(changed).not.toHaveBeenCalled();
  });

  it("asks to try again when the shop cannot be reached", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    expect(await addLine("en", "variant_sofa_220", null)).toEqual({ error: "try_again" });
  });

  it("asks to try again when the answer is not the shop's", async () => {
    fetchMock.mockResolvedValue(new Response("<html>Bad gateway</html>", { status: 502 }));
    expect(await addLine("en", "variant_sofa_220", null)).toEqual({ error: "try_again" });
    expect(changed).not.toHaveBeenCalled();
  });
});

describe("changeQuantity", () => {
  it("changes a line's quantity", async () => {
    answers(200, testBag());
    expect(await changeQuantity("en", "cali/1", 3)).toEqual({ bag: testBag() });
    expect(sent()).toEqual([
      {
        url: "/api/bag/lines/cali%2F1?locale=en",
        method: "PATCH",
        type: "application/json",
        body: { quantity: 3 },
      },
    ]);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it("removes a line at 0", async () => {
    answers(200, testBag({ lines: [] }));
    await changeQuantity("ar", "cali_1", 0);
    expect(sent()).toEqual([
      {
        url: "/api/bag/lines/cali_1?locale=ar",
        method: "DELETE",
        type: undefined,
        body: undefined,
      },
    ]);
  });
});

describe("readBag", () => {
  it("reads the bag as the shop has it now, and tells Bag (n)", async () => {
    answers(200, testBag());
    expect(await readBag("ar")).toEqual({ bag: testBag() });
    expect(sent()).toEqual([
      { url: "/api/bag?locale=ar", method: "GET", type: undefined, body: undefined },
    ]);
    expect(changed).toHaveBeenCalledTimes(1);
  });
});

describe("applyCode", () => {
  it("sends the code as typed, and tells Bag (n)", async () => {
    answers(200, testBag({ code: "SHOWROOM10" }));
    expect(await applyCode("en", "showroom10")).toEqual({ bag: testBag({ code: "SHOWROOM10" }) });
    expect(sent()).toEqual([
      {
        url: "/api/bag/coupon?locale=en",
        method: "POST",
        type: "application/json",
        body: { code: "showroom10" },
      },
    ]);
    expect(changed).toHaveBeenCalledOnce();
  });

  it("answers why it was refused, with the minimum when that is why", async () => {
    answers(400, { error: "below_minimum", minOrder: 50_000 });
    expect(await applyCode("en", "MIN50K")).toEqual({ error: "below_minimum", minOrder: 50_000 });
    answers(400, { error: "ended" });
    expect(await applyCode("en", "OLD")).toStrictEqual({ error: "ended" });
    expect(changed).not.toHaveBeenCalled();
  });
});

describe("removeCode", () => {
  it("takes the code off", async () => {
    answers(200, testBag());
    expect(await removeCode("ar")).toEqual({ bag: testBag() });
    expect(sent()).toEqual([
      { url: "/api/bag/coupon?locale=ar", method: "DELETE", type: undefined, body: undefined },
    ]);
  });
});

describe("problemOf", () => {
  it.each([
    ["quantity", "quantity"],
    ["sold_out", "soldOut"],
    ["try_again", "tryAgain"],
    ["not_found", "notAdded"],
    ["outside_limits", "notAdded"],
    ["not_allowed", "notAdded"],
  ])("words %s as %s", (code, words) => {
    expect(problemOf(code)).toBe(words);
  });
});
