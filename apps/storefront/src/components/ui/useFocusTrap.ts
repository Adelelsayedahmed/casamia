// Keeps keyboard focus inside an open dialog (the phone menu, the booking drawer), and gives it
// back to the element that opened it when the dialog closes (WCAG 2.4.3, FR-022). The dialog has
// tabIndex -1, so a click on its text focuses the dialog itself, not the page behind it; Tab then
// goes to its first control, and Shift+Tab is sent to its last one here.
import { type RefObject, useEffect } from "react";

const focusable =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function useFocusTrap(ref: RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    const container = ref.current;
    if (!active || !container) return;
    // In an HTML page the focused element is an HTML element (or none).
    const opener = document.activeElement as HTMLElement | null;
    const items = () => [...container.querySelectorAll<HTMLElement>(focusable)];
    items()[0]?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Tab") return;
      const list = items();
      const first = list[0];
      const last = list.at(-1);
      const atStart = document.activeElement === first || document.activeElement === container;
      if (event.shiftKey && atStart) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }

    container.addEventListener("keydown", onKeyDown);
    return () => {
      container.removeEventListener("keydown", onKeyDown);
      // Unless focus has already gone on to the page, as a search's does to its results.
      const now = document.activeElement;
      if (now === document.body || container.contains(now)) opener?.focus();
    };
  }, [ref, active]);
}
