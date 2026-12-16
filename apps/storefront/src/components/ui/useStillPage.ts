// Keeps the page behind still while a dialog covers it (the phone menu, the booking drawer, the
// shop pages' filter panel).
import { useEffect } from "react";

export function useStillPage(active: boolean) {
  useEffect(() => {
    if (!active) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [active]);
}
