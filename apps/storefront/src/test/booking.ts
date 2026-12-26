// The storefront's own booking routes as the drawer's tests need them (feature 005, contracts/
// routes.md): the 14 days from Friday 11 December 2026 with their five times, the full ones as the
// test says, and an answer to each booking sent.
import { vi } from "vitest";
import type { BookingDay } from "@/lib/booking/schema";

export const TIMES = ["11:00", "13:00", "15:00", "17:00", "19:00"];
const DAYS = Array.from({ length: 14 }, (_, n) => `2026-12-${String(11 + n)}`);

/** The days offered; `full` lists full times ("2026-12-12 15:00") and whole days ("2026-12-13"). */
export const daysWith = (full: string[] = []): BookingDay[] =>
  DAYS.map((day) => ({
    day,
    times: TIMES.map((time) => ({
      time,
      full: full.includes(day) || full.includes(`${day} ${time}`),
    })),
  }));

type Answer = { status: number; body: unknown } | "down";

/** Stands in for the two routes; `answers` holds what they answer, changed as a test needs. */
export function bookingRoutes() {
  const answers: { times: Answer; booking: Answer; ready: Promise<void> } = {
    times: { status: 200, body: { days: daysWith() } },
    booking: { status: 201, body: {} },
    /** What each answer waits for. */
    ready: Promise.resolve(),
  };
  const calls: { path: string; body: unknown }[] = [];
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const path = input as string;
    calls.push({ path, body: JSON.parse((init?.body as string | undefined) ?? "null") });
    const answer = path.startsWith("/api/booking/times") ? answers.times : answers.booking;
    await answers.ready;
    if (answer === "down") throw new TypeError("Failed to fetch");
    return Response.json(answer.body, { status: answer.status });
  });
  return {
    answers,
    fetch: fetchMock,
    /** What was sent as a booking, in order. */
    sent: () => calls.filter(({ path }) => path.startsWith("/api/booking?")),
    /** How many times the days were asked for. */
    asked: () => calls.filter(({ path }) => path.startsWith("/api/booking/times?")).length,
  };
}
