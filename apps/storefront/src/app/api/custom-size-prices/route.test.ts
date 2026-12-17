// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backendEnv } from "@/test/categories";
import { POST } from "./route";

// T082, contracts/store-api.md "Custom size price": the site's own address between the sliders and
// the backend, whose address and key stay on the server.
const fetchMock = vi.fn<typeof fetch>();
const backend = (status: number, body: unknown) => Promise.resolve(Response.json(body, { status }));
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

const sofa = { productId: "prod_1", choiceId: "v_1", lengthCm: 240, widthCm: 95, heightCm: 80 };
async function ask(body: unknown) {
  const response = await POST(
    new Request("https://shop.example/api/custom-size-prices", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
  expect(response.headers.get("cache-control")).toBe("no-store");
  return { status: response.status, answer: (await response.json()) as unknown };
}

describe("POST /api/custom-size-prices", () => {
  it("asks the backend with the shop's key and gives only the price", async () => {
    fetchMock.mockImplementation(() =>
      backend(200, { status: "priced", amount: 74_000, currency_code: "egp", tax_inclusive: true }),
    );
    expect(await ask(sofa)).toEqual({ status: 200, answer: { status: "priced", amount: 74_000 } });
    const [input, init] = fetchMock.mock.calls[0] ?? [];
    expect((input as URL).href).toBe("http://localhost:9000/store/custom-size-prices");
    expect(new Headers(init?.headers).get("x-publishable-api-key")).toBe("pk_test");
    expect(JSON.parse(init?.body as string)).toEqual({
      product_id: "prod_1",
      variant_id: "v_1",
      length_cm: 240,
      width_cm: 95,
      height_cm: 80,
    });
  });

  it("leaves the height out for a mattress, and passes on a size beyond the limits", async () => {
    fetchMock.mockImplementation(() => backend(200, { status: "outside_limits" }));
    expect(await ask({ ...sofa, heightCm: null })).toEqual({
      status: 200,
      answer: { status: "outside_limits" },
    });
    const [, init] = fetchMock.mock.calls[0] ?? [];
    expect(JSON.parse(init?.body as string)).not.toHaveProperty("height_cm");
  });

  it("says when the product takes no custom sizes any more", async () => {
    fetchMock.mockImplementation(() => backend(404, { message: "takes no custom sizes" }));
    expect(await ask(sofa)).toEqual({ status: 200, answer: { status: "no_rule" } });
    expect(console.error).not.toHaveBeenCalled();
  });

  it.each([
    ["refuses", () => backend(400, { message: "refused" })],
    ["fails", () => backend(500, { message: "broken" })],
    ["cannot be reached", () => Promise.reject(new TypeError("fetch failed"))],
    ["answers with no price", () => backend(200, { status: "priced" })],
  ])("has failed, and logs it, when the backend %s", async (_, answer) => {
    fetchMock.mockImplementation(answer);
    expect(await ask(sofa)).toEqual({ status: 503, answer: { status: "failed" } });
    expect(console.error).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["no JSON", "hello"],
    ["a missing side", { ...sofa, heightCm: undefined }],
    ["a side that is not whole", { ...sofa, lengthCm: 240.5 }],
    ["no product", { ...sofa, productId: "" }],
    ["a name too long to be a choice", { ...sofa, choiceId: "v".repeat(101) }],
  ])("does not ask the backend about %s", async (_, body) => {
    expect(await ask(body)).toEqual({ status: 400, answer: { status: "failed" } });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
