import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { call, Refused, send } from "../request";

// The admin panels' calls to the backend: the owner's session goes with each call, and a refused
// call says why with the backend's own message.
const answer = (status: number, body: unknown) =>
  jest.fn<typeof fetch>(() =>
    Promise.resolve({
      ok: status < 300,
      status,
      json: () => (body instanceof Error ? Promise.reject(body) : Promise.resolve(body)),
    } as Response),
  );

describe("the admin panels' calls", () => {
  const realFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it("sends the session and returns the answer", async () => {
    const fetch = answer(200, { product: { id: "prod_1" } });
    globalThis.fetch = fetch;
    await expect(call("/admin/products/prod_1")).resolves.toEqual({ product: { id: "prod_1" } });
    expect(fetch).toHaveBeenCalledWith("/admin/products/prod_1", { credentials: "include" });
  });

  it("sends JSON for a POST", async () => {
    const fetch = answer(200, {});
    globalThis.fetch = fetch;
    await call("/admin/product-tags/ptag_1", send({ metadata: { kind: "colour" } }));
    expect(fetch).toHaveBeenCalledWith("/admin/product-tags/ptag_1", {
      credentials: "include",
      method: "POST",
      headers: { "content-type": "application/json" },
      body: '{"metadata":{"kind":"colour"}}',
    });
  });

  it("throws the backend's message when it refuses", async () => {
    globalThis.fetch = answer(400, { type: "invalid_data", message: "Prices are whole pounds" });
    await expect(call("/admin/products", send({}))).rejects.toThrow("Prices are whole pounds");
  });

  it("keeps all the backend said, such as what is missing", async () => {
    const body = { message: "The line is missing", missing: [{ path: "ar" }] };
    globalThis.fetch = answer(400, body);
    const refused = await call("/admin/products", send({})).catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(Refused);
    expect((refused as Refused).answer).toEqual(body);
  });

  it.each([
    ["no JSON", new Error("not JSON"), "GET /admin/products: 502"],
    ["no message", { type: "unknown_error" }, "GET /admin/products: 502"],
  ])("names the call when the answer has %s", async (_, body, message) => {
    globalThis.fetch = answer(502, body);
    await expect(call("/admin/products")).rejects.toThrow(message);
  });

  it("names a POST that failed without a message", async () => {
    globalThis.fetch = answer(500, null);
    await expect(call("/admin/products", send({}))).rejects.toThrow("POST /admin/products: 500");
  });
});
