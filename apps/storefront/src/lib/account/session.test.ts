// @vitest-environment node
import { NextRequest, NextResponse } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { testToken } from "@/test/account";
import { backendEnv } from "@/test/categories";
import { actorOf, dropSession, keepSession, tokenOf } from "./session";

// T110, contracts/routes.md "Cookies": `casamia_session` holds the token where scripts can't read
// it, `casamia_signed_in` says someone is signed in where they can; both for 30 days, Secure on
// https. Signing out drops them and the bag's.
afterEach(() => {
  vi.unstubAllEnvs();
});

const cookieLine = (response: NextResponse, name: string) =>
  response.headers.getSetCookie().find((line) => line.startsWith(`${name}=`)) ?? "";

describe("the session's cookies", () => {
  it.each([
    ["https://casamia.example", true],
    ["http://localhost:3000", false],
  ])("keeps the token for 30 days on %s", (site, secure) => {
    vi.stubEnv("SITE_URL", site);
    for (const [name, value] of Object.entries(backendEnv)) vi.stubEnv(name, value);
    const response = keepSession(NextResponse.json({}), "t0ken");
    const session = cookieLine(response, "casamia_session");
    const signedIn = cookieLine(response, "casamia_signed_in");
    expect(session).toContain("casamia_session=t0ken");
    expect(session).toContain("HttpOnly");
    expect(session).toContain("Max-Age=2592000");
    expect(session).toContain("SameSite=lax");
    expect(session).toContain("Path=/");
    expect(session.includes("Secure")).toBe(secure);
    expect(signedIn).toContain("casamia_signed_in=1");
    expect(signedIn).not.toContain("HttpOnly");
    expect(signedIn).toContain("Max-Age=2592000");
  });

  it("drops the session and the bag on signing out", () => {
    const response = dropSession(NextResponse.json({}));
    for (const name of ["casamia_session", "casamia_signed_in", "casamia_bag", "casamia_bag_n"]) {
      expect(cookieLine(response, name)).toMatch(/Expires=Thu, 01 Jan 1970/);
    }
  });

  it("reads the token from the request", () => {
    const request = new NextRequest("https://shop.example/api/wishlist", {
      headers: { cookie: "casamia_session=t0ken; casamia_bag=cart_1" },
    });
    expect(tokenOf(request)).toBe("t0ken");
    expect(tokenOf(new NextRequest("https://shop.example/"))).toBeUndefined();
  });
});

describe("actorOf", () => {
  it("reads the customer a token carries, or none yet", () => {
    expect(actorOf(testToken("cus_mona"))).toBe("cus_mona");
    expect(actorOf(testToken(""))).toBe("");
  });

  it.each([
    ["not-a-token"],
    ["h.e30.s"],
    [`h.${Buffer.from("[1]").toString("base64url")}.s`],
    ["h.@@@.s"],
  ])("reads nothing from %j", (token) => {
    expect(actorOf(token)).toBe("");
  });
});
