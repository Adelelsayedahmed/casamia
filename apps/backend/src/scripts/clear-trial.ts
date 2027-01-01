// Clears the trial before the shop opens (feature 006, contracts/commands.md "clear-trial.sh").
// On the server deploy/clear-trial.sh runs it: first alone, which only shows what would go and what
// stays; then with "clear" and the code it showed, after the words were typed and a backup made. On
// a developer's computer: `medusa exec ./src/scripts/clear-trial.ts`, then the same with
// `clear <code>`.
import type { ExecArgs } from "@medusajs/framework/types";
import {
  clearTrial,
  type Named,
  readTrial,
  type Refusal,
  type TrialPlan,
} from "../lib/launch/clear-trial";

/** Ends with this when there is nothing to clear, which clear-trial.sh tells from a refusal. */
export const NOTHING_TO_CLEAR = 3;

const WHY: Record<Refusal, string> = {
  open: "The shop is open to search engines (SITE_INDEXABLE is true).",
  live_keys: "The shop takes real payments (Paymob's live keys are set).",
  live_payment: "A payment was made, or begun, with Paymob's live keys.",
  new_table:
    "The database has a table this command doesn't know. Its lists are in src/lib/launch/trial-tables.ts.",
};

const say = (...lines: string[]) => {
  for (const line of lines) process.stdout.write(`${line}\n`);
};
const NAMED: Record<Named, string> = {
  pieces: "The example pieces",
  deleted: "Pieces deleted in the back office before",
  looks: "Looks, with no piece left",
  collections: "Collections",
  fabrics: "Fabrics",
};
const list = (entries: TrialPlan["goes"]) =>
  entries.map(({ what, count }) => `  ${String(count).padStart(5)}  ${what}`);

export default async function clearTrialScript({ container, args }: ExecArgs): Promise<void> {
  const [action, fingerprint = ""] = args;
  let result;
  try {
    result =
      action === "clear" ? await clearTrial(container, fingerprint) : await readTrial(container);
  } catch (error) {
    // All of it is one transaction, so nothing of it was done.
    say("Nothing was cleared: it failed. If it does again, send the developer this:");
    say(`  ${(error as Error).message}`);
    process.exitCode = 1;
    return;
  }
  if (result === null) {
    say("Nothing was cleared: the shop has changed since this was shown. Start again.");
    process.exitCode = 1;
    return;
  }
  if ("refused" in result) {
    say("Nothing was cleared:", ...result.refused.map((why) => `  ${WHY[why]}`));
    process.exitCode = 1;
    return;
  }
  const { plan, left } = result;
  if (left !== null) {
    say("The trial is cleared:", ...list(plan.goes));
    if (left.length > 0) {
      say("These photo files could not be deleted. Nothing shows them any more:");
      say(...left.map((photo) => `  ${photo}`));
    }
  } else if (plan.goes.length === 0) {
    say("There is no trial to clear: no orders, customers or example pieces.");
    process.exitCode = NOTHING_TO_CLEAR;
    return;
  } else {
    say("This goes for good, with what was deleted before:", ...list(plan.goes));
    for (const [what, names] of Object.entries(plan.named)) {
      if (names.length > 0) say(`${NAMED[what as Named]}: ${names.join(", ")}.`);
    }
    if (plan.named.pieces.length > 0) {
      say("To keep one of them as your own, give it your photos and remove the example's first.");
    }
    say("", "This stays:", ...list(plan.stays));
  }
  if (plan.recount.length > 0) {
    say("", `In trial orders, so count their stock again: ${plan.recount.join(", ")}.`);
  }
  if (plan.links.length > 0) {
    say("", "These links of the site lead to what goes. Change them in the back office:");
    say(...plan.links.map((link) => `  ${link}`));
  }
  if (left === null) say("", `Code: ${plan.fingerprint}`);
}
