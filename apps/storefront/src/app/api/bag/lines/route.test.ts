// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testBag, testLine } from "@/test/bag";
import { backendEnv } from "@/test/categories";
import { POST } from "./route";

// T015, contracts/routes.md: POST /api/bag/lines adds a piece. It sends the backend only the
// choice, the quantity and a custom size's measurements, never a price (SC-003).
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

const add = (body: unknown, cookie = "casamia_bag=cart_01") =>
  POST(
    new NextRequest("https://shop.example/api/bag/lines?locale=ar", {
      method: "POST",
      headers: { cookie },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
const sent = (call = 0) => JSON.parse(fetchMock.mock.calls[call]?.[1]?.body as string) as unknown;

describe("POST /api/bag/lines", () => {
  it("sends the choice and quantity only, and answers the bag with its count", async () => {
    const bag = testBag({ lines: [testLine({ quantity: 2, lineTotal: 136_000 })] });
    fetchMock.mockImplementation(() => reply(200, bag));
    const response = await add({ variantId: "variant_220", quantity: 2, unitPrice: 1, total: 1 });
    expect(await response.json()).toEqual(bag);
    expect(fetchMock.mock.calls[0]?.[0] as string).toBe(
      "http://localhost:9000/store/carts/cart_01/bag-lines",
    );
    expect(sent()).toEqual({ variant_id: "variant_220", quantity: 2 });
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get("x-medusa-locale")).toBe("ar-EG");
    expect(response.headers.getSetCookie()).toContainEqual(
      expect.stringContaining("casamia_bag_n=2"),
    );
  });

  it("sends a custom size's measurements, without a height for a mattress", async () => {
    fetchMock.mockImplementation(() => reply(200, testBag()));
    await add({ variantId: "v_sofa", customSize: { lengthCm: 242, widthCm: 100, heightCm: 85 } });
    await add({ variantId: "v_bed", customSize: { lengthCm: 200, widthCm: 170, heightCm: null } });
    expect(sent(0)).toEqual({
      variant_id: "v_sofa",
      custom_size: { length_cm: 242, width_cm: 100, height_cm: 85 },
    });
    expect(sent(1)).toEqual({
      variant_id: "v_bed",
      custom_size: { length_cm: 200, width_cm: 170 },
    });
  });

  it("makes a bag first when there is none, or when the cookie's bag is gone", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, { cart: { id: "cart_new" } }));
    fetchMock.mockImplementationOnce(() => reply(200, testBag({ id: "cart_new" })));
    const first = await add({ variantId: "variant_220" }, "");
    expect(first.headers.getSetCookie()).toContainEqual(
      expect.stringContaining("casamia_bag=cart_new"),
    );
    fetchMock.mockReset();
    fetchMock.mockImplementationOnce(() => reply(404, { code: "no_bag", message: "gone" }));
    fetchMock.mockImplementationOnce(() => reply(200, { cart: { id: "cart_newer" } }));
    fetchMock.mockImplementationOnce(() => reply(200, testBag({ id: "cart_newer" })));
    expect(((await (await add({ variantId: "variant_220" })).json()) as { id: string }).id).toBe(
      "cart_newer",
    );
  });

  it("passes on why a piece cannot be added, and keeps the cookies", async () => {
    fetchMock.mockImplementation(() => reply(400, { code: "sold_out", message: "Sold out" }));
    const response = await add({ variantId: "variant_one_off" });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "sold_out" });
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it("refuses a body of the wrong shape without asking the backend", async () => {
    for (const body of ["not json", {}, { variantId: "" }, { variantId: "v", quantity: "2" }]) {
      const response = await add(body);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "invalid" });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("says try again when the backend is down", async () => {
    fetchMock.mockImplementation(() => Promise.reject(new TypeError("fetch failed")));
    const response = await add({ variantId: "variant_220" });
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "try_again" });
  });
});
