// The names of the people who did something in the back office (feature 005, research R6): first and
// last name, or the email while neither is given. Nobody's account is deleted, and Medusa only ever
// marks one as deleted, so a person switched off is still named.
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";

/** What the shop did by itself, such as the first line of an order's timeline. */
export const THE_SHOP = "the shop";

export const nameOf = (user: {
  email: string;
  first_name: string | null;
  last_name: string | null;
}): string =>
  [user.first_name, user.last_name]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ") || user.email;

/** The name of each of these user ids; none, or an unknown one, is "the shop". */
export async function namesOf(
  container: MedusaContainer,
  ids: (string | null)[],
): Promise<(id: string | null) => string> {
  const known = [...new Set(ids)].filter((id) => id !== null);
  const users =
    known.length === 0
      ? []
      : await container
          .resolve(Modules.USER)
          .listUsers(
            { id: known },
            { select: ["id", "email", "first_name", "last_name"], withDeleted: true, take: null },
          );
  const names = new Map(users.map((user) => [user.id, nameOf(user)]));
  return (id) => (id === null ? undefined : names.get(id)) ?? THE_SHOP;
}
