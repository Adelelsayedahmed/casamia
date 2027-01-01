// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { choiceOf } from "@/lib/measure/consent";
import { backendEnv } from "@/test/categories";
import { POST } from "./route";

// Feature 006 T034, data-model.md D47, FR-016: the choice written again as the shop's own cookie,
// which Safari keeps for its 6 months.
beforeEach(() => {
  vi.stubEnv("SITE_URL", "https://shop.example");
  for (const [name, value] of Object.entries(backendEnv)) vi.stubEnv(name, value);
});
afterEach(() => {
  vi.unstubAllEnvs();
});
const choose = (body: string) =>
  POST(new NextRequest("https://shop.example/api/cookie-choice", { method: "POST", body }));

describe("POST /api/cookie-choice", () => {
  it("writes the cookie for 6 months, which the site's scripts can read", async () => {
    const response = await choose(JSON.stringify({ measuring: true, adverts: false }));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const [cookie, ...more] = response.headers.getSetCookie();
    expect(more).toEqual([]);
    expect(cookie).toMatch(/^casamia_consent=1\.10\.\d{4}-\d\d-\d\d; Path=\//);
    expect(cookie).toMatch(/Max-Age=15724800;.*Secure; SameSite=lax$/i);
    expect(cookie).not.toMatch(/httponly/i);
    expect(choiceOf(/=([^;]+)/.exec(cookie ?? "")?.[1])).toEqual({
      measuring: true,
      adverts: false,
    });
  });

  it("is not Secure where the site is not over https, as on a developer's computer", async () => {
    vi.stubEnv("SITE_URL", "http://localhost:3000");
    const response = await choose(JSON.stringify({ measuring: false, adverts: false }));
    expect(response.headers.getSetCookie()[0]).not.toContain("Secure");
  });

  it("refuses anything else, writing nothing", async () => {
    for (const body of ["", "{}", '{"measuring":"yes","adverts":true}', "[]"]) {
      const response = await choose(body);
      expect(response.status, body).toBe(400);
      expect(response.headers.getSetCookie()).toEqual([]);
    }
  });
});
