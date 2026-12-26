import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { askSettingsOf } from "../../../lib/ask-settings";
import { ordersEmailOf, readStore } from "../../../lib/orders-email";
import { saveSettingsWorkflow } from "../../../workflows/save-settings";
import type { SetCasamiaSettingsBody } from "./validators";

function settingsOf(metadata: Record<string, unknown> | null) {
  const { sharePercent, linkDays } = askSettingsOf(metadata);
  return {
    ordersEmail: ordersEmailOf(metadata),
    paymentSharePercent: sharePercent,
    paymentLinkDays: linkDays,
    consultationsAtOnce: (metadata?.consultations_at_once as number | undefined) ?? null,
  };
}

/**
 * The team's address for new orders, what a payment request offers and how long its link works, and
 * how many consultations can be held at the same time (contracts/admin-api.md "Casamia settings",
 * feature 005 "Consultations"); null for one left empty.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  res.json(settingsOf((await readStore(req.scope)).metadata));
}

/** A setting as the history writes it; an address is left out of it. */
const short = (value: unknown) => (typeof value === "number" ? String(value) : null);

/** How long a save waits for another, in seconds. */
const WAIT = 30;

/**
 * Saves what is given, or clears it when empty; the store's other metadata is kept, and the history
 * has a line for each setting that changed. One save at a time: all of the metadata is written, so
 * two in the same moment would lose one of them.
 */
export async function POST(
  req: AuthenticatedMedusaRequest<SetCasamiaSettingsBody>,
  res: MedusaResponse,
): Promise<void> {
  const body = req.validatedBody;
  const given = Object.entries({
    orders_email: body.ordersEmail,
    payment_share_percent: body.paymentSharePercent,
    payment_link_days: body.paymentLinkDays,
    consultations_at_once: body.consultationsAtOnce,
  }).filter(([, value]) => value !== undefined);
  const names = given.map(([name]) => name);
  const save = async () => {
    const store = await readStore(req.scope);
    const before = store.metadata ?? {};
    const metadata: Record<string, unknown> = Object.fromEntries([
      ...Object.entries(before).filter(([name]) => !names.includes(name)),
      ...given.filter(([, value]) => value !== null && value !== ""),
    ]);
    await saveSettingsWorkflow(req.scope).run({
      input: {
        store_id: store.id,
        metadata,
        changes: names
          .filter((name) => before[name] !== metadata[name])
          .map((name) => ({
            what: "settings",
            about: name,
            action: "saved",
            from: short(before[name]),
            to: short(metadata[name]),
            by: req.auth_context.actor_id,
          })),
      },
    });
    return metadata;
  };
  const saved = await req.scope
    .resolve(Modules.LOCKING)
    .execute("casamia-settings", save, { timeout: WAIT });
  res.json(settingsOf(saved));
}
