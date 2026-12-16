// The top of a shop page (head B, photo band): the page's own photo as a wide band with the serif
// title and the piece count over it on a soft dark shade; without a photo, the plain title and
// count. Below it, a row of sub-category words, "All" first and underlined (the page itself).
import { useTranslations } from "next-intl";
import { Link } from "@/components/ui/Link";
import { Photo } from "@/components/ui/Photo";

export interface BandPhoto {
  src: string;
  alt: string;
  focus?: string | undefined;
}

/** The sub-categories with pieces, as site paths, and what the row is called. */
export interface HeadLinks {
  label: string;
  items: { name: string; path: string }[];
}

/**
 * Where the band cuts a photo that names no focus of its own: low, as the furniture stands in the
 * lower part of a room's photo and the band shows a thin slice of a tall one (as in the sample).
 */
const LOW = "50% 80%";

interface Props {
  title: string;
  /** The page's own site path, where "All" leads. */
  path: string;
  count: number;
  photo: BandPhoto | null;
  links: HeadLinks | null;
}

export function ListingHead({ title, path, count, photo, links }: Props) {
  const t = useTranslations("shop");
  const pieces = t("pieces", { count });
  return (
    <>
      {photo === null ? (
        <div className="mx-auto flex max-w-content items-baseline justify-between gap-4 px-gutter-mobile pt-9 pb-3 desktop:px-gutter desktop:pt-12">
          <h1 className="font-serif text-[34px] leading-none font-light desktop:text-[46px] large:text-[54px]">
            {title}
          </h1>
          <span className="shrink-0 text-[13px] text-mute">{pieces}</span>
        </div>
      ) : (
        <div className="relative">
          <Photo
            {...photo}
            focus={photo.focus ?? LOW}
            first
            sizes="100vw"
            className="h-[210px] desktop:h-[320px] large:h-[400px]"
          />
          <span aria-hidden="true" className="band-shade absolute inset-0" />
          <div className="absolute inset-x-0 bottom-0 mx-auto flex max-w-content items-baseline justify-between gap-4 px-gutter-mobile pb-5 text-paper desktop:px-gutter desktop:pb-7">
            <h1 className="font-serif text-[38px] leading-none font-light desktop:text-[56px] large:text-[64px]">
              {title}
            </h1>
            <span className="shrink-0 text-[13px] large:text-[14.5px]">{pieces}</span>
          </div>
        </div>
      )}
      {links !== null && links.items.length > 0 && (
        <nav
          aria-label={links.label}
          className="mx-auto max-w-content px-gutter-mobile pt-4 desktop:px-gutter desktop:pt-5"
        >
          <ul className="flex gap-x-[22px] gap-y-1.5 overflow-x-auto text-[13.5px] whitespace-nowrap desktop:flex-wrap large:text-[15px]">
            <li>
              <Link href={path} aria-current="page" className="border-b border-current pb-0.5">
                {t("all")}
              </Link>
            </li>
            {links.items.map((item) => (
              <li key={item.path}>
                <Link href={item.path}>{item.name}</Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}
