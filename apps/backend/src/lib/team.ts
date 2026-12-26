// The Team page (feature 005, contracts/admin-api.md "Team", FR-019): who is on the team, and the
// changes the Owner makes to it. One at a time, so there is always an active Owner.
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { addPersonWorkflow, changePersonWorkflow, inviteAgainWorkflow } from "../workflows/staff";
import type { Change } from "../workflows/team-change";
import type { Role } from "./access";
import type { Refusal } from "./bag-answers";
import { type StaffRecord, staffService, underStaffLock } from "./staff";
import { nameOf } from "./who";

/** Everyone, in the order they were added; those who accepted since count as active. */
async function everyone(container: MedusaContainer): Promise<StaffRecord[]> {
  const staff = staffService(container);
  const read = () => staff.listStaffMembers({}, { order: { created_at: "ASC" }, take: null });
  const people = await read();
  const invited = people.filter(({ status }) => status === "invited");
  if (invited.length === 0) return people;
  // Someone accepted and has not opened the back office yet (staffOf does it when they do).
  const joined = await container
    .resolve(Modules.USER)
    .listUsers({ email: invited.map(({ email }) => email) }, { take: null });
  if (joined.length === 0) return people;
  await staff.updateStaffMembers(
    joined.map((user) => ({
      id: (invited.find(({ email }) => email === user.email) as StaffRecord).id,
      status: "active" as const,
      user_id: user.id,
    })),
  );
  return read();
}

/** The invitations of these people that were not accepted, ended or replaced. */
const invitesTo = (container: MedusaContainer, people: StaffRecord[]) =>
  container
    .resolve(Modules.USER)
    .listInvites({ email: people.map(({ email }) => email) }, { take: null });

/** The page's list. Read under the team's lock, as it may write who joined. */
export async function teamList(container: MedusaContainer) {
  const people = await underStaffLock(container, () => everyone(container));
  const users = await container
    .resolve(Modules.USER)
    .listUsers({ id: people.flatMap(({ user_id }) => user_id ?? []) }, { take: null });
  const invites = await invitesTo(container, people);
  return people.map(({ id, email, role, status, user_id }) => {
    const user = users.find((account) => account.id === user_id);
    const name = user === undefined ? null : nameOf(user);
    return {
      id,
      email,
      // Its email stands for a name nobody typed.
      name: name === user?.email ? null : name,
      role,
      status,
      // Only someone still invited has an invitation: it ends when they accept or are switched off.
      invitedUntil: invites.find((invite) => invite.email === email)?.expires_at ?? null,
    };
  });
}

/** Adds a person and emails their invitation. */
export function addPerson(
  container: MedusaContainer,
  person: { email: string; role: Role; by: string },
): Promise<Refusal | null> {
  return underStaffLock(container, async () => {
    const [known] = await staffService(container).listStaffMembers({ email: person.email });
    // An account made on the server, which is on no list, can't be invited either.
    const [user] = await container.resolve(Modules.USER).listUsers({ email: person.email });
    if (known !== undefined || user !== undefined) return "already_there";
    await addPersonWorkflow(container).run({ input: person });
    return null;
  });
}

/** Emails a new link to someone still invited. */
export function inviteAgain(
  container: MedusaContainer,
  { id, by }: { id: string; by: string },
): Promise<Refusal | null> {
  return underStaffLock(container, async () => {
    const person = (await everyone(container)).find((one) => one.id === id);
    if (person === undefined) return "no_person";
    if (person.status !== "invited") return "not_invited";
    const [invite] = await invitesTo(container, [person]);
    await inviteAgainWorkflow(container).run({
      input: { id, invite_id: (invite as { id: string }).id, by },
    });
    return null;
  });
}

/** Gives a person another role, or switches them off or on; what is already so changes nothing. */
export function changePerson(
  container: MedusaContainer,
  { id, role, status, by }: { id: string; role?: Role; status?: "active" | "off"; by: string },
): Promise<Refusal | null> {
  return underStaffLock(container, async () => {
    const people = await everyone(container);
    const person = people.find((one) => one.id === id);
    if (person === undefined) return "no_person";
    const switchedOff = status === "off" && person.status !== "off";
    const switchedOn = status === "active" && person.status === "off";
    const newRole = role !== undefined && role !== person.role ? role : null;
    if (!switchedOff && !switchedOn && newRole === null) return null;

    const isOwner = (one: StaffRecord) => one.status === "active" && one.role === "owner";
    if (
      isOwner(person) &&
      (switchedOff || newRole !== null) &&
      people.filter(isOwner).length === 1
    ) {
      return "last_owner";
    }

    // One switched off before they accepted has no account: they are invited again. Switched off
    // while they were accepting, they have one, which is theirs from now on.
    const [account] =
      switchedOn && person.user_id === null
        ? await container.resolve(Modules.USER).listUsers({ email: person.email })
        : [];
    const user_id = person.user_id ?? account?.id ?? null;
    const invited = switchedOn && user_id === null;
    const line = { what: "staff", about: id, by } as const;
    const changes: Change[] = [
      ...(newRole === null ? [] : [{ ...line, action: "role", from: person.role, to: newRole }]),
      ...(switchedOff ? [{ ...line, action: "switched_off" }] : []),
      ...(switchedOn ? [{ ...line, action: "switched_on" }] : []),
    ];
    const before = { id, role: person.role, status: person.status, user_id: person.user_id };
    const next = switchedOff ? "off" : invited ? "invited" : switchedOn ? "active" : person.status;
    await changePersonWorkflow(container).run({
      input: {
        before,
        after: { id, role: newRole ?? person.role, status: next, user_id },
        endInvites:
          switchedOff && person.status === "invited"
            ? (await invitesTo(container, [person])).map((invite) => invite.id)
            : [],
        invite: invited ? person.email : null,
        changes,
      },
    });
    return null;
  });
}
