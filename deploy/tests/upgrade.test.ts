// FR-046, research R15: the server applies the database migrations at every start. After a Medusa
// upgrade that removed a link between modules, the migration would ask which link tables to
// delete, and a container cannot answer; the entrypoint runs it with --execute-safe-links, which
// leaves them as they are.
// Feature 005 (T126): the first deploy of the back office on a shop that is already running makes its
// six tables, takes the account that is there as the Owner, and changes nothing a visitor sees.
import { expect, inject, it } from "vitest";
import { composeOk, HTTPS_PORT, httpsGet, httpsPost, type HttpsResponse, OWNER } from "./stack.ts";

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

const shop = `https://shop.localhost:${String(HTTPS_PORT)}`;
const backend = `https://api.localhost:${String(HTTPS_PORT)}`;

/** Feature 005's tables, and its two links to the order. */
const TABLES = [
  "staff_member",
  "team_change",
  "order_progress",
  "consultation",
  "site_content",
  "return_request",
];
const LINKS = [
  "order_order_order_progress_order_progress",
  "order_order_return_request_return_request",
];
const listed = (names: string[]) => names.map((name) => `'${name}'`).join(", ");

/** The database as features 001 to 004 leave it: feature 005's migrations and links never ran. */
async function beforeTheBackOffice() {
  await psql(
    [
      ...[...TABLES, ...LINKS].map((table) => `DROP TABLE ${table} CASCADE`),
      `DELETE FROM link_module_migrations WHERE table_name IN (${listed(LINKS)})`,
      "ALTER TABLE order_refund DROP COLUMN return_id",
      "ALTER TABLE order_refund DROP CONSTRAINT order_refund_reason_check",
      "ALTER TABLE order_refund ADD CONSTRAINT order_refund_reason_check CHECK (reason IN ('cancelled', 'overpaid', 'given_back'))",
      // Its migrations were all made on one day.
      "DELETE FROM mikro_orm_migrations WHERE name LIKE 'Migration20261226%'",
    ].join("; "),
  );
}

const tablesThere = async () =>
  Number(
    await psql(
      `SELECT count(*) FROM information_schema.tables WHERE table_name IN (${listed([...TABLES, ...LINKS])})`,
    ),
  );

/** What a visitor reads on the homepage. */
async function homepage(locale: string): Promise<string> {
  const page = await httpsGet(`${shop}/${locale}`, inject("caddyRootCa"));
  expect(page.status).toBe(200);
  return page.body
    .replace(/<script[^]*?<\/script>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");
}

/** A good answer's JSON. */
function json(answer: HttpsResponse, status = 200): unknown {
  expect(answer.status, answer.body).toBe(status);
  return JSON.parse(answer.body);
}

it("brings a shop from before the back office up to date, as it was for its visitors", async () => {
  const ca = inject("caddyRootCa");
  const before = [await homepage("en"), await homepage("ar")];
  await beforeTheBackOffice();
  expect(await tablesThere()).toBe(0);

  const services = ["medusa-server", "medusa-worker", "storefront"];
  // New containers in their order, the storefront once the server is healthy, as an update with new images
  // makes them (deploy/README.md).
  await composeOk([
    ...["up", "-d", "--wait", "--wait-timeout", "240", "--force-recreate"],
    ...services,
  ]);
  expect(await tablesThere()).toBe(TABLES.length + LINKS.length);
  expect([await homepage("en"), await homepage("ar")]).toEqual(before);

  // The account made at the first deploy is the Owner from its first sign-in.
  const signIn = await httpsPost(`${backend}/auth/user/emailpass`, ca, OWNER);
  const { token } = json(signIn) as { token: string };
  const owner = { authorization: `Bearer ${token}` };
  const { people } = json(await httpsGet(`${backend}/admin/team`, ca, owner)) as {
    people: object[];
  };
  expect(people).toMatchObject([{ email: OWNER.email, role: "owner", status: "active" }]);

  // A consultation booked on the site is kept for the team.
  const { days } = json(
    await httpsGet(`${backend}/store/consultations/times`, ca, {
      "x-publishable-api-key": inject("publishableKey"),
    }),
  ) as { days: { day: string; times: { time: string }[] }[] };
  const [first] = days;
  const mobile = `+2010${String(Date.now()).slice(-8)}`;
  const booking = {
    ...{ place: "showroom", plan: "piece", day: first?.day, time: first?.times[0]?.time },
    ...{ name: "Mona Hassan", mobile, email: "", note: "" },
  };
  json(await httpsPost(`${shop}/api/booking?locale=en`, ca, booking), 201);
  const { consultations } = json(await httpsGet(`${backend}/admin/consultations`, ca, owner)) as {
    consultations: { mobile: string }[];
  };
  expect(consultations).toMatchObject([{ mobile, status: "waiting" }]);
});
