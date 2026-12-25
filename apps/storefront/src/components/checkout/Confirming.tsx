"use client";
// "Confirming your payment…" (feature 004, research R6; docs/homepage-design.md "Paying online",
// question 3 A), quiet and centred: asks where the payment stands every 2 s, for up to 2 minutes,
// and goes where the answer says. Still pending after that, it stops asking and says the email will
// come, with a way on. For a bag's payment (Paying) and one the team asked for (PayingRequest).
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "@/components/ui/Link";

/** How often the shop is asked, and for how long. */
export const ASK_EVERY_MS = 2_000;
export const WAIT_MS = 120_000;

interface Props {
  /** Where the answer sends the customer, or null to ask again. Kept the same between renders. */
  ask: () => Promise<string | null>;
  /** Goes there. Kept the same between renders. */
  go: (address: string) => void;
  /** After 2 minutes: what happens next, and the way on. */
  longNote: string;
  onward: { href: string; label: string };
}

export function Confirming({ ask, go, longNote, onward }: Props) {
  const t = useTranslations("paying");
  const [long, setLong] = useState(false);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const until = Date.now() + WAIT_MS;
    const again = async () => {
      const to = await ask();
      if (stopped) return;
      if (to !== null) {
        go(to);
        return;
      }
      // Still pending, or the shop busy or out of reach: asked again, until the wait is over.
      if (Date.now() >= until) {
        setLong(true);
        return;
      }
      timer = setTimeout(() => void again(), ASK_EVERY_MS);
    };
    void again();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [ask, go]);

  return (
    <div className="mx-auto max-w-content px-gutter-mobile pt-16 pb-24 desktop:px-gutter desktop:pt-24 desktop:pb-[140px]">
      <div aria-live="polite" className="mx-auto max-w-[520px] text-center">
        {!long && (
          <span
            aria-hidden="true"
            className="mx-auto mb-[18px] block size-[34px] animate-spin rounded-full border-2 border-line border-t-ink motion-reduce:animate-none"
          />
        )}
        <h1 className="font-serif text-[34px] leading-[1.1] font-light desktop:text-[40px]">
          {long ? t("waitLong") : t("confirming")}
        </h1>
        <p className="mt-3.5 text-[15px] text-mute">{long ? longNote : t("confirmingNote")}</p>
        {long && (
          <Link
            href={onward.href}
            className="mt-6 inline-block bg-ink px-7 py-3 text-[13px] tracking-[.12em] text-paper uppercase rtl:text-[15px] rtl:tracking-normal"
          >
            {onward.label}
          </Link>
        )}
      </div>
    </div>
  );
}
