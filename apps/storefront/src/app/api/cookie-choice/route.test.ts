// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
const ask = (cookie?: string, body?: string) =>
  POST(
    new NextRequest("https://shop.example/api/cookie-choice", {
      method: "POST",
      headers: cookie === undefined ? {} : { cookie },
      body,
    }),
  );

describe("POST /api/cookie-choice", () => {
  it("writes the choice it came with for 6 months, for the site's scripts to read", () => {
    for (const value of ["1.10.2027-01-15", "1.0-.2027-01-15"]) {
      const response = ask(`casamia_bag=cart_1; casamia_consent=${value}`);
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
      const [cookie, ...more] = response.headers.getSetCookie();
      expect(more).toEqual([]);
      // With its own day: 6 months are from the choice.
      expect(cookie).toContain(`casamia_consent=${value}; Path=/`);
      expect(cookie).toMatch(/Max-Age=15724800;.*Secure; SameSite=lax$/i);
      expect(cookie).not.toMatch(/httponly/i);
    }
  });

  it("is not Secure where the site is not over https, as on a developer's computer", () => {
    vi.stubEnv("SITE_URL", "http://localhost:3000");
    expect(ask("casamia_consent=1.00.2027-01-15").headers.getSetCookie()[0]).not.toContain(
      "Secure",
    );
  });

  it("makes no choice of its own: another site's form comes without the cookie", () => {
    for (const [cookie, body] of [
      [undefined, '{"measuring":true,"adverts":true}'],
      [undefined, undefined],
      ["casamia_consent=yes", undefined],
      ["casamia_consent=2.11.2027-01-15", undefined],
    ] as const) {
      const response = ask(cookie, body);
      expect(response.status, cookie).toBe(400);
      expect(response.headers.getSetCookie()).toEqual([]);
    }
  });
});
