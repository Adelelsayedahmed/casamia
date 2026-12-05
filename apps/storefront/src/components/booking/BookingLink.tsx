"use client";

import type { CSSProperties, ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import type { PlaceKey } from "@/lib/home-content";
import { links } from "@/lib/planned-routes";
import { useBooking } from "./BookingProvider";

type Props = {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** Preselects where to meet. */
  where?: PlaceKey;
};

/**
 * Every "Book a free consultation" link. With scripts it opens the booking drawer; without them
 * it is a plain link to the showroom page.
 */
export function BookingLink({ children, className, style, where }: Props) {
  const { open } = useBooking();
  return (
    <Link
      href={links.showroom}
      className={className}
      style={style}
      aria-haspopup="dialog"
      onClick={(e) => {
        e.preventDefault();
        open(where, e.currentTarget);
      }}
    >
      {children}
    </Link>
  );
}
