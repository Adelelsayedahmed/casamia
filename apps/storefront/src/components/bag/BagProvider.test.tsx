import { act, fireEvent, renderHook, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { testBag, testLine } from "@/test/bag";
import { renderIn } from "@/test/intl";
import { useShowAdded } from "./BagProvider";

// T016: the "added" panel is the site's (SiteShell): any part of a page opens it, and it is gone
// once closed. A part that opens it outside the site is a mistake to catch at once.
function Opener() {
  const showAdded = useShowAdded();
  return (
    <button
      type="button"
      onClick={() => {
        showAdded({ line: testLine(), bag: testBag() });
      }}
    >
      Open
    </button>
  );
}

describe("BagProvider", () => {
  it("opens the panel from any part of the page and takes it away once closed", () => {
    renderIn("en", <Opener />);
    expect(screen.queryByRole("dialog")).toBeNull();
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Open" }));
    });
    expect(screen.getByRole("dialog", { name: "Added to your bag" })).toBeTruthy();
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Close" }));
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("needs the site's BagProvider", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => renderHook(() => useShowAdded())).toThrow(
      "useShowAdded must be inside a BagProvider",
    );
  });
});
