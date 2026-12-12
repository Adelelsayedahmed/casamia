import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { describe, expect, it } from "vitest";
import { useFocusTrap } from "./useFocusTrap";

function Dialog() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, open);
  return (
    <>
      <button
        onClick={() => {
          setOpen(true);
        }}
      >
        Open
      </button>
      {open && (
        <div ref={ref} tabIndex={-1} data-testid="dialog">
          <a href="#a">First</a>
          <span>text</span>
          <button
            onClick={() => {
              setOpen(false);
            }}
          >
            Last
          </button>
        </div>
      )}
    </>
  );
}

describe("useFocusTrap", () => {
  it("focuses the first control, keeps Tab inside, and gives focus back on close", async () => {
    const user = userEvent.setup();
    render(<Dialog />);
    await user.click(screen.getByRole("button", { name: "Open" }));
    const first = screen.getByRole("link", { name: "First" });
    const last = screen.getByRole("button", { name: "Last" });
    expect(document.activeElement).toBe(first);
    await user.tab();
    expect(document.activeElement).toBe(last);
    await user.tab();
    expect(document.activeElement).toBe(first);
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(last);
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(first);
    await user.keyboard("a");
    expect(document.activeElement).toBe(first);
    await user.click(last);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Open" }));
  });

  it("keeps Tab inside after a click on text in the dialog", async () => {
    const user = userEvent.setup();
    render(<Dialog />);
    await user.click(screen.getByRole("button", { name: "Open" }));
    const dialog = screen.getByTestId("dialog");
    await user.click(screen.getByText("text"));
    expect(document.activeElement).toBe(dialog);
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Last" }));
    await user.click(screen.getByText("text"));
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "First" }));
  });
});
