// A product card on the shop pages (docs/homepage-design.md "Shop pages", the pieces B): the piece
// on the solid tile, its name in the serif, the material line and the price under it. On sale: the
// sale price, with the regular price struck through beside it in grey; no badge on the photo.
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/components/ui/Link";
import { type CardPrice, cardPrice } from "@/lib/catalog/listing";
import type { CatalogueProduct } from "@/lib/catalog/snapshot";
import { formatPrice } from "@/lib/format/price";
import { paths } from "@/lib/routes";
import { PieceTile } from "./PieceTile";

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

/** The widths a tile is shown at: a third of the page on computers, half on phones. */
const SIZES = "(min-width: 1800px) 570px, (min-width: 1001px) 33vw, 50vw";
/** A lead piece: two thirds on computers, the whole width on phones. */
const LEAD_SIZES = "(min-width: 1800px) 1140px, (min-width: 1001px) 66vw, 100vw";

interface Props {
  product: CardProduct;
  /** The wide piece that leads a group (ProductGrid). */
  lead?: boolean;
}

export function ProductCard({ product, lead = false }: Props) {
  const t = useTranslations("shop");
  const locale = useLocale();
  const { priceEgp, regularPriceEgp, onSale } = product.price;
  const price = formatPrice(priceEgp, locale);
  const regular = formatPrice(regularPriceEgp, locale);
  return (
    <Link href={paths.product(product.handle)} className="group block">
      <PieceTile
        src={product.photo?.url ?? null}
        alt={product.photo?.alt ?? product.name}
        sizes={lead ? LEAD_SIZES : SIZES}
        // On computers a lead tile is as tall as the square ones beside it: a third of the grid,
        // less its two gaps.
        className={`reveal ${lead ? "aspect-[4/3] desktop:aspect-auto desktop:h-[calc((100cqw-56px)/3)]" : "aspect-square"}`}
      />
      <span
        className={`mt-3.5 block font-serif leading-[1.1] font-light [overflow-wrap:anywhere] desktop:mt-[22px] desktop:text-[30px] large:text-[34px] ${lead ? "text-[32px]" : "text-[22px]"}`}
      >
        {product.name}
      </span>
      {product.materialLine !== null && (
        <span className="mt-1.5 block text-[13px] text-mute desktop:mt-2 desktop:text-[14.5px] large:text-base">
          {product.materialLine}
        </span>
      )}
      <span className="mt-1.5 block text-[13px] desktop:mt-[11px] desktop:text-[15px] large:text-[17px]">
        {onSale ? (
          <>
            <span className="sr-only">{t("salePrice", { price })}</span>
            <span aria-hidden="true" className="whitespace-nowrap">
              {price}
            </span>{" "}
            <s className="ms-1.5 whitespace-nowrap text-mute">
              <span className="sr-only">{t("regularPrice", { price: regular })}</span>
              <span aria-hidden="true">{regular}</span>
            </s>
          </>
        ) : (
          <span className="whitespace-nowrap">{price}</span>
        )}
      </span>
    </Link>
  );
}
