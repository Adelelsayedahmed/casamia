import { z } from "@medusajs/framework/zod";
import { BACK_BY, MOST, REASONS } from "../../../../../../modules/return-request/values";

/** The pieces, each line of the order once, how many of it and why. */
export const RETURN_ITEMS = z
  .array(
    z
      .object({
        lineId: z.string().min(1),
        quantity: z.number().int().min(1),
        reason: z.enum(REASONS),
      })
      .strict(),
  )
  .min(1)
  // More lines than any order has.
  .max(200);

/** An explanation, kept trimmed; empty is none. */
export const EXPLANATION = z
  .string()
  .trim()
  .max(MOST)
  .nullish()
  .transform((text) => (text === undefined || text === "" ? null : text));

/** What is asked for, to know what comes back (contracts/store-api.md "Orders"). */
export const QuoteReturn = z
  .object({ items: RETURN_ITEMS, backBy: z.enum(BACK_BY), explanation: EXPLANATION })
  .strict();

/** The request itself, with the refund the page showed: refused when it changed since. */
export const AskReturn = QuoteReturn.extend({ expectedRefund: z.number().int().min(0) }).strict();
