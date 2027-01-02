// The whole database as a test compares it (feature 006, SC-008): every table with every row of it.
export interface Db {
  raw: (sql: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
}

/** Every table of the shop's database. */
export async function tablesOf(db: Db): Promise<string[]> {
  const { rows } = await db.raw(
    "select tablename::text as name from pg_tables where schemaname = 'public' order by 1",
  );
  return rows.map(({ name }) => name as string);
}

/** Every row of every table, each as one text, in an order of its own. */
export async function everything(db: Db): Promise<Map<string, string[]>> {
  const all = new Map<string, string[]>();
  for (const table of await tablesOf(db)) {
    const { rows } = await db.raw(`select to_jsonb(t)::text as row from "${table}" t order by 1`);
    all.set(
      table,
      rows.map(({ row }) => row as string),
    );
  }
  return all;
}

/** The same rows without these columns, which a test expects to change. */
export const without = (rows: string[], ...columns: string[]): string[] =>
  rows
    .map((row) => {
      const values = JSON.parse(row) as Record<string, unknown>;
      return JSON.stringify(
        Object.fromEntries(Object.entries(values).filter(([name]) => !columns.includes(name))),
      );
    })
    .sort();
