"use client";
// "Pay EGP 25,547" (feature 004, contracts/routes.md): asks the shop for Paymob's page and goes
// there. A link paid, ended or replaced meanwhile: the page is drawn again and says so. It waits
// while the shop answers, and a second press meanwhile sends nothing.
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { startPayment } from "@/lib/pay/client";

interface Props {
  /** The link's route, `/api/pay/{id}/{key}`. */
  path: string;
  label: string;
  /** Paymob sent the customer back without a payment. */
  failed: boolean;
}

export function PayButton({ path, label, failed }: Props) {
  const t = useTranslations("pay");
  const locale = useLocale();
  const router = useRouter();
  const busy = useRef(false);
  const [waiting, setWaiting] = useState(false);
  const [problem, setProblem] = useState<"failed" | "off" | "tryAgain" | null>(
    failed ? "failed" : null,
  );

  const pay = async () => {
    if (busy.current) return;
    busy.current = true;
    setWaiting(true);
    setProblem(null);
    const answer = await startPayment(path, locale);
    if ("paymobUrl" in answer) {
      // Still waiting while the browser leaves for Paymob's page.
      router.push(answer.paymobUrl);
      return;
    }
    busy.current = false;
    setWaiting(false);
    if (answer.error === "ended" || answer.error === "not_found") router.refresh();
    else setProblem(answer.error === "online_unavailable" ? "off" : "tryAgain");
  };

  return (
    <>
      <div role="alert">
        {problem !== null && (
          <p className="mb-4 bg-paper2 px-[18px] py-3.5 text-[14.5px]">{t(problem)}</p>
        )}
      </div>
      <button
        type="button"
        aria-busy={waiting}
        onClick={() => {
          void pay();
        }}
        className="min-h-12 bg-ink px-7 py-3 text-[15px] text-paper aria-busy:opacity-70"
      >
        {label}
      </button>
    </>
  );
}
