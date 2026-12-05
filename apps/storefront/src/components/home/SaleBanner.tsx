"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { useSaleFrame } from "@/components/motion/useSaleFrame";
import { useSlideshow } from "@/components/motion/useSlideshow";
import { useWindowLoaded } from "@/components/motion/useWindowLoaded";
import { Link } from "@/i18n/navigation";
import { coverSizes, salePhotos } from "@/lib/home-content";
import { links } from "@/lib/planned-routes";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The sale banner, the page's one livelier place: three photos change every 6.5 s with a slow
 * zoom, the frame opens to the full width as it scrolls in, and the lines rise in (FR-003).
 */
export function SaleBanner() {
  const t = useTranslations("sale");
  const alt = useTranslations("common.alt");
  const ref = useRef<HTMLElement>(null);
  const inView = useSaleFrame(ref);
  // The photos wait for the window to load, so they never compete with the hero's first photo
  // (the page's Largest Contentful Paint); the slideshow starts once they are there.
  const restMounted = useWindowLoaded();
  const { index } = useSlideshow(restMounted ? salePhotos.length : 1, 6500);
  const total = salePhotos.length;
  const first = salePhotos[0];

  return (
    <section
      ref={ref}
      className={inView ? "sale in" : "sale"}
      aria-label={t("label")}
      data-section="sale"
    >
      <div className="sv">
        <div className="sv-z">
          {restMounted &&
            salePhotos.map((photo, n) => (
              <Image
                key={photo.src}
                src={photo.src}
                alt={alt(photo.alt)}
                aria-hidden={n !== index}
                fill
                sizes={coverSizes(0.73, "88vh", "100vh")}
                quality={60}
                className={n === index ? "on" : undefined}
                style={{ objectFit: "cover", objectPosition: photo.position ?? "center" }}
              />
            ))}
          {/* Without scripts, the first photo still shows. */}
          {first && (
            <noscript>
              <Image
                src={first.src}
                alt={alt(first.alt)}
                fill
                sizes={coverSizes(0.73, "88vh", "100vh")}
                quality={60}
                className="on"
                style={{ objectFit: "cover", objectPosition: first.position ?? "center" }}
              />
            </noscript>
          )}
        </div>
        <div className="sv-in">
          <p className="lab">{t("label")}</p>
          <h2>
            <span className="ln">
              <span>{t("line1")}</span>
            </span>{" "}
            <span className="ln">
              <span>{t("line2")}</span>
            </span>
          </h2>
          <Link href={links.sale} className="u">
            {t("shop")}
          </Link>
        </div>
        <div className="sv-ft">
          <span className="sv-d">{t("until")}</span>
          <span className="sv-c">
            <span>
              <span aria-hidden="true" dir="ltr" data-testid="sale-counter">
                {pad(index + 1)} / {pad(total)}
              </span>
              <span className="vh">{t("counter", { current: index + 1, total })}</span>
            </span>
            <span className="sbars" aria-hidden="true">
              {salePhotos.map((photo, n) => (
                <i key={photo.src} className={n === index ? "on" : undefined} />
              ))}
            </span>
          </span>
        </div>
      </div>
    </section>
  );
}
