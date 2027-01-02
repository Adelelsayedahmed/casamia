"use client";
// The page Paymob sends the shopper back to (feature 004, research R6, contracts/routes.md):
// Confirming, for the bag's payment. Placed, the order's page opens with the thank-you; failed,
// checkout says so; let go of, checkout; the bag gone, the bag; after 2 minutes, "View bag". Only
// the shop's answer counts (it asks Paymob itself): nothing Paymob put in the address is read.
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useCallback } from "react";
import { countPlaced, paymentState } from "@/lib/checkout/client";
import { paths } from "@/lib/routes";
import { Confirming } from "./Confirming";

export function Paying() {
  const t = useTranslations("paying");
  const locale = useLocale();
  const router = useRouter();

  const ask = useCallback(async () => {
    const answer = await paymentState(locale);
    if (!("state" in answer)) return answer.error === "no_bag" ? `/${locale}${paths.bag}` : null;
    if (answer.state === "placed") return countPlaced(answer);
    if (answer.state === "failed") return `/${locale}${paths.checkout}?payment=failed`;
    if (answer.state === "none") return `/${locale}${paths.checkout}`;
    return null;
  }, [locale]);
  const go = useCallback(
    (address: string) => {
      router.push(address);
    },
    [router],
  );

  return (
    <Confirming
      ask={ask}
      go={go}
      longNote={t("waitLongNote")}
      onward={{ href: paths.bag, label: t("viewBag") }}
    />
  );
}
