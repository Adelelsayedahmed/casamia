// Is the shop ready to open? (feature 006, contracts/commands.md "launch-check.sh"). On the server
// deploy/launch-check.sh runs it, with the settings of the other parts it asks about. On a
// developer's computer: `medusa exec ./src/scripts/launch-check.ts`. Only reads.
import type { ExecArgs } from "@medusajs/framework/types";
import { checkLaunch, type Finding } from "../lib/launch/check";

const SIGN = { stops: "✗", advised: "!", unchecked: "?" } as const satisfies Record<
  Finding["mark"],
  string
>;

/** What only a person can confirm (FR-028). */
const BY_HAND = [
  "The lawyer has read the pages, and the sentences of their list are settled.",
  "The alerts reach you when the shop is down, and when a backup is missed.",
  "An order's email reached an address that is not yours.",
  "You paid an order with a real card, and its refund came back.",
  "You read every word of the site in both languages.",
  "The photos and the logo are Casamia's own.",
];

const say = (...lines: string[]) => {
  for (const line of lines) process.stdout.write(`${line}\n`);
};

export default async function launchCheckScript({ container }: ExecArgs): Promise<void> {
  const points = await checkLaunch(container);
  for (const { name, where, found } of points) {
    if (found.length === 0) say(`✓ ${name}`);
    else {
      say(...found.map(({ mark, words }) => `${SIGN[mark]} ${name}: ${words}`), `    → ${where}`);
    }
  }
  const count = (mark: Finding["mark"]) =>
    points.flatMap(({ found }) => found).filter((one) => one.mark === mark).length;
  const [stop, unknown] = [count("stops"), count("unchecked")];
  say(
    "",
    stop + unknown === 0
      ? "The shop is ready."
      : [
          ...(stop === 0
            ? []
            : [`${String(stop)} ${stop === 1 ? "thing stops" : "things stop"} the opening.`]),
          ...(unknown === 0 ? [] : [`${String(unknown)} could not be checked.`]),
        ].join(" "),
    "",
    "Only you can confirm these:",
    ...BY_HAND.map((line) => `  - ${line}`),
  );
  if (stop + unknown > 0) process.exitCode = 1;
}
