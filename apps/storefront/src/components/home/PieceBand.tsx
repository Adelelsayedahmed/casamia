// The homepage's "For every corner of the home" (Adel, 16 Dec 2026, homepage version B): one calm
// band in the shop's solid tone, where every category the admin places under Storage, For the table
// or Textiles & Decor stands as one whole piece, its first in the Shop order, like the menus. Any
// number in balanced rows (two to a row on phones), each row in the middle; a category without a
// piece keeps its place. With no categories the band is left out.
import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import { PieceTile } from "@/components/catalogue/PieceTile";
import { Link } from "@/components/ui/Link";
import type { NavCategory } from "@/lib/catalog/navigation";
import { paths } from "@/lib/routes";
import { columns } from "./columns";

interface Props {
  categories: NavCategory[];
  /** The piece photo that stands for each category, by category id. */
  pieces: Record<string, string>;
}

export function PieceBand({ categories, pieces }: Props) {
  const t = useTranslations();
  if (categories.length === 0) return null;
  return (
    <section
      data-section="corners"
      aria-labelledby="corners-title"
      className="bg-tile px-gutter-mobile py-16 text-center desktop:px-gutter desktop:pt-[104px] desktop:pb-24"
    >
      <h2
        id="corners-title"
        className="reveal font-serif text-[30px] leading-[1.05] font-light text-balance desktop:text-[38px] large:text-[44px]"
      >
        {t("home.corners")}
      </h2>
      <ul
        style={{ "--cols": columns(categories.length) } as CSSProperties}
        className="mx-auto mt-[30px] flex flex-wrap justify-center gap-x-3.5 gap-y-[30px] desktop:mt-[52px] desktop:max-w-[calc(var(--cols)*360px+(var(--cols)-1)*64px)] desktop:gap-x-16 desktop:gap-y-14"
      >
        {categories.map((category) => (
          <li
            key={category.id}
            className="w-[calc((100%-14px)/2)] desktop:w-[calc((100%-(var(--cols)-1)*64px)/var(--cols))]"
          >
            <Link href={paths.category(category.handle)} className="group block">
              <PieceTile
                src={pieces[category.id] ?? null}
                alt="" // the name below says it
                sizes="(min-width: 1001px) 360px, 50vw"
                className="reveal aspect-[3/2]"
              />
              <span className="mt-2.5 block font-serif text-[22px] leading-[1.2] desktop:mt-4 desktop:text-[27px]">
                {category.name}
              </span>
              {/* Darker than `mute`, which is too faint on the tile's tone. */}
              {category.caption !== null && (
                <span className="mt-1 block text-[13.5px] text-ink/70 large:text-[15px]">
                  {category.caption}
                </span>
              )}
              {category.productCount > 0 && (
                <span className="mt-1 block text-[13.5px] text-ink/70">
                  {t("home.pieces", { count: category.productCount })}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
      <Link
        href={paths.shop}
        className="mt-[52px] inline-block border-b border-current pb-0.5 text-[13.5px] large:text-[15px]"
      >
        {t("shop.shopAllPieces")}
      </Link>
    </section>
  );
}
