import { z } from "@medusajs/framework/zod";
import { POUNDS } from "../../../coupon-codes/validators";

/**
 * A payment the team asks for (feature 004, contracts/admin-api.md, data-model.md D31): whole
 * pounds from 1, up to what is still to pay (checked under the order's lock).
 */
export const RequestPayment = z.object({ amount: POUNDS.min(1) }).strict();
