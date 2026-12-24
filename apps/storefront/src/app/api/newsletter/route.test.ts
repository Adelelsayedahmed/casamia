// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { useBackend } from "@/test/handlers";
import { POST } from "./route";

// T131, contracts/routes.md: POST /api/newsletter signs the trimmed address up in the page's
// language, with the shopper's address for the limit; the same answer for any address.
const backend = useBackend();
const signUp = (body: unknown, forwarded?: string) =>
  POST(
    new NextRequest("https://shop.example/api/newsletter?locale=ar", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
      headers: forwarded === undefined ? {} : { "x-forwarded-for": forwarded },
    }),
  );

describe("POST /api/newsletter", () => {
  it("signs the trimmed address up in the page's language, with the shopper's address", async () => {
    backend.answer("POST /store/newsletter", 200, {});
    const response = await signUp({ email: " mona@example.com " }, "203.0.113.9, 10.0.0.1");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({});
    const { body, headers } = backend.sent();
    expect(body).toEqual({ email: "mona@example.com", locale: "ar" });
    expect(headers.get("x-forwarded-for")).toBe("203.0.113.9");
  });

  it.each([
    [429, "too_many"],
    [400, "email"],
  ])("passes the backend's %s %s on", async (status, code) => {
    backend.answer("POST /store/newsletter", status, { code, message: "m" });
    const response = await signUp({ email: "mona@example.com" });
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error: code });
  });

  it("says try again when the backend fails", async () => {
    backend.answer("POST /store/newsletter", 500, { message: "down" });
    const response = await signUp({ email: "mona@example.com" });
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "try_again" });
  });

  it.each([["not json"], [{ email: 42 }], [{ email: `${"x".repeat(250)}@b.co` }]])(
    "refuses %j, and asks nothing",
    async (body) => {
      const response = await signUp(body);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "invalid" });
      expect(backend.calls()).toEqual([]);
    },
  );
});
