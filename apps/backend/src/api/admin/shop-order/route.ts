import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows";
import { byShopOrder, rankOf } from "../../../lib/shop-order";
import type { SetShopOrderBody } from "./validators";

/** A row of the "Shop order" page. */
export interface ShopOrderRow {
  id: string;
  title: string;
  thumbnail: string | null;
  status: string;
  /** The name of the product's first category, if any. */
  category: string | null;
  rank: number | null;
}

interface ProductRecord {
  id: string;
  title: string;
  thumbnail: string | null;
  status: string;
  created_at: string | Date;
  metadata: Record<string, unknown> | null;
  categories: { name: string }[] | null;
}

/** Every product, draft or published, in the shop order (data-model.md D11). */
async function shopOrder(scope: MedusaContainer): Promise<ShopOrderRow[]> {
  const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product",
    fields: ["id", "title", "thumbnail", "status", "created_at", "metadata", "categories.name"],
  });
  const records = (data as ProductRecord[]).map((product) => ({
    ...product,
    rank: rankOf(product.metadata),
  }));
  return records.sort(byShopOrder).map((product) => ({
    id: product.id,
    title: product.title,
    thumbnail: product.thumbnail,
    status: product.status,
    category: product.categories?.[0]?.name ?? null,
    rank: product.rank,
  }));
}

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  res.json({ products: await shopOrder(req.scope) });
}

/**
 * Saves the shop order: the products sent get `metadata.rank` 0…n in that order, and the
 * products not sent lose their place (they follow, newest first). Other metadata keys are kept
 * (Medusa merges metadata; an empty string removes a key).
 */
export async function POST(
  req: AuthenticatedMedusaRequest<SetShopOrderBody>,
  res: MedusaResponse,
): Promise<void> {
  const ids = req.validatedBody.product_ids;
  const current = await shopOrder(req.scope);
  const known = new Set(current.map((product) => product.id));
  const unknown = ids.filter((id) => !known.has(id));
  if (unknown.length > 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Unknown products: ${unknown.join(", ")}`,
    );
  }
  const sent = new Set(ids);
  const placeOf = new Map(current.map((product) => [product.id, product.rank]));
  // Only the places that change are written: moving one piece up writes two products, not all
  // of them (code review of 16 Dec 2026).
  const products = [
    ...ids.flatMap((id, rank) => (placeOf.get(id) === rank ? [] : [{ id, metadata: { rank } }])),
    ...current
      .filter((product) => !sent.has(product.id) && product.rank !== null)
      .map((product) => ({ id: product.id, metadata: { rank: "" } })),
  ];
  if (products.length > 0) {
    await updateProductsWorkflow(req.scope).run({ input: { products } });
  }
  res.json({ products: await shopOrder(req.scope) });
}
