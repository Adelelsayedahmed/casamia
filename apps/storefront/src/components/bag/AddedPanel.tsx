"use client";
// "Added to your bag" (feature 003, docs/homepage-design.md "The bag", option A): a panel from the
// reading direction's end, as the booking drawer, over the dimmed page; on phones it covers the
// screen. The piece just added on the shop's tile, what the bag now holds, "View bag" and "Keep
// shopping". Focus stays inside; Escape, the dimmed page, Close, "Keep shopping" and following "View
// bag" close it. It slides in only for visitors who allow motion (globals.css).
import { useLocale, useTranslations } from "next-intl";
import { useId, useRef } from "react";
import { createPortal } from "react-dom";
import { PieceTile } from "@/components/catalogue/PieceTile";
import { Link } from "@/components/ui/Link";
import { useFocusTrap } from "@/components/ui/useFocusTrap";
import { useStillPage } from "@/components/ui/useStillPage";
import { formatPrice } from "@/lib/format/price";
import { paths } from "@/lib/routes";
import type { Added } from "./BagProvider";
import { choiceText } from "./lineText";

interface Props extends Added {
  onClose: () => void;
}

export function AddedPanel({ line, bag, onClose }: Props) {
  const t = useTranslations("bag");
  const locale = useLocale();
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  useFocusTrap(panel, true);
  useStillPage(true);

  return createPortal(
    <div
      className="fixed inset-0 z-[60]"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <div
        data-backdrop
        aria-hidden="true"
        onClick={onClose}
        className="drawer-fade absolute inset-0 bg-[rgba(29,27,24,.38)]"
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        tabIndex={-1} // a click on text inside keeps focus here, so Escape and Tab still work
        className="drawer-in absolute inset-y-0 end-0 flex w-[min(460px,100%)] flex-col overflow-y-auto bg-paper px-gutter-mobile pt-6 pb-10 text-ink outline-none desktop:px-10 desktop:pt-9"
      >
        <div className="flex items-baseline justify-between gap-4">
          <h2
            id={`${id}-title`}
            className="font-serif text-[30px] leading-none font-light desktop:text-[34px]"
          >
            {t("added")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="border-b border-current pb-0.5 text-[13.5px]"
          >
            {t("close")}
          </button>
        </div>
        <div className="mt-8 grid grid-cols-[104px_minmax(0,1fr)] items-center gap-[18px] border-y border-line py-6 desktop:grid-cols-[130px_minmax(0,1fr)]">
          <PieceTile src={line.thumbnail} alt="" sizes="130px" className="aspect-square" />
          <div>
            <p className="font-serif text-[22px] leading-[1.1]">{line.title}</p>
            <p className="mt-1 text-[13.5px] text-mute">
              {choiceText(line, (size) => t("customSize", { size: t("cm", { size }) }))}
            </p>
            <p className="mt-1.5 text-[14.5px]">{formatPrice(line.unitPrice, locale)}</p>
          </div>
        </div>
        <p className="mt-[18px] text-[13.5px] text-mute">
          {t("inBag", { count: bag.count, total: formatPrice(bag.total, locale) })}
        </p>
        <Link
          href={paths.bag}
          onClick={onClose} // the panel sits above every page: it must not stay open over the bag
          className="mt-7 block bg-ink py-[18px] text-center text-[13px] tracking-[.14em] text-paper uppercase"
        >
          {t("view")}
        </Link>
        <button
          type="button"
          onClick={onClose}
          className="mt-5 self-center border-b border-current pb-0.5 text-[14px]"
        >
          {t("keep")}
        </button>
      </div>
    </div>,
    document.body,
  );
}
