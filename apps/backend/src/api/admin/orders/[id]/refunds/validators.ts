import { z } from "@medusajs/framework/zod";
import { POUNDS } from "../../../coupon-codes/validators";

/**
 * A refund the team makes (contracts/admin-api.md, data-model.md D32): whole pounds from 1, through
 * Paymob on one of the payments made online (`paymentId`), or by bank transfer.
 */
export const MakeRefund = z.discriminatedUnion("way", [
  z
    .object({ way: z.literal("paymob"), paymentId: z.string().min(1), amount: POUNDS.min(1) })
    .strict(),
  z.object({ way: z.literal("bank_transfer"), amount: POUNDS.min(1) }).strict(),
]);
