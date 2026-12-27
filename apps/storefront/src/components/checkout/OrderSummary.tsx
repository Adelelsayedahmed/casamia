// "Your order" (feature 003, docs/homepage-design.md "Checkout and the order page", option A): each
// piece with its photo, its choice or custom size, when it will be ready and its amount, then the
// pieces, a coupon's discount, the delivery fee (crossed out, then Free, once an offer waives it),
// the total and the VAT it includes, all the backend's (contracts/pricing.md). At checkout the code
// field opens it (US5, Adel's picks B and A, 23 Dec 2026). Checkout puts "Place order" under it; the
// order page shows it beside the order's details. Under the pieces it says that they arrive together
// when some are ready and some are made (feature 005, FR-011). Small text is ink: grey on paper2 is
// below 4.5:1 (Tokens).
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { choiceText, readyText } from "@/components/bag/lineText";
import { PieceTile } from "@/components/catalogue/PieceTile";
import type { BagLine } from "@/lib/bag/schema";
import { formatPrice } from "@/lib/format/price";

export interface SummaryLine extends Pick<
  BagLine,
  | "title"
  | "thumbnail"
  | "options"
  | "customSize"
  | "quantity"
  | "lineTotal"
  | "madeToOrder"
  | "leadTimeWeeks"
> {
  key: string;
  /** Its price before it changed, when checkout was told it had (FR-014). */
  was?: number | undefined;
  /**
   * What follows the piece's words: at checkout, whether it can be returned (feature 005, FR-035); on
   * a delivered order's page, "Write a review" (FR-041).
   */
  after?: ReactNode;
}

interface Props {
  lines: SummaryLine[];
  /** That its pieces arrive together; null when there is nothing to say. */
  together: string | null;
  pieces: number;
  coupon: { code: string; discount: number } | null;
  /** The fee once a governorate with one is picked; null shows a dash. */
  deliveryFee: number | null;
  /** A free-delivery offer waives the fee. */
  deliveryWaived: boolean;
  /** Checkout's code field, at the top. */
  codeField?: ReactNode;
  total: number;
  vat: number;
  children?: ReactNode;
}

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
      className={`flex justify-between gap-3 py-1.5 ${total ? "mt-2.5 border-t border-line pt-3.5 text-[17px] font-medium" : "text-[14.5px]"}`}
    >
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function OrderSummary({
  lines,
  together,
  pieces,
  coupon,
  deliveryFee,
  deliveryWaived,
  total,
  vat,
  codeField,
  children,
}: Props) {
  const t = useTranslations("checkout");
  const bag = useTranslations("bag");
  const locale = useLocale();
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  return (
    <div className="bg-paper2 px-5 py-[26px] desktop:px-[34px] desktop:pt-[34px] desktop:pb-[30px]">
      <h2 className="mb-[18px] font-serif text-[27px] leading-[1.15] font-normal">{t("order")}</h2>
      {codeField}
      <ul>
        {lines.map((line) => {
          const choice = choiceText(line, (size) =>
            bag("customSize", { size: bag("cm", { size }) }),
          );
          return (
            <li
              key={line.key}
              className="mb-[18px] grid grid-cols-[72px_minmax(0,1fr)_auto] items-start gap-3.5 border-b border-line pb-[18px]"
            >
              <PieceTile src={line.thumbnail} alt="" sizes="72px" className="aspect-square" />
              <div className="text-[13px]">
                <h3 className="font-serif text-[19px] leading-[1.15] font-normal break-words">
                  {line.title}
                </h3>
                {choice !== "" && <p className="mt-0.5 break-words">{choice}</p>}
                {line.quantity > 1 && (
                  <p className="mt-0.5">{t("quantity", { count: line.quantity })}</p>
                )}
                <p className="mt-0.5">{readyText(line, bag)}</p>
                {line.was !== undefined && (
                  <p className="mt-0.5 font-medium">
                    {t("priceWas", { price: formatPrice(line.was, locale) })}
                  </p>
                )}
                {line.after}
              </div>
              <p className="text-[14px] whitespace-nowrap">{formatPrice(line.lineTotal, locale)}</p>
            </li>
          );
        })}
      </ul>
      {together !== null && (
        <p className="mb-[18px] border-b border-line pb-[18px] text-[14.5px]">{together}</p>
      )}
      <dl>
        <Row label={bag("subtotal", { count })}>{formatPrice(pieces, locale)}</Row>
        {coupon !== null && (
          <Row label={bag("discount", { code: coupon.code })}>
            <bdi>− {formatPrice(coupon.discount, locale)}</bdi>
          </Row>
        )}
        <Row label={bag("delivery")}>
          {deliveryFee === null ? (
            "—"
          ) : deliveryWaived ? (
            <>
              <del>{formatPrice(deliveryFee, locale)}</del> {t("free")}
            </>
          ) : deliveryFee === 0 ? (
            t("free")
          ) : (
            formatPrice(deliveryFee, locale)
          )}
        </Row>
        <Row label={bag("total")} total>
          {formatPrice(total, locale)}
        </Row>
      </dl>
      <p className="mt-1 text-[13.5px]">{bag("vat", { vat: formatPrice(vat, locale) })}</p>
      {children}
    </div>
  );
}
