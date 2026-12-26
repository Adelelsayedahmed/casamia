// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { useBackend } from "@/test/handlers";
import { POST as quote } from "./quote/route";
import { POST as ask } from "./route";

// T104 (feature 005, FR-036), contracts/routes.md: POST /api/orders/{id}/{key}/returns and its quote,
// as the backend's routes, in the page's language. The backend works out every amount.
const backend = useBackend();
const AT = "/store/order-pages/order_01/Zm9v_YmFy/returns";
const picked = {
  items: [{ lineId: "ordli_cushion", quantity: 2, reason: "changed_mind" }],
  backBy: "collected",
};
const full = { ...picked, explanation: "لم تعجبني", expectedRefund: 900 };
const amounts = { pieces: 2_400, tripFee: 1_500, delivery: 0, offered: 900 };
const send = (handler: typeof ask, body: unknown, id = "order_01", key = "Zm9v_YmFy") =>
  handler(
    new NextRequest(`https://shop.example/api/orders/${id}/${key}/returns?locale=ar`, {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id, key }) },
  );

describe("POST /api/orders/{id}/{key}/returns/quote", () => {
  it("asks for the order's link and language, and answers the amounts, never cached", async () => {
    backend.answer(`POST ${AT}/quote`, 200, amounts);
    const response = await send(quote, picked);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(amounts);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const { body, headers } = backend.sent();
    expect(body).toEqual(picked);
    expect(headers.get("x-medusa-locale")).toBe("ar-EG");
  });

  it("keeps the order's id and key inside their place in the address", async () => {
    backend.answer("POST /store/order-pages/", 200, amounts);
    await send(quote, picked, "../carts", "a/b");
    expect(backend.calls()).toEqual(["POST /store/order-pages/..%2Fcarts/a%2Fb/returns/quote"]);
  });

  it.each([
    ["not JSON", "not json"],
    ["no pieces", { ...picked, items: [] }],
    ["half a piece", { ...picked, items: [{ ...picked.items[0], quantity: 0.5 }] }],
    ["a reason it doesn't know", { ...picked, items: [{ ...picked.items[0], reason: "late" }] }],
    ["another way back", { ...picked, backBy: "post" }],
    ["more than it asks for", { ...picked, tripFee: 0 }],
  ])("refuses %s, and asks nothing", async (_, body) => {
    const response = await send(quote, body);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid" });
    expect(backend.calls()).toEqual([]);
  });

  it("passes a refusal on, and asks to try again when the shop can't say", async () => {
    backend.answer(`POST ${AT}/quote`, 409, { code: "not_returnable" });
    let response = await send(quote, picked);
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "not_returnable" });
    for (const arrange of [
      () => {
        backend.answer(`POST ${AT}/quote`, 200, { ...amounts, offered: "900" });
      },
      () => {
        backend.answer(`POST ${AT}/quote`, 500);
      },
      () => {
        backend.down(`POST ${AT}/quote`);
      },
    ]) {
      arrange();
      response = await send(quote, picked);
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({ error: "try_again" });
    }
  });
});

describe("POST /api/orders/{id}/{key}/returns", () => {
  it("sends the pieces, the words and the amount seen", async () => {
    backend.answer(`POST ${AT}`, 201, { returns: {} });
    const response = await send(ask, full);
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({});
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(backend.calls()).toEqual([`POST ${AT}`]);
    expect(backend.sent().body).toEqual(full);
    expect(backend.sent().headers.get("x-medusa-locale")).toBe("ar-EG");
  });

  it.each([
    ["not JSON", "not json"],
    ["no amount seen", picked],
    ["an amount below nothing", { ...full, expectedRefund: -1 }],
    ["more than 1,000 characters", { ...full, explanation: "x".repeat(1_001) }],
  ])("refuses %s, and asks nothing", async (_, body) => {
    expect((await send(ask, body)).status).toBe(400);
    expect(backend.calls()).toEqual([]);
  });

  it("takes 1,000 characters", async () => {
    backend.answer(`POST ${AT}`, 201, {});
    expect((await send(ask, { ...full, explanation: "ب".repeat(1_000) })).status).toBe(201);
  });

  it("answers the new amount when it changed since the page showed it", async () => {
    backend.answer(`POST ${AT}`, 409, { code: "refund_changed", quote: amounts });
    const response = await send(ask, { ...full, expectedRefund: 2_400 });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "refund_changed", quote: amounts });
  });

  it("passes any other refusal on, and asks to try again when the shop can't say", async () => {
    backend.answer(`POST ${AT}`, 409, { code: "not_returnable" });
    let response = await send(ask, full);
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "not_returnable" });
    backend.answer(`POST ${AT}`, 500);
    response = await send(ask, full);
    expect(response.status).toBe(503);
    backend.down(`POST ${AT}`);
    response = await send(ask, full);
    expect(await response.json()).toEqual({ error: "try_again" });
  });

  it("gives the shop 10 seconds to keep it: asked again, it would be refused", async () => {
    vi.useFakeTimers();
    try {
      const givenUp = vi.fn();
      vi.stubGlobal(
        "fetch",
        vi.fn<typeof fetch>(
          (_, init) =>
            new Promise((_resolve, reject) => {
              init?.signal?.addEventListener("abort", () => {
                givenUp();
                reject(new DOMException("too slow", "TimeoutError"));
              });
            }),
        ),
      );
      const answered = send(ask, full);
      await vi.advanceTimersByTimeAsync(9_999);
      expect(givenUp).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect((await answered).status).toBe(503);
      expect(givenUp).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
});
