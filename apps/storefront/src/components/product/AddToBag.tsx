"use client";
// "Add to bag" (FR-036; feature 003, US1): a dark full-width button that adds the picked choice, or
// its custom size, and opens the "added to bag" panel with the line as the backend priced it. What
// could not be done is said under it. A choice sold out (FR-008) shows a pale "Sold out" in its
// place that cannot be pressed (Adel, 20 Dec 2026, option A).
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useShowAdded } from "@/components/bag/BagProvider";
import { addLine, problemOf } from "@/lib/bag/client";
import type { BagLine } from "@/lib/bag/schema";
import type { CustomSize } from "@/lib/catalog/custom-size";
import { tell } from "@/lib/measure";
import { countedPiece } from "@/lib/measure/events";

const BUTTON =
  "mt-[30px] block w-full py-[18px] text-center text-[13px] tracking-[.14em] uppercase";
const DARK = `${BUTTON} bg-ink text-paper`;

interface Props {
  /** The picked choice. */
  variantId: string;
  /** The custom size picked, or null for the choice's own size. */
  customSize: CustomSize | null;
  soldOut: boolean;
}

/** The same size: both the choice's own, or the same measurements. */
const sameSize = (line: BagLine, size: CustomSize | null) =>
  line.customSize === null || size === null
    ? line.customSize === size
    : line.customSize.lengthCm === size.lengthCm &&
      line.customSize.widthCm === size.widthCm &&
      line.customSize.heightCm === size.heightCm;

export function AddToBag({ variantId, customSize, soldOut }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const showAdded = useShowAdded();
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (soldOut) {
    return (
      <button type="button" disabled className={`${BUTTON} border border-line bg-paper2 text-mute`}>
        {t("product.soldOut")}
      </button>
    );
  }

  const add = async () => {
    if (sending) return;
    setSending(true);
    setProblem(null);
    const answer = await addLine(locale, variantId, customSize);
    setSending(false);
    if ("error" in answer) {
      setProblem(answer.error);
      return;
    }
    const line = answer.bag.lines.find((l) => l.variantId === variantId && sameSize(l, customSize));
    if (line === undefined) return;
    void tell({ kind: "bag", piece: { ...countedPiece(line), quantity: 1 } });
    showAdded({ line, bag: answer.bag });
  };

  return (
    <>
      <button
        type="button"
        aria-busy={sending}
        onClick={() => {
          void add();
        }}
        className={`${DARK} transition-opacity duration-300 aria-busy:opacity-70`}
      >
        {t("product.bag")}
      </button>
      <p role="alert" className="mt-3 text-[14px] font-medium empty:hidden">
        {problem !== null && t(`bag.errors.${problemOf(problem)}`)}
      </p>
    </>
  );
}

/** In its place for a size beyond the limits (FR-019): WhatsApp, with the product and size written. */
export function AskOnWhatsApp({ href }: { href: string }) {
  const t = useTranslations("product");
  return (
    <a href={href} target="_blank" rel="noopener" className={DARK}>
      {t("askOnWhatsApp")}
    </a>
  );
}
