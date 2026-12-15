// FR-046, research R15: the server applies the database migrations at every start. After a Medusa
// upgrade that removed a link between modules, the migration would ask which link tables to
// delete, and a container cannot answer; the entrypoint runs it with --execute-safe-links, which
// leaves them as they are.
import { expect, it } from "vitest";
import { composeOk } from "./stack.ts";

/** A SQL query on the store's database; returns its rows as text. */
const psql = (sql: string) =>
  composeOk([
    "exec",
    "-T",
    "postgres",
    "sh",
    "-c",
    `psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tA -v ON_ERROR_STOP=1 -c "${sql}"`,
  ]);

// Medusa's list of the link tables it made; a table it lists but no module links any more is
// one an upgrade removed.
const REMOVED = "casamia_removed_link";

it("starts the server after an upgrade that removed a link, keeping that link's table", async () => {
  await psql(
    `INSERT INTO link_module_migrations (table_name, link_descriptor) VALUES ('${REMOVED}', ` +
      "json_build_object('fromModule', 'removed', 'fromModel', 'thing', 'toModule', 'gone', 'toModel', 'other'))",
  );
  try {
    await composeOk(["restart", "medusa-server"]);
    await composeOk(["up", "-d", "--wait", "--wait-timeout", "240", "medusa-server"]);

    const logs = await composeOk(["logs", "--no-color", "medusa-server"]);
    expect(logs).not.toContain("Select tables to act upon");
    expect(
      await psql(`SELECT count(*) FROM link_module_migrations WHERE table_name = '${REMOVED}'`),
    ).toBe("1\n");
  } finally {
    await psql(`DELETE FROM link_module_migrations WHERE table_name = '${REMOVED}'`);
  }
});
