import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetMeasuring } from "@/test/measure";
import { choiceOf, choiceValue, keepChoice, onChoice, readChoice, toAsk } from "./consent";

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
const yes = { measuring: true, adverts: true };
const no = { measuring: false, adverts: false };

describe("the cookie's value", () => {
  it("is what was asked, the two answers and the day, and reads back", () => {
    for (const [choice, value] of [
      [{ measuring: true, adverts: false }, "1.10.2027-01-15"],
      [{ measuring: false, adverts: true }, "1.01.2027-01-15"],
      [no, "1.00.2027-01-15"],
      // Adverts were not asked about.
      [{ measuring: true, adverts: null }, "1.1-.2027-01-15"],
      [{ measuring: null, adverts: false }, "1.-0.2027-01-15"],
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

describe("what is left to ask", () => {
  const both = { google: "G-1", meta: "2" };
  it("is all of it without a choice, and nothing once it was answered", () => {
    expect(toAsk(null, both)).toBe(true);
    expect(toAsk(no, both)).toBe(false);
    expect(toAsk({ measuring: true, adverts: null }, { google: "G-1", meta: "" })).toBe(false);
  });

  it("is a service that was set up since", () => {
    expect(toAsk({ measuring: true, adverts: null }, both)).toBe(true);
    expect(toAsk({ measuring: null, adverts: false }, both)).toBe(true);
  });
});

describe("keeping a choice", () => {
  it("writes the cookie at once, tells who listens, and asks the shop to write it again", () => {
    const heard = vi.fn();
    const stop = onChoice(heard);
    expect(readChoice()).toBe("");
    keepChoice(yes);
    expect(heard).toHaveBeenCalledOnce();
    expect(document.cookie).toMatch(/casamia_consent=1\.11\.\d{4}-\d\d-\d\d/);
    expect(choiceOf(readChoice())).toEqual(yes);
    const [path, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    // The cookie itself goes with it: there is nothing else to say.
    expect([path, init.method, init.body]).toEqual(["/api/cookie-choice", "POST", undefined]);

    // Another tab may have answered: this one looks again when it is looked at.
    window.dispatchEvent(new Event("focus"));
    document.dispatchEvent(new Event("visibilitychange"));
    expect(heard).toHaveBeenCalledTimes(3);

    stop();
    keepChoice(no);
    window.dispatchEvent(new Event("focus"));
    expect(heard).toHaveBeenCalledTimes(3);
    expect(choiceOf(readChoice())).toEqual(no);
  });

  it("is for 6 months, for every page, and over https alone where the site is", () => {
    const written = vi.spyOn(document, "cookie", "set");
    keepChoice(no);
    expect(written).toHaveBeenCalledWith(
      expect.stringMatching(
        /^casamia_consent=1\.00\.[\d-]+; Path=\/; Max-Age=15724800; SameSite=lax$/,
      ),
    );
    vi.stubGlobal("location", { protocol: "https:" });
    keepChoice(no);
    expect(written).toHaveBeenLastCalledWith(expect.stringMatching(/SameSite=lax; Secure$/));
  });

  it("never lets the answer to an earlier choice win over a later one", async () => {
    const answers: (() => void)[] = [];
    fetchMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          const cookie = document.cookie;
          // As a browser does with an answer that was on its way: it writes its cookie.
          answers.push(() => {
            document.cookie = `${cookie}; Path=/`;
            resolve(Response.json({}));
          });
        }),
    );
    keepChoice(yes);
    const [, first] = fetchMock.mock.calls[0] as [string, RequestInit];
    keepChoice(no);
    expect(first.signal?.aborted).toBe(true);
    answers[1]?.();
    answers[0]?.();
    expect(choiceOf(readChoice())).toEqual(yes);
    await vi.waitFor(() => {
      expect(choiceOf(readChoice())).toEqual(no);
    });
  });

  it("holds while the page is open when the browser keeps no cookies and the shop is away", () => {
    fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError("offline")));
    vi.spyOn(document, "cookie", "set").mockImplementation(() => undefined);
    keepChoice({ measuring: true, adverts: false });
    expect(document.cookie).toBe("");
    expect(choiceOf(readChoice())).toEqual({ measuring: true, adverts: false });
  });
});
