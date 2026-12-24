import { z } from "@medusajs/framework/zod";

/** A page of the "Newsletter" list: 20 at a time unless asked, up to 100. */
export const ListSignups = z.object({
  offset: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
