import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import type { RuleRecord } from "../../../lib/sized-products";

/** A rule with the products that use it. */
export interface UsedRule extends RuleRecord {
  products?: ({ id: string } | null)[] | null;
}

/** A rule as the back office shows it (contracts/admin-api.md). */
export const shown = ({ products, ...rule }: UsedRule) => ({
  id: rule.id,
  name: rule.name,
  measure: rule.measure,
  price_method: rule.price_method,
  width_min_cm: rule.width_min_cm,
  width_max_cm: rule.width_max_cm,
  length_min_cm: rule.length_min_cm,
  length_max_cm: rule.length_max_cm,
  height_min_cm: rule.height_min_cm,
  height_max_cm: rule.height_max_cm,
  product_count: productIds({ ...rule, products }).length,
});

/** The ids of the products that use a rule. A deleted product leaves nothing behind. */
export const productIds = (rule: UsedRule): string[] =>
  (rule.products ?? []).flatMap((product) => product?.id ?? []);

async function query(container: MedusaContainer, filters: { id?: string }): Promise<UsedRule[]> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "custom_size_rule",
    fields: ["*", "products.id"],
    filters,
  });
  // Read as unknown first: Medusa's generated types (.medusa/types) do not know the link.
  const records: unknown[] = data;
  return records as UsedRule[];
}

/** Every rule, by name. */
export async function readRules(container: MedusaContainer) {
  const rules = await query(container, {});
  return rules.sort((a, b) => a.name.localeCompare(b.name)).map(shown);
}

/** One rule with its products; a missing one answers 404. */
export async function readRule(container: MedusaContainer, id: string): Promise<UsedRule> {
  const [rule] = await query(container, { id });
  if (rule === undefined) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Custom size rule with id: ${id} was not found`,
    );
  }
  return rule;
}
