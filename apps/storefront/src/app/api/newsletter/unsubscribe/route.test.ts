// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { useBackend } from "@/test/handlers";
import { POST } from "./route";

// T136, contracts/routes.md: POST /api/newsletter/unsubscribe sends the link's address and key.
const backend = useBackend();
const leave = (body: unknown) =>
  POST(
    new NextRequest("https://shop.example/api/newsletter/unsubscribe?locale=en", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

describe("POST /api/newsletter/unsubscribe", () => {
  it("sends the address and key, and answers done, never cached", async () => {
    backend.answer("POST /store/newsletter/unsubscribe", 200, {});
    const response = await leave({ email: "mona@example.com", key: "k3y" });
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({});
    expect(backend.sent().body).toEqual({ email: "mona@example.com", key: "k3y" });
  });

  it("passes not_found on", async () => {
    backend.answer("POST /store/newsletter/unsubscribe", 404, { code: "not_found", message: "m" });
    const response = await leave({ email: "mona@example.com", key: "wrong" });
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "not_found" });
  });

  it.each([
    ["not json"],
    [{ email: "mona@example.com" }],
    [{ email: "a@b.co", key: "k".repeat(101) }],
  ])("refuses %j, and asks nothing", async (body) => {
    const response = await leave(body);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid" });
    expect(backend.calls()).toEqual([]);
  });
});
