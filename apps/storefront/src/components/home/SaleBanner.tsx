"use client";
// The sale banner (FR-029, homepage-design.md "Sale banner"), the page's one livelier place: three
// photos that cross-fade with a slow zoom and pan; the frame grows from inset to full width as it
// scrolls into view; the label opens up and the title's lines rise in; a counter, progress bars
// and a pause button; the end date when there is one. Paused, or in a hidden tab, it holds still
// and goes on from there. With reduced motion it stays on the first photo, without zoom, pan,
// growing or pause button, until the visitor picks another with the buttons (shown at once,
// without a fade), as the hero does. A single photo stays still. Whether the sale still shows
// (its end date, Egypt time) is decided by the page.
import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/components/ui/Link";
import { useHydrated } from "@/components/ui/useHydrated";
import { twoDigits } from "./Hero";
import { PauseButton } from "./PauseButton";
import { useSlideshow } from "./useSlideshow";

/** How long each photo shows. */
export const SALE_MS = 6500;

export interface SalePhoto {
  src: string;
  alt: string;
  focus?: string | undefined;
}

interface Props {
  label: string;
  /** A line break ("\n") splits the title in two. */
  title: string;
  linkText: string;
  href: string;
  photos: SalePhoto[];
  /** "Until 31 January", or null without an end date. */
  until: string | null;
}

/**
 * The frame's inset (percent of its height and width) and zoom for how far the banner has come
 * into view (0: its top at the bottom of the window, 1: its top at the top of the window).
 */
export function expansion(progress: number, phone: boolean) {
  const p = Math.min(1, Math.max(0, progress));
  const rest = Math.pow(1 - p, 3);
  return {
    insetY: (phone ? 6 : 12) * rest,
    insetX: (phone ? 5 : 9) * rest,
    scale: 1 + 0.16 * rest,
    rise: 70 * rest,
  };
}

export function SaleBanner({ label, title, linkText, href, photos, until }: Props) {
  const t = useTranslations("home");
  // Photos not on show stay unloaded (hidden) until the page runs, so the first loads alone.
  const hydrated = useHydrated();
  const count = photos.length;
  const { shown, show, reduced, paused, togglePaused, frozen } = useSlideshow(count, SALE_MS);
  const [seen, setSeen] = useState(false);
  const section = useRef<HTMLElement>(null);
  const [scroll, setScroll] = useState({ progress: 0, phone: false });

  // The text comes in once 40% of the banner is in view.
  useEffect(() => {
    const el = section.current;
    if (reduced || el === null) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setSeen(true);
      },
      { threshold: 0.4 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [reduced]);

  // The frame grows to full width as the banner scrolls up. It follows the scroll (measured once
  // per frame) only while the banner is in the window, and draws again only when the frame
  // changes, so a page scrolled far from it does no work.
  useEffect(() => {
    const el = section.current;
    if (reduced || el === null) return;
    let queued = false;
    let following = false;
    const measure = () => {
      queued = false;
      const top = el.getBoundingClientRect().top;
      const progress = Math.min(1, Math.max(0, (window.innerHeight - top) / window.innerHeight));
      const phone = window.innerWidth <= 1000;
      setScroll((last) =>
        last.progress === progress && last.phone === phone ? last : { progress, phone },
      );
    };
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(measure);
    };
    const follow = (on: boolean) => {
      if (on === following) return;
      following = on;
      if (on) {
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll);
      } else {
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onScroll);
      }
    };
    const observer = new IntersectionObserver((entries) => {
      follow(entries.at(-1)?.isIntersecting === true);
      // Once more as it comes or goes, so the frame rests fully inset below the window and at
      // full width above it.
      measure();
    });
    observer.observe(el);
    measure();
    return () => {
      observer.disconnect();
      follow(false);
    };
  }, [reduced]);

  const shownText = reduced || seen;
  const e = expansion(scroll.progress, scroll.phone);
  const moving = !reduced;
  const rise = "transition-[translate,opacity] duration-[1.4s] ease-casamia";

  return (
    <section
      ref={section}
      data-section="sale"
      data-paused={frozen}
      aria-label={label}
      className="relative h-[88svh] min-h-[540px] bg-paper desktop:h-svh desktop:min-h-[640px]"
    >
      <div
        data-testid="sale-frame"
        style={
          moving
            ? { clipPath: `inset(${e.insetY.toFixed(2)}% ${e.insetX.toFixed(2)}%)` }
            : undefined
        }
        className="absolute inset-0 overflow-hidden text-white"
      >
        <div
          style={moving ? { transform: `scale(${e.scale.toFixed(4)})` } : undefined}
          className="absolute inset-0"
        >
          {/* Keyed by place: the owner may pick one photo or product twice, and the order never changes on the page. */}
          {photos.map((photo, i) => (
            <Image
              key={i}
              src={photo.src}
              alt={photo.alt}
              fill
              sizes="100vw"
              aria-hidden={i !== shown}
              style={photo.focus === undefined ? undefined : { objectPosition: photo.focus }}
              className={`object-cover transition-opacity duration-[2.4s] ease-casamia ${count > 1 ? `sale-pan-${String(i % 3)}` : ""} ${
                i === shown ? "opacity-100" : "opacity-0"
              } ${i !== shown && !hydrated ? "hidden" : ""}`}
            />
          ))}
        </div>
        <span
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(180deg,rgba(18,14,10,.14)_0%,rgba(18,14,10,.3)_55%,rgba(18,14,10,.44)_100%)]"
        />
        <div
          style={moving ? { transform: `translate3d(0, ${e.rise.toFixed(1)}px, 0)` } : undefined}
          className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
        >
          <p
            className={`text-xs uppercase transition-[letter-spacing,opacity] duration-[2.6s] ease-casamia large:text-sm ${
              shownText ? "tracking-[.18em] opacity-100" : "tracking-[.7em] opacity-0"
            }`}
          >
            {label}
          </p>
          <h2 className="mt-[18px] mb-[26px] font-serif text-[min(46px,13.5vw)] leading-[1.02] font-light desktop:mt-6 desktop:mb-[34px] desktop:text-[86px] large:text-[104px]">
            {title.split("\n").map((part, i) => (
              // Room above and below for the tallest letters and marks, which the strip would cut.
              <span
                key={i}
                className="-mt-[.12em] block overflow-hidden px-[.05em] pt-[.12em] pb-[.1em]"
              >
                {i > 0 && <span className="sr-only"> </span>}
                <span
                  style={{ transitionDelay: `${String(350 + i * 200)}ms` }}
                  className={`block transition-[translate] duration-[1.7s] ease-[cubic-bezier(.19,1,.22,1)] ${
                    shownText ? "translate-y-0" : "translate-y-[112%]"
                  }`}
                >
                  {part}
                </span>
              </span>
            ))}
          </h2>
          <Link
            href={href}
            className={`border-b border-current pb-0.5 text-[13.5px] delay-[1.1s] large:text-[15px] ${rise} ${
              shownText ? "translate-y-0 opacity-100" : "translate-y-2.5 opacity-0"
            }`}
          >
            {linkText}
          </Link>
        </div>
        <div
          className={`absolute inset-x-gutter-mobile bottom-[22px] flex items-center justify-between text-xs delay-[1.4s] desktop:inset-x-gutter desktop:bottom-9 desktop:text-[13px] large:text-sm ${rise} ${
            shownText ? "opacity-90" : "opacity-0"
          }`}
        >
          <span>{until}</span>
          {count > 1 && (
            <span className="me-16 flex items-center gap-4 desktop:me-[72px]">
              <span aria-hidden className="whitespace-nowrap">
                {twoDigits(shown + 1)} / {twoDigits(count)}
              </span>
              <span className="flex gap-1.5">
                {photos.map((photo, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={t("showPhoto", { number: i + 1, total: count })}
                    aria-current={i === shown}
                    onClick={() => {
                      show(i);
                    }}
                    className="relative h-6 w-[22px] cursor-pointer desktop:w-[34px]"
                  >
                    <span className="absolute inset-x-0 top-1/2 h-px bg-white/35" />
                    {i === shown && (
                      <span
                        key={shown}
                        style={{ "--bar-ms": `${String(SALE_MS)}ms` } as CSSProperties}
                        className={`absolute inset-x-0 top-1/2 h-px bg-white ${reduced ? "" : "bar-fill"}`}
                      />
                    )}
                  </button>
                ))}
                {!reduced && <PauseButton paused={paused} onToggle={togglePaused} />}
              </span>
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
