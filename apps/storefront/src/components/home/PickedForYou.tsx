// "Picked for you" (FR-031): product cards on paper2 with a photo, name, material and price in the
// page's language ("EGP 48,000" / "48,000 ج.م"). Which products: admin content. Small text on
// paper2 stays ink: grey (mute) is under 4.5:1 there (homepage-design.md "Tokens").
import { useLocale, useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import { Link } from "@/components/ui/Link";
import { Photo } from "@/components/ui/Photo";
import { formatPrice } from "@/lib/format/price";
import { paths } from "@/lib/routes";
import { columns } from "./CardSection";
import { SectionHead } from "./SectionHead";

export interface PickedProduct {
  name: string;
  material: string;
  priceEgp: number;
  image: { src: string; alt: string; focus?: string | undefined };
  href: string;
}

interface Props {
  products: PickedProduct[];
}

export function PickedForYou({ products }: Props) {
  const t = useTranslations("home");
  const locale = useLocale();
  if (products.length === 0) return null;
  const cols = columns(products.length);
  return (
    <section
      data-section="picked"
      aria-labelledby="picked-title"
      className="bg-paper2 pt-20 pb-[90px] desktop:pt-[130px] desktop:pb-[150px]"
    >
      <SectionHead
        id="picked-title"
        title={t("picked")}
        link={{ label: t("viewAll"), href: paths.shop }}
      />
      <ul
        style={{ "--cols": cols } as CSSProperties}
        className="mx-auto grid max-w-content grid-cols-2 gap-x-3 gap-y-[22px] px-gutter-mobile desktop:grid-cols-[repeat(var(--cols),minmax(0,1fr))] desktop:gap-[18px] desktop:px-gutter"
      >
        {/* Keyed by place: the owner may pick one photo or product twice, and the order never changes on the page. */}
        {products.map((product, i) => (
          <li key={i}>
            <Link href={product.href} className="group block">
              <Photo
                src={product.image.src}
                alt={product.image.alt}
                focus={product.image.focus}
                sizes={`(min-width: 1800px) ${String(Math.round(1800 / cols))}px, (min-width: 1001px) ${String(Math.round(100 / cols))}vw, 50vw`}
                className="reveal aspect-[4/5]"
              />
              <span className="mt-3.5 flex flex-col gap-0.5 text-[14.5px] desktop:flex-row desktop:justify-between desktop:gap-3 large:text-base">
                <span>
                  {product.name}
                  <span className="block text-[13.5px] font-light large:text-[15px]">
                    {product.material}
                  </span>
                </span>
                <span className="whitespace-nowrap">{formatPrice(product.priceEgp, locale)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
