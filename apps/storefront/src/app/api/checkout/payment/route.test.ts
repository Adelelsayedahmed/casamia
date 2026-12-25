// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backendEnv } from "@/test/categories";
import { GET } from "./route";

// T022 (feature 004, contracts/routes.md): GET /api/checkout/payment, the return page's question.
// Placed, it answers the order page's address and both bag cookies go; otherwise the state, with
// the cookies left alone. Never cached.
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

const ask = (cookie = "casamia_bag=cart_01", query = "?locale=ar") =>
  GET(
    new NextRequest(`https://shop.example/api/checkout/payment${query}`, {
      headers: cookie === "" ? {} : { cookie },
    }),
  );

describe("GET /api/checkout/payment", () => {
  it("answers the order page's address once placed, and clears both cookies", async () => {
    fetchMock.mockImplementation(() =>
      reply(200, { state: "placed", orderId: "order_01", number: 1043, pageKey: "Zm9v" }),
    );
    const response = await ask();
    expect(await response.json()).toEqual({
      state: "placed",
      address: "/ar/orders/order_01/Zm9v?placed=1",
    });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect((fetchMock.mock.calls[0] as [string])[0]).toBe(
      "http://localhost:9000/store/carts/cart_01/payment",
    );
    const cookies = response.headers.getSetCookie();
    expect(cookies).toContainEqual(expect.stringMatching(/^casamia_bag=;/));
    expect(cookies).toContainEqual(expect.stringMatching(/^casamia_bag_n=;/));
  });

  it("answers pending, failed or none, and keeps the cookies", async () => {
    for (const state of [
      { state: "pending", until: "2026-12-24T12:32:00.000Z" },
      { state: "failed" },
      { state: "none" },
    ]) {
      fetchMock.mockImplementationOnce(() => reply(200, state));
      const response = await ask();
      expect(await response.json()).toEqual({ state: state.state });
      expect(response.headers.getSetCookie()).toEqual([]);
    }
  });

  it("ignores what Paymob put in the address", async () => {
    fetchMock.mockImplementation(() => reply(200, { state: "pending", until: "x" }));
    const response = await ask(
      "casamia_bag=cart_01",
      "?locale=en&success=true&id=192837&amount_cents=6950000&hmac=abc",
    );
    expect(await response.json()).toEqual({ state: "pending" });
    expect((fetchMock.mock.calls[0] as [string])[0]).toBe(
      "http://localhost:9000/store/carts/cart_01/payment",
    );
  });

  it("passes a refusal on, and says no_bag without a bag", async () => {
    fetchMock.mockImplementationOnce(() => reply(429, { code: "too_many", message: "m" }));
    let response = await ask();
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: "too_many" });
    response = await ask("");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "no_bag" });
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
