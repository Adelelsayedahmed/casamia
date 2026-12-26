import { z } from "@medusajs/framework/zod";
import { CARRIERS, lastDay, MOST } from "../../../../../lib/delivery-plan";
import { isDay } from "../../../../../lib/egypt-days";

const empty = (value: unknown) => value === undefined || value === "" || value === null;
/** Left empty is null. */
const optional = <T extends z.ZodType>(given: T) =>
  z.preprocess((value) => {
    const text = typeof value === "string" ? value.trim() : value;
    return empty(text) ? null : text;
  }, given.nullable());

const hour = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

/** A page the customer opens: https, with no name or password in it. */
function isLink(text: string): boolean {
  if (!text.startsWith("https://") || !URL.canParse(text)) return false;
  const { username, password } = new URL(text);
  return username === "" && password === "";
}

/** The plan as the panel showed it when its form was opened: what is saved replaces that one only. */
const Seen = z
  .object({
    day: z.string(),
    from: z.string().nullable(),
    to: z.string().nullable(),
    carrier: z.enum(CARRIERS).nullable(),
    note: z.string().nullable(),
    courierName: z.string().nullable(),
    courierLink: z.string().nullable(),
  })
  .strict();

/**
 * When an order is delivered and by whom (contracts/admin-api.md "Deliveries", data-model.md
 * "Validation rules"): hours both or neither, one after the other; a name and a link of a courier only;
 * no day takes the plan away, and nothing goes without one. A day more than a year ahead is a slip.
 */
export const PlanDelivery = z
  .object({
    seen: Seen.nullable(),
    day: z
      .string()
      .refine(isDay)
      .refine((day) => day <= lastDay(new Date()))
      .nullable(),
    from: optional(hour),
    to: optional(hour),
    carrier: optional(z.enum(CARRIERS)),
    note: optional(z.string().max(MOST.note)),
    courierName: optional(z.string().max(MOST.courierName)),
    courierLink: optional(z.string().max(MOST.courierLink).refine(isLink)),
  })
  .strict()
  .refine(({ from, to }) => (from === null ? to === null : to !== null && from < to))
  .refine(
    ({ carrier, courierName, courierLink }) =>
      carrier === "courier" || (courierName === null && courierLink === null),
  )
  .refine(
    ({ day, from, carrier, note }) =>
      day !== null || (from === null && carrier === null && note === null),
  );
