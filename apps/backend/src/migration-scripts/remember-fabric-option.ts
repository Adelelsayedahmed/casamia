import type { MedusaContainer } from "@medusajs/framework/types";
import { rememberFabricOption } from "../lib/fabric-library";

// Runs once per database, when the server applies its migrations as it starts (Adel,
// 19 Dec 2026): a store set up before it remembered its fabric library's id gets it, from the
// option's first name, so its fabric photos stay without running the seed again. On a new
// database there is no fabric library yet; the seed makes it and remembers it.
export default async function rememberFabricLibrary({
  container,
}: {
  container: MedusaContainer;
}): Promise<void> {
  await rememberFabricOption(container);
}
