// The collections the owner marks for a large photo on the homepage (A, Adel, 17 Dec 2026,
// docs/homepage-design.md), right after Picked for you: two side by side, edge to edge, each with
// its name in large serif letters over the foot of its photo and the way to its page. One alone, or
// the last of an odd number, takes the full width; on phones they stack. With none the section is
// left out.
import { useTranslations } from "next-intl";
import { Link } from "@/components/ui/Link";
import { Photo } from "@/components/ui/Photo";
import type { LargePhoto } from "@/lib/catalog/listing";
import { paths } from "@/lib/routes";

export function CollectionPhotos({ collections }: { collections: LargePhoto[] }) {
  const t = useTranslations("home");
  if (collections.length === 0) return null;
  return (
    <div
      data-section="collections"
      className="grid gap-3 pb-20 desktop:grid-cols-2 desktop:gap-[18px] desktop:pb-[130px]"
    >
      {collections.map(({ id, handle, name, imageUrl, imageAlt }, i) => {
        const wide = i === collections.length - 1 && i % 2 === 0;
        return (
          <section
            key={id}
            aria-labelledby={`collection-${id}`}
            className={`group relative isolate flex h-[58svh] min-h-[420px] items-end overflow-hidden bg-ink text-white desktop:h-[86svh] desktop:min-h-[560px] ${
              wide ? "desktop:col-span-2" : ""
            }`}
          >
            <Photo
              src={imageUrl}
              alt={imageAlt}
              sizes={wide ? "100vw" : "(min-width: 1001px) 50vw, 100vw"}
              className="absolute! inset-0 -z-10"
              focus="50% 65%" // low, where the furniture stands
            />
            {/* Not `relative`: the link below covers the whole section, not only this part. */}
            <div className="words-shade flex w-full flex-col items-center gap-3.5 px-6 pt-[150px] pb-[34px] text-center desktop:gap-5 desktop:pb-14">
              <h2
                id={`collection-${id}`}
                className="font-serif text-[36px] leading-[1.05] font-light text-balance [overflow-wrap:anywhere] desktop:text-[54px] large:text-[64px]"
              >
                {name}
              </h2>
              <Link
                id={`collection-link-${id}`}
                href={paths.collection(handle)}
                aria-labelledby={`collection-link-${id} collection-${id}`}
                className="border-b border-current pb-0.5 text-[13.5px] after:absolute after:inset-0 large:text-[15px]"
              >
                {t("shopCollection")}
              </Link>
            </div>
          </section>
        );
      })}
    </div>
  );
}
