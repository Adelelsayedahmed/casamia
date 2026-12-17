"use client";
// "Recently viewed" at the end of a product's page (FR-043; Adel, 17 Dec 2026, option A): the last
// pieces the shopper opened, newest first, without this one, as the shop's cards in a row that
// slides sideways. Their ids are kept only in the shopper's browser (lib/recent.ts); the site gives
// their cards (/api/recent). With none, or while it cannot say, there is no row.
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { type CardProduct, ProductCard } from "@/components/catalogue/ProductCard";
import { SectionHead } from "@/components/home/SectionHead";
import { Rail } from "@/components/ui/Rail";
import type { Locale } from "@/i18n/locales";
import { readRecent, remember } from "@/lib/recent";

async function cardsOf(ids: string[], locale: Locale): Promise<CardProduct[]> {
  try {
    const query = `locale=${locale}&ids=${ids.map(encodeURIComponent).join(",")}`;
    const response = await fetch(`/api/recent?${query}`);
    return response.ok ? ((await response.json()) as CardProduct[]) : [];
  } catch {
    return [];
  }
}

/** Drawn anew for each product: the page gives it the product's id as its key. */
export function RecentlyViewed({ productId }: { productId: string }) {
  const t = useTranslations("product");
  const locale = useLocale();
  const [pieces, setPieces] = useState<CardProduct[]>([]);

  useEffect(() => {
    const before = readRecent().filter((id) => id !== productId);
    remember(productId);
    if (before.length > 0) void cardsOf(before, locale).then(setPieces);
  }, [productId, locale]);

  if (pieces.length === 0) return null;
  return (
    <section
      aria-labelledby="recent-title"
      className="@container pt-16 pb-[70px] desktop:pt-[110px] desktop:pb-[120px]"
    >
      <SectionHead id="recent-title" title={t("recent")} link={null} />
      <Rail count={pieces.length}>
        {pieces.map((piece) => (
          <li
            key={piece.handle}
            className="shrink-0 basis-[58%] snap-start desktop:basis-[clamp(200px,21.5cqw,400px)]"
          >
            <ProductCard
              product={piece}
              sizes="(min-width: 1861px) 400px, (min-width: 1001px) 21.5vw, 58vw"
            />
          </li>
        ))}
      </Rail>
    </section>
  );
}
