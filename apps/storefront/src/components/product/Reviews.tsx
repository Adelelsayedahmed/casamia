// A product's approved reviews (FR-046; Adel, 19 Dec 2026, option A,
// https://claude.ai/artifact/VdRa5fS2j9DACuk1Xbquy1#a): a section of its own under the piece,
// before its looks. The large serif title and the count on the left (above on phones), every
// review on the right, newest first, between thin lines: the text in the large light serif, then
// the name in small capitals and the date. Each text keeps its own language and direction; the name
// and date line follows the page's. No reviews, no section. No stars (spec Assumptions).
import { useLocale, useTranslations } from "next-intl";
import { direction } from "@/i18n/locales";
import type { Review } from "@/lib/catalog/reviews";
import { reviewDate } from "@/lib/dates";

export function Reviews({ reviews }: { reviews: Review[] }) {
  const t = useTranslations("product");
  const locale = useLocale();
  if (reviews.length === 0) return null;
  return (
    <section
      aria-labelledby="reviews-title"
      className="mx-auto grid max-w-content gap-[18px] px-gutter-mobile pt-16 desktop:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] desktop:gap-10 desktop:px-gutter desktop:pt-[110px]"
    >
      <div>
        <h2
          id="reviews-title"
          className="font-serif text-[30px] leading-none font-light desktop:text-[38px] large:text-[44px]"
        >
          {t("reviews")}
        </h2>
        <p className="mt-3 text-[13.5px] text-mute large:text-[15px]">
          {t("reviewCount", { count: reviews.length })}
        </p>
      </div>
      <ul className="border-b border-line">
        {reviews.map((review) => (
          <li key={review.id} className="border-t border-line py-[26px] desktop:py-[34px]">
            <p
              lang={review.lang}
              dir={direction(review.lang)}
              className="max-w-[46ch] font-serif text-[21px] leading-[1.35] font-light [overflow-wrap:anywhere] desktop:text-[25px] large:text-[28px]"
            >
              {review.text}
            </p>
            <p className="mt-3.5 text-[12.5px] tracking-[.1em] text-mute large:text-[13px]">
              <bdi lang={review.lang} className="uppercase">
                {review.name}
              </bdi>
              <span aria-hidden="true" className="mx-2.5">
                ·
              </span>
              <span className="tracking-[.02em]">{reviewDate(review.date, locale)}</span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
