import { formatMobile } from "@casamia/phone";
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { customSizeOf } from "../../../../../lib/bag-check";
import { addressView, type AddressView } from "../../../../../lib/checkout-details";
import { orderTotals, readOrder } from "../../../../../lib/order-view";
import { CUSTOM_SIZE_MODULE } from "../../../../../modules/custom-size";
import type CustomSizeModuleService from "../../../../../modules/custom-size/service";
import {
  GOVERNORATES,
  type Governorate,
  provinceCode,
} from "../../../../../scripts/seed-data/governorates";

/**
 * The "Casamia order" panel (contracts/admin-api.md "New panels", data-model.md D17, D25): what
 * Medusa's own order page does not show. Every part of the address, the mobile, the checkout's
 * language, each custom size with the rule that priced it, and what to collect in cash.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const order = await readOrder(req.scope, req.params.id as string);
  if (order === null) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "This order was not found");
  }
  const sized = order.items.flatMap((item) => {
    const size = customSizeOf(item.metadata);
    return size === null ? [] : [{ item, size }];
  });
  const ruleIds = sized.map(
    ({ item }) => (item.metadata?.custom_size as { rule_id: string }).rule_id,
  );
  const rules =
    ruleIds.length === 0
      ? []
      : await req.scope
          .resolve<CustomSizeModuleService>(CUSTOM_SIZE_MODULE)
          .listCustomSizeRules({ id: ruleIds }, { withDeleted: true });
  const address = addressView(order.shipping_address) as AddressView;
  res.json({
    name: order.shipping_address.first_name,
    // As people read it: "+20 10 1234 5678".
    mobile: formatMobile(order.shipping_address.phone as string),
    address: {
      ...address,
      // Placing checks the governorate, so it is always one of the 27.
      governorateName: (
        GOVERNORATES.find((g) => provinceCode(g.isoCode) === address.governorate) as Governorate
      ).name,
    },
    locale: (order.metadata as { locale: string }).locale,
    customSizes: sized.map(({ item, size }, at) => ({
      title: item.product_title,
      ...size,
      // Rules are only ever soft-deleted, so the one that priced it is found.
      rule: (rules.find((rule) => rule.id === ruleIds[at]) as { name: string }).name,
    })),
    toCollect: orderTotals(order).total,
  });
}
