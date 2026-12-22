import { z } from "@medusajs/framework/zod";

/**
 * The "Casamia settings" panel's save (data-model.md D24 `Store.metadata.orders_email`): one
 * address of up to 254 characters, or empty to clear it. Kept trimmed and in lower case.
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
      ),
  })
  .strict();

export type SetCasamiaSettingsBody = z.infer<typeof SetCasamiaSettings>;
