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

/**
 * The owner's admin user and email/password sign-in, linked together. Each run checks both:
 * - both there and linked: nothing to do (a changed password is kept);
 * - the user without a sign-in: the sign-in is added and linked;
 * - neither: both are made, the sign-in first, so a failed sign-in leaves no user behind; if the
 *   user then cannot be made, the new sign-in is removed again, or it would stop every later run
 *   as "not linked";
 * - a sign-in for this email that is not linked to this user (left by a deleted user, or a
 *   customer's): the seed stops before writing anything for the owner, naming the problem.
 */
export async function ensureOwner(
  container: MedusaContainer,
  report: SeedReport,
  { email, password }: OwnerCredentials,
): Promise<void> {
  const users = container.resolve(Modules.USER);
  const auth = container.resolve(Modules.AUTH);
  const [user] = await users.listUsers({ email });
  const [login] = await auth.listProviderIdentities({ entity_id: email, provider: "emailpass" });

  if (login) {
    const identity = await auth.retrieveAuthIdentity(login.auth_identity_id as string);
    if (user && identity.app_metadata?.user_id === user.id) return;
    throw new Error(
      `An email/password sign-in for ${email} already exists but is not linked to ` +
        `${user ? "that admin user" : "an admin user"} (left by a deleted user, or a customer's). ` +
        "Use another ADMIN_EMAIL, or remove that sign-in. The owner account was not changed.",
    );
  }

  const { authIdentity, error } = await auth.register("emailpass", { body: { email, password } });
  if (error || !authIdentity) {
    throw new Error(`Could not create the owner's sign-in for ${email}: ${String(error)}`);
  }
  let userId = user?.id;
  if (userId === undefined) {
    try {
      const { result } = await createUsersWorkflow(container).run({
        input: { users: [{ email }] },
      });
      userId = (result[0] as { id: string }).id;
    } catch (error) {
      await auth.deleteAuthIdentities([authIdentity.id]);
      throw error;
    }
  }
  await auth.updateAuthIdentities({ id: authIdentity.id, app_metadata: { user_id: userId } });
  report.add(user ? `owner sign-in ${email}` : `owner account ${email}`);
}
