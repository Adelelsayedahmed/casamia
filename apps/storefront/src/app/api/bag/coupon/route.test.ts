// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testBag } from "@/test/bag";
import { backendEnv } from "@/test/categories";
import { DELETE, POST } from "./route";

// T100, contracts/routes.md: POST /api/bag/coupon applies the shopper's one code, DELETE takes it
// off. Each answers the bag, or why the code was refused (with its minimum when that is why).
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
  fetchMock.mockReset();
});

const request = (method: string, body?: unknown, headers: Record<string, string> = {}) =>
  new NextRequest("https://shop.example/api/bag/coupon?locale=ar", {
    method,
    headers: { cookie: "casamia_bag=cart_01", ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const coupon = "http://localhost:9000/store/carts/cart_01/coupon";
const calls = () =>
  fetchMock.mock.calls.map(([input, init]) => [init?.method, input as string, init?.body]);

describe("POST /api/bag/coupon", () => {
  it("applies the code and answers the bag, its count in the cookie", async () => {
    const bag = testBag({ code: "SHOWROOM10", coupon: { code: "SHOWROOM10", discount: 6_800 } });
    fetchMock.mockImplementation(() => reply(200, bag));
    const response = await POST(request("POST", { code: "showroom10" }));
    expect(await response.json()).toEqual(bag);
    expect(calls()).toEqual([["POST", coupon, JSON.stringify({ code: "showroom10" })]]);
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get("x-medusa-locale")).toBe("ar-EG");
    expect(response.headers.getSetCookie()).toContainEqual(
      expect.stringContaining("casamia_bag_n=1"),
    );
  });

  // Review of PR #34, finding 5: the shop limits tries per bag and per address.
  it("passes on the shopper's address, as the proxy saw it, when there is one", async () => {
    fetchMock.mockImplementation(() => reply(200, testBag()));
    await POST(
      request("POST", { code: "showroom10" }, { "x-forwarded-for": "203.0.113.7, 10.0.0.2" }),
    );
    await POST(request("POST", { code: "showroom10" }));
    const sent = (call: number) => new Headers(fetchMock.mock.calls[call]?.[1]?.headers);
    expect(sent(0).get("x-forwarded-for")).toBe("203.0.113.7");
    expect(sent(1).has("x-forwarded-for")).toBe(false);
  });

  it("answers too_many_tries as the shop says it", async () => {
    fetchMock.mockImplementation(() =>
      reply(429, { code: "too_many_tries", message: "Too many tries" }),
    );
    const response = await POST(request("POST", { code: "NOPE" }));
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: "too_many_tries" });
  });

  it("answers why a code was refused, with its minimum, and leaves the cookies alone", async () => {
    fetchMock.mockImplementation(() =>
      reply(400, { code: "below_minimum", message: "Larger", min_order: 50_000 }),
    );
    const response = await POST(request("POST", { code: "MIN50K" }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "below_minimum", minOrder: 50_000 });
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it("refuses a request that is not a code, asking the shop nothing", async () => {
    for (const body of [{ code: 10 }, { code: "x".repeat(101) }, undefined]) {
      const response = await POST(request("POST", body));
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "invalid" });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("DELETE /api/bag/coupon", () => {
  it("takes the code off and answers the bag", async () => {
    fetchMock.mockImplementation(() => reply(200, testBag()));
    const response = await DELETE(request("DELETE"));
    expect(await response.json()).toEqual(testBag());
    expect(calls()).toEqual([["DELETE", coupon, undefined]]);
  });
});
