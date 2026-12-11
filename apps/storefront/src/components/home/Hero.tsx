"use client";
// The hero (FR-028, homepage-design.md "Hero"): a full-screen slideshow of photos that cross-fade,
// each with a caption, under the two-line serif line, with a "01 / 04" counter and progress bars.
// Only the first photo loads up front (it is the page's largest paint). The slideshow pauses
// while the tab is hidden; with reduced motion it stays on the first photo, without zoom, until
// the visitor picks another with the buttons (shown at once, without a fade).
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useState, type CSSProperties } from "react";
import { useHydrated } from "@/components/ui/useHydrated";
import { usePageVisible } from "@/components/ui/usePageVisible";
import { useReducedMotion } from "@/components/ui/useReducedMotion";

/** How long each photo shows (the brief: about every 8 seconds). */
export const HERO_MS = 8000;

export interface HeroSlide {
  src: string;
  alt: string;
  caption: string;
  focus?: string | undefined;
}

interface Props {
  slides: HeroSlide[];
  /** The serif line; a line break ("\n") splits it in two on phones. */
  line: string;
}

/** "01", "02", … */
export const twoDigits = (n: number) => String(n).padStart(2, "0");

export function Hero({ slides, line }: Props) {
  const t = useTranslations("home");
  const reduced = useReducedMotion();
  const visible = usePageVisible();
  // Photos not on show stay unloaded (hidden) until the page runs, so the first loads alone.
  const hydrated = useHydrated();
  const [shown, setShown] = useState(0);
  const count = slides.length;
  const playing = !reduced && visible && count > 1;

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      setShown((i) => (i + 1) % count);
    }, HERO_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [playing, shown, count]);

  const active = shown;

  return (
    <section
      data-section="hero"
      aria-labelledby="hero-title"
      className="relative h-[calc(92svh-36px)] min-h-[540px] overflow-hidden bg-ink text-white desktop:h-[calc(100svh-36px)] desktop:min-h-[620px]"
    >
      {slides.map((slide, i) => (
        <Image
          key={slide.src}
          src={slide.src}
          alt={slide.alt}
          fill
          sizes="100vw"
          preload={i === 0}
          fetchPriority={i === 0 ? "high" : "auto"}
          aria-hidden={i !== active}
          style={slide.focus === undefined ? undefined : { objectPosition: slide.focus }}
          className={`object-cover transition-opacity duration-[2.8s] ease-casamia ${
            i === active ? "hero-zoom opacity-100" : "opacity-0"
          } ${i !== active && !hydrated ? "hidden" : ""}`}
        />
      ))}
      <span
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.38),rgba(0,0,0,0)_20%,rgba(0,0,0,0)_58%,rgba(0,0,0,.46))]"
      />
      <div className="absolute inset-x-gutter-mobile bottom-[26px] grid gap-2.5 desktop:inset-x-gutter desktop:bottom-10 desktop:grid-cols-[1fr_auto_1fr] desktop:items-end">
        <div className="hidden text-[13px] opacity-90 desktop:block">
          {slides.map(
            (slide, i) =>
              i === active && (
                <p key={slide.src} className="fade-in">
                  {slide.caption}
                </p>
              ),
          )}
        </div>
        <h1
          id="hero-title"
          className="font-serif text-[38px] leading-[1.05] font-light tracking-[.01em] desktop:text-center desktop:text-[58px] desktop:leading-none large:text-[68px]"
        >
          {line.split("\n").map((part, i) => (
            <span key={i} className="block desktop:inline">
              {i > 0 && <span className="hidden desktop:inline"> </span>}
              {part}
            </span>
          ))}
        </h1>
        {count > 1 && (
          <div className="order-first flex items-center gap-3.5 text-[13px] opacity-90 desktop:order-none desktop:flex-col desktop:items-end desktop:gap-0">
            <span aria-hidden>
              {twoDigits(active + 1)} / {twoDigits(count)}
            </span>
            <div className="flex gap-2">
              {slides.map((slide, i) => (
                <button
                  key={slide.src}
                  type="button"
                  aria-label={t("showPhoto", { number: i + 1, total: count })}
                  aria-current={i === active}
                  onClick={() => {
                    setShown(i);
                  }}
                  className="relative h-6 w-[22px] cursor-pointer desktop:w-10"
                >
                  <span className="absolute inset-x-0 top-1/2 h-px bg-white/35" />
                  {i === active && (
                    <span
                      key={shown}
                      style={{ "--bar-ms": `${String(HERO_MS)}ms` } as CSSProperties}
                      className={`absolute inset-x-0 top-1/2 h-px bg-white ${playing ? "bar-fill" : ""}`}
                    />
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
