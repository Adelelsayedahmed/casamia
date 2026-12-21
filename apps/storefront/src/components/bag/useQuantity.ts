// A bag line's quantity as the shopper changes it (feature 003; Adel, 20 Dec 2026): every press
// counts at once, and the bag is saved once, half a second after the last press; a typed number is
// saved as soon as it is given. The number on screen is the asked one until the shop has answered;
// the amounts are always the shop's. A change still waiting when the page is left is sent then.
import { useEffect, useEffectEvent, useRef, useState } from "react";

/** How long after the last press the bag is saved. */
export const PAUSE_MS = 500;

export interface Quantity {
  /** The number to show: the asked one until the shop answers, then the bag's. */
  shown: number;
  /** Whether a change is waiting to be sent or for the shop's answer. */
  waiting: boolean;
  /** One more or one less, from 1 to 99; saved after the pause. */
  step: (by: 1 | -1) => void;
  /** A number to save now: 1 to 99, or 0 to remove the line. */
  saveNow: (quantity: number) => void;
}

/**
 * `saved` is the bag's quantity; `save` sends one and resolves once the shop has answered (the bag
 * page sends the bag's changes one after another).
 */
export function useQuantity(saved: number, save: (quantity: number) => Promise<void>): Quantity {
  const [asked, setAsked] = useState<number | null>(null);
  const [sending, setSending] = useState(0);
  const pending = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const send = (quantity: number) => {
    clearTimeout(timer.current);
    pending.current = null;
    setSending((n) => n + 1);
    void save(quantity).then(() => {
      setSending((n) => n - 1);
      // The bag's number shows again unless the shopper has asked for another meanwhile.
      setAsked((now) => (pending.current === null && now === quantity ? null : now));
    });
  };

  const leave = useEffectEvent(() => {
    if (pending.current !== null) send(pending.current);
  });
  useEffect(
    () => () => {
      leave();
    },
    [],
  );

  const shown = asked ?? saved;
  return {
    shown,
    waiting: asked !== null || sending > 0,
    step: (by) => {
      const quantity = Math.min(99, Math.max(1, shown + by));
      setAsked(quantity);
      pending.current = quantity;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        send(quantity);
      }, PAUSE_MS);
    },
    saveNow: (quantity) => {
      if (quantity > 0) setAsked(quantity);
      send(quantity);
    },
  };
}
