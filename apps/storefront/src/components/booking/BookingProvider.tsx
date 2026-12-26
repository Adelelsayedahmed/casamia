"use client";
// The booking drawer for the whole site (FR-033): every "Book a free consultation" button opens
// it, at the place the button gives (the designer's button: the showroom). The drawer is drawn
// only while open, and a new one starts on its form.
import { useTranslations } from "next-intl";
import { createContext, type ReactNode, useContext, useState } from "react";
import type { Place } from "@/lib/booking/schema";
import { BookingDrawer } from "./BookingDrawer";
import { outlinedButton } from "./fields";

const OpenBooking = createContext<((place: Place) => void) | null>(null);

interface Props {
  /** The shop's WhatsApp number (digits) for a request that can't be sent; "" for none. */
  whatsApp?: string;
  children: ReactNode;
}

export function BookingProvider({ whatsApp = "", children }: Props) {
  const [place, setPlace] = useState<Place | null>(null);
  return (
    <OpenBooking.Provider value={setPlace}>
      {children}
      {place !== null && (
        <BookingDrawer
          place={place}
          whatsApp={whatsApp}
          onClose={() => {
            setPlace(null);
          }}
        />
      )}
    </OpenBooking.Provider>
  );
}

interface ButtonProps {
  /** The place picked when the drawer opens. */
  place?: Place;
}

/** The outlined "Book a free consultation" button (mockup `.btn`). */
export function BookButton({ place = "showroom" }: ButtonProps) {
  const open = useContext(OpenBooking);
  const t = useTranslations("booking");
  if (open === null) throw new Error("BookButton must be inside a BookingProvider");
  return (
    <button
      type="button"
      onClick={() => {
        open(place);
      }}
      className={outlinedButton}
    >
      {t("open")}
    </button>
  );
}
