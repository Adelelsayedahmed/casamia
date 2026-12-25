"use client";
// The page Paymob sends the customer back to after a payment the team asked for (feature 004,
// contracts/routes.md; Adel's pick 4 A, 25 Dec 2026): Confirming, then the payment's own page,
// which thanks them once paid, or says the payment didn't go through. It takes this page's place,
// so Back doesn't return here. Only the shop's answer counts (it asks Paymob itself): nothing
// Paymob put in the address is read.
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useCallback } from "react";
import { Confirming } from "@/components/checkout/Confirming";
import { requestState } from "@/lib/pay/client";
import { paths } from "@/lib/routes";

export function PayingRequest({ id, requestKey }: { id: string; requestKey: string }) {
  const t = useTranslations("pay");
  const locale = useLocale();
  const router = useRouter();
  const page = paths.pay(id, requestKey);

  const ask = useCallback(async () => {
    const answer = await requestState(`/api${page}`, locale);
    // A wrong link: the payment's page says so.
    if ("error" in answer) return answer.error === "not_found" ? `/${locale}${page}` : null;
    if (answer.state === "pending") return null;
    return `/${locale}${page}${answer.state === "failed" ? "?payment=failed" : ""}`;
  }, [locale, page]);
  const go = useCallback(
    (address: string) => {
      router.replace(address);
    },
    [router],
  );

  return (
    <Confirming
      ask={ask}
      go={go}
      longNote={t("waitLongNote")}
      onward={{ href: page, label: t("back") }}
    />
  );
}
