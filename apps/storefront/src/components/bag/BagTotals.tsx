// The bag's summary (feature 003, docs/homepage-design.md "The bag", option A): the pieces that can
// be ordered and their amount, delivery added at checkout, the total and the VAT it includes, all
// the backend's (contracts/pricing.md), and "Checkout". The code field opens the summary, and a
// coupon's discount has its own line (US5, Adel's picks B and A, 23 Dec 2026). While a piece can
// no longer be ordered, "Checkout" is pale and says why (FR-008). Small text here is ink: grey on paper2 is below 4.5:1
// (docs/homepage-design.md, Tokens).
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/components/ui/Link";
import type { BagAnswer } from "@/lib/bag/client";
import type { BagView } from "@/lib/bag/schema";
import { formatPrice } from "@/lib/format/price";
import { paths } from "@/lib/routes";
import { CouponField } from "./CouponField";

const BUTTON = "mt-6 block w-full py-[18px] text-center text-[13px] tracking-[.14em] uppercase";

function Row({
  label,
  children,
  total = false,
}: {
  label: string;
  children: ReactNode;
  total?: boolean;
}) {
  return (
    <div
      className={`flex justify-between gap-4 py-[9px] ${total ? "mt-2 border-t border-line pt-4 font-medium" : ""}`}
    >
      <dt>{label}</dt>
      <dd className={total ? "text-[17px]" : ""}>{children}</dd>
    </div>
  );
}

interface Props {
  bag: BagView;
  onApplyCode: (code: string) => Promise<BagAnswer>;
  onRemoveCode: () => Promise<BagAnswer>;
}

export function BagTotals({ bag, onApplyCode, onRemoveCode }: Props) {
  const t = useTranslations("bag");
  const locale = useLocale();
  const ready = bag.lines.filter((line) => line.unavailable === null);
  const blocked = ready.length < bag.lines.length;
  return (
    <div className="bg-paper2 px-5 py-[26px] desktop:px-[34px] desktop:pt-[34px] desktop:pb-[30px]">
      <h2 className="mb-3.5 font-serif text-[28px] leading-none font-light">{t("summary")}</h2>
      <CouponField bag={bag} onApply={onApplyCode} onRemove={onRemoveCode} />
      <dl>
        <Row label={t("subtotal", { count: ready.reduce((sum, line) => sum + line.quantity, 0) })}>
          {formatPrice(bag.pieces, locale)}
        </Row>
        {bag.coupon !== null && (
          <Row label={t("discount", { code: bag.coupon.code })}>
            <bdi>− {formatPrice(bag.coupon.discount, locale)}</bdi>
          </Row>
        )}
        <Row label={t("delivery")}>{t("atCheckout")}</Row>
        <Row label={t("total")} total>
          {formatPrice(bag.total, locale)}
        </Row>
      </dl>
      <p className="mt-0.5 text-[13px]">{t("vat", { vat: formatPrice(bag.vat, locale) })}</p>
      {blocked ? (
        <>
          <p className="mt-[22px] text-[13.5px] font-medium">{t("blocked")}</p>
          <button
            type="button"
            disabled
            className={`${BUTTON} mt-3 border border-line bg-paper2 text-mute`}
          >
            {t("checkout")}
          </button>
        </>
      ) : (
        <Link href={paths.checkout} className={`${BUTTON} bg-ink text-paper`}>
          {t("checkout")}
        </Link>
      )}
    </div>
  );
}
