"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useSlideshow } from "@/components/motion/useSlideshow";
import { useWindowLoaded } from "@/components/motion/useWindowLoaded";
import { coverSizes, heroSlides } from "@/lib/home-content";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The full-screen hero slideshow (FR-003, FR-005): cross-fades every 8 s, the caption changes,
 * the counter reads 01 / 04, and the progress bars jump to a slide. Only the first photo loads
 * before the page shows; the other three mount once the window has loaded (FR-005).
 */
export function Hero() {
  const t = useTranslations("hero");
  const alt = useTranslations("common.alt");
  const restMounted = useWindowLoaded();
  const { index, go } = useSlideshow(restMounted ? heroSlides.length : 1, 8000);
  const [caption, setCaption] = useState(0);
  const [captionOut, setCaptionOut] = useState(false);

  // The caption fades out, then changes 900 ms later, as in the mockup.
  useEffect(() => {
    if (index === caption) return;
    setCaptionOut(true);
    const timer = window.setTimeout(() => {
      setCaption(index);
      setCaptionOut(false);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [index, caption]);

  const total = heroSlides.length;

  return (
    <section className="hero" aria-label={t("label")} data-section="hero">
      <div className="slides">
        {heroSlides.map((slide, n) =>
          n === 0 || restMounted ? (
            <Image
              key={slide.src}
              src={slide.src}
              alt={alt(slide.alt)}
              aria-hidden={n !== index}
              fill
              sizes={coverSizes(slide.aspect ?? 1.5, "(92vh - 36px)", "(100vh - 36px)")}
              quality={60}
              preload={n === 0}
              fetchPriority={n === 0 ? "high" : undefined}
              loading={n === 0 ? undefined : "eager"}
              className={n === index ? "on" : undefined}
              style={{ objectFit: "cover", objectPosition: slide.position ?? "center" }}
            />
          ) : null,
        )}
      </div>
      <div className="hcap">
        <div className={captionOut ? "small l cap out" : "small l cap"} data-testid="hero-caption">
          {t(heroSlides[caption]?.caption ?? "caption1")}
        </div>
        <h1>
          <span className="ln">{t("line1")}</span> <span className="ln">{t("line2")}</span>
        </h1>
        <div className="small r">
          <span>
            <span aria-hidden="true" dir="ltr" data-testid="hero-counter">
              {pad(index + 1)} / {pad(total)}
            </span>
            <span className="vh">{t("counter", { current: index + 1, total })}</span>
          </span>
          <div className="bars">
            {heroSlides.map((slide, n) => (
              <button
                key={slide.src}
                type="button"
                className={n === index ? "bar on" : "bar"}
                aria-label={t("show", { number: n + 1 })}
                aria-current={n === index ? "true" : undefined}
                onClick={() => go(n)}
              >
                <i />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
