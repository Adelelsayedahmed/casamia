"use client";
// The bag page's body (feature 003, US1; docs/homepage-design.md "The bag", option A): the title
// and the count, the pieces and, on computers, the summary beside them that stays in view; on phones
// it follows the pieces. A change of quantity or a removal answers the whole bag as the backend now
// has it; what could not be done is said under the title, and the bag is read again so each number
// is the shop's (it may have changed in another tab). A code goes to the shop in the same line. The bag is read again too each time its tab
// is shown, and on opening, signed in, when "Bag (n)" counts otherwise. The last piece removed
// leaves the empty bag.
// While a payment is open on Paymob's page (feature 004; docs/homepage-design.md "Paying online",
// question 2 A), a note says until when the bag is kept, and its pieces and code are locked until
// "Pay on delivery instead" lets go of the payment (the shop refuses changes meanwhile too).
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  applyCode,
  type BagAnswer,
  changeQuantity,
  problemOf,
  readBag,
  removeCode,
} from "@/lib/bag/client";
import { OpenPayment } from "@/components/checkout/OpenPayment";
import { signedIn } from "@/lib/account/signed-in";
import { releasePayment } from "@/lib/checkout/client";
import { readCount } from "@/lib/bag/count";
import type { BagView } from "@/lib/bag/schema";
import { BagLines } from "./BagLines";
import { BagTotals } from "./BagTotals";
import { EmptyBag } from "./EmptyBag";

interface Props {
  bag: BagView;
  /** The shop's WhatsApp number (digits), or "" for none. */
  whatsApp: string;
}

export function BagScreen({ bag: first, whatsApp }: Props) {
  const t = useTranslations("bag");
  const locale = useLocale();
  const router = useRouter();
  const [bag, setBag] = useState(first);
  const [problem, setProblem] = useState<string | null>(null);
  // The changes and readings go to the shop one after another, so its answers come back in the
  // same order and the last one shown is the shop's latest.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const show = (answer: BagAnswer) => {
    if ("bag" in answer) setBag(answer.bag);
  };
  const reread = useEffectEvent(() => {
    queue.current = queue.current.then(async () => {
      show(await readBag(locale));
    });
  });
  useEffect(() => {
    // "Bag (n)" counts what this browser last heard. Signed in, the bag may have changed on
    // another device: read again, it counts the bag's pieces (research R11).
    if (signedIn() && readCount() !== first.count) reread();
    const shown = () => {
      if (document.visibilityState === "visible") reread();
    };
    document.addEventListener("visibilitychange", shown);
    return () => {
      document.removeEventListener("visibilitychange", shown);
    };
  }, []);

  const change = (lineId: string, quantity: number): Promise<void> => {
    queue.current = queue.current.then(async () => {
      setProblem(null);
      const answer = await changeQuantity(locale, lineId, quantity);
      if ("bag" in answer) {
        setBag(answer.bag);
        return;
      }
      setProblem(answer.error);
      // The shop said no: its bag, as it is now, shows the numbers it keeps. When it could not be
      // reached, the numbers it last answered stay.
      if (answer.error !== "try_again") show(await readBag(locale));
    });
    return queue.current;
  };

  /** A code applied or taken off, after the changes made before; the field says what went wrong. */
  const code = (work: () => Promise<BagAnswer>): Promise<BagAnswer> => {
    const answer = queue.current.then(work);
    queue.current = answer.then(show);
    return answer;
  };

  /** "Pay on delivery instead": the bag back, free to change; or the order, paid after all. */
  const release = async () => {
    setProblem(null);
    const answer = await releasePayment(locale);
    if ("address" in answer) router.push(answer.address);
    else if ("bag" in answer) setBag(answer.bag);
    else if (answer.error === "try_again") setProblem(answer.error);
    else show(await readBag(locale));
  };

  const open = bag.payment.open;
  if (bag.lines.length === 0) return <EmptyBag />;
  return (
    <div className="mx-auto max-w-content px-gutter-mobile pt-10 pb-20 desktop:px-gutter desktop:pt-[72px] desktop:pb-[140px]">
      <h1 className="font-serif text-[40px] leading-none font-light desktop:text-[56px]">
        {t("title")}
      </h1>
      <p className="mt-3 text-[14px] text-mute">{t("pieces", { count: bag.count })}</p>
      <p role="alert" className="mt-3 text-[14px] font-medium empty:hidden">
        {problem !== null && t(`errors.${problemOf(problem)}`)}
      </p>
      {bag.payment.open && (
        <>
          <OpenPayment payment={bag.payment} onRelease={release} />
          <p className="mt-3 text-[13.5px] text-mute">{t("locked")}</p>
        </>
      )}
      <div className="mt-6 grid items-start gap-9 desktop:mt-10 desktop:grid-cols-[minmax(0,1fr)_420px] desktop:gap-20">
        <fieldset disabled={open} className="m-0 min-w-0 border-0 p-0 disabled:opacity-55">
          <BagLines
            lines={bag.lines}
            whatsApp={whatsApp}
            onQuantity={change}
            onProblem={setProblem}
          />
        </fieldset>
        <aside className="desktop:sticky desktop:top-[150px]">
          {/* Its code locked while a payment is open; "Checkout" stays a link. */}
          <fieldset disabled={open} className="m-0 min-w-0 border-0 p-0">
            <BagTotals
              bag={bag}
              onApplyCode={(typed) => code(() => applyCode(locale, typed))}
              onRemoveCode={() => code(() => removeCode(locale))}
            />
          </fieldset>
        </aside>
      </div>
    </div>
  );
}
