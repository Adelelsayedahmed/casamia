// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { useBackend } from "@/test/handlers";
import { testOrder } from "@/test/order";
import { POST } from "./route";

// T110, FR-024, contracts/routes.md: POST /api/account/orders/{id}/cancel-request, as the order
// page's, with the session's token. Signed out: 401.
const backend = useBackend();
const ask = (body: unknown, cookie = "casamia_session=t0ken") =>
  POST(
    new NextRequest("https://shop.example/api/account/orders/order_01/cancel-request?locale=ar", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
      headers: { cookie },
    }),
    { params: Promise.resolve({ id: "order_01" }) },
  );
const waiting = testOrder({ cancelRequest: { status: "waiting", at: "2026-12-23T08:00:00.000Z" } });

describe("POST /api/account/orders/{id}/cancel-request", () => {
  it("sends the reason with the token, in the page's language, and answers the order", async () => {
    backend.answer("POST /store/customers/me/orders/order_01/cancel-request", 201, waiting);
    const response = await ask({ reason: "سننتقل" });
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual(waiting);
    const { body, headers } = backend.sent();
    expect(body).toEqual({ reason: "سننتقل" });
    expect(headers.get("authorization")).toBe("Bearer t0ken");
    expect(headers.get("x-medusa-locale")).toBe("ar-EG");
  });

  it("passes the backend's refusal on", async () => {
    backend.answer("POST /store/customers/me/orders/order_01/cancel-request", 409, {
      code: "delivered",
    });
    const response = await ask({});
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "delivered" });
  });

  it("answers 401 without a session, and refuses what isn't a reason", async () => {
    expect((await ask({}, "")).status).toBe(401);
    expect((await ask({ reason: "x".repeat(1_001) })).status).toBe(400);
    expect((await ask("not json")).status).toBe(400);
    expect(backend.calls()).toEqual([]);
  });
});
