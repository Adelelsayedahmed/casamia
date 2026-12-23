// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testBag } from "@/test/bag";
import { backendEnv } from "@/test/categories";
import { GET } from "./route";

// T015, contracts/routes.md: GET /api/bag finds the shopper's bag by its cookie, or makes one, runs
// the bag check, and answers the bag with both cookies renewed. Signed in, a bag it has to find or
// make is the account's (research R11).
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

const asked = (cookie?: string, query = "") =>
  GET(
    new NextRequest(`https://shop.example/api/bag${query}`, {
      headers: cookie === undefined ? {} : { cookie },
    }),
  );
const urls = () =>
  fetchMock.mock.calls.map(([input, init]) => `${init?.method ?? "GET"} ${input as string}`);
const cookieNames = (response: Response) =>
  response.headers.getSetCookie().map((cookie) => cookie.split("=")[0]);

describe("GET /api/bag", () => {
  it("checks the bag of the cookie and renews both cookies", async () => {
    fetchMock.mockImplementation(() => reply(200, testBag()));
    const response = await asked("casamia_bag=cart_01");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual(testBag());
    expect(urls()).toEqual(["POST http://localhost:9000/store/carts/cart_01/check"]);
    expect(response.headers.getSetCookie()).toEqual([
      expect.stringContaining("casamia_bag=cart_01"),
      expect.stringContaining("casamia_bag_n=1"),
    ]);
  });

  it("makes a bag when there is no cookie", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, { cart: { id: "cart_new" } }));
    fetchMock.mockImplementationOnce(() => reply(200, testBag({ id: "cart_new", lines: [] })));
    const response = await asked();
    expect(urls()).toEqual([
      "POST http://localhost:9000/store/carts",
      "POST http://localhost:9000/store/carts/cart_new/check",
    ]);
    expect(response.headers.getSetCookie()).toEqual([
      expect.stringContaining("casamia_bag=cart_new"),
      expect.stringContaining("casamia_bag_n=0"),
    ]);
  });

  it("starts a new bag when the cookie's bag is gone or was ordered", async () => {
    fetchMock.mockImplementationOnce(() => reply(404, { code: "no_bag", message: "gone" }));
    fetchMock.mockImplementationOnce(() => reply(200, { cart: { id: "cart_new" } }));
    fetchMock.mockImplementationOnce(() => reply(200, testBag({ id: "cart_new", lines: [] })));
    const response = await asked("casamia_bag=cart_ordered");
    expect(((await response.json()) as { id: string }).id).toBe("cart_new");
    expect(urls()).toEqual([
      "POST http://localhost:9000/store/carts/cart_ordered/check",
      "POST http://localhost:9000/store/carts",
      "POST http://localhost:9000/store/carts/cart_new/check",
    ]);
  });

  it("signed in without a bag here, goes to the account's open bag (made on another device)", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, { cartId: "cart_acc" }));
    fetchMock.mockImplementationOnce(() => reply(200, testBag({ id: "cart_acc" })));
    const response = await asked("casamia_session=t0ken");
    expect(urls()).toEqual([
      "GET http://localhost:9000/store/customers/me/bag",
      "POST http://localhost:9000/store/carts/cart_acc/check",
    ]);
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get("authorization")).toBe(
      "Bearer t0ken",
    );
    expect(response.headers.getSetCookie()[0]).toContain("casamia_bag=cart_acc");
  });

  it("signed in, makes the account's bag when it has none, or when its bag is the one gone", async () => {
    for (const [own, cookie] of [
      [null, "casamia_session=t0ken"],
      ["cart_ordered", "casamia_session=t0ken; casamia_bag=cart_ordered"],
    ] as const) {
      fetchMock.mockReset();
      if (cookie.includes("casamia_bag=")) {
        fetchMock.mockImplementationOnce(() => reply(404, { code: "no_bag", message: "gone" }));
      }
      fetchMock.mockImplementationOnce(() => reply(200, { cartId: own }));
      fetchMock.mockImplementationOnce(() => reply(200, { cart: { id: "cart_new" } }));
      fetchMock.mockImplementationOnce(() => reply(200, testBag({ id: "cart_new", lines: [] })));
      const response = await asked(cookie);
      expect(urls().slice(-2)).toEqual([
        "POST http://localhost:9000/store/carts",
        "POST http://localhost:9000/store/carts/cart_new/check",
      ]);
      const made = fetchMock.mock.calls.at(-2)?.[1]?.headers;
      expect(new Headers(made).get("authorization")).toBe("Bearer t0ken");
      expect(response.headers.getSetCookie()[0]).toContain("casamia_bag=cart_new");
    }
  });

  it("asks in the page's language", async () => {
    fetchMock.mockImplementation(() => reply(200, testBag()));
    await asked("casamia_bag=cart_01", "?locale=ar");
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get("x-medusa-locale")).toBe("ar-EG");
  });

  it("says try again, and leaves the cookies alone, when the backend is down", async () => {
    fetchMock.mockImplementation(() => Promise.reject(new TypeError("fetch failed")));
    for (const cookie of ["casamia_bag=cart_01", undefined]) {
      const response = await asked(cookie);
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({ error: "try_again" });
      expect(cookieNames(response)).toEqual([]);
    }
  });
});
