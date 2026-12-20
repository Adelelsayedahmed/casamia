// The bag routes' refusals (feature 003, contracts/store-api.md): `{ code, message }`, the code a
// word the storefront turns into the page's language.
import type { MedusaResponse } from "@medusajs/framework/http";

export const REFUSALS = {
  no_bag: { status: 404, code: "no_bag", message: "This bag was not found" },
  not_found: { status: 404, code: "not_found", message: "This piece is not in the shop" },
  invalid: { status: 400, code: "invalid", message: "The request is not of the expected shape" },
  quantity: {
    status: 400,
    code: "quantity",
    message: "The quantity must be a whole number from 1 to 99",
  },
  line_full: { status: 400, code: "quantity", message: "A line holds at most 99 pieces" },
  sold_out: { status: 400, code: "sold_out", message: "This piece is sold out" },
  no_rule: { status: 400, code: "no_rule", message: "This piece is not made to custom sizes" },
  outside_limits: {
    status: 400,
    code: "outside_limits",
    message: "This size is outside the piece's limits",
  },
} as const;

export type Refusal = keyof typeof REFUSALS;

/** Answers a refusal: nothing was changed. */
export function refuse(res: MedusaResponse, refusal: Refusal): void {
  const { status, code, message } = REFUSALS[refusal];
  res.status(status).json({ code, message });
}
