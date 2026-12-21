import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { bagChanged } from "@/lib/bag/count";
import { useBagCount } from "./useBagCount";

// T016, contracts/routes.md "Cookies": "Bag (n)" follows `casamia_bag_n` as the page changes the
// bag.
const setCount = (value: string) => {
  document.cookie = `casamia_bag_n=${value}; path=/`;
};
afterEach(() => {
  document.cookie = "casamia_bag_n=; path=/; max-age=0";
});

describe("useBagCount", () => {
  it("reads the cookie again when the page changes the bag", () => {
    setCount("1");
    const { result, unmount } = renderHook(() => useBagCount());
    expect(result.current).toBe(1);
    setCount("3");
    expect(result.current).toBe(1);
    act(() => {
      bagChanged();
    });
    expect(result.current).toBe(3);
    unmount();
    setCount("5");
    act(() => {
      bagChanged(); // nothing listens any more
    });
    expect(result.current).toBe(3);
  });

  it("reads the cookie again when the shopper comes back from another tab (review finding 6)", () => {
    setCount("1");
    const { result, unmount } = renderHook(() => useBagCount());
    setCount("4"); // another tab added three pieces
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(result.current).toBe(4);
    setCount("6");
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    expect(result.current).toBe(6);
    unmount();
    setCount("7");
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
      window.dispatchEvent(new Event("focus"));
    });
    expect(result.current).toBe(6);
  });
});
