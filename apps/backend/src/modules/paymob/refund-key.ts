/**
 * What starts the idempotency key of every Medusa refund the shop's own refund flow writes
 * (workflows/refund): by it the provider knows the money already went back.
 */
export const REFUND_KEY = "casamia-refund:";
