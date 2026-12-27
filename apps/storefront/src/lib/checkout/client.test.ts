import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testBag } from "@/test/bag";
import {
  askReturn,
  askToCancel,
  paymentState,
  placeOrder,
  quoteReturn,
  releasePayment,
  saveDetails,
} from "./client";
import { EMPTY_DETAILS } from "./details";

// T046, contracts/routes.md: checkout's routes as the page calls them.
const fetchMock = vi.fn<typeof fetch>();
const reply = (status: number, body: unknown) => Promise.resolve(Response.json(body, { status }));
const changed = vi.fn();
beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  window.addEventListener("casamia:bag", changed);
});
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  window.removeEventListener("casamia:bag", changed);
  changed.mockReset();
});

describe("checkout's calls", () => {
  it("saves the details and answers the bag", async () => {
    fetchMock.mockImplementation(() => reply(200, testBag()));
    expect(await saveDetails("ar", EMPTY_DETAILS)).toEqual({ bag: testBag() });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/checkout/details?locale=ar");
    expect(JSON.parse(init.body as string)).toEqual(EMPTY_DETAILS);
    fetchMock.mockImplementation(() => reply(404, { error: "no_bag" }));
    expect(await saveDetails("en", EMPTY_DETAILS)).toEqual({ error: "no_bag" });
  });

  it("places the order with the total seen, and tells Bag (n) once it is placed", async () => {
    fetchMock.mockImplementation(() => reply(409, { error: "changed", bag: testBag() }));
    expect(await placeOrder("en", 69_500)).toEqual({ error: "changed", bag: testBag() });
    expect(changed).not.toHaveBeenCalled();
    fetchMock.mockImplementation(() => reply(200, { address: "/en/orders/o/k?placed=1" }));
    expect(await placeOrder("en", 69_500)).toEqual({ address: "/en/orders/o/k?placed=1" });
    expect(JSON.parse(fetchMock.mock.calls[1]?.[1]?.body as string)).toEqual({
      expectedTotal: 69_500,
    });
    expect(changed).toHaveBeenCalledOnce();
  });

  // T022 (feature 004): "Place order and pay" sends the way and answers Paymob's page; the bag stays,
  // so "Bag (n)" is not told.
  it("places to pay online, and answers Paymob's page without touching Bag (n)", async () => {
    const paymobUrl = "https://accept.paymob.com/unifiedcheckout/?publicKey=pk&clientSecret=cs";
    fetchMock.mockImplementation(() => reply(200, { paymobUrl }));
    expect(await placeOrder("ar", 69_500, { payment: "online" })).toEqual({ paymobUrl });
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string)).toEqual({
      expectedTotal: 69_500,
      payment: "online",
    });
    expect(changed).not.toHaveBeenCalled();
  });

  it("asks where the payment stands, and tells Bag (n) once the order is placed", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, { state: "pending" }));
    expect(await paymentState("ar")).toEqual({ state: "pending" });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit | undefined];
    expect(url).toBe("/api/checkout/payment?locale=ar");
    expect(init?.cache).toBe("no-store");
    expect(changed).not.toHaveBeenCalled();
    fetchMock.mockImplementationOnce(() =>
      reply(200, { state: "placed", address: "/ar/orders/o/k?placed=1" }),
    );
    expect(await paymentState("ar")).toEqual({
      state: "placed",
      address: "/ar/orders/o/k?placed=1",
    });
    expect(changed).toHaveBeenCalledOnce();
    fetchMock.mockImplementationOnce(() => reply(429, { error: "too_many" }));
    expect(await paymentState("en")).toEqual({ error: "too_many" });
  });

  it("lets go of the payment: the bag back, or the order when it was paid after all", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, testBag()));
    expect(await releasePayment("en")).toEqual({ bag: testBag() });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/checkout/payment/release?locale=en");
    expect(init.method).toBe("POST");
    expect(changed).not.toHaveBeenCalled();
    fetchMock.mockImplementationOnce(() =>
      reply(200, { state: "placed", address: "/en/orders/o/k?placed=1" }),
    );
    expect(await releasePayment("en")).toEqual({ address: "/en/orders/o/k?placed=1" });
    expect(changed).toHaveBeenCalledOnce();
    fetchMock.mockImplementationOnce(() => reply(404, { error: "no_bag" }));
    expect(await releasePayment("en")).toEqual({ error: "no_bag" });
  });

  it("says to try again when the storefront can't be reached", async () => {
    fetchMock.mockImplementation(() => Promise.reject(new TypeError("offline")));
    expect(await placeOrder("en", 1)).toEqual({ error: "try_again" });
    expect(await saveDetails("en", EMPTY_DETAILS)).toEqual({ error: "try_again" });
    expect(await paymentState("en")).toEqual({ error: "try_again" });
    expect(await releasePayment("en")).toEqual({ error: "try_again" });
  });

  it("asks to cancel with the reason; only an unreachable shop asks to try again", async () => {
    fetchMock.mockImplementation(() => reply(201, {}));
    expect(await askToCancel("/api/orders/o/k/cancel-request", "ar", "Moving")).toBe("done");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/orders/o/k/cancel-request?locale=ar");
    expect(JSON.parse(init.body as string)).toEqual({ reason: "Moving" });
    // Refused (asked already, delivered, cancelled): the page, shown again, says why.
    fetchMock.mockImplementation(() => reply(409, { error: "already_waiting" }));
    expect(await askToCancel("/api/orders/o/k/cancel-request", "en", "")).toBe("done");
    fetchMock.mockImplementation(() => reply(503, { error: "try_again" }));
    expect(await askToCancel("/api/orders/o/k/cancel-request", "en", "")).toBe("try_again");
    fetchMock.mockImplementation(() => Promise.reject(new TypeError("offline")));
    expect(await askToCancel("/api/orders/o/k/cancel-request", "en", "")).toBe("try_again");
  });

  // T104 (feature 005, FR-036).
  it("asks to return: sent, the new amount, no longer possible, or try again", async () => {
    const at = "/api/orders/o/k/returns";
    const picked = {
      items: [{ lineId: "ordli_1", quantity: 1, reason: "faulty" as const }],
      backBy: "collected" as const,
    };
    const amounts = { pieces: 1_200, tripFee: 0, delivery: 0, offered: 1_200 };
    fetchMock.mockImplementation(() => reply(200, amounts));
    expect(await quoteReturn(at, "ar", picked)).toEqual(amounts);
    const body = { ...picked, explanation: "A torn seam", expectedRefund: 1_200 };
    fetchMock.mockImplementation(() => reply(201, {}));
    expect(await askReturn(at, "ar", body)).toBe("done");
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      `${at}/quote?locale=ar`,
      `${at}?locale=ar`,
    ]);
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string)).toEqual(picked);
    expect(JSON.parse(fetchMock.mock.calls[1]?.[1]?.body as string)).toEqual(body);
    fetchMock.mockImplementation(() => reply(409, { error: "refund_changed", quote: amounts }));
    expect(await askReturn(at, "en", body)).toEqual(amounts);
    for (const [status, error] of [
      [409, "not_returnable"],
      [404, "not_found"],
      [401, "signed_out"],
    ] as const) {
      fetchMock.mockImplementation(() => reply(status, { error }));
      expect(await askReturn(at, "en", body)).toBe("gone");
    }
    fetchMock.mockImplementation(() => reply(400, { error: "invalid" }));
    expect(await askReturn(at, "en", body)).toBe("try_again");
    fetchMock.mockImplementation(() => Promise.reject(new TypeError("offline")));
    expect(await askReturn(at, "en", body)).toBe("try_again");
  });
});
