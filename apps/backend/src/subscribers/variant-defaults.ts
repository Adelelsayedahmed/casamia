import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows";

/**
 * Every new choice (variant) can be ordered while out of stock, because pieces are made to order
 * (Adel, 16 Dec 2026; data-model.md, ProductVariant.allow_backorder). The owner can untick it
 * afterwards for a one-off piece; later edits are left alone.
 */
export default async function allowBackorder({
  event,
  container,
}: SubscriberArgs<{ id: string }>): Promise<void> {
  await updateProductVariantsWorkflow(container).run({
    input: { selector: { id: event.data.id }, update: { allow_backorder: true } },
  });
}

export const config: SubscriberConfig = { event: "product-variant.created" };
