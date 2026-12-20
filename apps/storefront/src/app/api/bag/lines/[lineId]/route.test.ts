// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testBag } from "@/test/bag";
import { backendEnv } from "@/test/categories";
import { DELETE, PATCH } from "./route";

// T015, contracts/routes.md: PATCH /api/bag/lines/{lineId} sets a line's quantity, 0 removing it;
// DELETE removes it. Each answers the bag checked, with its count in the cookie.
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

const params = { params: Promise.resolve({ lineId: "cali_sofa" }) };
const request = (method: string, body?: unknown) =>
  new NextRequest("https://shop.example/api/bag/lines/cali_sofa", {
    method,
    headers: { cookie: "casamia_bag=cart_01" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const calls = () =>
  fetchMock.mock.calls.map(([input, init]) => [init?.method, input as string, init?.body]);
const line = "http://localhost:9000/store/carts/cart_01/line-items/cali_sofa";
const check = "http://localhost:9000/store/carts/cart_01/check";

describe("PATCH /api/bag/lines/{lineId}", () => {
  it("sets the quantity, checks the bag and renews the count", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, { cart: { id: "cart_01" } }));
    fetchMock.mockImplementationOnce(() => reply(200, testBag()));
    const response = await PATCH(request("PATCH", { quantity: 3 }), params);
    expect(await response.json()).toEqual(testBag());
    expect(calls()).toEqual([
      ["POST", line, JSON.stringify({ quantity: 3 })],
      ["POST", check, "{}"],
    ]);
    expect(response.headers.getSetCookie()).toContainEqual(
      expect.stringContaining("casamia_bag_n=1"),
    );
  });

  it("removes the line at 0", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, { deleted: true }));
    fetchMock.mockImplementationOnce(() => reply(200, testBag({ lines: [] })));
    const response = await PATCH(request("PATCH", { quantity: 0 }), params);
    expect(calls()[0]?.slice(0, 2)).toEqual(["DELETE", line]);
    expect(response.headers.getSetCookie()).toContainEqual(
      expect.stringContaining("casamia_bag_n=0"),
    );
  });

  it("passes on a quantity the backend refuses (100)", async () => {
    fetchMock.mockImplementation(() => reply(400, { code: "quantity", message: "0 to 99" }));
    const response = await PATCH(request("PATCH", { quantity: 100 }), params);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "quantity" });
  });

  it("refuses a quantity that is not a number without asking the backend", async () => {
    const response = await PATCH(request("PATCH", { quantity: "2" }), params);
    expect(await response.json()).toEqual({ error: "quantity" });
    const garbled = new NextRequest("https://shop.example/api/bag/lines/cali_sofa", {
      method: "PATCH",
      body: "quantity=2",
    });
    expect(await (await PATCH(garbled, params)).json()).toEqual({ error: "quantity" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("answers the bag as it is for a line another tab removed (edge cases)", async () => {
    fetchMock.mockImplementationOnce(() => reply(404, { type: "not_found", message: "gone" }));
    fetchMock.mockImplementationOnce(() => reply(200, testBag({ lines: [] })));
    const response = await PATCH(request("PATCH", { quantity: 2 }), params);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(testBag({ lines: [] }));
  });
});

describe("DELETE /api/bag/lines/{lineId}", () => {
  it("removes the line and answers the bag", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, { deleted: true }));
    fetchMock.mockImplementationOnce(() => reply(200, testBag({ lines: [] })));
    const response = await DELETE(request("DELETE"), params);
    expect(await response.json()).toEqual(testBag({ lines: [] }));
    expect(calls().map(([method, url]) => [method, url])).toEqual([
      ["DELETE", line],
      ["POST", check],
    ]);
  });

  it("answers the bag as it is when the line was already gone", async () => {
    fetchMock.mockImplementationOnce(() => reply(404, { type: "not_found", message: "gone" }));
    fetchMock.mockImplementationOnce(() => reply(200, testBag({ lines: [] })));
    expect((await DELETE(request("DELETE"), params)).status).toBe(200);
  });
});
