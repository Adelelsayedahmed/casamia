"use client";
// The product page's body (Adel, 17 Dec 2026, layout B; FR-034 to FR-036): the photos, and beside
// them on computers (under them on phones) the details: the category path, the name, the material
// line, the price, the pickers, "Order fabric samples", "Add to bag", then Dimensions, Making and
// Delivery, and last the description and care. The page address alone keeps the choice, as `v`: a
// pick changes it at once, and a shared link or a step back opens the same choice.
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/components/ui/Link";
import { choose, chosen, dimensions, making, photosOf } from "@/lib/catalog/choice";
import type { Fabric } from "@/lib/catalog/fabrics";
import type { CatalogueProduct } from "@/lib/catalog/snapshot";
import { AddToBag } from "./AddToBag";
import { Delivery } from "./Delivery";
import { Dimensions } from "./Dimensions";
import { Gallery } from "./Gallery";
import { Options } from "./Options";
import { PriceBlock } from "./PriceBlock";
import { SwatchLink } from "./SwatchLink";

interface Props {
  product: CatalogueProduct;
  fabrics: Fabric[];
  /** The product's category and those above it, from the top. */
  path: { name: string; href: string }[];
  /** Whether "Order fabric samples" shows: fabrics are offered and the swatches are published. */
  swatches: boolean;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-5 border-b border-line py-3.5">
      <dt className="text-mute">{label}</dt>
      <dd className="text-end">{children}</dd>
    </div>
  );
}

export function ProductView({ product, fabrics, path, swatches }: Props) {
  const t = useTranslations("product");
  const current = chosen(product, useSearchParams().get("v"));
  const size = dimensions(current);
  const made = making(product, current);

  const pick = (optionId: string, valueId: string) => {
    const { id } = choose(product, current, optionId, valueId);
    window.history.replaceState(null, "", `?v=${encodeURIComponent(id)}`);
  };

  return (
    <div className="mx-auto max-w-content pb-[70px] desktop:grid desktop:grid-cols-[minmax(0,1fr)_500px] desktop:gap-x-10 desktop:px-gutter desktop:pt-7 desktop:pb-[110px]">
      <Gallery photos={photosOf(product, current)} name={product.name} />
      <div className="px-gutter-mobile pt-[26px] desktop:px-0 desktop:ps-5 desktop:pt-0">
        {path.length > 0 && (
          <nav aria-label={t("path")}>
            <ol className="flex flex-wrap gap-x-1.5 text-[13px] text-mute">
              {path.map((step, i) => (
                <li key={step.href}>
                  {i > 0 && (
                    <span aria-hidden="true" className="me-1.5">
                      /
                    </span>
                  )}
                  <Link href={step.href}>{step.name}</Link>
                </li>
              ))}
            </ol>
          </nav>
        )}
        <h1 className="mt-3.5 font-serif text-[34px] leading-[1.05] font-light desktop:text-[46px]">
          {product.name}
        </h1>
        {product.materialLine !== null && (
          <p className="mt-2.5 text-[15px] text-mute">{product.materialLine}</p>
        )}
        <PriceBlock choice={current} />
        <Options product={product} current={current} fabrics={fabrics} onPick={pick} />
        {swatches && <SwatchLink />}
        <AddToBag />
        <dl className="mt-[30px] border-t border-line text-sm">
          {size !== null && (
            <Row label={t("dimensions")}>
              <Dimensions size={size} />
            </Row>
          )}
          {made !== null && (
            <Row label={t("making")}>
              {"ready" in made ? t("ready") : t("madeToOrder", { weeks: made.weeks })}
            </Row>
          )}
          <Row label={t("delivery")}>
            <Delivery deliveryClass={product.deliveryClass} />
          </Row>
        </dl>
        {[
          [t("about"), product.description],
          [t("care"), product.careNotes],
        ].map(
          ([heading, text]) =>
            text !== null && (
              <section key={heading} className="mt-10">
                <h2 className="font-serif text-[22px] leading-tight">{heading}</h2>
                <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-ink/80">{text}</p>
              </section>
            ),
        )}
      </div>
    </div>
  );
}
