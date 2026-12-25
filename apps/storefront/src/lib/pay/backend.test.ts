// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backendEnv } from "@/test/categories";
import { testPayPage } from "@/test/order";
import { readPayPage, readRequestState, startPayment } from "./backend";

// T071 (feature 004, contracts/store-api.md "Payment requests"): the storefront's server asking the
// backend about a payment the team asked for.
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
const REQUEST = "http://localhost:9000/store/payment-requests/preq_1/k%2F1";
const asked = () => {
  const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  return [init.method, url];
};
const TRY_AGAIN = { refused: "try_again", status: 503 };
const down = () => Promise.reject(new Error("down"));

describe("readPayPage", () => {
  it("reads the page", async () => {
    fetchMock.mockImplementation(() => reply(200, testPayPage()));
    expect(await readPayPage("preq_1", "k/1", "ar")).toEqual(testPayPage());
    expect(asked()).toEqual(["GET", REQUEST]);
  });

  it.each([
    ["a wrong link", () => reply(404, { code: "not_found", message: "m" }), "not_found"],
    ["the shop failing", () => reply(500, {}), null],
    ["the shop out of reach", down, null],
    ["an unexpected answer", () => reply(200, { amount: "25,547" }), null],
  ])("answers %s", async (_, answer, expected) => {
    fetchMock.mockImplementation(answer);
    expect(await readPayPage("preq_1", "k", "en")).toBe(expected);
  });
});

describe("startPayment", () => {
  it("gives Paymob's page", async () => {
    const paymobUrl = "https://accept.paymob.com/unifiedcheckout/?clientSecret=cs";
    fetchMock.mockImplementation(() => reply(201, { paymobUrl, until: "x" }));
    expect(await startPayment("preq_1", "k/1", "en")).toEqual({ paymobUrl });
    expect(asked()).toEqual(["POST", `${REQUEST}/pay`]);
  });

  it("waits for Paymob, given 15 s, and keeps the link's key out of the log", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("aborted", "AbortError"));
          });
        }),
    );
    const answered = vi.fn();
    const started = startPayment("preq_1", "k/1", "en");
    void started.then(answered);
    await vi.advanceTimersByTimeAsync(14_999);
    expect(answered).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(await started).toEqual(TRY_AGAIN);
    expect(console.error).toHaveBeenCalledWith(
      "The backend could not be asked (POST /store/payment-requests/preq_1/…/pay):",
      expect.any(DOMException),
    );
  });

  it.each([
    ["ended", () => reply(409, { code: "ended" }), { refused: "ended", status: 409 }],
    [
      "paying online off",
      () => reply(503, { code: "online_unavailable" }),
      { refused: "online_unavailable", status: 503 },
    ],
    ["the shop failing", () => reply(500, {}), TRY_AGAIN],
    ["the shop out of reach", down, TRY_AGAIN],
    ["an address that isn't a page", () => reply(201, { paymobUrl: "javascript:1" }), TRY_AGAIN],
  ])("says why not: %s", async (_, answer, expected) => {
    fetchMock.mockImplementation(answer);
    expect(await startPayment("preq_1", "k", "en")).toEqual(expected);
  });
});

describe("readRequestState", () => {
  it("reads where the payment stands", async () => {
    fetchMock.mockImplementation(() => reply(200, { state: "paid" }));
    expect(await readRequestState("preq_1", "k/1", "en")).toEqual({ state: "paid" });
    expect(asked()).toEqual(["GET", `${REQUEST}/payment`]);
  });

  it.each([
    ["too many", () => reply(429, { code: "too_many" }), { refused: "too_many", status: 429 }],
    ["the shop failing", () => reply(502, {}), TRY_AGAIN],
    ["the shop out of reach", down, TRY_AGAIN],
    ["an unknown state", () => reply(200, { state: "placed" }), TRY_AGAIN],
  ])("says why not: %s", async (_, answer, expected) => {
    fetchMock.mockImplementation(answer);
    expect(await readRequestState("preq_1", "k", "en")).toEqual(expected);
  });
});
