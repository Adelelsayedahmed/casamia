import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { showroomPhoto } from "@/lib/home-content";

/**
 * The showroom, centred like an invitation: title and line, one editorial photo (16:9, square on
 * phones) and the address and opening hours (placeholders until decided, FR-009).
 */
export async function Showroom() {
  const t = await getTranslations("showroom");
  const alt = await getTranslations("common.alt");
  return (
    <section className="show" aria-labelledby="show-title" data-section="showroom">
      <div className="sr-h up">
        <h2 id="show-title">{t("title")}</h2>
        <p>{t("text")}</p>
      </div>
      <div className="sr-im plx">
        <div className="plx-in">
          <Image
            src={showroomPhoto.src}
            alt={alt(showroomPhoto.alt)}
            fill
            sizes="(max-width: 1000px) 150vw, (min-width: 1800px) 1800px, 100vw"
            quality={60}
            style={{ objectFit: "cover", objectPosition: showroomPhoto.position }}
          />
        </div>
      </div>
      <div className="sr-i">
        <div className="up">
          <b>{t("addressLabel")}</b>
          <span>{t("address")}</span>
        </div>
        <div className="up">
          <b>{t("hoursLabel")}</b>
          <span>{t.rich("hours", { br: () => <br /> })}</span>
        </div>
      </div>
    </section>
  );
}
