// @vitest-environment node
import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backendEnv } from "@/test/categories";
import { BAG_COOKIE, bagIdOf, COUNT_COOKIE, keepBag } from "./cookies";

// T014, research R2, contracts/routes.md "Cookies": the bag's id where scripts cannot read it,
// and its count where the header can.
beforeEach(() => {
  for (const [name, value] of Object.entries(backendEnv)) vi.stubEnv(name, value);
});
afterEach(() => {
  vi.unstubAllEnvs();
});

/**
 * Each cookie the answer sets, its parts in any order: "name=value", "path=/", "httponly"… Next adds
 * an `Expires` date worked out from `Max-Age`, left out here.
 */
const cookiesOf = (response: NextResponse) =>
  response.headers
    .getSetCookie()
    .map((cookie) =>
      cookie
        .toLowerCase()
        .split("; ")
        .filter((part) => !part.startsWith("expires="))
        .sort(),
    )
    .sort();
const parts = (cookie: string) => cookie.split("; ").sort();

describe("the bag's cookies", () => {
  it("are named as the contract says", () => {
    expect([BAG_COOKIE, COUNT_COOKIE]).toEqual(["casamia_bag", "casamia_bag_n"]);
  });

  it("read the bag's id from the shopper's cookie", () => {
    const request = new NextRequest("https://shop.example/api/bag", {
      headers: { cookie: "casamia_bag=cart_01; casamia_bag_n=2" },
    });
    expect(bagIdOf(request)).toBe("cart_01");
    expect(bagIdOf(new NextRequest("https://shop.example/api/bag"))).toBeUndefined();
  });

  it("keep the id httpOnly and the count readable, for 30 days, SameSite=Lax, Secure on https", () => {
    vi.stubEnv("SITE_URL", "https://shop.example");
    const response = keepBag(NextResponse.json({}), { id: "cart_01", count: 3 });
    expect(cookiesOf(response)).toEqual([
      parts("casamia_bag=cart_01; path=/; max-age=2592000; secure; httponly; samesite=lax"),
      parts("casamia_bag_n=3; path=/; max-age=2592000; secure; samesite=lax"),
    ]);
  });

  it("leave Secure out when the site is served over http (a computer's own copy)", () => {
    vi.stubEnv("SITE_URL", "http://localhost:3000");
    const response = keepBag(NextResponse.json({}), { id: "cart_01", count: 0 });
    expect(cookiesOf(response)).toEqual([
      parts("casamia_bag=cart_01; path=/; max-age=2592000; httponly; samesite=lax"),
      parts("casamia_bag_n=0; path=/; max-age=2592000; samesite=lax"),
    ]);
  });
});
