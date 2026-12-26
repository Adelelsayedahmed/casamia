// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { daysWith } from "@/test/booking";
import { useBackend } from "@/test/handlers";
import { GET } from "./route";

// Feature 005 T071, contracts/routes.md: GET /api/booking/times gives the backend's days and times,
// never cached, or says that they can't be had.
const backend = useBackend();
const ask = () => GET(new NextRequest("https://shop.example/api/booking/times?locale=ar"));

describe("GET /api/booking/times", () => {
  it("answers the days and times as the backend has them, never cached", async () => {
    const days = daysWith(["2026-12-13", "2026-12-14 15:00"]);
    backend.answer("GET /store/consultations/times", 200, { days });
    const response = await ask();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ days });
    expect(backend.calls()).toEqual(["GET /store/consultations/times"]);
  });

  it.each([
    [
      "fails",
      () => {
        backend.answer("GET /store/consultations/times", 500);
      },
    ],
    [
      "is down",
      () => {
        backend.down("GET /store/consultations/times");
      },
    ],
    [
      "has no days",
      () => {
        backend.answer("GET /store/consultations/times", 200, { days: [] });
      },
    ],
    [
      "says something else",
      () => {
        backend.answer("GET /store/consultations/times", 200, {});
      },
    ],
  ])("says try again when the backend %s", async (_, set) => {
    set();
    const response = await ask();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "try_again" });
  });
});
