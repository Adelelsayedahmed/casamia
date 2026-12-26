// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { daysWith } from "@/test/booking";
import { useBackend } from "@/test/handlers";
import { POST } from "./route";

// Feature 005 T071, contracts/routes.md: POST /api/booking sends a consultation on in the page's
// language, with the visitor's address for the limit, and answers 201 only once it is kept (FR-022).
const backend = useBackend();
const booking = {
  place: "home",
  plan: "room",
  day: "2026-12-12",
  time: "15:00",
  name: "Mona Adel",
  mobile: "+201012345678",
  email: "mona@example.com",
  note: "A long wall",
};
const send = (body: unknown, forwarded?: string, locale = "ar") =>
  POST(
    new NextRequest(`https://shop.example/api/booking?locale=${locale}`, {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
      headers: forwarded === undefined ? {} : { "x-forwarded-for": forwarded },
    }),
  );

describe("POST /api/booking", () => {
  it("sends the booking on in the page's language, with the visitor's address", async () => {
    backend.answer("POST /store/consultations", 201);
    const response = await send(booking, "203.0.113.9, 10.0.0.1");
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({});
    expect(backend.calls()).toEqual(["POST /store/consultations"]);
    const { body, headers } = backend.sent();
    expect(body).toEqual({ ...booking, locale: "ar" });
    expect(headers.get("x-forwarded-for")).toBe("203.0.113.9");
  });

  it("sends no address when there is none, and the booking as it was typed", async () => {
    backend.answer("POST /store/consultations", 201);
    const bare = { ...booking, email: "", note: "" };
    expect((await send({ ...bare, extra: "dropped" }, undefined, "en")).status).toBe(201);
    const { body, headers } = backend.sent();
    expect(body).toEqual({ ...bare, locale: "en" });
    expect(headers.has("x-forwarded-for")).toBe(false);
  });

  it("passes on that the time was just taken, with the times as they are now", async () => {
    const days = daysWith(["2026-12-12 15:00"]);
    backend.answer("POST /store/consultations", 409, { code: "full", message: "m", days });
    const response = await send(booking);
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "full", days });
  });

  it.each([
    [400, "not_offered"],
    [400, "mobile"],
    [429, "too_many"],
  ])("passes the backend's %s %s on, without days", async (status, code) => {
    backend.answer("POST /store/consultations", status, { code, message: "m" });
    const response = await send(booking);
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error: code });
  });

  it.each([
    [
      "fails",
      () => {
        backend.answer("POST /store/consultations", 500);
      },
    ],
    [
      "is down",
      () => {
        backend.down("POST /store/consultations");
      },
    ],
    // Kept is 201 and nothing else.
    [
      "answers something else",
      () => {
        backend.answer("POST /store/consultations", 200);
      },
    ],
  ])("says try again when the backend %s", async (_, set) => {
    set();
    const response = await send(booking);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "try_again" });
  });

  it.each([
    ["not json"],
    [{}],
    [{ ...booking, place: "garage" }],
    [{ ...booking, name: 4 }],
    [{ ...booking, name: "x".repeat(101) }],
    [{ ...booking, note: "x".repeat(1_001) }],
  ])("refuses %j, and asks nothing", async (body) => {
    const response = await send(body);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid" });
    expect(backend.calls()).toEqual([]);
  });
});
