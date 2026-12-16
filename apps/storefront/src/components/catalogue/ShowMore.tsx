// "Show more" (Show more B): a thin progress line, "24 of 31 pieces", then an outlined button that
// adds 24 more. A link, so the address keeps how many are shown and Back returns to the same list.
import NextLink from "next/link";
import { useTranslations } from "next-intl";

interface Props {
  shown: number;
  total: number;
  /** The address with 24 more shown. */
  href: string;
}

export function ShowMore({ shown, total, href }: Props) {
  const t = useTranslations("shop");
  if (shown >= total) return null;
  return (
    <div className="mt-12 flex flex-col items-center gap-3 text-[13px] large:text-[14.5px]">
      <span aria-hidden="true" className="relative block h-0.5 w-[180px] bg-line">
        <span
          className="absolute inset-y-0 start-0 bg-ink"
          style={{ width: `${String(Math.round((shown / total) * 100))}%` }}
        />
      </span>
      <span className="text-mute">{t("shownOf", { shown, total })}</span>
      <NextLink
        href={href}
        scroll={false}
        className="mt-1 inline-block border border-ink px-[34px] py-3 transition-colors duration-500 ease-casamia hover:bg-ink hover:text-paper"
      >
        {t("showMore")}
      </NextLink>
    </div>
  );
}
