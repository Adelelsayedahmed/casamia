import { z } from "@medusajs/framework/zod";
import { isEmail } from "../../../lib/checkout-details";
import { MOST, PLACES, PLANS, TIMES } from "../../../modules/consultation/values";

/** A text that may be left empty: kept trimmed, null when there is nothing in it. */
export const mayBeEmpty = (most: number) =>
  z
    .string()
    .trim()
    .max(most)
    .nullish()
    .transform((text) => (text === undefined || text === "" ? null : text));

/** The booking drawer's fields (contracts/store-api.md "Consultations"); the mobile is read after. */
export const DRAWER = {
  place: z.enum(PLACES),
  plan: z.enum(PLANS),
  day: z.string(),
  time: z.enum(TIMES),
  name: z.string().trim().min(1).max(MOST.name),
  mobile: z.string().max(30),
  email: mayBeEmpty(254).refine((email) => email === null || isEmail(email)),
  note: mayBeEmpty(MOST.note),
  locale: z.enum(["en", "ar"]),
};

/** A booking from the site. A day or time that is not offered is answered as such, not here. */
export const Book = z.object({ ...DRAWER, time: z.string() }).strict();
