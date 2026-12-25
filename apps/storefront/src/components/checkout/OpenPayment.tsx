"use client";
// A payment open on Paymob's page (feature 004, FR-005; docs/homepage-design.md "Paying online",
// question 2 A), on checkout and the bag: until when the bag is kept as it is, "Return to payment"
// to Paymob's same page while it can still be paid, and "Pay on delivery instead", which lets go of
// the payment. It waits while
// the shop answers, and a second press meanwhile sends nothing.
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import type { OpenBagPayment } from "@/lib/bag/schema";
import { clockTime } from "@/lib/dates";

interface Props {
  payment: OpenBagPayment;
  onRelease: () => Promise<void>;
}

export function OpenPayment({ payment, onRelease }: Props) {
  const t = useTranslations("checkout");
  const busy = useRef(false);
  const [waiting, setWaiting] = useState(false);

  const release = async () => {
    if (busy.current) return;
    busy.current = true;
    setWaiting(true);
    try {
      await onRelease();
    } finally {
      busy.current = false;
      setWaiting(false);
    }
  };

  return (
    <div className="mt-6 max-w-[70ch] border-s-[3px] border-ink bg-paper2 px-[18px] py-3.5">
      <p>{t("open", { time: clockTime(payment.until) })}</p>
      <div className="mt-2.5 flex flex-wrap items-center gap-x-[18px] gap-y-2.5">
        {payment.paymobUrl !== null && (
          <a href={payment.paymobUrl} className="bg-ink px-[18px] py-2.5 text-[14.5px] text-paper">
            {t("returnToPayment")}
          </a>
        )}
        <button
          type="button"
          aria-busy={waiting}
          onClick={() => {
            void release();
          }}
          className="border-b border-current pb-px text-[14.5px]"
        >
          {t("payOnDelivery")}
        </button>
      </div>
    </div>
  );
}
