// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { useBackend } from "@/test/handlers";
import { testOrder } from "@/test/order";
import { POST } from "./route";

// T142, FR-041, contracts/routes.md: POST /api/account/orders/{id}/reviews, as the order page's,
// with the session's token. Signed out: 401.
const backend = useBackend();
const write = (body: unknown, cookie = "casamia_session=t0ken") =>
  POST(
    new NextRequest("https://shop.example/api/account/orders/order_01/reviews?locale=en", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
      headers: { cookie },
    }),
    { params: Promise.resolve({ id: "order_01" }) },
  );
const REVIEW = { productId: "prod_sofa", displayName: "Mona H.", body: "Beautifully made." };
const reviewed = testOrder({
  status: "delivered",
  statusAt: "2026-12-23T08:00:00.000Z",
  lines: testOrder().lines.map((line) => ({ ...line, review: "written" as const })),
});

describe("POST /api/account/orders/{id}/reviews", () => {
  it("sends the review with the token, in the page's language, and answers the order", async () => {
    backend.answer("POST /store/customers/me/orders/order_01/reviews", 201, reviewed);
    const response = await write(REVIEW);
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual(reviewed);
    const { body, headers } = backend.sent();
    expect(body).toEqual({
      product_id: "prod_sofa",
      display_name: "Mona H.",
      body: "Beautifully made.",
      locale: "en",
    });
    expect(headers.get("authorization")).toBe("Bearer t0ken");
  });

  it("passes the backend's refusal on, and asks to try again for an order not as expected", async () => {
    backend.answer("POST /store/customers/me/orders/order_01/reviews", 409, {
      code: "already_reviewed",
    });
    let response = await write(REVIEW);
    expect([response.status, await response.json()]).toEqual([409, { error: "already_reviewed" }]);
    backend.answer("POST /store/customers/me/orders/order_01/reviews", 201, { number: "x" });
    response = await write(REVIEW);
    expect([response.status, await response.json()]).toEqual([503, { error: "try_again" }]);
  });

  it("answers 401 without a session, and refuses what isn't a review", async () => {
    expect((await write(REVIEW, "")).status).toBe(401);
    expect((await write({ ...REVIEW, displayName: 3 })).status).toBe(400);
    expect((await write("not json")).status).toBe(400);
    expect(backend.calls()).toEqual([]);
  });
});
