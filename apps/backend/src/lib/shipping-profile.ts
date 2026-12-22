// Casamia delivers every piece the same way, so every product has Medusa's default shipping profile,
// the one every delivery fee's option is on (research R5). Medusa refuses to complete an order with
// a piece whose profile no delivery option has, and the admin and 002's catalogue make products
// without one: new products get it when they are made (hooks/product-defaults.ts), older ones from
// the seed.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";

export const DEFAULT_PROFILE_NAME = "Default Shipping Profile";

/** The default shipping profile, made when the store has none (`made` tells which). */
export async function ensureDefaultProfile(
  container: MedusaContainer,
): Promise<{ id: string; made: boolean }> {
  const fulfillment = container.resolve(Modules.FULFILLMENT);
  const [profile] = await fulfillment.listShippingProfiles({ type: "default" }, { take: 1 });
  if (profile !== undefined) return { id: profile.id, made: false };
  const made = await fulfillment.createShippingProfiles({
    name: DEFAULT_PROFILE_NAME,
    type: "default",
  });
  return { id: made.id, made: true };
}

/** Gives the default profile to those of these products (all, when not given) that have none. */
export async function giveDefaultProfile(
  container: MedusaContainer,
  productIds?: string[],
): Promise<{ profileMade: boolean; products: number }> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product",
    fields: ["id", "shipping_profile.id"],
    ...(productIds === undefined ? {} : { filters: { id: productIds } }),
  });
  const records = data as { id: string; shipping_profile: { id: string } | null }[];
  const without = records.filter((product) => !product.shipping_profile);
  if (without.length === 0) return { profileMade: false, products: 0 };
  const profile = await ensureDefaultProfile(container);
  await container.resolve(ContainerRegistrationKeys.LINK).create(
    without.map((product) => ({
      [Modules.PRODUCT]: { product_id: product.id },
      [Modules.FULFILLMENT]: { shipping_profile_id: profile.id },
    })),
  );
  return { profileMade: profile.made, products: without.length };
}
