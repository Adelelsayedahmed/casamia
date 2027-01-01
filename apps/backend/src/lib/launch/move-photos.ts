// Moves every saved photo address from the old storage address to the new one (feature 006, FR-032,
// contracts/commands.md "move-photos.sh"): the bucket stays the same and only its public name
// changes, such as from r2.dev to media.<domain>, so no file is moved. Every text and json column of
// every table is looked at, so a place that a later feature adds is moved too. One transaction.
import type { MedusaContainer } from "@medusajs/framework/types";
import { databaseOf, type Transaction } from "./clear-trial";
import { SAVED_PHOTOS } from "./photos";

/** Why nothing was moved. */
export type NoMove = "not_https" | "same" | "no_answer";

export interface Moved {
  /** How many rows changed, by table. */
  tables: { table: string; rows: number }[];
}

/** An https address as it is saved before a photo's name: without a "/" at its end. */
const isStorage = (address: string) =>
  /^https:\/\/[\w-]+(\.[\w-]+)+(:\d+)?(\/[\w.~%-]+)*$/.test(address);

interface Column {
  name: string;
  type: string;
}

/** The columns that can hold an address, by table. */
async function columnsOf(trx: Transaction): Promise<Map<string, Column[]>> {
  const { rows } = await trx.raw(
    `select c.table_name::text as table, c.column_name::text as name,
       c.data_type::text as type
     from information_schema.columns c
     join information_schema.tables t using (table_schema, table_name)
     where c.table_schema = current_schema() and t.table_type = 'BASE TABLE'
       and c.is_generated = 'NEVER'
       and c.data_type::text in ('text', 'character varying', 'json', 'jsonb')
     order by 1, 2`,
  );
  const columns = new Map<string, Column[]>();
  for (const { table, name, type } of rows as unknown as (Column & { table: string })[]) {
    columns.set(table, [...(columns.get(table) ?? []), { name, type }]);
  }
  return columns;
}

/** One saved photo's address at the old storage, or null when none is left. */
async function onePhoto(trx: Transaction, old: string): Promise<string | null> {
  const { rows } = await trx.raw(
    `select url from (${SAVED_PHOTOS}) a where starts_with(url, ?) order by url limit 1`,
    [`${old}/`],
  );
  return (rows[0]?.url as string | undefined) ?? null;
}

/** Whether a photo opens at this address. A parked domain may answer 200 to anything, with a page. */
const opens = async (address: string) =>
  fetch(address, { method: "HEAD", signal: AbortSignal.timeout(10_000) }).then(
    ({ ok, headers }) => ok && (headers.get("content-type") ?? "").startsWith("image/"),
    () => false,
  );

/** Moves them, or answers why not, with nothing changed then. */
export async function movePhotos(
  container: MedusaContainer,
  old: string,
  next: string,
): Promise<Moved | { refused: NoMove }> {
  if (!isStorage(old) || !isStorage(next)) return { refused: "not_https" };
  if (old === next) return { refused: "same" };
  const database = databaseOf(container);
  const photo = await onePhoto(database, old);
  // Not where the shop's photos are: what has this address is a link, and stays one.
  if (photo === null) return { tables: [] };
  // The new address must lead to the same bucket before the shop's photos depend on it.
  if (!(await opens(next + photo.slice(old.length)))) return { refused: "no_answer" };
  return database.transaction(async (trx) => {
    const tables: Moved["tables"] = [];
    for (const [table, columns] of await columnsOf(trx)) {
      // With its "/", so an address that only begins alike is another one.
      const [from, to] = [`${old}/`, `${next}/`];
      const has = columns.map(({ name }) => `strpos("${name}"::text, ?) > 0`).join(" or ");
      const set = columns.map(
        ({ name, type }) => `"${name}" = replace("${name}"::text, ?, ?)::${type}`,
      );
      const { rows } = await trx.raw(
        `update "${table}" set ${set.join(", ")} where ${has} returning 1`,
        [...columns.flatMap(() => [from, to]), ...columns.map(() => from)],
      );
      if (rows.length > 0) tables.push({ table, rows: rows.length });
    }
    return { tables };
  });
}
