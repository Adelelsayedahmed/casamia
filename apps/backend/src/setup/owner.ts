import { MedusaModule } from "@medusajs/framework/modules-sdk";
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules, RBAC_SUPER_ADMIN_ROLE_ID } from "@medusajs/framework/utils";
import { createUsersWorkflow } from "@medusajs/medusa/core-flows";
import type { Report } from "./report";

/**
 * The owner admin (data-model.md `Owner admin`): created once from OWNER_EMAIL and
 * OWNER_INITIAL_PASSWORD with an email-and-password identity. If a user with that email exists,
 * nothing is touched, so a changed password is never reset (FR-023).
 */
export async function setupOwner(container: MedusaContainer, report: Report) {
  const users = container.resolve(Modules.USER);
  const email = process.env.OWNER_EMAIL?.trim();
  const password = process.env.OWNER_INITIAL_PASSWORD;

  if (!email) {
    if ((await users.listUsers({}, { take: 1 })).length > 0) {
      report.found("an admin user (OWNER_EMAIL is not set, nothing to create)");
      return;
    }
    throw new Error(
      "OWNER_EMAIL is not set. Set OWNER_EMAIL and OWNER_INITIAL_PASSWORD in .env to create the owner admin.",
    );
  }

  const [existing] = await users.listUsers({ email });
  if (existing) {
    report.found(`owner admin ${email}`);
    return;
  }
  if (!password) {
    throw new Error(
      "OWNER_INITIAL_PASSWORD is not set. It is needed once, to create the owner admin; remove it after the first sign-in.",
    );
  }

  // As Medusa's own `medusa user` command: when the RBAC module is installed, the first admin gets
  // the super-admin role, so the owner can use every part of the admin.
  let roles: { role_id: string }[] = [];
  if (MedusaModule.isInstalled(Modules.RBAC)) {
    const rbac = container.resolve(Modules.RBAC);
    const superAdmin = await rbac.listRbacRoles({ id: RBAC_SUPER_ADMIN_ROLE_ID });
    if (superAdmin[0]) roles = [{ role_id: superAdmin[0].id }];
  }

  await createUsersWorkflow(container).run({
    input: { users: [{ email, ...(roles.length ? { roles } : {}) }] },
  });
  const [user] = await users.listUsers({ email });
  if (!user) throw new Error(`The owner admin ${email} could not be created.`);

  const auth = container.resolve(Modules.AUTH);
  const { authIdentity, error } = await auth.register("emailpass", {
    body: { email, password },
  });
  if (error || !authIdentity) {
    throw new Error(`Could not create the owner's sign-in: ${error ?? "unknown error"}`);
  }
  await auth.updateAuthIdentities({ id: authIdentity.id, app_metadata: { user_id: user.id } });
  report.made(`owner admin ${email}${roles.length ? " (super admin)" : ""}`);
}
