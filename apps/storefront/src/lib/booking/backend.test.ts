// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendEnv } from "@/test/categories";
import { book, readTimes } from "./backend";

// Feature 005 T071: how long the backend is given. A booking given up on too soon would be kept
// while the visitor is told that it was not. What is sent and answered: src/app/api/booking.
const fetchMock = vi.fn<typeof fetch>(
  (_input, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        reject(new DOMException("aborted", "AbortError"));
      });
    }),
);
beforeEach(() => {
  vi.stubEnv("SITE_URL", "https://shop.example");
  for (const [name, value] of Object.entries(backendEnv)) vi.stubEnv(name, value);
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("gives a booking 10 s, then says to try again", async () => {
  const answered = vi.fn();
  const sent = book(
    {
      place: "home",
      plan: "room",
      day: "2026-12-12",
      time: "15:00",
      name: "Mona",
      mobile: "+201012345678",
      email: "",
      note: "",
    },
    "en",
    null,
  );
  void sent.then(answered);
  await vi.advanceTimersByTimeAsync(9_999);
  expect(answered).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(await sent).toEqual({ refused: "try_again", status: 503 });
});

it("gives the days and times 2.5 s, as other pages' calls", async () => {
  const days = readTimes("en");
  await vi.advanceTimersByTimeAsync(2_500);
  expect(await days).toBeNull();
});
