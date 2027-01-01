"use client";
// The hero (FR-028, homepage-design.md "Hero"): a full-screen slideshow of photos that cross-fade,
// each with a caption, under the two-line serif line, with a "01 / 04" counter, progress bars and
// a pause button. Only the first photo loads up front (it is the page's largest paint). The
// slideshow holds still while paused or while the tab is hidden, and goes on from there; with
// reduced motion it stays on the first photo, without zoom or pause button, until the visitor
// picks another with the buttons (shown at once, without a fade). A single photo stays still.
import Image from "next/image";
import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import { useHydrated } from "@/components/ui/useHydrated";
import { OPENING_QUALITY } from "@/lib/photos";
import { PauseButton } from "./PauseButton";
import { useSlideshow } from "./useSlideshow";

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
  // Photos not on show stay unloaded (hidden) until the page runs, so the first loads alone.
  const hydrated = useHydrated();
  const count = slides.length;
  const { shown, show, reduced, paused, togglePaused, frozen } = useSlideshow(count, HERO_MS);

  return (
    <section
      data-section="hero"
      data-photo-top={0.7} // the header over it turns solid after this share of the window
      data-paused={frozen}
      aria-labelledby="hero-title"
      className="relative h-[calc(92svh-36px)] min-h-[540px] overflow-hidden bg-ink text-white desktop:h-[calc(100svh-36px)] desktop:min-h-[620px]"
    >
      {/* Keyed by place: the owner may pick one photo or product twice, and the order never changes on the page. */}
      {slides.map((slide, i) => (
        <Image
          key={i}
          src={slide.src}
          alt={slide.alt}
          fill
          sizes="100vw"
          quality={OPENING_QUALITY}
          preload={i === 0}
          fetchPriority={i === 0 ? "high" : "auto"}
          aria-hidden={i !== shown}
          style={slide.focus === undefined ? undefined : { objectPosition: slide.focus }}
          className={`object-cover transition-opacity duration-[2.8s] ease-casamia ${
            i === shown ? `opacity-100 ${count > 1 ? "hero-zoom" : ""}` : "opacity-0"
          } ${i !== shown && !hydrated ? "hidden" : ""}`}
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
              i === shown && (
                <p key={i} className="fade-in">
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
              {twoDigits(shown + 1)} / {twoDigits(count)}
            </span>
            <div className="flex gap-2">
              {slides.map((slide, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={t("showPhoto", { number: i + 1, total: count })}
                  aria-current={i === shown}
                  onClick={() => {
                    show(i);
                  }}
                  className="relative h-6 w-[22px] cursor-pointer desktop:w-10"
                >
                  <span className="absolute inset-x-0 top-1/2 h-px bg-white/35" />
                  {i === shown && (
                    <span
                      key={shown}
                      style={{ "--bar-ms": `${String(HERO_MS)}ms` } as CSSProperties}
                      className={`absolute inset-x-0 top-1/2 h-px bg-white ${reduced ? "" : "bar-fill"}`}
                    />
                  )}
                </button>
              ))}
              {!reduced && <PauseButton paused={paused} onToggle={togglePaused} />}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
