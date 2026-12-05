import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { createUsersWorkflow } from "@medusajs/medusa/core-flows";
import type { SeedReport } from "./report";

// data-model.md "Owner account": a User with an email/password sign-in, made the way Medusa's own
// `medusa user` command makes one. An existing owner is left alone, so a changed password is never
// reset (FR-008).
export interface OwnerCredentials {
  email: string;
  password: string;
}

export async function ensureOwner(
  container: MedusaContainer,
  report: SeedReport,
  { email, password }: OwnerCredentials,
): Promise<void> {
  const users = container.resolve(Modules.USER);
  if ((await users.listUsers({ email })).length > 0) return;

  const { result } = await createUsersWorkflow(container).run({ input: { users: [{ email }] } });
  const userId = (result[0] as { id: string }).id;

  const auth = container.resolve(Modules.AUTH);
  const { authIdentity, error } = await auth.register("emailpass", { body: { email, password } });
  if (error || !authIdentity) {
    throw new Error(`Could not create the owner's sign-in for ${email}: ${String(error)}`);
  }
  await auth.updateAuthIdentities({ id: authIdentity.id, app_metadata: { user_id: userId } });
  report.add(`owner account ${email}`);
}
