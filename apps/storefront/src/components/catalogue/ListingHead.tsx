// How a shop page opens (opening A, Adel, 16 Dec 2026, docs/homepage-design.md "Shop pages"): a
// large photo under the header, as on the homepage, with the serif title, one line and the
// sub-categories as a row of words over its foot, "All" first and underlined (the page itself),
// each with a small number: how many pieces its page lists (Adel, 17 Dec 2026, FR-038).
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/components/ui/Link";
import { OPENING_QUALITY } from "@/lib/photos";

export interface HeadPhoto {
  src: string;
  alt: string;
  focus?: string | undefined;
}

/** The sub-categories with pieces, as site paths, and what the row is called. */
export interface HeadLinks {
  label: string;
  items: { name: string; path: string; count: number }[];
}

interface Props {
  title: string;
  /** One line under the title. */
  line: string | null;
  /** The page's own site path, where "All" leads. */
  path: string;
  photo: HeadPhoto;
  links: HeadLinks | null;
  /** How many pieces the page itself lists, for "All". */
  count: number;
}

/**
 * Where a photo that names no focus of its own is cut: low, as furniture stands in the lower part
 * of a room's photo and a tall photo shows only a part of itself here.
 */
const LOW = "50% 70%";

export function ListingHead({ title, line, path, photo, links, count }: Props) {
  const t = useTranslations("shop");
  const row = links === null ? [] : [{ name: t("all"), path, count }, ...links.items];
  return (
    <section
      aria-labelledby="listing-title"
      data-photo-top={0.5} // the header over it turns solid after this share of the window
      className="relative flex min-h-[max(440px,68svh)] items-end overflow-hidden bg-ink text-white desktop:min-h-[max(480px,72svh)]"
    >
      <Image
        src={photo.src}
        alt={photo.alt}
        fill
        sizes="100vw"
        quality={OPENING_QUALITY}
        preload
        fetchPriority="high"
        style={{ objectPosition: photo.focus ?? LOW }}
        className="object-cover"
      />
      <span aria-hidden="true" className="top-shade absolute inset-x-0 top-0 h-[400px]" />
      <div className="words-shade relative flex w-full flex-col items-center px-gutter-mobile pt-[150px] pb-[34px] text-center desktop:px-gutter desktop:pb-[52px]">
        <h1
          id="listing-title"
          className="font-serif text-[60px] leading-none font-light text-balance [overflow-wrap:anywhere] desktop:text-[104px] large:text-[120px]"
        >
          {title}
        </h1>
        {line !== null && (
          <p className="mt-4 max-w-[64ch] text-[15px] text-balance large:text-[17px]">{line}</p>
        )}
        {links !== null && links.items.length > 0 && (
          <nav aria-label={links.label} className="mt-[26px]">
            <ul className="flex flex-wrap justify-center gap-x-[26px] gap-y-2.5 text-[14.5px] desktop:gap-x-[34px] large:text-base">
              {row.map((item) => (
                <li key={item.path}>
                  <Link
                    href={item.path}
                    {...(item.path === path && {
                      "aria-current": "page",
                      className: "border-b border-current pb-0.5",
                    })}
                  >
                    {item.name}{" "}
                    <span aria-hidden="true" className="text-[12px] large:text-[13.5px]">
                      {item.count}
                    </span>
                    <span className="sr-only">{t("pieces", { count: item.count })}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </section>
  );
}
