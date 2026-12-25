// What the page of a payment the team asked for reads from the backend (feature 004,
// contracts/store-api.md "Payment requests"), checked before the storefront uses it: who pays, how
// much and until when; never what was ordered. Every amount is the backend's, in whole pounds.
import { z } from "zod";
import { ONLINE_WAYS } from "@/lib/bag/schema";

const pounds = z.number().int();

export const payPageSchema = z.object({
  orderNumber: z.number().int(),
  /** The order's private page: its id and key. */
  orderPage: z.object({ id: z.string().min(1), key: z.string().min(1) }),
  /** The customer's first name. */
  name: z.string(),
  amount: pounds,
  /** What is left for delivery once this is paid. */
  rest: pounds.min(0),
  /** The last day the link works (YYYY-MM-DD). */
  until: z.iso.date(),
  locale: z.enum(["en", "ar"]),
  status: z.enum(["waiting", "paid", "ended", "replaced"]),
  /** The ways to pay online the shop switched on (none: paying online is off). */
  ways: z.array(z.enum(ONLINE_WAYS)),
});

export type PayPage = z.infer<typeof payPageSchema>;

/** Where the payment stands, for the page Paymob sends the customer back to. */
export const requestStateSchema = z.object({
  state: z.enum(["paid", "pending", "failed", "none"]),
});

export type RequestState = z.infer<typeof requestStateSchema>["state"];
