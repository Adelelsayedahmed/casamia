import { z } from "@medusajs/framework/zod";
import { POUNDS } from "../../../coupon-codes/validators";

/**
 * The money as the team saw it (`PanelMoney.goneBack`, `owedBack`): refused when it moved since, so
 * a second press, or a second person, never sends the same money back twice.
 */
export const Seen = z.object({ goneBack: POUNDS.min(0), owedBack: POUNDS.min(0) }).strict();

/** "Try again" on a refund Paymob did not make. */
export const RetryRefund = z.object({ seen: Seen }).strict();

/**
 * A refund the team makes (contracts/admin-api.md, data-model.md D32): whole pounds from 1, through
 * Paymob on one of the payments made online (`paymentId`), or by bank transfer.
 */
export const MakeRefund = z.discriminatedUnion("way", [
  z
    .object({
      way: z.literal("paymob"),
      paymentId: z.string().min(1),
      amount: POUNDS.min(1),
      seen: Seen,
    })
    .strict(),
  z.object({ way: z.literal("bank_transfer"), amount: POUNDS.min(1), seen: Seen }).strict(),
]);
