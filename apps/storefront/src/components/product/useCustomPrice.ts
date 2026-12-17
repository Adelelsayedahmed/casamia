"use client";
// The price of the custom size on screen (FR-018, FR-021, research R7). While a slider moves, the
// price is asked for at most every 250 ms, and once more when it stops; only the answer to the
// newest question counts, so a slow answer for an older size is never shown as this one's.
import { useEffect, useRef, useState } from "react";
import { askPrice, type CustomSize, type SizePrice } from "@/lib/catalog/custom-size";

/** The shortest time between two questions while a slider moves. */
export const ASK_EVERY_MS = 250;

export type ShownPrice =
  /** The answer is on its way; `last` is the price before it, shown lighter. */
  { status: "asking"; last: number | null } | Exclude<SizePrice, { status: "no_rule" }>;

interface Answer {
  key: string;
  price: ShownPrice;
  last: number | null;
}

export function useCustomPrice(productId: string, choiceId: string, size: CustomSize | null) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  /** The product stopped taking custom sizes while the page was open. */
  const [gone, setGone] = useState(false);
  const [tries, setTries] = useState(0);
  const asked = useRef({ at: 0, count: 0 });

  const { lengthCm = null, widthCm = null, heightCm = null } = size ?? {};
  const key = [choiceId, lengthCm, widthCm, heightCm, tries].join(" ");

  useEffect(() => {
    if (lengthCm === null || widthCm === null) return;
    const wait = Math.max(0, asked.current.at + ASK_EVERY_MS - Date.now());
    const timer = setTimeout(() => {
      const mine = asked.current.count + 1;
      asked.current = { at: Date.now(), count: mine };
      void askPrice({ productId, choiceId, size: { lengthCm, widthCm, heightCm } }).then(
        (price) => {
          if (asked.current.count !== mine) return; // a newer size was asked since
          if (price.status === "no_rule") setGone(true);
          else {
            setAnswer((before) => ({
              key,
              price,
              last: price.status === "priced" ? price.amount : (before?.last ?? null),
            }));
          }
        },
      );
    }, wait);
    return () => {
      clearTimeout(timer);
    };
  }, [productId, choiceId, lengthCm, widthCm, heightCm, key]);

  const price: ShownPrice =
    answer?.key === key ? answer.price : { status: "asking", last: answer?.last ?? null };
  return {
    price,
    gone,
    tryAgain: () => {
      setTries((n) => n + 1);
    },
  };
}
