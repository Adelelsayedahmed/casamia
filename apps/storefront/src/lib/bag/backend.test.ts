// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testBag } from "@/test/bag";
import { backendEnv } from "@/test/categories";
import { addToBag, applyCode, changeLine, checkBag, createCart, removeCode } from "./backend";

// T014, research R2, contracts/store-api.md: the storefront's server asks the backend about a bag
// with the shop's key, waits 2.5 s at most, passes the backend's refusal codes on, and says "try
// again" when the backend cannot answer.
const fetchMock = vi.fn<typeof fetch>();
const reply = (status: number, body: unknown) => Promise.resolve(Response.json(body, { status }));
beforeEach(() => {
  vi.stubEnv("SITE_URL", "https://shop.example");
  for (const [name, value] of Object.entries(backendEnv)) vi.stubEnv(name, value);
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
  fetchMock.mockReset();
});

/** The calls made: method, address, body, key and language. */
const calls = () =>
  fetchMock.mock.calls.map(([input, init]) => {
    const headers = new Headers(init?.headers);
    return {
      method: init?.method,
      url: input as string,
      body: init?.body === undefined ? undefined : (JSON.parse(init.body as string) as unknown),
      key: headers.get("x-publishable-api-key"),
      locale: headers.get("x-medusa-locale"),
    };
  });

describe("checkBag", () => {
  it("asks the backend's check with the shop's key, in the page's language", async () => {
    fetchMock.mockImplementation(() => reply(200, testBag()));
    expect(await checkBag("cart_01", "ar")).toEqual({ bag: testBag() });
    expect(calls()).toEqual([
      {
        method: "POST",
        url: "http://localhost:9000/store/carts/cart_01/check",
        body: {},
        key: "pk_test",
        locale: "ar-EG",
      },
    ]);
  });

  it("keeps a cookie's id to its place in the address", async () => {
    fetchMock.mockImplementation(() => reply(404, { code: "no_bag", message: "gone" }));
    await checkBag("../../admin/users", "en");
    expect(calls()[0]?.url).toBe("http://localhost:9000/store/carts/..%2F..%2Fadmin%2Fusers/check");
  });

  it("passes the backend's refusal code on", async () => {
    fetchMock.mockImplementation(() =>
      reply(404, { code: "no_bag", message: "This bag was not found" }),
    );
    expect(await checkBag("cart_gone", "en")).toEqual({ refused: "no_bag", status: 404 });
  });

  it("calls a refusal without a code of its own not_found (404) or not_allowed", async () => {
    fetchMock.mockImplementationOnce(() =>
      reply(404, { type: "not_found", message: "Cannot POST" }),
    );
    expect(await checkBag("cart_01", "en")).toEqual({ refused: "not_found", status: 404 });
    fetchMock.mockImplementationOnce(() => reply(401, { type: "unauthorized", message: "No key" }));
    expect(await checkBag("cart_01", "en")).toEqual({ refused: "not_allowed", status: 401 });
  });

  it("says try again when the backend is down, slow, failing or answers something else", async () => {
    const answers: (() => Promise<Response>)[] = [
      () => Promise.reject(new TypeError("fetch failed")),
      () => reply(500, { type: "unknown_error" }),
      () => reply(200, { not: "a bag" }),
      () => Promise.resolve(new Response("<html>", { status: 502 })),
    ];
    for (const answer of answers) {
      fetchMock.mockImplementationOnce(answer);
      expect(await checkBag("cart_01", "en")).toEqual({ refused: "try_again", status: 503 });
    }
  });

  it("gives up after 2.5 s", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("aborted", "AbortError"));
          });
        }),
    );
    const asked = checkBag("cart_01", "en");
    await vi.advanceTimersByTimeAsync(2_500);
    expect(await asked).toEqual({ refused: "try_again", status: 503 });
  });
});

describe("createCart", () => {
  it("makes a bag in the store's region and gives its id", async () => {
    fetchMock.mockImplementation(() => reply(200, { cart: { id: "cart_new", items: [] } }));
    expect(await createCart()).toBe("cart_new");
    expect(calls()).toEqual([
      expect.objectContaining({
        method: "POST",
        url: "http://localhost:9000/store/carts",
        body: {},
      }),
    ]);
  });

  it("gives null when the backend cannot make one", async () => {
    fetchMock.mockImplementation(() => reply(500, {}));
    expect(await createCart()).toBeNull();
  });
});

describe("addToBag", () => {
  it("sends the piece to bag-lines and answers the bag", async () => {
    fetchMock.mockImplementation(() => reply(200, testBag()));
    const line = { variant_id: "variant_220", quantity: 2 };
    expect(await addToBag("cart_01", line, "en")).toEqual({ bag: testBag() });
    expect(calls()[0]).toMatchObject({
      url: "http://localhost:9000/store/carts/cart_01/bag-lines",
      body: line,
      locale: "en-US",
    });
  });

  it("passes on why a piece cannot be added", async () => {
    fetchMock.mockImplementation(() => reply(400, { code: "sold_out", message: "Sold out" }));
    expect(await addToBag("cart_01", { variant_id: "v" }, "en")).toEqual({
      refused: "sold_out",
      status: 400,
    });
  });
});

describe("applyCode", () => {
  it("sends the code to the bag's coupon and answers the bag", async () => {
    fetchMock.mockImplementation(() => reply(200, testBag({ code: "SHOWROOM10" })));
    expect(await applyCode("cart_01", "showroom10", "ar")).toEqual({
      bag: testBag({ code: "SHOWROOM10" }),
    });
    expect(calls()[0]).toMatchObject({
      method: "POST",
      url: "http://localhost:9000/store/carts/cart_01/coupon",
      body: { code: "showroom10" },
      locale: "ar-EG",
    });
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).has("x-forwarded-for")).toBe(false);
  });

  it("sends the shopper's address on, for the limit of tries", async () => {
    fetchMock.mockImplementation(() => reply(200, testBag()));
    await applyCode("cart_01", "showroom10", "en", "203.0.113.7");
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get("x-forwarded-for")).toBe(
      "203.0.113.7",
    );
  });

  it("passes on why a code was refused, with its minimum when that is why", async () => {
    fetchMock.mockImplementation(() =>
      reply(400, { code: "below_minimum", message: "Larger", min_order: 50_000 }),
    );
    expect(await applyCode("cart_01", "MIN50K", "en")).toEqual({
      refused: "below_minimum",
      status: 400,
      minOrder: 50_000,
    });
    fetchMock.mockImplementation(() => reply(400, { code: "ended", message: "Ended" }));
    expect(await applyCode("cart_01", "OLD", "en")).toStrictEqual({
      refused: "ended",
      status: 400,
    });
  });
});

describe("removeCode", () => {
  it("takes the code off the bag", async () => {
    fetchMock.mockImplementation(() => reply(200, testBag()));
    expect(await removeCode("cart_01", "en")).toEqual({ bag: testBag() });
    expect(calls()[0]).toMatchObject({
      method: "DELETE",
      url: "http://localhost:9000/store/carts/cart_01/coupon",
      body: undefined,
    });
  });
});

describe("changeLine", () => {
  it("sends a new quantity, then answers the bag checked", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, { cart: { id: "cart_01" } }));
    fetchMock.mockImplementationOnce(() => reply(200, testBag()));
    expect(await changeLine("cart_01", "cali_sofa", 3, "en")).toEqual({ bag: testBag() });
    expect(calls().map(({ method, url, body }) => [method, url, body])).toEqual([
      ["POST", "http://localhost:9000/store/carts/cart_01/line-items/cali_sofa", { quantity: 3 }],
      ["POST", "http://localhost:9000/store/carts/cart_01/check", {}],
    ]);
  });

  it("removes the line at 0", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, { deleted: true }));
    fetchMock.mockImplementationOnce(() => reply(200, testBag({ lines: [] })));
    expect(await changeLine("cart_01", "cali_sofa", 0, "en")).toEqual({
      bag: testBag({ lines: [] }),
    });
    expect(calls()[0]).toMatchObject({
      method: "DELETE",
      url: "http://localhost:9000/store/carts/cart_01/line-items/cali_sofa",
      body: undefined,
    });
  });

  it("answers the bag as it is when another tab removed the line (edge cases)", async () => {
    fetchMock.mockImplementationOnce(() => reply(404, { type: "not_found", message: "gone" }));
    fetchMock.mockImplementationOnce(() => reply(200, testBag({ lines: [] })));
    expect(await changeLine("cart_01", "cali_gone", 2, "en")).toEqual({
      bag: testBag({ lines: [] }),
    });
  });

  it("passes on a quantity refused, and calls Medusa's other refusals not_allowed", async () => {
    fetchMock.mockImplementationOnce(() => reply(400, { code: "quantity", message: "1 to 99" }));
    expect(await changeLine("cart_01", "cali_sofa", 100, "en")).toEqual({
      refused: "quantity",
      status: 400,
    });
    // Medusa refuses more pieces than a one-off's stock in its own words.
    fetchMock.mockImplementationOnce(() => reply(400, { type: "not_allowed", message: "stock" }));
    expect(await changeLine("cart_01", "cali_sofa", 2, "en")).toEqual({
      refused: "not_allowed",
      status: 400,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("says try again, and checks nothing, when the backend is down", async () => {
    fetchMock.mockImplementation(() => Promise.reject(new TypeError("fetch failed")));
    expect(await changeLine("cart_01", "cali_sofa", 2, "en")).toEqual({
      refused: "try_again",
      status: 503,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
