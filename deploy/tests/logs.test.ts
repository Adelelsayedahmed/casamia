// FR-020 (feature 005, contracts/emails.md): the links of the team's emails are secrets, and Medusa's
// line for each request holds its whole address. Its log is kept, so it must not write that line.
import { expect, it } from "vitest";
import { composeOk } from "./stack.ts";

const TOKEN = "a-token-only-this-test-uses";

it("writes no request's address to the log, so an emailed link's token is not in it", async () => {
  const ask = `fetch("http://127.0.0.1:9000/app/invite?token=${TOKEN}").then((r) => console.log(r.status))`;
  expect(await composeOk(["exec", "-T", "medusa-server", "node", "-e", ask])).toBe("200\n");

  const logs = await composeOk(["logs", "--no-color", "medusa-server"]);
  // The log itself still works.
  expect(logs).toContain("Server is ready on port: 9000");
  expect(logs).not.toContain(TOKEN);
});

it("keeps only the end of each service's log, so that none fills the disk", async () => {
  const { services } = JSON.parse(await composeOk(["config", "--format", "json"])) as {
    services: Record<string, { logging?: { driver: string } }>;
  };
  const drivers = Object.entries(services)
    // What only the tests have (compose.test.yml).
    .filter(([name]) => !["s3", "mailpit", "paymob"].includes(name))
    .map(([, { logging }]) => logging?.driver);
  expect(drivers).toEqual(Array.from({ length: 7 }, () => "local"));
});
