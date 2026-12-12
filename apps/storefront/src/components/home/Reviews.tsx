"use client";
// Customer reviews (FR-036; Adel, 11 Dec 2026, layout A), just before the footer: one review at a
// time, centred, a large serif quote with the name or initials under it, then a "01 / 03" counter
// with Previous and Next, which go round. Nothing moves by itself: a review fades in only when
// the visitor changes it, not when the page opens. Hidden with no reviews; a single review has no
// counter or buttons. Each review reads in its own language and direction, whatever the page's.
// Which reviews show is admin content: placeholders that say so until approved reviews from
// verified buyers arrive (feature 002).
import { useTranslations } from "next-intl";
import { useState } from "react";
import { direction, type Locale } from "@/i18n/locales";
import { twoDigits } from "./Hero";

export interface Review {
  /** The reviewer's name or initials, never a phone number or email. */
  name: string;
  text: string;
  lang: Locale;
}

export function Reviews({ reviews }: { reviews: Review[] }) {
  const t = useTranslations("home");
  const [index, setIndex] = useState(0);
  const [changed, setChanged] = useState(false);
  const review = reviews[index];
  if (review === undefined) return null;
  const count = reviews.length;
  const go = (step: number) => {
    setIndex((index + step + count) % count);
    setChanged(true);
  };

  return (
    <section
      data-section="reviews"
      aria-labelledby="reviews-title"
      className="px-gutter-mobile pt-2.5 pb-[100px] text-center desktop:px-gutter desktop:pb-[160px]"
    >
      <h2 id="reviews-title" className="sr-only">
        {t("reviews")}
      </h2>
      <div aria-live="polite">
        <figure
          key={index}
          lang={review.lang}
          dir={direction(review.lang)}
          className={`${changed ? "fade-in " : ""}mx-auto max-w-[900px] large:max-w-[1040px]`}
        >
          <blockquote>
            <p className="quoted font-serif text-[27px] leading-[1.22] font-light text-balance [overflow-wrap:anywhere] desktop:text-[40px] large:text-[48px]">
              {review.text}
            </p>
          </blockquote>
          <figcaption className="mt-[26px] text-[12.5px] tracking-[.12em] text-mute uppercase large:text-[13px]">
            {review.name}
          </figcaption>
        </figure>
      </div>
      {count > 1 && (
        <div className="mt-[46px] flex items-baseline justify-center gap-[26px] text-[13.5px] large:text-[15px]">
          <span className="me-2.5 tracking-[.06em] text-mute">
            {twoDigits(index + 1)} / {twoDigits(count)}
          </span>
          <button
            type="button"
            onClick={() => {
              go(-1);
            }}
            className="border-b border-current pb-0.5"
          >
            {t("previous")}
          </button>
          <button
            type="button"
            onClick={() => {
              go(1);
            }}
            className="border-b border-current pb-0.5"
          >
            {t("next")}
          </button>
        </div>
      )}
    </section>
  );
}
