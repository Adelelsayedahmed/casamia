// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backendEnv } from "@/test/categories";
import { testOrder } from "@/test/order";
import { POST } from "./route";

// T076, contracts/routes.md: POST /api/orders/{id}/{key}/cancel-request, as the backend's route,
// in the page's language. The reason is optional, up to 1,000 characters.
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

const ask = (body: unknown, id = "order_01", key = "Zm9v_YmFy") =>
  POST(
    new NextRequest(`https://shop.example/api/orders/${id}/${key}/cancel-request?locale=ar`, {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id, key }) },
  );
const waiting = testOrder({ cancelRequest: { status: "waiting", at: "2026-12-23T08:00:00.000Z" } });

describe("POST /api/orders/{id}/{key}/cancel-request", () => {
  it("sends the reason for the order's link and language, and answers the order", async () => {
    fetchMock.mockImplementation(() => reply(201, waiting));
    const response = await ask({ reason: "سننتقل إلى بيت جديد", locale: "en" });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual(waiting);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://localhost:9000/store/order-pages/order_01/Zm9v_YmFy/cancel-request");
    expect(JSON.parse(init.body as string)).toEqual({ reason: "سننتقل إلى بيت جديد" });
    expect(new Headers(init.headers).get("x-medusa-locale")).toBe("ar-EG");
  });

  it("sends no reason when none is given", async () => {
    fetchMock.mockImplementation(() => reply(201, waiting));
    expect((await ask({})).status).toBe(201);
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string)).toEqual({});
  });

  it.each([["x".repeat(1_001)], [42]])(
    "refuses the reason %#, and asks nothing",
    async (reason) => {
      const response = await ask({ reason });
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "invalid" });
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("refuses what is not JSON", async () => {
    expect((await ask("not json")).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("takes 1,000 characters", async () => {
    fetchMock.mockImplementation(() => reply(201, waiting));
    expect((await ask({ reason: "ب".repeat(1_000) })).status).toBe(201);
  });

  it("passes the backend's refusal on with its status, or asks to try again", async () => {
    fetchMock.mockImplementationOnce(() => reply(409, { code: "delivered", message: "m" }));
    let response = await ask({});
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "delivered" });
    fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError("down")));
    response = await ask({});
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "try_again" });
  });
});
