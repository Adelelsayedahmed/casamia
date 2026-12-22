// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testBag } from "@/test/bag";
import { backendEnv } from "@/test/categories";
import { EMPTY_DETAILS } from "@/lib/checkout/details";
import { POST } from "./route";

// T046, contracts/routes.md: POST /api/checkout/details saves the contact and address on the bag,
// the backend sets the fee, and the bag comes back with it.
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

const save = (body: unknown, cookie = "casamia_bag=cart_01") =>
  POST(
    new NextRequest("https://shop.example/api/checkout/details?locale=ar", {
      method: "POST",
      headers: { cookie },
      body: JSON.stringify(body),
    }),
  );
const details = { ...EMPTY_DETAILS, governorate: "eg-alx" };

describe("POST /api/checkout/details", () => {
  it("saves the details, and answers the bag with its fee and both cookies renewed", async () => {
    const bag = testBag({
      delivery: { governorate: "eg-alx", fee: 1_500, waivedBy: null },
      total: 69_500,
      vat: 8_535,
    });
    fetchMock.mockImplementationOnce(() => reply(200, { cart: { id: "cart_01" } }));
    fetchMock.mockImplementationOnce(() => reply(200, bag));
    const response = await save(details);
    expect(await response.json()).toEqual(bag);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.getSetCookie()).toContainEqual(
      expect.stringContaining("casamia_bag_n=1"),
    );
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "http://localhost:9000/store/carts/cart_01",
      "http://localhost:9000/store/carts/cart_01/check",
    ]);
    expect(new Headers(fetchMock.mock.calls[1]?.[1]?.headers).get("x-medusa-locale")).toBe("ar-EG");
  });

  it("makes no bag when there is none: there is nothing to check out", async () => {
    const response = await save(details, "");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "no_bag" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses details that are not text, without asking the backend", async () => {
    const response = await save({ ...details, name: 7 });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid" });
    expect((await save({ ...details, landmark: "x".repeat(301) })).status).toBe(400);
    const broken = await POST(
      new NextRequest("https://shop.example/api/checkout/details", {
        method: "POST",
        headers: { cookie: "casamia_bag=cart_01" },
        body: "{not json",
      }),
    );
    expect(broken.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("says to try again when the backend is down", async () => {
    fetchMock.mockImplementation(() => Promise.reject(new Error("down")));
    const response = await save(details);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "try_again" });
  });
});
