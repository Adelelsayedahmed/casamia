import { z } from "@medusajs/framework/zod";

/**
 * Asking to cancel an order (contracts/store-api.md "Orders", data-model.md D20
 * `cancel_request.reason`): an optional reason, trimmed, at most 1,000 characters. Any other field
 * is ignored.
 */
export const AskToCancel = z.object({ reason: z.string().trim().max(1_000).optional() });
