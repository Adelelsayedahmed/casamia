import { z } from "@medusajs/framework/zod";
import { isEmail } from "../../../lib/checkout-details";
import { MOST, PLACES, PLANS, TIMES } from "../../../modules/consultation/values";

/** Control characters, such as NUL, which the database can't keep. */
const CONTROL = /\p{Cc}/u;
/** The same but for new lines and tabs, which belong in a note. */
export const CONTROL_IN_NOTE = /[^\P{Cc}\n\r\t]/u;
/** A character that shows: not a space, nor one that only steers or joins those beside it. */
const VISIBLE = /[^\p{C}\p{Z}\p{Default_Ignorable_Code_Point}]/u;

/**
 * A text that may be left empty: kept trimmed, null when there is nothing in it. One with any of the
 * `refused` characters is not taken.
 */
export const mayBeEmpty = (most: number, refused = CONTROL) =>
  z
    .string()
    .trim()
    .max(most)
    .refine((text) => !refused.test(text))
    .nullish()
    .transform((text) => (text === undefined || text === "" ? null : text));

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
