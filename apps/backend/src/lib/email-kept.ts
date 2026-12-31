import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";

/**
 * After an email failed: throws the error again when Medusa kept nothing of it, as when the database is
 * away for a moment, so that its event comes again (config/modules.ts). One that was kept has either
 * gone out or is sent again by jobs/resend-failed-emails.ts, and is not made twice.
 */
export async function throwUnlessKept(
  container: MedusaContainer,
  key: string,
  error: unknown,
): Promise<void> {
  const notifications = container.resolve(Modules.NOTIFICATION);
  // Medusa's filter type leaves out the key, which its notification model holds and filters on.
  const filters = { idempotency_key: key } as Parameters<typeof notifications.listNotifications>[0];
  const kept = await notifications.listNotifications(filters, { select: ["id"], take: 1 });
  if (kept.length === 0) throw error;
}
