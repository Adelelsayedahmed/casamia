// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testBag } from "@/test/bag";
import { backendEnv } from "@/test/categories";
import { POST } from "./route";

// T022 (feature 004, contracts/routes.md): POST /api/checkout/payment/release, "Pay on delivery
// instead". The bag comes back free to change; or, when Paymob says it was paid after all, the order
// page's address, and both bag cookies go.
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

const release = (cookie = "casamia_bag=cart_01") =>
  POST(
    new NextRequest("https://shop.example/api/checkout/payment/release?locale=ar", {
      method: "POST",
      headers: cookie === "" ? {} : { cookie },
    }),
  );

describe("POST /api/checkout/payment/release", () => {
  it("lets go of the payment and answers the bag", async () => {
    const bag = testBag();
    fetchMock.mockImplementation(() => reply(200, bag));
    const response = await release();
    expect(await response.json()).toEqual(bag);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://localhost:9000/store/carts/cart_01/payment/release");
    expect(init.method).toBe("POST");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("answers the order page when Paymob says it was paid after all", async () => {
    fetchMock.mockImplementation(() =>
      reply(200, { state: "placed", orderId: "order_01", number: 1043, pageKey: "Zm9v" }),
    );
    const response = await release();
    expect(await response.json()).toEqual({
      state: "placed",
      address: "/ar/orders/order_01/Zm9v?placed=1",
    });
    expect(response.headers.getSetCookie()).toContainEqual(expect.stringMatching(/^casamia_bag=;/));
  });

  it("passes a refusal on, and says no_bag without a bag", async () => {
    fetchMock.mockImplementationOnce(() => Promise.reject(new Error("down")));
    let response = await release();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "try_again" });
    response = await release("");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "no_bag" });
  });
});
