"use client";
// The product page's photos (Adel, 17 Dec 2026, layout B; research R9): one large photo, with the
// small ones beside it on computers and under it on phones. The large photo is a native sideways
// scroller, so phones swipe it; a small photo or a tap shows that photo, and on computers an arrow
// on each side goes to the next or the one before (PhotoArrow.tsx). The first photo is the
// piece on the shop's solid tone; rooms and close-ups after it fill their frame. A click or tap on
// the large photo opens the larger view: a native <dialog> on a dark background, filling the
// screen, with arrows (and the arrow keys) and Close (and Escape); focus goes back on closing.
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { PieceTile } from "@/components/catalogue/PieceTile";
import { Photo } from "@/components/ui/Photo";
import { PhotoArrow } from "./PhotoArrow";

interface GalleryPhoto {
  url: string;
  alt: string;
}

interface Props {
  photos: GalleryPhoto[];
  /** The product's name, for the names screen readers hear. */
  name: string;
}

/** Which photo a scroller shows: how far it has moved, in widths (below zero right to left). */
const shownIn = (row: HTMLElement) => Math.round(Math.abs(row.scrollLeft) / row.clientWidth);

/** Shows photo `i` of a scroller, in either reading direction. */
function scrollTo(row: HTMLElement | null, i: number, smooth: boolean) {
  const photo = row?.children[i] as HTMLElement | undefined;
  photo?.scrollIntoView({
    block: "nearest",
    inline: "start",
    behavior: smooth ? "smooth" : "instant",
  });
}

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Gallery({ photos, name }: Props) {
  const t = useTranslations("product");
  const rail = useRef<HTMLDivElement>(null);
  /** The photo the large one is sliding to; its small photo is marked from the start. */
  const target = useRef<number | null>(null);
  const larger = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [shown, setShown] = useState(0);
  const [inLarger, setInLarger] = useState(0);
  const total = photos.length;
  const urls = photos.map((photo) => photo.url).join(" ");

  // Another choice can bring other photos: the large photo starts again from the first.
  useEffect(() => {
    target.current = null;
    rail.current?.scrollTo({ left: 0 });
    setShown(0);
  }, [urls]);

  const show = (i: number, atOnce = false) => {
    const row = rail.current as HTMLDivElement;
    target.current = i === shownIn(row) ? null : i;
    setShown(i);
    scrollTo(row, i, !atOnce && !still());
  };
  /** What the visitor does with the photo themselves ends the slide to the one asked for. */
  const letGo = () => {
    target.current = null;
  };
  const open = (i: number) => {
    dialog.current?.showModal();
    setInLarger(i);
    scrollTo(larger.current, i, false);
  };
  const move = (step: 1 | -1) => {
    const next = (inLarger + step + total) % total;
    setInLarger(next);
    scrollTo(larger.current, next, false); // at once, so quick presses each count
  };

  return (
    <div
      role="region"
      aria-label={t("photos", { name })}
      className={total > 1 ? "grid gap-3 desktop:grid-cols-[88px_minmax(0,1fr)] desktop:gap-5" : ""}
    >
      {total > 1 && (
        <ul className="order-2 flex gap-2.5 overflow-x-auto px-gutter-mobile py-[3px] [scrollbar-width:none] desktop:order-1 desktop:flex-col desktop:overflow-visible desktop:p-0">
          {photos.map((photo, i) => (
            <li key={photo.url} className="shrink-0">
              <button
                type="button"
                aria-label={t("showPhoto", { number: i + 1, total })}
                aria-current={i === shown}
                onClick={() => {
                  show(i);
                }}
                className={`block size-16 outline-offset-2 desktop:size-[88px] ${i === shown ? "outline outline-1 outline-ink" : ""}`}
              >
                {/* Wide photos are cut to a square, so they need more pixels than its side. */}
                {i === 0 ? (
                  <PieceTile src={photo.url} alt="" sizes="88px" className="size-full" />
                ) : (
                  <Photo src={photo.url} alt="" sizes="160px" className="size-full" />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="photo-stage relative isolate order-1 min-w-0 self-start desktop:order-2">
        <div
          ref={rail}
          onScroll={(event) => {
            const at = shownIn(event.currentTarget);
            if (target.current === null) setShown(at);
            else if (at === target.current) target.current = null;
          }}
          onWheel={letGo}
          onPointerDown={letGo}
          className="flex aspect-square snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] desktop:aspect-[4/3]"
        >
          {photos.map((photo, i) => (
            <button
              key={photo.url}
              type="button"
              aria-label={t("open", { number: i + 1 })}
              onClick={() => {
                open(i);
              }}
              className="block w-full shrink-0 snap-start cursor-zoom-in"
            >
              {i === 0 ? (
                <PieceTile
                  src={photo.url}
                  alt={photo.alt}
                  sizes="(min-width: 1800px) 1100px, (min-width: 1001px) 60vw, 100vw"
                  className="size-full"
                  preload
                />
              ) : (
                <Photo
                  src={photo.url}
                  alt={photo.alt}
                  sizes="(min-width: 1800px) 1100px, (min-width: 1001px) 60vw, 100vw"
                  className="size-full"
                />
              )}
            </button>
          ))}
        </div>
        {total > 1 &&
          ([-1, 1] as const).map((step) => {
            const to = (shown + step + total) % total;
            return (
              <PhotoArrow
                key={step}
                label={t(step === 1 ? "next" : "previous")}
                side={step === 1 ? "end" : "start"}
                photo={(photos[to] as GalleryPhoto).url}
                piece={to === 0}
                onClick={() => {
                  // Round from the last photo to the first (and back) at once, not past the others.
                  show(to, Math.abs(to - shown) > 1);
                }}
              />
            );
          })}
      </div>
      <dialog
        ref={dialog}
        aria-label={t("larger", { name })}
        onKeyDown={(event) => {
          const forward = document.documentElement.dir === "rtl" ? "ArrowLeft" : "ArrowRight";
          const back = forward === "ArrowLeft" ? "ArrowRight" : "ArrowLeft";
          if (event.key !== forward && event.key !== back) return;
          event.preventDefault(); // the photos' own row would also slide a little
          move(event.key === forward ? 1 : -1);
        }}
        className="m-0 size-full max-h-none max-w-none bg-[#14110f] p-0 text-paper open:flex open:flex-col backdrop:bg-[#14110f]"
      >
        <div className="flex items-baseline justify-between px-gutter-mobile py-5 text-[13px] desktop:px-7">
          <span aria-live="polite">
            {inLarger + 1} / {total}
          </span>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="border-b border-current pb-0.5"
          >
            {t("close")}
          </button>
        </div>
        <div className="relative flex min-h-0 flex-1">
          <div
            ref={larger}
            // Reached with the keyboard on phones too, where the arrow buttons are not shown.
            tabIndex={0}
            role="group"
            aria-label={t("photos", { name })}
            onScroll={(event) => {
              setInLarger(shownIn(event.currentTarget));
            }}
            className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
          >
            {photos.map((photo) => (
              <div key={photo.url} className="relative w-full shrink-0 snap-start">
                <Image
                  src={photo.url}
                  alt={photo.alt}
                  fill
                  sizes="100vw"
                  className="object-contain"
                />
              </div>
            ))}
          </div>
          {total > 1 && (
            <>
              <button
                type="button"
                aria-label={t("previous")}
                onClick={() => {
                  move(-1);
                }}
                className="absolute inset-y-0 start-0 hidden w-24 text-[28px] desktop:block"
              >
                <span aria-hidden="true" className="inline-block rtl:-scale-x-100">
                  ←
                </span>
              </button>
              <button
                type="button"
                aria-label={t("next")}
                onClick={() => {
                  move(1);
                }}
                className="absolute inset-y-0 end-0 hidden w-24 text-[28px] desktop:block"
              >
                <span aria-hidden="true" className="inline-block rtl:-scale-x-100">
                  →
                </span>
              </button>
            </>
          )}
        </div>
      </dialog>
    </div>
  );
}
