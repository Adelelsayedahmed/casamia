import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { BookingLink } from "@/components/booking/BookingLink";
import { coverSizes, designerPhoto, workshopPhoto } from "@/lib/home-content";

/**
 * Made to measure: the full-width workshop photo with its one line, then the designer spread with
 * the quote and the "Book a free consultation" button.
 */
export async function MadeToMeasure() {
  const t = await getTranslations("madeToMeasure");
  const alt = await getTranslations("common.alt");
  return (
    <section className="besp" aria-labelledby="mtm-title" data-section="made-to-measure">
      <div className="banner plx">
        <div className="plx-in">
          <Image
            src={workshopPhoto.src}
            alt={alt(workshopPhoto.alt)}
            fill
            sizes={coverSizes(1.5, "82vh", "96vh")}
            quality={60}
            style={{ objectFit: "cover", objectPosition: workshopPhoto.position }}
          />
        </div>
        <div className="in">
          <h2 id="mtm-title">
            <span className="ln">{t("line1")}</span> <span className="ln">{t("line2")}</span>
          </h2>
        </div>
      </div>
      <div className="studio">
        <div className="st-im plx">
          <div className="plx-in">
            <Image
              src={designerPhoto.src}
              alt={alt(designerPhoto.alt)}
              fill
              sizes="(max-width: 1000px) 100vw, 58vw"
              style={{ objectFit: "cover", objectPosition: designerPhoto.position }}
            />
          </div>
        </div>
        <div className="st-t">
          <blockquote>
            <p className="st-q up">{t("quote")}</p>
          </blockquote>
          <p className="st-by up">{t("by")}</p>
          <p className="st-p up">{t("text")}</p>
          <BookingLink className="btn up" where="showroom">
            {t("book")}
          </BookingLink>
        </div>
      </div>
    </section>
  );
}
