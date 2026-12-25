"use client";
// The page Paymob sends the shopper back to (feature 004, research R6, contracts/routes.md;
// docs/homepage-design.md "Paying online", question 3 A): quiet and centred, "Confirming your
// payment…" while it asks the shop every 2 s, for up to 2 minutes. Placed, the order's page opens
// with the thank-you; failed, checkout says so; let go of, checkout; the bag gone, the bag. Still
// pending after 2 minutes, it stops asking and says the email will come, with "View bag". Only the
// shop's answer counts (it asks Paymob itself): nothing Paymob put in the address is read.
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "@/components/ui/Link";
import { paymentState } from "@/lib/checkout/client";
import { paths } from "@/lib/routes";

/** How often the shop is asked, and for how long. */
export const ASK_EVERY_MS = 2_000;
export const WAIT_MS = 120_000;

export function Paying() {
  const t = useTranslations("paying");
  const locale = useLocale();
  const router = useRouter();
  const [long, setLong] = useState(false);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const until = Date.now() + WAIT_MS;
    /** Where the answer sends the shopper, or null to ask again. */
    const next = (answer: Awaited<ReturnType<typeof paymentState>>): string | null => {
      if (!("state" in answer)) return answer.error === "no_bag" ? `/${locale}${paths.bag}` : null;
      if (answer.state === "placed") return answer.address;
      if (answer.state === "failed") return `/${locale}${paths.checkout}?payment=failed`;
      if (answer.state === "none") return `/${locale}${paths.checkout}`;
      return null;
    };
    const ask = async () => {
      const answer = await paymentState(locale);
      if (stopped) return;
      const to = next(answer);
      if (to !== null) {
        router.push(to);
        return;
      }
      // Still pending, or the shop busy or out of reach: asked again, until the wait is over.
      if (Date.now() >= until) {
        setLong(true);
        return;
      }
      timer = setTimeout(() => void ask(), ASK_EVERY_MS);
    };
    void ask();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [locale, router]);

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
        <p className="mt-3.5 text-[15px] text-mute">
          {long ? t("waitLongNote") : t("confirmingNote")}
        </p>
        {long && (
          <Link
            href={paths.bag}
            className="mt-6 inline-block bg-ink px-7 py-3 text-[13px] tracking-[.12em] text-paper uppercase rtl:text-[15px] rtl:tracking-normal"
          >
            {t("viewBag")}
          </Link>
        )}
      </div>
    </div>
  );
}
