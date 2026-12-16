import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils";
import { PRODUCT_DETAIL_MODULE } from "../../../../../modules/product-detail";
import type ProductDetailModuleService from "../../../../../modules/product-detail/service";
import type { SetProductDetailBody } from "./validators";

interface Detail {
  id: string;
  lead_time_weeks: number;
  delivery_class: string;
  care_notes: string;
}

const FIELDS = [
  "id",
  "product_detail.id",
  "product_detail.lead_time_weeks",
  "product_detail.delivery_class",
  "product_detail.care_notes",
];

/** The details as the panel shows them: the record the save wrote, without its dates. */
const shown = ({ id, lead_time_weeks, delivery_class, care_notes }: Detail): Detail => ({
  id,
  lead_time_weeks,
  delivery_class,
  care_notes,
});

/** The product's details, or null when it has none yet; a missing product answers 404. */
async function detailOf(scope: MedusaContainer, productId: string): Promise<Detail | null> {
  const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product",
    fields: FIELDS,
    filters: { id: productId },
  });
  // Read as unknown first: Medusa's generated types (.medusa/types) do not know the link.
  const records: unknown[] = data;
  const [product] = records as ({ product_detail?: Detail | null } | undefined)[];
  if (product === undefined) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Product with id: ${productId} was not found`,
    );
  }
  return product.product_detail ?? null;
}

/**
 * Saves the details (data-model D7; the panel reads them through Medusa's own product route): the
 * first save creates them and links them to the product; later saves update them. If the link
 * cannot be made (another save linked its details first), the new record is removed again. The
 * answer is the record the save wrote.
 */
export async function POST(
  req: AuthenticatedMedusaRequest<SetProductDetailBody>,
  res: MedusaResponse,
): Promise<void> {
  const { id } = req.params as { id: string };
  const current = await detailOf(req.scope, id);
  const details = req.scope.resolve<ProductDetailModuleService>(PRODUCT_DETAIL_MODULE);
  if (current !== null) {
    const updated = await details.updateProductDetails({ id: current.id, ...req.validatedBody });
    res.json({ product_detail: shown(updated) });
    return;
  }
  const created = await details.createProductDetails(req.validatedBody);
  try {
    await req.scope.resolve(ContainerRegistrationKeys.LINK).create({
      [Modules.PRODUCT]: { product_id: id },
      [PRODUCT_DETAIL_MODULE]: { product_detail_id: created.id },
    });
  } catch (error) {
    await details.deleteProductDetails(created.id);
    throw error;
  }
  res.json({ product_detail: shown(created) });
}
