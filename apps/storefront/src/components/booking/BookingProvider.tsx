"use client";

import dynamic from "next/dynamic";
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";
import type { PlaceKey } from "@/lib/home-content";

// Loaded on the first "Book a free consultation", so the page itself stays light (SC-003).
const BookingDrawer = dynamic(() => import("./BookingDrawer").then((m) => m.BookingDrawer), {
  ssr: false,
});

type BookingContextValue = {
  /** Opens the drawer; focus returns to `opener` when it closes (FR-011). */
  open: (where: PlaceKey | undefined, opener: HTMLElement | null) => void;
};

const BookingContext = createContext<BookingContextValue | null>(null);

export function useBooking(): BookingContextValue {
  const value = useContext(BookingContext);
  if (!value) throw new Error("useBooking must be used inside <BookingProvider>");
  return value;
}

/** Holds the booking drawer for the whole page; any "Book a free consultation" link opens it. */
export function BookingProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{
    isOpen: boolean;
    where: PlaceKey;
    opener: HTMLElement | null;
    // Bumped on every open, so the drawer resets its "sent" state like the mockup.
    session: number;
  }>({ isOpen: false, where: "showroom", opener: null, session: 0 });

  const open = useCallback<BookingContextValue["open"]>((where, opener) => {
    setState((s) => ({
      isOpen: true,
      where: where ?? s.where,
      opener,
      session: s.session + 1,
    }));
  }, []);

  const close = useCallback(() => {
    setState((s) => {
      // Return focus to the link that opened the drawer.
      if (s.opener) window.setTimeout(() => s.opener?.focus(), 0);
      return { ...s, isOpen: false };
    });
  }, []);

  const value = useMemo(() => ({ open }), [open]);

  return (
    <BookingContext.Provider value={value}>
      {children}
      {state.session > 0 && (
        <BookingDrawer
          isOpen={state.isOpen}
          initialWhere={state.where}
          session={state.session}
          onClose={close}
        />
      )}
    </BookingContext.Provider>
  );
}
