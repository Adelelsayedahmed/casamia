import { photoSizes } from "@casamia/site-content";
import { z } from "@medusajs/framework/zod";

/** A part as its page sends it: its value, which its own rules check, and the version it was read at. */
export const SavePart = z.object({ value: z.unknown(), version: z.number().int().min(0) });

/** The place of the homepage a photo is for. */
export const PhotoPlace = z.object({
  part: z.enum(
    Object.keys(photoSizes) as [keyof typeof photoSizes, ...(keyof typeof photoSizes)[]],
  ),
});
