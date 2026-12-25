import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { askSettingsOf } from "../../../lib/ask-settings";
import { ordersEmailOf, readStore } from "../../../lib/orders-email";
import type { SetCasamiaSettingsBody } from "./validators";

function settingsOf(metadata: Record<string, unknown> | null) {
  const { sharePercent, linkDays } = askSettingsOf(metadata);
  return {
    ordersEmail: ordersEmailOf(metadata),
    paymentSharePercent: sharePercent,
    paymentLinkDays: linkDays,
  };
}

/**
 * The team's address for new orders, and what a payment request offers and how long its link works
 * (contracts/admin-api.md "Casamia settings"); null for one left empty.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  res.json(settingsOf((await readStore(req.scope)).metadata));
}

/** Saves what is given, or clears it when empty; the store's other metadata is kept. */
export async function POST(
  req: AuthenticatedMedusaRequest<SetCasamiaSettingsBody>,
  res: MedusaResponse,
): Promise<void> {
  const store = await readStore(req.scope);
  const body = req.validatedBody;
  const given = Object.entries({
    orders_email: body.ordersEmail,
    payment_share_percent: body.paymentSharePercent,
    payment_link_days: body.paymentLinkDays,
  }).filter(([, value]) => value !== undefined);
  const names = given.map(([name]) => name);
  const metadata = Object.fromEntries([
    ...Object.entries(store.metadata ?? {}).filter(([name]) => !names.includes(name)),
    ...given.filter(([, value]) => value !== null && value !== ""),
  ]);
  const saved = await req.scope.resolve(Modules.STORE).updateStores(store.id, { metadata });
  res.json(settingsOf(saved.metadata));
}
