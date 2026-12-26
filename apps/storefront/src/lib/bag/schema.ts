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
  /** Made for this order, not taken from stock (feature 005). */
  madeToOrder: z.boolean(),
  /** Made to order: in about how many weeks it is ready, when that is known. */
  leadTimeWeeks: z.number().int().nullable(),
});

/**
 * Pieces from stock and made to order in one order arrive together (feature 005, FR-011), and in
 * about how many weeks when that is known; null when they are all of one kind.
 */
export const togetherSchema = z.object({ weeks: z.number().int().min(1).nullable() }).nullable();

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

/** The ways Paymob takes money (feature 004, contracts/store-api.md). */
export const ONLINE_WAYS = ["card", "apple_pay", "wallet", "valu", "souhoola", "seven"] as const;
export type OnlineWay = (typeof ONLINE_WAYS)[number];

/**
 * A payment open on the bag (feature 004, D33): until when the bag is kept, and Paymob's page while
 * it can still be paid (none once that time is over and until the shop ends the hold); and the ways
 * to pay online the shop switched on (none: paying online is off).
 */
const ways = z.array(z.enum(ONLINE_WAYS));
const paymentSchema = z.discriminatedUnion("open", [
  z.object({
    open: z.literal(true),
    until: z.string(),
    paymobUrl: z.url({ protocol: /^https?$/ }).nullable(),
    ways,
  }),
  z.object({ open: z.literal(false), until: z.null(), paymobUrl: z.null(), ways }),
]);

export const bagViewSchema = z.object({
  id: z.string(),
  lines: z.array(lineSchema),
  count: z.number().int(),
  together: togetherSchema,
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
  // The name and mobile checkout saved (feature 004, FR-005); null while none is saved.
  name: z.string().nullable(),
  mobile: z.string().nullable(),
  address: addressSchema.nullable(),
  payment: paymentSchema,
});

export type BagView = z.infer<typeof bagViewSchema>;
export type BagLine = BagView["lines"][number];
export type Together = BagView["together"];
export type Address = z.infer<typeof addressSchema>;
export type CodeRemoved = NonNullable<BagView["codeRemoved"]>;
export type BagPayment = BagView["payment"];
export type OpenBagPayment = Extract<BagPayment, { open: true }>;

/** The bag, or null when the backend's answer is not one (said in the server's log). */
export function parseBag(answer: unknown): BagView | null {
  const result = bagViewSchema.safeParse(answer);
  if (result.success) return result.data;
  console.error("The backend's bag is not as expected:", result.error.issues);
  return null;
}
