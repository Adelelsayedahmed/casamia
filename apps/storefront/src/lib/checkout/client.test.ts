import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testBag } from "@/test/bag";
import { askToCancel, placeOrder, saveDetails } from "./client";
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

  it("says to try again when the storefront can't be reached", async () => {
    fetchMock.mockImplementation(() => Promise.reject(new TypeError("offline")));
    expect(await placeOrder("en", 1)).toEqual({ error: "try_again" });
    expect(await saveDetails("en", EMPTY_DETAILS)).toEqual({ error: "try_again" });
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
});
