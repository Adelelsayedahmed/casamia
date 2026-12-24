// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backendEnv } from "@/test/categories";
import { testOrder } from "@/test/order";
import { POST } from "./route";

// T142, FR-041, contracts/routes.md: POST /api/orders/{id}/{key}/reviews, as the backend's route,
// in the page's language; the order comes back with the piece reviewed.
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

const write = (body: unknown) =>
  POST(
    new NextRequest("https://shop.example/api/orders/order_01/Zm9v_YmFy/reviews?locale=ar", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: "order_01", key: "Zm9v_YmFy" }) },
  );
const REVIEW = { productId: "prod_sofa", displayName: "منى ح.", body: "صنعة جميلة وقماش ناعم." };
const reviewed = testOrder({
  status: "delivered",
  statusAt: "2026-12-23T08:00:00.000Z",
  lines: testOrder().lines.map((line) => ({ ...line, review: "written" as const })),
});

describe("POST /api/orders/{id}/{key}/reviews", () => {
  it("sends the review for the order's link in the page's language, and answers the order", async () => {
    fetchMock.mockImplementation(() => reply(201, reviewed));
    const response = await write(REVIEW);
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual(reviewed);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://localhost:9000/store/order-pages/order_01/Zm9v_YmFy/reviews");
    expect(JSON.parse(init.body as string)).toEqual({
      product_id: "prod_sofa",
      display_name: "منى ح.",
      body: "صنعة جميلة وقماش ناعم.",
      locale: "ar",
    });
    expect(new Headers(init.headers).get("x-medusa-locale")).toBe("ar-EG");
  });

  it.each([
    [409, "already_reviewed"],
    [409, "not_delivered"],
    [400, "body"],
    [404, "not_found"],
  ])("passes the backend's %s %s on", async (status, code) => {
    fetchMock.mockImplementation(() => reply(status, { code, message: "m" }));
    const response = await write(REVIEW);
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error: code });
  });

  it("asks to try again when the backend is down or answers an order not as expected", async () => {
    fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError("down")));
    let response = await write(REVIEW);
    expect([response.status, await response.json()]).toEqual([503, { error: "try_again" }]);
    fetchMock.mockImplementationOnce(() => reply(201, { number: "not an order" }));
    response = await write(REVIEW);
    expect([response.status, await response.json()]).toEqual([503, { error: "try_again" }]);
  });

  it.each([
    ["not json"],
    [{ ...REVIEW, productId: 5 }],
    [{ ...REVIEW, body: undefined }],
    [{ ...REVIEW, body: "x".repeat(10_001) }],
  ])("refuses %#, and asks nothing", async (body) => {
    const response = await write(body);
    expect([response.status, await response.json()]).toEqual([400, { error: "invalid" }]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
