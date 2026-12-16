// "Picked for you" (FR-031, 002 US6): the first pieces of the collection the owner marks for it, in
// the Shop order, as the shop's own cards: whole pieces on the solid tone, serif names, the price
// in the page's language (Adel, 16 Dec 2026, homepage version B). "View all" opens the collection.
// Without pieces the section is left out.
import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import { type CardProduct, ProductCard } from "@/components/catalogue/ProductCard";
import { columns } from "./columns";
import { SectionHead } from "./SectionHead";

interface Props {
  products: CardProduct[];
  /** The collection's page. */
  href: string;
}

export function PickedForYou({ products, href }: Props) {
  const t = useTranslations("home");
  if (products.length === 0) return null;
  const cols = columns(products.length);
  return (
    <section
      data-section="picked"
      aria-labelledby="picked-title"
      className="pt-20 pb-[90px] desktop:pt-[130px] desktop:pb-[150px]"
    >
      <SectionHead id="picked-title" title={t("picked")} link={{ label: t("viewAll"), href }} />
      <ul
        style={{ "--cols": cols } as CSSProperties}
        className="mx-auto grid max-w-content grid-cols-2 gap-x-3 gap-y-[26px] px-gutter-mobile desktop:grid-cols-[repeat(var(--cols),minmax(0,1fr))] desktop:gap-[18px] desktop:px-gutter"
      >
        {products.map((product) => (
          <li key={product.handle}>
            <ProductCard
              product={product}
              sizes={`(min-width: 1800px) ${String(Math.round(1800 / cols))}px, (min-width: 1001px) ${String(Math.round(100 / cols))}vw, 50vw`}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
