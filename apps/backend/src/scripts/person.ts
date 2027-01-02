// Someone asks what the shop keeps about them, or to be forgotten (feature 006, FR-034, FR-035,
// contracts/commands.md "person.sh"). On the server deploy/person.sh runs it. The email comes in
// PERSON_EMAIL, so no list of running programs shows it. On a developer's computer:
// `PERSON_EMAIL=… medusa exec ./src/scripts/person.ts copy`, or `erase`, then `erase <code>`, with
// `and-by-mobile` after it when the consultations found by the mobile alone are theirs too.
import type { ExecArgs } from "@medusajs/framework/types";
import { copyPerson } from "../lib/person/copy";
import { erasePerson, type NotYet, type PersonPlan, readPerson } from "../lib/person/erase";

const WHY: Record<NotYet["why"], string> = {
  team: "This is someone who works or has worked for the shop, whose name stays on what they did",
  on_its_way: "Orders not delivered or cancelled yet",
  return: "Returns not settled yet, on orders",
  refund: "Money still to go back, on orders",
  to_pay: "Money still to be paid, on orders",
  paying: "They are paying online just now, or were until a moment ago. Try again in an hour",
  visit: "Consultations still to come. Cancel them on the Consultations page",
};

const say = (...lines: string[]) => {
  for (const line of lines) process.stdout.write(`${line}\n`);
};
const list = (entries: PersonPlan["goes"]) =>
  entries.length === 0
    ? ["      nothing"]
    : entries.map(({ what, count }) => `  ${String(count).padStart(5)}  ${what}`);
const stop = (...lines: string[]) => {
  say(...lines);
  process.exitCode = 1;
};
const notYet = (reasons: NotYet[]) => {
  stop(
    "Nobody was erased. First:",
    ...reasons.map(({ why, which }) =>
      which.length === 0 ? `  ${WHY[why]}.` : `  ${WHY[why]}: ${which.join(", ")}.`,
    ),
  );
};

/** What the command can't reach, which the owner tells the person. */
const ELSEWHERE = [
  "Still to do by hand: the emails about them in the team's own inbox, their chat on WhatsApp, and any list of the newsletter you downloaded.",
  "The nightly backups hold them until the last one from before today is deleted, after 30 days. Paymob and the email service keep records of their own.",
];

function show(plan: PersonPlan) {
  say("This goes for good:", ...list(plan.goes), "");
  say("This stays without their name, email, mobile, address and notes:", ...list(plan.stays));
  if (plan.orders.length > 0) say(`  Their orders: ${plan.orders.join(", ")}.`);
  if (plan.byMobile.length > 0) {
    say("", "Consultations with their mobile and no email, which may be a relative's:");
    say(...plan.byMobile.map(({ day, name }) => `  ${day}, ${name}`));
  }
  if (plan.emailOn.length > 0) {
    say(
      "",
      `These orders were made in someone else's account with this email, and stay theirs, with the account's own email: ${plan.emailOn.join(", ")}.`,
    );
  }
  if (plan.sameMobile.length > 0) {
    say(
      "",
      `These orders have the same mobile and another email, and are left alone: ${plan.sameMobile.join(", ")}.`,
    );
  }
  if (plan.stays.length > 0) {
    say("", "The pages of their orders close: they can't ask for a return there any more.");
  }
  say("", ...ELSEWHERE, "", `Code: ${plan.fingerprint}`);
}

export default async function personScript({ container, args }: ExecArgs): Promise<void> {
  const [action, code, more] = args;
  const email = (process.env.PERSON_EMAIL ?? "").trim().toLowerCase();
  const nobody = () => {
    stop("The shop keeps nothing under this email.");
  };
  if (action === "copy") {
    const copy = await copyPerson(container, email);
    if (copy === null) nobody();
    else say(JSON.stringify(copy, null, 2));
  } else if (code === undefined) {
    const plan = await readPerson(container, email);
    if (plan === null) nobody();
    else if (plan.notYet.length > 0) notYet(plan.notYet);
    else show(plan);
  } else {
    const result = await erasePerson(container, email, code, more === "and-by-mobile");
    if (result === null) {
      stop("Nobody was erased: something of theirs has changed since this was shown. Start again.");
    } else if ("notYet" in result) {
      notYet(result.notYet);
    } else if ("stillIn" in result) {
      stop(
        `Nobody was erased: their email would still be in ${result.stillIn.join(", ")}.`,
        "If nothing of theirs is under way, tell the developer. Else try again in a few minutes.",
      );
    } else {
      say("They are erased.", ...ELSEWHERE);
    }
  }
}
