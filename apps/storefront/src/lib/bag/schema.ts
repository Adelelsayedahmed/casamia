// The bag as the backend answers it (feature 003, contracts/store-api.md `BagView`), checked before
// the storefront uses it. Every amount is the backend's, in whole pounds; the storefront only
// formats them (constitution I).
import { z } from "zod";

const pounds = z.number().int();

const lineSchema = z.object({
  id: z.string(),
  productId: z.string(),
  variantId: z.string(),
  handle: z.string(),
  title: z.string(),
  thumbnail: z.string().nullable(),
  options: z.array(z.object({ name: z.string(), value: z.string() })),
  customSize: z
    .object({ lengthCm: z.number(), widthCm: z.number(), heightCm: z.number().nullable() })
    .nullable(),
  quantity: z.number().int().min(1).max(99),
  unitPrice: pounds,
  lineTotal: pounds,
  priceChanged: z.object({ from: pounds }).nullable(),
  unavailable: z.enum(["sold_out", "hidden", "size_not_allowed"]).nullable(),
  leadTimeWeeks: z.number().int().nullable(),
});

/** A delivery address as checkout saved it (contracts/store-api.md `Address`). */
export const addressSchema = z.object({
  governorate: z.string(),
  city: z.string(),
  street: z.string(),
  building: z.string(),
  floor: z.string().nullable(),
  apartment: z.string().nullable(),
  landmark: z.string().nullable(),
});

export const bagViewSchema = z.object({
  id: z.string(),
  lines: z.array(lineSchema),
  count: z.number().int(),
  pieces: pounds,
  /** The shopper's one code the bag carries: a coupon's, or a free-delivery offer's. */
  code: z.string().nullable(),
  coupon: z.object({ code: z.string(), discount: pounds }).nullable(),
  /** The shopper's code just taken off by a check, and why (said once). */
  codeRemoved: z
    .object({
      code: z.string(),
      reason: z.enum(["unknown", "ended", "used_up", "below_minimum"]),
      minOrder: pounds.nullable(),
    })
    .nullable(),
  delivery: z
    .object({ governorate: z.string(), fee: pounds, waivedBy: z.string().nullable() })
    .nullable(),
  total: pounds,
  vat: pounds,
  canPlace: z.boolean(),
  email: z.string().nullable(),
  address: addressSchema.nullable(),
});

export type BagView = z.infer<typeof bagViewSchema>;
export type BagLine = BagView["lines"][number];
export type Address = z.infer<typeof addressSchema>;
export type CodeRemoved = NonNullable<BagView["codeRemoved"]>;

/** The bag, or null when the backend's answer is not one (said in the server's log). */
export function parseBag(answer: unknown): BagView | null {
  const result = bagViewSchema.safeParse(answer);
  if (result.success) return result.data;
  console.error("The backend's bag is not as expected:", result.error.issues);
  return null;
}
