// What checkout and the order page read from the backend (feature 003, contracts/store-api.md),
// checked before the storefront uses it: the governorates' delivery fees, a placed order, and an
// order as its private page shows it. Every amount is the backend's, in whole pounds.
import { z } from "zod";
import { addressSchema } from "@/lib/bag/schema";

const pounds = z.number().int();

/** The 27 governorates; `fee: null` means delivery there cannot be booked online (FR-011). */
export const feesSchema = z.object({
  fees: z.array(
    z.object({
      code: z.string(),
      nameEn: z.string(),
      nameAr: z.string(),
      fee: pounds.min(0).nullable(),
    }),
  ),
});

export type GovernorateFee = z.infer<typeof feesSchema>["fees"][number];

/** A placed order: its number and its private page's id and key (research R8). */
export const placedSchema = z.object({
  orderId: z.string().min(1),
  number: z.number().int(),
  pageKey: z.string().min(1),
});

export const orderViewSchema = z.object({
  number: z.number().int(),
  placedAt: z.string(),
  locale: z.enum(["en", "ar"]),
  status: z.enum(["placed", "delivered", "cancelled"]),
  /** When it was delivered or cancelled; null while placed. */
  statusAt: z.string().nullable(),
  /** The latest request to cancel: `at` is when it was answered, else when it was asked. */
  cancelRequest: z
    .object({ status: z.enum(["waiting", "accepted", "declined"]), at: z.string() })
    .nullable(),
  lines: z.array(
    z.object({
      productId: z.string(),
      handle: z.string().nullable(),
      title: z.string(),
      thumbnail: z.string().nullable(),
      options: z.array(z.object({ name: z.string(), value: z.string() })),
      customSize: z
        .object({ lengthCm: z.number(), widthCm: z.number(), heightCm: z.number().nullable() })
        .nullable(),
      quantity: z.number().int().min(1),
      unitPrice: pounds,
      lineTotal: pounds,
      leadTimeWeeks: z.number().int().nullable(),
      /** On a delivered order: whether the piece can still be reviewed, or was (FR-041). */
      review: z.enum(["can_write", "written"]).nullable(),
    }),
  ),
  contact: z.object({ name: z.string(), mobile: z.string(), email: z.string() }),
  address: addressSchema,
  pieces: pounds,
  coupon: z.object({ code: z.string(), discount: pounds }).nullable(),
  deliveryFee: pounds,
  deliveryWaived: z.boolean(),
  total: pounds,
  vat: pounds,
  payment: z.object({
    method: z.literal("cash_on_delivery"),
    paid: z.boolean(),
    toPay: pounds,
  }),
});

export type OrderView = z.infer<typeof orderViewSchema>;
export type OrderLine = OrderView["lines"][number];
