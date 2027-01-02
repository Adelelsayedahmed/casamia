// The hold on a bag while it is being paid online (data-model.md D33, research R4): read from the
// bag's metadata. Pure.

/** `Cart.metadata.payment_hold`: the attempt's session, the amount agreed, until when, the language. */
export interface Hold {
  session_id: string;
  /** Whole pounds: the checkout's total when "Place order and pay" was pressed. */
  amount: number;
  /** ISO date: the attempt's end (30 minutes after it started). */
  until: string;
  locale: "en" | "ar";
}

/** How long Paymob's page stays open for an attempt, and the bag held with it. */
export const HOLD_MS = 30 * 60_000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The bag's hold, or null when there is none (or what is there is not one). */
export function holdOf(metadata: Record<string, unknown> | null | undefined): Hold | null {
  const hold = metadata?.payment_hold;
  if (
    !isRecord(hold) ||
    typeof hold.session_id !== "string" ||
    !Number.isSafeInteger(hold.amount) ||
    typeof hold.until !== "string" ||
    Number.isNaN(Date.parse(hold.until)) ||
    (hold.locale !== "en" && hold.locale !== "ar")
  ) {
    return null;
  }
  return {
    session_id: hold.session_id,
    amount: hold.amount as number,
    until: hold.until,
    locale: hold.locale,
  };
}

/** How long after its page's end an attempt already answered is still asked about: three runs of the job. */
export const LATE_MS = 15 * 60_000;

/** How long a return page waits for Paymob's notice before the shop asks Paymob itself. */
export const ASK_AFTER_MS = 20_000;

/** When an attempt whose page is open until then started. */
export const attemptStart = (until: string): number => Date.parse(until) - HOLD_MS;

/** When the hold's attempt started. */
export const startedAt = (hold: Hold): number => attemptStart(hold.until);

/** Whether Paymob's page for the hold is still open. */
export const stillOpen = (hold: Hold, now = Date.now()): boolean => Date.parse(hold.until) > now;
