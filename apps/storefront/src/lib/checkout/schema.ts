// What checkout and the order page read from the backend (feature 003, contracts/store-api.md),
// checked before the storefront uses it: the governorates' delivery fees, a placed order, and an
// order as its private page shows it. Every amount is the backend's, in whole pounds.
import { z } from "zod";
import { addressSchema, ONLINE_WAYS, togetherSchema } from "@/lib/bag/schema";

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

/** Placing online (feature 004): Paymob's page to go to, and until when the bag is kept. */
export const onlineSchema = z.object({
  paymobUrl: z.url({ protocol: /^https?$/ }),
  until: z.string(),
});

/** Where the bag's payment stands, for the page Paymob sends the shopper back to (research R6). */
export const paymentStateSchema = z.discriminatedUnion("state", [
  z.object({ state: z.literal("none") }),
  z.object({ state: z.literal("failed") }),
  z.object({ state: z.literal("pending"), until: z.string() }),
  placedSchema.extend({ state: z.literal("placed") }),
]);

export type PaymentState = z.infer<typeof paymentStateSchema>;

/** One payment on an order (feature 004, `OrderPayment`), oldest first: online, or taken by hand. */
const orderPaymentLineSchema = z.object({
  way: z.enum(["online", "cash_showroom", "card_machine", "cash_on_delivery", "bank_transfer"]),
  online: z.object({ method: z.enum(ONLINE_WAYS), cardLast4: z.string().nullable() }).nullable(),
  amount: pounds,
  paidOn: z.string(),
  removed: z.boolean(),
});

/** One refund on an order (feature 004 phase 4), oldest first; a failed one shows as on its way. */
const orderRefundLineSchema = z.object({
  way: z.enum(["paymob", "bank_transfer"]),
  online: z.object({ method: z.enum(ONLINE_WAYS), cardLast4: z.string().nullable() }).nullable(),
  amount: pounds,
  status: z.enum(["to_send", "pending", "sent"]),
  /** When it was sent, or made while it is on its way. */
  at: z.string(),
});

/**
 * One step of an order on its way (feature 005, FR-011), with its day once it is reached; "delivery" is
 * the day agreed for it (YYYY-MM-DD), in place of "delivered" until it is.
 */
const stepSchema = z.object({
  key: z.enum(["placed", "in_production", "ready", "delivery", "delivered", "cancelled"]),
  state: z.enum(["done", "now", "next"]),
  on: z.string().nullable(),
});

export const orderViewSchema = z.object({
  number: z.number().int(),
  placedAt: z.string(),
  locale: z.enum(["en", "ar"]),
  status: z.enum(["placed", "delivered", "cancelled"]),
  /** When it was delivered or cancelled; null while placed. */
  statusAt: z.string().nullable(),
  steps: z.array(stepSchema).min(1),
  /** Null too once it is delivered or cancelled. */
  together: togetherSchema,
  /** The day agreed for the delivery, with its hours and the courier if one brings it. */
  delivery: z
    .object({
      day: z.iso.date(),
      from: z.string().nullable(),
      to: z.string().nullable(),
      courier: z
        // Its link opens from the page: never anything but a web address.
        .object({ name: z.string().nullable(), link: z.url({ protocol: /^https$/ }).nullable() })
        .nullable(),
    })
    .nullable(),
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
      madeToOrder: z.boolean(),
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
    method: z.enum(["cash_on_delivery", "online"]),
    payments: z.array(orderPaymentLineSchema),
    refunds: z.array(orderRefundLineSchema),
    paid: pounds,
    refunded: pounds,
    stillToPay: pounds,
    /** What a cancelled order keeps of the money paid; null when nothing was said. */
    kept: pounds.nullable(),
    /** The payment the team asked for, while its link works (phase 3). */
    request: z
      .object({
        id: z.string().min(1),
        key: z.string().min(1),
        amount: pounds,
        until: z.iso.date(),
      })
      .nullable(),
  }),
});

export type OrderView = z.infer<typeof orderViewSchema>;
export type OrderStep = OrderView["steps"][number];
export type OrderDelivery = NonNullable<OrderView["delivery"]>;
export type OrderLine = OrderView["lines"][number];
export type OrderPaymentLine = OrderView["payment"]["payments"][number];
export type OrderRefundLine = OrderView["payment"]["refunds"][number];
