// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backendEnv } from "@/test/categories";
import { GET } from "./payment/route";
import { POST } from "./route";

// T071 (feature 004, contracts/routes.md): POST /api/pay/{id}/{key} answers Paymob's page;
// GET …/payment, the return page's question, where the payment stands. Never cached, and nothing
// Paymob put in the address is passed on.
const fetchMock = vi.fn<typeof fetch>();
const answers = (status: number, body: unknown) => {
  fetchMock.mockImplementation(() => Promise.resolve(Response.json(body, { status })));
};
beforeEach(() => {
  vi.stubEnv("SITE_URL", "https://shop.example");
  for (const [name, value] of Object.entries(backendEnv)) vi.stubEnv(name, value);
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

const context = { params: Promise.resolve({ id: "preq_1", key: "k_1" }) };
const at = (path: string, method = "GET") =>
  new NextRequest(`https://shop.example/api/pay/preq_1/k_1${path}`, { method });
const asked = () => {
  const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  return [url, new Headers(init.headers).get("x-medusa-locale")];
};
const REQUEST = "http://localhost:9000/store/payment-requests/preq_1/k_1";

describe("POST /api/pay/{id}/{key}", () => {
  it("answers Paymob's page, never cached", async () => {
    const paymobUrl = "https://accept.paymob.com/unifiedcheckout/?clientSecret=cs";
    answers(201, { paymobUrl, until: "x" });
    const response = await POST(at("?locale=ar", "POST"), context);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ paymobUrl });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(asked()).toEqual([`${REQUEST}/pay`, "ar-EG"]);
  });

  it("passes a refusal on", async () => {
    answers(409, { code: "ended", message: "m", page: {} });
    const response = await POST(at("", "POST"), context);
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "ended" });
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});

describe("GET /api/pay/{id}/{key}/payment", () => {
  it("answers where the payment stands, whatever the address says", async () => {
    answers(200, { state: "pending" });
    const response = await GET(at("/payment?locale=en&success=true&hmac=abc"), context);
    expect(await response.json()).toEqual({ state: "pending" });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(asked()).toEqual([`${REQUEST}/payment`, "en-US"]);
  });

  it("passes a refusal on", async () => {
    answers(404, { code: "not_found", message: "m" });
    const response = await GET(at("/payment"), context);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "not_found" });
  });
});
