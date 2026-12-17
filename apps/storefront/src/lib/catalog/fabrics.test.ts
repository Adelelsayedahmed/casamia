import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFabricReader, getFabrics } from "./fabrics.ts";

// D9: the fabric library for the product pages' fabric picker, in the visitor's language.
const settings = {
  medusaBackendUrl: "http://localhost:9000",
  medusaPublishableKey: "pk_test",
  catalogCacheSeconds: 300,
};
const velvet = {
  optionValueId: "optval_velvet",
  name: "Velvet",
  photoUrl: "http://localhost:9000/static/f-velvet.jpg",
  photoAlt: "Moss green velvet",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;
beforeEach(() => {
  fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(json({ fabrics: [velvet] })));
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("the fabric library", () => {
  it("asks the Store API for the fabrics, in the visitor's language", async () => {
    expect(await createFabricReader(settings).getFabrics("ar")).toEqual([velvet]);
    const [input, init] = fetchMock.mock.calls[0] ?? [];
    expect(new URL(input as URL).pathname).toBe("/store/fabrics");
    expect(new Headers(init?.headers).get("x-medusa-locale")).toBe("ar-EG");
  });

  it("has no fabrics when the backend fails before any good copy, and logs it once", async () => {
    fetchMock.mockResolvedValue(json({ message: "down" }, 503));
    expect(await createFabricReader(settings).getFabrics("en")).toEqual([]);
    expect(console.error).toHaveBeenCalledTimes(1);
    expect(String(vi.mocked(console.error).mock.calls[0]?.[0])).toContain("fabrics");
  });

  it("counts an answer that does not match the contract as a failure", async () => {
    fetchMock.mockResolvedValue(json({ fabrics: [{ name: "Velvet" }] }));
    expect(await createFabricReader(settings).getFabrics("en")).toEqual([]);
  });

  it("reads the settings once and keeps one library for the whole server", async () => {
    vi.stubEnv("SITE_URL", "http://localhost:3000");
    vi.stubEnv("MEDUSA_BACKEND_URL", "http://localhost:9000");
    vi.stubEnv("MEDUSA_PUBLISHABLE_KEY", "pk_test");
    expect(await getFabrics("en")).toEqual([velvet]);
    expect(await getFabrics("en")).toEqual([velvet]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
