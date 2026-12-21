import { afterEach, describe, expect, it } from "vitest";
import { readCount } from "./count";

// T016, contracts/routes.md "Cookies": "Bag (n)" reads `casamia_bag_n`, which scripts can read.
const setCount = (value: string) => {
  document.cookie = `casamia_bag_n=${value}; path=/`;
};
afterEach(() => {
  document.cookie = "casamia_bag_n=; path=/; max-age=0";
  document.cookie = "other=; path=/; max-age=0";
});

describe("readCount", () => {
  it("is 0 without the cookie", () => {
    expect(readCount()).toBe(0);
  });

  it("reads the number among other cookies", () => {
    document.cookie = "other=7; path=/";
    setCount("12");
    expect(readCount()).toBe(12);
  });

  it.each(["", "-1", "2.5", "abc", "99999"])("is 0 for %j, which is not a count", (value) => {
    setCount(value);
    expect(readCount()).toBe(0);
  });
});
