import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readRecent, RECENT_KEY, remember } from "./recent.ts";

// T124, research R14, FR-043: the last pieces a shopper opened, kept only in their own browser.
beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("recently viewed", () => {
  it("keeps the newest first, each once", () => {
    for (const id of ["sofa", "table", "bed", "sofa"]) remember(id);
    expect(readRecent()).toEqual(["sofa", "bed", "table"]);
    expect(localStorage.getItem(RECENT_KEY)).toBe('["sofa","bed","table"]');
    expect(RECENT_KEY).toBe("casamia:recent");
  });

  it("keeps the last eight", () => {
    for (let i = 1; i <= 10; i++) remember(`p${String(i)}`);
    expect(readRecent()).toEqual(["p10", "p9", "p8", "p7", "p6", "p5", "p4", "p3"]);
  });

  it.each(["", "sofa", "{}", "null", "[1,null]"])("starts again when it holds %j", (kept) => {
    localStorage.setItem(RECENT_KEY, kept);
    expect(readRecent()).toEqual([]);
    remember("sofa");
    expect(readRecent()).toEqual(["sofa"]);
  });

  it("is empty, and no error, when the browser keeps nothing", () => {
    const refuse = () => {
      throw new DOMException("The operation is insecure.", "SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse });
    expect(() => {
      remember("sofa");
    }).not.toThrow();
    expect(readRecent()).toEqual([]);
  });
});
