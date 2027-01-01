import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetMeasuring } from "@/test/measure";
import { choiceOf, choiceValue, keepChoice, onChoice, readChoice } from "./consent";

// Feature 006 T028, data-model.md D47, FR-016: the choice as a cookie on the visitor's own device.
const now = new Date("2027-01-15T22:30:00Z");
const fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(Response.json({})));
beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fetchMock.mockClear();
  forgetMeasuring();
});

describe("the cookie's value", () => {
  it("is what was asked, the two answers and the day, and reads back", () => {
    for (const [choice, value] of [
      [{ measuring: true, adverts: false }, "1.10.2027-01-15"],
      [{ measuring: false, adverts: true }, "1.01.2027-01-15"],
      [{ measuring: false, adverts: false }, "1.00.2027-01-15"],
    ] as const) {
      expect(choiceValue(choice, now)).toBe(value);
      expect(choiceOf(value)).toEqual(choice);
    }
  });

  it("is no choice when it answered another question, or can't be read", () => {
    for (const value of [
      undefined,
      "",
      "2.11.2027-01-15",
      "1.1.2027-01-15",
      "1.12.2027-01-15",
      "1.11",
      "x1.11.2027-01-15",
      "1.11.2027-01-15;",
    ]) {
      expect(choiceOf(value), value).toBeNull();
    }
  });
});

describe("keeping a choice", () => {
  it("writes the cookie at once, tells who listens, and asks the shop to write it again", () => {
    const heard = vi.fn();
    const stop = onChoice(heard);
    expect(readChoice()).toBe("");
    keepChoice({ measuring: true, adverts: true });
    expect(heard).toHaveBeenCalledOnce();
    expect(document.cookie).toMatch(/casamia_consent=1\.11\.\d{4}-\d\d-\d\d/);
    expect(choiceOf(readChoice())).toEqual({ measuring: true, adverts: true });
    const [path, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect([path, init.method]).toEqual(["/api/cookie-choice", "POST"]);
    expect(JSON.parse(init.body as string)).toEqual({ measuring: true, adverts: true });

    stop();
    keepChoice({ measuring: false, adverts: false });
    expect(heard).toHaveBeenCalledOnce();
    expect(choiceOf(readChoice())).toEqual({ measuring: false, adverts: false });
  });

  it("is for 6 months, for every page, and over https alone where the site is", () => {
    const written = vi.spyOn(document, "cookie", "set");
    keepChoice({ measuring: false, adverts: false });
    expect(written).toHaveBeenCalledWith(
      expect.stringMatching(
        /^casamia_consent=1\.00\.[\d-]+; Path=\/; Max-Age=15724800; SameSite=lax$/,
      ),
    );
    vi.stubGlobal("location", { protocol: "https:" });
    keepChoice({ measuring: false, adverts: false });
    expect(written).toHaveBeenLastCalledWith(expect.stringMatching(/SameSite=lax; Secure$/));
  });

  it("holds while the page is open when the browser keeps no cookies and the shop is away", () => {
    fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError("offline")));
    vi.spyOn(document, "cookie", "set").mockImplementation(() => undefined);
    keepChoice({ measuring: true, adverts: false });
    expect(document.cookie).toBe("");
    expect(choiceOf(readChoice())).toEqual({ measuring: true, adverts: false });
  });
});
