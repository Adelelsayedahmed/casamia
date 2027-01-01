"use client";
// "Your order" with "Place order" under it (feature 003, FR-013–FR-015; docs/homepage-design.md
// "Checkout and the order page", option A). The button waits while the shop answers, and a second
// press meanwhile sends nothing (one order, SC-004). What went wrong is said above it, and so is what
// placing the order agrees to (feature 006, FR-010): its links open in a new tab, so nothing typed
// here is lost.
import { useTranslations } from "next-intl";
import { type ReactNode, useRef, useState } from "react";
import { Link } from "@/components/ui/Link";
import { paths } from "@/lib/routes";
import { OrderSummary, type SummaryLine } from "./OrderSummary";

interface Props {
  lines: SummaryLine[];
  together: string | null;
  pieces: number;
  coupon: { code: string; discount: number } | null;
  deliveryFee: number | null;
  deliveryWaived: boolean;
  codeField: ReactNode;
  total: number;
  vat: number;
  /** What went wrong, in words, or null. */
  problem: string | null;
  /** False hides the button: delivery to the governorate picked can't be booked online. */
  canPlace: boolean;
  /** Paying online (feature 004): "Place order and pay". */
  online?: boolean;
  onPlace: () => Promise<void>;
}

export function Place({ problem, canPlace, online = false, onPlace, ...summary }: Props) {
  const t = useTranslations("checkout");
  const busy = useRef(false);
  const [waiting, setWaiting] = useState(false);

  const toRead = (href: string) => (words: ReactNode) => (
    <Link href={href} target="_blank" className="border-b border-current pb-px">
      {words}
      <span className="sr-only"> {t("newTab")}</span>
    </Link>
  );

  const place = async () => {
    if (busy.current) return;
    busy.current = true;
    setWaiting(true);
    try {
      await onPlace();
    } finally {
      busy.current = false;
      setWaiting(false);
    }
  };

  return (
    <OrderSummary {...summary}>
      <p
        role="alert"
        className="mt-[18px] border border-ink px-4 py-3.5 text-[14.5px] empty:hidden"
      >
        {problem}
      </p>
      {canPlace && (
        <>
          <p className="mt-[22px] text-[13.5px]">
            {t.rich("agree", { terms: toRead(paths.terms), returns: toRead(paths.returns) })}
          </p>
          <button
            type="button"
            disabled={waiting}
            aria-busy={waiting}
            onClick={() => {
              void place();
            }}
            className="mt-3.5 block w-full bg-ink py-[17px] text-center text-[13px] tracking-[.12em] text-paper uppercase disabled:opacity-70 rtl:text-[15px] rtl:tracking-normal"
          >
            {waiting ? t("placing") : online ? t("placePay") : t("place")}
          </button>
        </>
      )}
    </OrderSummary>
  );
}
