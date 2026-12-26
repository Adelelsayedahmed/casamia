// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { useBackend } from "@/test/handlers";
import { POST as quote } from "./quote/route";
import { POST as ask } from "./route";

// T104 (feature 005, FR-036), contracts/routes.md: POST /api/account/orders/{id}/returns and its
// quote, as the order page's, with the session's token. Signed out: 401.
const backend = useBackend();
const AT = "/store/customers/me/orders/order%2F1/returns";
const picked = {
  items: [{ lineId: "ordli_sofa", quantity: 1, reason: "faulty" }],
  backBy: "showroom",
};
const full = { ...picked, explanation: "", expectedRefund: 69_500 };
const amounts = { pieces: 68_000, tripFee: 0, delivery: 1_500, offered: 69_500 };
const send = (handler: typeof ask, body: unknown, cookie = "casamia_session=t0ken") =>
  handler(
    new NextRequest("https://shop.example/api/account/orders/order%2F1/returns?locale=en", {
      method: "POST",
      body: JSON.stringify(body),
      headers: { cookie },
    }),
    { params: Promise.resolve({ id: "order/1" }) },
  );

describe("the returns of one of the account's orders", () => {
  it("answers what comes back, asked with the token", async () => {
    backend.answer(`POST ${AT}/quote`, 200, amounts);
    const response = await send(quote, picked);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(amounts);
    expect(backend.sent().body).toEqual(picked);
    expect(backend.sent().headers.get("authorization")).toBe("Bearer t0ken");
  });

  it("sends the request with the token, in the page's language", async () => {
    backend.answer(`POST ${AT}`, 201, {});
    const response = await send(ask, full);
    expect(response.status).toBe(201);
    expect(backend.calls()).toEqual([`POST ${AT}`]);
    expect(backend.sent().body).toEqual(full);
    expect(backend.sent().headers.get("authorization")).toBe("Bearer t0ken");
    expect(backend.sent().headers.get("x-medusa-locale")).toBe("en-US");
  });

  it("answers 401 without a session, and asks nothing", async () => {
    for (const [handler, body] of [
      [quote, picked],
      [ask, full],
    ] as const) {
      const response = await send(handler, body, "");
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: "signed_out" });
    }
    expect(backend.calls()).toEqual([]);
  });
});
