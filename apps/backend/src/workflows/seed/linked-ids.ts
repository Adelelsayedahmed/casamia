import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";

/** The ids of the sales channels linked to a publishable key or a stock location. */
export async function linkedSalesChannelIds(
  container: MedusaContainer,
  entity: "api_key" | "stock_location",
  id: string,
): Promise<string[]> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity,
    fields: ["sales_channels.id"],
    filters: { id },
  });
  // The record exists: the caller has just found or created it. Read as unknown first, because
  // Medusa's generated types (in .medusa/types after a build) type the result per entity.
  const records: unknown[] = data;
  const [record] = records as [{ sales_channels: { id: string }[] }];
  return record.sales_channels.map((channel) => channel.id);
}
