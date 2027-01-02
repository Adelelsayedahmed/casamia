// The payment badges in the footer's bottom row: small, monochrome and outlined (homepage-design.md
// "Sections" 11), each holding its company's logo (paymentMarks.ts). Which badges show is admin
// content.
import { type CSSProperties, useId } from "react";
import type { PaymentBadge } from "@casamia/site-content";
import { paymentMarks } from "./paymentMarks";

/** Each badge's name, read out in the list's label (the logos themselves are hidden). */
export const badgeNames: Record<PaymentBadge, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  meeza: "meeza",
  applepay: "Apple Pay",
  valu: "valU",
  souhoola: "souhoola",
  seven: "seven",
};

export function PaymentBadgeIcon({ badge }: { badge: PaymentBadge }) {
  const mark = paymentMarks[badge];
  // A mask id of letters and digits only, so url(#…) reads it the same in every browser.
  const maskId = `cut${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [x, y, width, height] = mark.viewBox.split(" ");
  // A block box, not an inline one: an inline box sits on the line's text baseline, so the badges
  // would not line up. Below 640 px the badges and logos are a little smaller, so all six fit on one
  // line of a phone (Adel, 15 Dec 2026, option 2A, https://claude.ai/artifact/R3QT3CH9TdTzjQCgzYreqi);
  // on the narrowest phones smaller again, for the same one line (feature 006 T078).
  return (
    <span className="flex h-[26px] min-w-10 items-center justify-center rounded border border-line px-1.5 text-ink opacity-80 max-[355px]:min-w-[34px] max-[355px]:px-1 sm:min-w-[46px] sm:px-2">
      <svg
        aria-hidden="true"
        viewBox={mark.viewBox}
        fill="currentColor"
        style={{ "--logo-h": `${String(mark.height)}px` } as CSSProperties}
        className={`h-[calc(var(--logo-h)*0.85)] w-auto max-[355px]:h-[calc(var(--logo-h)*0.72)] sm:h-(--logo-h) ${mark.bleed ? "-my-1" : ""}`}
      >
        {mark.cutouts ? (
          <>
            <mask id={maskId} maskUnits="userSpaceOnUse" x={x} y={y} width={width} height={height}>
              {mark.paths.map((d) => (
                <path key={d} d={d} fill="#fff" />
              ))}
              {mark.cutouts.map((d) => (
                <path key={d} d={d} fill="#000" />
              ))}
            </mask>
            <rect x={x} y={y} width={width} height={height} mask={`url(#${maskId})`} />
          </>
        ) : (
          mark.paths.map((d) => (
            <path
              key={d}
              d={d}
              stroke={mark.outline ? "currentColor" : undefined}
              strokeWidth={mark.outline}
              strokeMiterlimit={mark.outline ? 10 : undefined}
            />
          ))
        )}
      </svg>
    </span>
  );
}
