// A product card on the shop pages (docs/homepage-design.md "Shop pages", card A): the first photo
// at 4:5, the name and material line at the start, the price at the end. On sale: the sale price,
// with the regular price struck through beneath it in grey; no badge on the photo.
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/components/ui/Link";
import { Photo } from "@/components/ui/Photo";
import { type CardPrice, cardPrice } from "@/lib/catalog/listing";
import type { CatalogueProduct } from "@/lib/catalog/snapshot";
import { formatPrice } from "@/lib/format/price";
import { paths } from "@/lib/routes";

export interface CardProduct {
  handle: string;
  name: string;
  materialLine: string | null;
  photo: { url: string; alt: string } | null;
  price: CardPrice;
}

export function toCard(product: CatalogueProduct): CardProduct {
  const [photo] = product.photos;
  return {
    handle: product.handle,
    name: product.name,
    materialLine: product.materialLine,
    photo: photo === undefined ? null : { url: photo.url, alt: photo.alt },
    price: cardPrice(product),
  };
}

/** The widths a card is shown at: 4 to a row on computers, 2 on phones. */
const SIZES = "(min-width: 1800px) 450px, (min-width: 1001px) 25vw, 50vw";

export function ProductCard({ product }: { product: CardProduct }) {
  const t = useTranslations("shop");
  const locale = useLocale();
  const { priceEgp, regularPriceEgp, onSale } = product.price;
  const price = formatPrice(priceEgp, locale);
  const regular = formatPrice(regularPriceEgp, locale);
  return (
    <Link href={paths.product(product.handle)} className="group block">
      <Photo
        src={product.photo?.url ?? null}
        alt={product.photo?.alt ?? product.name}
        sizes={SIZES}
        className="reveal aspect-[4/5]"
      />
      <span className="mt-3.5 flex flex-col gap-0.5 text-[14.5px] desktop:flex-row desktop:justify-between desktop:gap-3 large:text-base">
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {product.name}
          {product.materialLine !== null && (
            <span className="block text-[13.5px] font-light large:text-[15px]">
              {product.materialLine}
            </span>
          )}
        </span>
        {onSale ? (
          <span className="flex shrink-0 flex-row gap-1.5 whitespace-nowrap desktop:flex-col desktop:items-end desktop:gap-0">
            <span className="sr-only">{t("salePrice", { price })}</span>
            <span aria-hidden="true">{price}</span>
            <s className="font-light text-mute">
              <span className="sr-only">{t("regularPrice", { price: regular })}</span>
              <span aria-hidden="true">{regular}</span>
            </s>
          </span>
        ) : (
          <span className="shrink-0 whitespace-nowrap">{price}</span>
        )}
      </span>
    </Link>
  );
}
