import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils";
import { underProductLock } from "../../../../../lib/product-lock";
import { checkCanCount, setStockSettings } from "../../../../../lib/sold-as";
import { PRODUCT_DETAIL_MODULE } from "../../../../../modules/product-detail";
import type { SoldAs } from "../../../../../modules/product-detail/models/product-detail";
import type ProductDetailModuleService from "../../../../../modules/product-detail/service";
import type { SetProductDetailBody } from "./validators";

interface Detail {
  id: string;
  sold_as: SoldAs;
  lead_time_weeks: number;
  delivery_class: string;
  care_notes: string;
}

const FIELDS = [
  "id",
  "custom_size_rule.id",
  "product_detail.id",
  "product_detail.sold_as",
  "product_detail.lead_time_weeks",
  "product_detail.delivery_class",
  "product_detail.care_notes",
];

/** The details as the panel shows them: the record the save wrote, without its dates. */
const shown = ({ id, sold_as, lead_time_weeks, delivery_class, care_notes }: Detail): Detail => ({
  id,
  sold_as,
  lead_time_weeks,
  delivery_class,
  care_notes,
});

interface ProductRecord {
  product_detail?: Detail | null;
  custom_size_rule?: { id: string } | null;
}

/** The product with its details, when it has some yet; a missing product answers 404. */
async function readProduct(scope: MedusaContainer, productId: string): Promise<ProductRecord> {
  const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product",
    fields: FIELDS,
    filters: { id: productId },
  });
  // Read as unknown first: Medusa's generated types (.medusa/types) do not know the link.
  const records: unknown[] = data;
  const [product] = records as (ProductRecord | undefined)[];
  if (product === undefined) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Product with id: ${productId} was not found`,
    );
  }
  return product;
}

/** Writes the details: over the product's own, or its first ones, linked to it. */
async function write(
  scope: MedusaContainer,
  productId: string,
  current: Detail | null,
  body: SetProductDetailBody & { lead_time_weeks: number },
): Promise<Detail> {
  const details = scope.resolve<ProductDetailModuleService>(PRODUCT_DETAIL_MODULE);
  if (current !== null) return details.updateProductDetails({ id: current.id, ...body });
  const created = await details.createProductDetails(body);
  try {
    await scope.resolve(ContainerRegistrationKeys.LINK).create({
      [Modules.PRODUCT]: { product_id: productId },
      [PRODUCT_DETAIL_MODULE]: { product_detail_id: created.id },
    });
  } catch (error) {
    await details.deleteProductDetails(created.id);
    throw error;
  }
  return created;
}

/**
 * Saves the details (data-model D7; the panel reads them through Medusa's own product route), one
 * save at a time for a product: the first creates them and links them to the product; later ones
 * update them. If the link cannot be made, the new record is removed again. The answer is the record
 * the save wrote.
 *
 * "Sold from stock" also sets the stock settings of every choice, at each save; back to "Made to
 * order", they are set once, so a one-off piece's own settings stay (src/lib/sold-as.ts). They are
 * set after the details one way and before them the other, so if the save stops in between, saving
 * again sets them. A piece sold from stock sends no lead time and keeps the one it had. One with
 * custom sizes is always made to order.
 */
export async function POST(
  req: AuthenticatedMedusaRequest<SetProductDetailBody>,
  res: MedusaResponse,
): Promise<void> {
  const { id } = req.params as { id: string };
  const { sold_as, lead_time_weeks, ...rest } = req.validatedBody;
  const saved = await underProductLock(req.scope, id, async () => {
    const product = await readProduct(req.scope, id);
    const current = product.product_detail ?? null;
    if (sold_as === "from_stock" && product.custom_size_rule) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "This product takes custom sizes, so it is made to order. To sell it from stock, set its " +
          "custom size rule to None first.",
      );
    }
    const switching = sold_as === "from_stock" || current?.sold_as === "from_stock";
    if (switching) await checkCanCount(req.scope, id);
    const setChoices = () => setStockSettings(req.scope, { product_id: id }, sold_as);
    if (switching && sold_as === "made_to_order") await setChoices();
    const detail = await write(req.scope, id, current, {
      ...rest,
      sold_as,
      lead_time_weeks: lead_time_weeks ?? current?.lead_time_weeks ?? 0,
    });
    if (sold_as === "from_stock") await setChoices();
    return detail;
  });
  res.json({ product_detail: shown(saved) });
}
