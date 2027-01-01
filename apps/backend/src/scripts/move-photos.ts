// Moves the saved photos' addresses to the storage's new public one (feature 006,
// contracts/commands.md "move-photos.sh"). On the server deploy/move-photos.sh runs it, after a
// backup: `medusa exec ./src/scripts/move-photos.js <old address> <new address>`.
import type { ExecArgs } from "@medusajs/framework/types";
import { movePhotos, type NoMove } from "../lib/launch/move-photos";

const WHY: Record<NoMove, string> = {
  not_https:
    'Give the old address and then the new one, such as https://media.casamia.example, without a "/" at the end.',
  same: "The two addresses are the same.",
  no_answer:
    "The new address does not open one of the shop's photos yet. Connect it to the bucket first.",
};

const say = (...lines: string[]) => {
  for (const line of lines) process.stdout.write(`${line}\n`);
};

export default async function movePhotosScript({ container, args }: ExecArgs): Promise<void> {
  const [old = "", next = ""] = args;
  const result = await movePhotos(container, old, next);
  if ("refused" in result) {
    say("Nothing was changed.", WHY[result.refused]);
    process.exitCode = 1;
  } else if (result.tables.length === 0) {
    say("Nothing to change: no photo is saved with the old address.");
  } else {
    say(
      "The photos' addresses are changed:",
      ...result.tables.map(({ table, rows }) => `  ${String(rows).padStart(5)}  ${table}`),
    );
  }
}
