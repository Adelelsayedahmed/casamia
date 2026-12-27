// What a return can be (feature 005, data-model.md D42), for the table, the routes and the back
// office's pages, which run in the browser: nothing of the server is loaded here.

/** Faulty is "faulty or damaged"; wrong_piece "not what I ordered". */
export const REASONS = ["changed_mind", "faulty", "wrong_piece"] as const;
export const BACK_BY = ["collected", "showroom"] as const;
export const CONDITIONS = ["good", "damaged"] as const;
export const STATUSES = ["sent", "accepted", "declined", "received", "refunded"] as const;

export type Reason = (typeof REASONS)[number];
export type BackBy = (typeof BACK_BY)[number];
export type Condition = (typeof CONDITIONS)[number];
export type ReturnStatus = (typeof STATUSES)[number];

/** The most characters of the customer's explanation and of the team's answer. */
export const MOST = 1_000;

/** A piece asked for, or some of its quantity. */
export interface ReturnItem {
  lineId: string;
  quantity: number;
  reason: Reason;
  /** What was paid for these, as they were told on the day they asked: whole pounds. */
  paid: number;
  /** Once it is back. */
  condition: Condition | null;
  /** Whether it can be sold again; never for a piece made to order. */
  sellAgain: boolean | null;
}
