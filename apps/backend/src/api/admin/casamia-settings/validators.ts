import { z } from "@medusajs/framework/zod";

/** A whole number from 1 to `most`, or null for "empty". */
const setting = (what: string, most: number) => {
  const error = `${what} is a whole number from 1 to ${String(most)}, or empty`;
  return z.number({ error }).int({ error }).min(1, { error }).max(most, { error }).nullable();
};

/**
 * The "Casamia settings" panel's save. The team's address (data-model.md D24
 * `Store.metadata.orders_email`): one of up to 254 characters, or empty to clear it, kept trimmed
 * and in lower case. And, for a payment the team asks for (feature 004 D34), the share offered
 * (`payment_share_percent`, 1 to 100) and the days its link works (`payment_link_days`, 1 to 30);
 * empty means 30% and 7 days. And how many consultations can be held at the same time (feature 005
 * D40, `consultations_at_once`, 1 to 20); empty means one. One left out stays as it is.
 */
export const SetCasamiaSettings = z
  .object({
    ordersEmail: z
      .string()
      .trim()
      .toLowerCase()
      .refine(
        (value) =>
          value === "" || (value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)),
        {
          error: "Enter one email address, or leave it empty",
        },
      )
      .optional(),
    paymentSharePercent: setting("The share to ask for", 100).optional(),
    paymentLinkDays: setting("The days a payment link works", 30).optional(),
    consultationsAtOnce: setting("The number of consultations at the same time", 20).optional(),
  })
  .strict();

export type SetCasamiaSettingsBody = z.infer<typeof SetCasamiaSettings>;
