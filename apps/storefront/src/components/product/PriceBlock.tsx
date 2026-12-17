// The chosen choice's price (FR-034), in the page's language, with "VAT included" beside it; on
// sale, the regular price struck through beside the sale price, as on the cards. The parts have real
// spaces between them: without, Arabic letters join across the two words.
import { useLocale, useTranslations } from "next-intl";
import type { Choice } from "@/lib/catalog/choice";
import { formatPrice } from "@/lib/format/price";
import type { ShownPrice } from "./useCustomPrice";

const LINE = "mt-[22px] text-[19px]";

export function PriceBlock({ choice }: { choice: Choice }) {
  const t = useTranslations();
  const locale = useLocale();
  const price = formatPrice(choice.priceEgp, locale);
  const regular = formatPrice(choice.regularPriceEgp, locale);
  return (
    <p className={LINE}>
      {choice.onSale ? (
        <>
          <span className="sr-only">{t("shop.salePrice", { price })}</span>
          <span aria-hidden="true" className="whitespace-nowrap">
            {price}
          </span>{" "}
          <s className="ms-1.5 whitespace-nowrap text-[15px] text-mute">
            <span className="sr-only">{t("shop.regularPrice", { price: regular })}</span>
            <span aria-hidden="true">{regular}</span>
          </s>
        </>
      ) : (
        <span className="whitespace-nowrap">{price}</span>
      )}{" "}
      <span className="ms-1.5 text-[13px] text-mute">{t("product.vat")}</span>
    </p>
  );
}

/**
 * A custom size's price in the same place (US4): the amount the backend worked out; lighter while
 * the next one is on its way; or, without a price, the reason. Screen readers hear a price once it
 * has settled.
 */
export function CustomPrice({ price, tryAgain }: { price: ShownPrice; tryAgain: () => void }) {
  const t = useTranslations("product");
  const locale = useLocale();
  const asking = price.status === "asking";
  const amount = asking ? price.last : price.status === "priced" ? price.amount : null;
  return (
    <div aria-live="polite" aria-busy={asking} className={LINE}>
      {asking && amount === null && <span className="sr-only">{t("pricing")}</span>}
      {(asking || amount !== null) && (
        <p className={asking ? "opacity-40" : ""}>
          <span className="whitespace-nowrap">
            {amount === null ? <span aria-hidden="true">…</span> : formatPrice(amount, locale)}
          </span>{" "}
          <span className="ms-1.5 text-[13px] text-mute">{t("vat")}</span>
        </p>
      )}
      {price.status === "outside_limits" && <p>{t("quoted")}</p>}
      {price.status === "failed" && (
        <p>
          {t("noPrice")}{" "}
          <button type="button" onClick={tryAgain} className="border-b border-current pb-px">
            {t("tryAgain")}
          </button>
        </p>
      )}
    </div>
  );
}
