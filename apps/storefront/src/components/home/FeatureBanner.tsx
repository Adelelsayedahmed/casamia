// The Mattresses banner (FR-030; Adel kept it after Rooms, full width, 6 Dec 2026): one large photo,
// one short line and a link, all from the category the admin marks for it (content-model.md):
// its photo, its caption as the line (or its name), and "Shop {name}", with the name as the admin
// wrote it (Adel, 11 Dec 2026). The photo is cropped at its centre, so a new photo needs no
// setting (Adel, 11 Dec 2026). Without a photo the banner is a plain paper2 band with ink text
// (FR-043).
import { useTranslations } from "next-intl";
import { Link } from "@/components/ui/Link";
import { Photo } from "@/components/ui/Photo";
import type { NavCategory } from "@/lib/catalog/navigation";
import { paths } from "@/lib/routes";

interface Props {
  category: NavCategory;
}

export function FeatureBanner({ category }: Props) {
  const t = useTranslations("home");
  const photo = category.imageUrl !== null;
  const titleId = `banner-${category.handle}`;
  return (
    <section
      data-section="mattress_banner"
      aria-labelledby={titleId}
      className="pb-[90px] desktop:pb-[150px]"
    >
      <div
        className={`relative h-[78svh] min-h-[520px] overflow-hidden desktop:h-[88svh] desktop:min-h-[560px] ${
          photo ? "bg-ink text-white" : "bg-paper2 text-ink"
        }`}
      >
        <Photo
          src={category.imageUrl}
          alt={category.imageAlt}
          sizes="100vw"
          className="absolute! inset-0"
        />
        {photo && <span aria-hidden className="absolute inset-0 bg-[rgba(18,14,10,.32)]" />}
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-[30px] px-6 text-center">
          <h2
            id={titleId}
            className="reveal max-w-[16ch] font-serif text-[40px] leading-[1.05] font-light text-balance desktop:text-[68px] large:text-[80px]"
          >
            {category.caption ?? category.name}
          </h2>
          <Link
            href={paths.category(category.handle)}
            className="border-b border-current pb-0.5 text-[13.5px] large:text-[15px]"
          >
            {t("shopCategory", { name: category.name })}
          </Link>
        </div>
      </div>
    </section>
  );
}
