import type { MedusaContainer, StoreDTO } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { updateStoresWorkflow } from "@medusajs/medusa/core-flows";
import { FABRIC_OPTION, FABRIC_OPTION_KEY } from "./fabric-option";

// Where the fabric library is (data-model.md D9; Adel, 19 Dec 2026): the store remembers the id of
// its shared option, so a rename in Settings changes nothing. A store set up before it remembered
// the id gets it from the option's first name, "Fabric" (src/migration-scripts, the seed).

/** The store; undefined only on a new database before Medusa first starts. */
async function theStore(container: MedusaContainer): Promise<StoreDTO | undefined> {
  const [store] = await container.resolve(Modules.STORE).listStores({}, { take: 1 });
  return store;
}

/** The fabric library's id: the one the store remembers, while that shared option exists. */
export async function fabricOptionId(container: MedusaContainer): Promise<string | undefined> {
  const id: unknown = (await theStore(container))?.metadata?.[FABRIC_OPTION_KEY];
  if (typeof id !== "string") return undefined;
  const [option] = await container
    .resolve(Modules.PRODUCT)
    .listProductOptions({ id, is_exclusive: false }, { take: 1, select: ["id"] });
  return option?.id;
}

/** Makes the store remember this shared option as its fabric library; its other notes are kept. */
export async function saveFabricOptionId(container: MedusaContainer, id: string): Promise<void> {
  // Called once the store exists: after Medusa's first start, which makes it.
  const store = (await theStore(container)) as StoreDTO;
  await updateStoresWorkflow(container).run({
    input: {
      selector: { id: store.id },
      update: { metadata: { ...store.metadata, [FABRIC_OPTION_KEY]: id } },
    },
  });
}

/**
 * The fabric library's id, remembering it first when the store does not yet: the shared option
 * named "Fabric", as the seed made it. Undefined when there is no fabric library at all.
 */
export async function rememberFabricOption(
  container: MedusaContainer,
): Promise<string | undefined> {
  const known = await fabricOptionId(container);
  if (known !== undefined) return known;
  const [named] = await container
    .resolve(Modules.PRODUCT)
    .listProductOptions({ title: FABRIC_OPTION, is_exclusive: false }, { take: 1, select: ["id"] });
  if (named === undefined) return undefined;
  await saveFabricOptionId(container, named.id);
  return named.id;
}
