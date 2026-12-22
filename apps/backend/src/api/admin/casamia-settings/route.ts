import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { ordersEmailOf, readStore } from "../../../lib/orders-email";
import type { SetCasamiaSettingsBody } from "./validators";

/** The team's address for new orders (contracts/admin-api.md "Casamia settings"). */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  res.json({ ordersEmail: ordersEmailOf((await readStore(req.scope)).metadata) });
}

/** Saves it, or clears it when empty; the store's other metadata is kept. */
export async function POST(
  req: AuthenticatedMedusaRequest<SetCasamiaSettingsBody>,
  res: MedusaResponse,
): Promise<void> {
  const store = await readStore(req.scope);
  const kept = Object.fromEntries(
    Object.entries(store.metadata ?? {}).filter(([key]) => key !== "orders_email"),
  );
  const email = req.validatedBody.ordersEmail;
  const metadata = email === "" ? kept : { ...kept, orders_email: email };
  const saved = await req.scope.resolve(Modules.STORE).updateStores(store.id, { metadata });
  res.json({ ordersEmail: ordersEmailOf(saved.metadata) });
}
