// Who is asking (feature 005, research R1, R3): the person behind a signed-in account, read from
// the staff list on every request, so a role changed or an account switched off counts from the
// next one (FR-019). A person invited becomes active the first time they ask for anything. While
// the list is empty, on a new shop or the first start of this feature, whoever signs in is its
// Owner: the first account is made on the server.
import type { AuthenticatedMedusaRequest } from "@medusajs/framework/http";
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { STAFF_MODULE } from "../modules/staff";
import type StaffModuleService from "../modules/staff/service";
import type { Role } from "./access";

export interface StaffRecord {
  id: string;
  email: string;
  role: Role;
  status: "invited" | "active" | "off";
  user_id: string | null;
}

/** An address as the staff list keeps it. */
export const staffEmail = (email: string) => email.trim().toLowerCase();

export const staffService = (container: MedusaContainer) =>
  container.resolve<StaffModuleService>(STAFF_MODULE);

/** How long a change to the team waits for another, in seconds. */
const STAFF_WAIT = 30;

/** Changes to the team run one at a time, so two can never leave it without an Owner (FR-019). */
export function underStaffLock<T>(
  container: MedusaContainer,
  change: () => Promise<T>,
): Promise<T> {
  return container
    .resolve(Modules.LOCKING)
    .execute("casamia-staff", change, { timeout: STAFF_WAIT });
}

/** The active person behind this account; null when it is off, or not the team's at all. */
export async function staffOf(
  container: MedusaContainer,
  userId: string,
): Promise<StaffRecord | null> {
  const staff = staffService(container);
  const known = async () => (await staff.listStaffMembers({ user_id: userId }))[0];
  const active = (person: StaffRecord) => (person.status === "active" ? person : null);
  const person = await known();
  if (person !== undefined) return active(person);
  // The dashboard asks for several things at once, so the first of them makes the row.
  return underStaffLock(container, async () => {
    const meanwhile = await known();
    if (meanwhile !== undefined) return active(meanwhile);
    const [user] = await container.resolve(Modules.USER).listUsers({ id: userId });
    if (user === undefined) return null;
    const email = staffEmail(user.email);
    const [invited] = await staff.listStaffMembers({ email });
    if (invited?.status === "invited") {
      return staff.updateStaffMembers({ id: invited.id, status: "active", user_id: userId });
    }
    const [anyone] = await staff.listStaffMembers({}, { take: 1 });
    if (anyone !== undefined) return null;
    return staff.createStaffMembers({ email, role: "owner", status: "active", user_id: userId });
  });
}

/** The person the check let through (src/api/checks/staff.ts), kept on the request for its route. */
export const askedBy = (req: AuthenticatedMedusaRequest): StaffRecord =>
  (req as AuthenticatedMedusaRequest & { staff: StaffRecord }).staff;
