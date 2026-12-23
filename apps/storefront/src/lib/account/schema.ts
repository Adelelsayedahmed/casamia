// What the backend answers about an account (feature 003, contracts/store-api.md "Accounts"), and
// a saved address as the pages send it.
import { z } from "zod";
import { DETAIL_FIELDS } from "@/lib/checkout/details";

/** An order in the account's list. */
export const orderSummarySchema = z.object({
  id: z.string(),
  number: z.number().int(),
  placedAt: z.string(),
  status: z.enum(["placed", "delivered", "cancelled"]),
  total: z.number(),
});
export type OrderSummary = z.infer<typeof orderSummarySchema>;

/** A saved address as Medusa keeps it (data-model.md D17, `CustomerAddress.metadata`). */
const medusaAddressSchema = z.object({
  id: z.string(),
  first_name: z.string().nullish(),
  phone: z.string().nullish(),
  province: z.string().nullish(),
  city: z.string().nullish(),
  address_1: z.string().nullish(),
  is_default_shipping: z.boolean(),
  metadata: z.record(z.string(), z.unknown()).nullish(),
});

/** A saved address as the account and checkout show it. */
export interface SavedAddress {
  id: string;
  name: string;
  mobile: string;
  governorate: string;
  city: string;
  street: string;
  building: string;
  floor: string;
  apartment: string;
  landmark: string;
  isDefault: boolean;
}

const part = (value: unknown) => (typeof value === "string" ? value : "");

/** Medusa's addresses, the default first. */
export const addressesSchema = z
  .object({ addresses: z.array(medusaAddressSchema) })
  .transform(({ addresses }): SavedAddress[] =>
    addresses
      .map((a) => ({
        id: a.id,
        name: part(a.first_name),
        mobile: part(a.phone),
        governorate: part(a.province),
        city: part(a.city),
        street: part(a.address_1),
        building: part(a.metadata?.building),
        floor: part(a.metadata?.floor),
        apartment: part(a.metadata?.apartment),
        landmark: part(a.metadata?.landmark),
        isDefault: a.is_default_shipping,
      }))
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault)),
  );

/** A saved piece as the wishlist shows it. */
export const savedPieceSchema = z.object({
  productId: z.string(),
  handle: z.string(),
  title: z.string(),
  thumbnail: z.string().nullable(),
  price: z.number(),
  regularPrice: z.number(),
});
export type SavedPiece = z.infer<typeof savedPieceSchema>;

const PARTS = DETAIL_FIELDS.filter((field) => field !== "email");

/**
 * A saved address as the account's pages and checkout send it (FR-035, data-model.md D17): the
 * checkout's parts without the email, the mobile in E.164, and whether it is the default.
 */
export const addressInputSchema = z.object({
  ...(Object.fromEntries(PARTS.map((part) => [part, z.string().max(300)])) as Record<
    (typeof PARTS)[number],
    z.ZodString
  >),
  isDefault: z.boolean(),
});
export type AddressInputWithDefault = z.infer<typeof addressInputSchema>;
