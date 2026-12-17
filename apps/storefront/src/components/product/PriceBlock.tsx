// The chosen choice's price (FR-034), in the page's language, with "VAT included" beside it; on
// sale, the regular price struck through beside the sale price, as on the cards. The parts have real
// spaces between them: without, Arabic letters join across the two words.
import { useLocale, useTranslations } from "next-intl";
import type { Choice } from "@/lib/catalog/choice";
import { formatPrice } from "@/lib/format/price";

export function PriceBlock({ choice }: { choice: Choice }) {
  const t = useTranslations();
  const locale = useLocale();
  const price = formatPrice(choice.priceEgp, locale);
  const regular = formatPrice(choice.regularPriceEgp, locale);
  return (
    <p className="mt-[22px] text-[19px]">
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
