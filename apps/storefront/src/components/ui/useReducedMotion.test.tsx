import { act, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { prefersReducedMotion } from "@/test/intl";
import { useReducedMotion } from "./useReducedMotion";

function Probe() {
  return <p>{useReducedMotion() ? "still" : "moving"}</p>;
}

describe("useReducedMotion", () => {
  it.each([
    [true, "still"],
    [false, "moving"],
  ])("follows the device setting (reduce: %s)", (reduce, text) => {
    prefersReducedMotion(reduce);
    render(<Probe />);
    expect(screen.getByText(text)).toBeTruthy();
  });

  it("updates when the setting changes and stops listening when unmounted", () => {
    const listeners = prefersReducedMotion(false);
    const { unmount } = render(<Probe />);
    prefersReducedMotion(true);
    act(() => {
      for (const listener of listeners) listener();
    });
    expect(screen.getByText("still")).toBeTruthy();
    unmount();
    expect(listeners.size).toBe(0);
  });

  it("assumes reduced motion on the server", () => {
    expect(renderToString(<Probe />)).toContain("still");
  });
});
