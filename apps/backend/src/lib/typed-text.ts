// What people type, before it is kept (feature 005): a control character, such as NUL, breaks the
// database's write, and a text of nothing but invisible ones reads as empty.
import { z } from "@medusajs/framework/zod";

/** Control characters, which the database can't keep or no one can read. */
export const CONTROL = /\p{Cc}/u;
/** The same but for new lines and tabs, which belong in a note. */
export const CONTROL_IN_NOTE = /[^\P{Cc}\n\r\t]/u;
/** The text without those: unseen in words copied from a PDF, they are taken out, not refused. */
export const keepable = (text: string): string =>
  text.replace(new RegExp(CONTROL_IN_NOTE, "gu"), "");
/** A character that shows: not a space, nor one that only steers or joins those beside it. */
export const VISIBLE = /[^\p{C}\p{Z}\p{Default_Ignorable_Code_Point}]/u;

/** Whether any text in it, or any name of a part, has a character the database can't keep. */
export const unkeepable = (value: unknown): boolean =>
  typeof value === "string"
    ? CONTROL_IN_NOTE.test(value)
    : typeof value === "object" &&
      value !== null &&
      Object.entries(value).some(([name, part]) => unkeepable(name) || unkeepable(part));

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
