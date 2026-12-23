// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { useBackend } from "@/test/handlers";
import { POST } from "./route";

// T110, contracts/routes.md: POST /api/account/sign-in-link asks the backend for a link in the
// page's language, with the shopper's address; the same answer for any email.
const backend = useBackend();
const ask = (body: unknown, forwarded?: string) =>
  POST(
    new NextRequest("https://shop.example/api/account/sign-in-link?locale=ar", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
      headers: forwarded === undefined ? {} : { "x-forwarded-for": forwarded },
    }),
  );

describe("POST /api/account/sign-in-link", () => {
  it("asks for the link, the email trimmed, with next, the piece to save and the address", async () => {
    backend.answer("POST /store/sign-in-links", 202);
    const response = await ask(
      { email: " mona@example.com ", next: "/ar/checkout", save: "prod_sofa" },
      "203.0.113.9, 10.0.0.1",
    );
    expect(response.status).toBe(202);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({});
    const { body, headers } = backend.sent();
    expect(body).toEqual({
      email: "mona@example.com",
      next: "/ar/checkout",
      save: "prod_sofa",
      locale: "ar",
    });
    expect(headers.get("x-forwarded-for")).toBe("203.0.113.9");
  });

  it("passes the backend's refusal on with its status", async () => {
    backend.answer("POST /store/sign-in-links", 429, { code: "too_many", message: "m" });
    const response = await ask({ email: "mona@example.com" });
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: "too_many" });
  });

  it.each([["not json"], [{ email: 42 }], [{ email: "a@b.co", save: "x".repeat(101) }]])(
    "refuses %j, and asks nothing",
    async (body) => {
      const response = await ask(body);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "invalid" });
      expect(backend.calls()).toEqual([]);
    },
  );
});
