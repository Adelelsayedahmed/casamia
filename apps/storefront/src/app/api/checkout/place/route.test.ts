// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addressInput } from "@/test/account";
import { openBag, testBag } from "@/test/bag";
import { backendEnv } from "@/test/categories";
import { POST } from "./route";

// T046, contracts/routes.md: POST /api/checkout/place sends the total seen and the page's language
// only. Placed, it answers the order page's address and both bag cookies go; refused, they stay.
// Signed in, "Save this address for next time" saves the address to the account once placed.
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

const place = (
  body: unknown,
  headers: Record<string, string> = { cookie: "casamia_bag=cart_01" },
) =>
  POST(
    new NextRequest("https://shop.example/api/checkout/place?locale=ar", {
      method: "POST",
      headers,
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

describe("POST /api/checkout/place", () => {
  const saveAddress = addressInput({ isDefault: false });
  const placed = () => reply(200, { orderId: "order_01", number: 1042, pageKey: "k" });

  it("signed in, saves the address kept for next time once the order is placed", async () => {
    fetchMock.mockImplementationOnce(placed).mockImplementationOnce(() => reply(200, {}));
    const response = await place(
      { expectedTotal: 69_500, saveAddress },
      { cookie: "casamia_bag=cart_01; casamia_session=t0ken" },
    );
    expect(await response.json()).toEqual({ address: "/ar/orders/order_01/k?placed=1" });
    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toBe("http://localhost:9000/store/customers/me/addresses");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer t0ken");
    expect(JSON.parse(init.body as string)).toMatchObject({
      first_name: "Mona Hassan",
      province: "eg-alx",
      is_default_shipping: false,
    });
    expect(
      JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string),
    ).toEqual({ expected_total: 69_500, locale: "ar" });
  });

  it("leaves the order placed when the address can't be saved, and saves nothing signed out", async () => {
    fetchMock.mockImplementationOnce(placed).mockImplementationOnce(() => reply(500, {}));
    let response = await place(
      { expectedTotal: 69_500, saveAddress },
      { cookie: "casamia_bag=cart_01; casamia_session=t0ken" },
    );
    expect(response.status).toBe(200);
    expect(console.error).toHaveBeenCalledWith("The address was not saved: try_again");
    fetchMock.mockReset();
    fetchMock.mockImplementationOnce(placed);
    response = await place({ expectedTotal: 69_500, saveAddress });
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("refuses an address it can't read, and places nothing", async () => {
    const response = await place({ expectedTotal: 69_500, saveAddress: { name: "Mona" } });
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the total and the language only, answers the order page and clears both cookies", async () => {
    fetchMock.mockImplementation(() =>
      reply(200, { orderId: "order_01", number: 1042, pageKey: "Zm9v_YmFy" }),
    );
    const response = await place(
      { expectedTotal: 69_500, unitPrice: 1, locale: "en" },
      { cookie: "casamia_bag=cart_01", "x-forwarded-for": "203.0.113.7, 10.0.0.2" },
    );
    expect(await response.json()).toEqual({ address: "/ar/orders/order_01/Zm9v_YmFy?placed=1" });
    expect(response.headers.get("cache-control")).toBe("no-store");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://localhost:9000/store/carts/cart_01/place");
    expect(JSON.parse(init.body as string)).toEqual({ expected_total: 69_500, locale: "ar" });
    expect(new Headers(init.headers).get("x-forwarded-for")).toBe("203.0.113.7");
    const cookies = response.headers.getSetCookie();
    expect(cookies).toContainEqual(
      expect.stringMatching(/^casamia_bag=;.*Expires=Thu, 01 Jan 1970/),
    );
    expect(cookies).toContainEqual(
      expect.stringMatching(/^casamia_bag_n=;.*Expires=Thu, 01 Jan 1970/),
    );
  });

  // T022 (feature 004): "Place order and pay" sends `payment: "online"` and answers Paymob's page;
  // the bag and its cookies stay until Paymob confirms. The address kept for next time is saved
  // then, as the order's address is settled.
  it("for online, sends the payment, answers Paymob's page and keeps the cookies", async () => {
    const paymobUrl = "https://accept.paymob.com/unifiedcheckout/?publicKey=pk&clientSecret=cs";
    fetchMock
      .mockImplementationOnce(() => reply(201, { paymobUrl, until: "2026-12-24T12:32:00.000Z" }))
      .mockImplementationOnce(() => reply(200, {}));
    const response = await place(
      { expectedTotal: 69_500, payment: "online", saveAddress },
      { cookie: "casamia_bag=cart_01; casamia_session=t0ken" },
    );
    expect(await response.json()).toEqual({ paymobUrl });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(
      JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string),
    ).toEqual({ expected_total: 69_500, locale: "ar", payment: "online" });
    expect((fetchMock.mock.calls[1] as [string])[0]).toBe(
      "http://localhost:9000/store/customers/me/addresses",
    );
  });

  it("passes online_unavailable and an open payment on, with the bag", async () => {
    fetchMock.mockImplementationOnce(() =>
      reply(503, { code: "online_unavailable", message: "m" }),
    );
    let response = await place({ expectedTotal: 69_500, payment: "online" });
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "online_unavailable" });
    const bag = openBag();
    fetchMock.mockImplementationOnce(() => reply(409, { code: "payment_open", message: "m", bag }));
    response = await place({ expectedTotal: 69_500 });
    expect(await response.json()).toEqual({ error: "payment_open", bag });
  });

  it("refuses a payment way it doesn't know", async () => {
    const response = await place({ expectedTotal: 69_500, payment: "cheque" });
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("passes a changed bag on with 409, and keeps the cookies", async () => {
    const bag = testBag({ total: 70_500 });
    fetchMock.mockImplementation(() => reply(409, { code: "changed", message: "m", bag }));
    const response = await place({ expectedTotal: 69_500 });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "changed", bag });
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).has("x-forwarded-for")).toBe(false);
  });

  it("passes the fields to fix on", async () => {
    fetchMock.mockImplementation(() =>
      reply(400, { code: "details", message: "m", fields: ["mobile", "building"] }),
    );
    const response = await place({ expectedTotal: 69_500 });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "details", fields: ["mobile", "building"] });
  });

  it("says it could not be placed when the backend is down, and keeps the cookies", async () => {
    fetchMock.mockImplementation(() => Promise.reject(new Error("down")));
    const response = await place({ expectedTotal: 69_500 });
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "try_again" });
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it("refuses a total that is not whole pounds, and a shopper without a bag", async () => {
    for (const body of [{}, { expectedTotal: 1.5 }, { expectedTotal: -1 }, "{not json"]) {
      const response = await place(body);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "invalid" });
    }
    const response = await place({ expectedTotal: 69_500 }, {});
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "no_bag" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
