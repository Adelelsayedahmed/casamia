import { z } from "@medusajs/framework/zod";
import { isEmail } from "../../../lib/checkout-details";
import { CONTROL, CONTROL_IN_NOTE, mayBeEmpty, VISIBLE } from "../../../lib/typed-text";
import { MOST, PLACES, PLANS, TIMES } from "../../../modules/consultation/values";

/** The booking drawer's fields (contracts/store-api.md "Consultations"); the mobile is read after. */
export const DRAWER = {
  place: z.enum(PLACES),
  plan: z.enum(PLANS),
  day: z.string(),
  time: z.enum(TIMES),
  name: z
    .string()
    .trim()
    .max(MOST.name)
    .refine((name) => VISIBLE.test(name) && !CONTROL.test(name)),
  mobile: z.string().max(30),
  email: mayBeEmpty(254).refine((email) => email === null || isEmail(email)),
  note: mayBeEmpty(MOST.note, CONTROL_IN_NOTE),
  locale: z.enum(["en", "ar"]),
};

/** A booking from the site. A day or time that is not offered is answered as such, not here. */
export const Book = z.object({ ...DRAWER, time: z.string() }).strict();
