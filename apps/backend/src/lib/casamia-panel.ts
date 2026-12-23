// The "Casamia order" panel's answer (contracts/admin-api.md "New panels", data-model.md D17, D25,
// research R16): what Medusa's own order page does not show. Every part of the address, the
// mobile, the checkout's language, each custom size with the rule that priced it, the payment,
// where the order is, and the request to cancel it that waits for the team (only while the order
// is placed: Medusa's own buttons may have delivered or cancelled it meanwhile).
import { formatMobile } from "@casamia/phone";
import type { MedusaContainer } from "@medusajs/framework/types";
import { CUSTOM_SIZE_MODULE } from "../modules/custom-size";
import type CustomSizeModuleService from "../modules/custom-size/service";
import { GOVERNORATES, type Governorate, provinceCode } from "../scripts/seed-data/governorates";
import { customSizeOf } from "./bag-check";
import { addressView, type AddressView } from "./checkout-details";
import {
  isPaid,
  type OrderRecord,
  type OrderStatus,
  orderStatus,
  orderTotals,
  waitingRequest,
} from "./order-view";

export async function casamiaPanel(container: MedusaContainer, order: OrderRecord) {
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
      : await container
          .resolve<CustomSizeModuleService>(CUSTOM_SIZE_MODULE)
          .listCustomSizeRules({ id: ruleIds }, { withDeleted: true });
  const address = addressView(order.shipping_address) as AddressView;
  const { status, at } = orderStatus(order);
  const paid = isPaid(order);
  const { total } = orderTotals(order);
  const request = status === "placed" ? waitingRequest(order) : null;
  return {
    name: order.shipping_address.first_name as string,
    // As people read it: "+20 10 1234 5678".
    mobile: formatMobile(order.shipping_address.phone as string),
    address: {
      ...address,
      // Placing checks the governorate, so it is always one of the 27.
      governorateName: (
        GOVERNORATES.find((g) => provinceCode(g.isoCode) === address.governorate) as Governorate
      ).name,
    },
    locale: (order.metadata as { locale: "en" | "ar" }).locale,
    customSizes: sized.map(({ item, size }, at) => ({
      title: item.product_title as string,
      ...size,
      // Rules are only ever soft-deleted, so the one that priced it is found.
      rule: (rules.find((rule) => rule.id === ruleIds[at]) as { name: string }).name,
    })),
    status: status satisfies OrderStatus,
    statusAt: at,
    paid,
    total,
    toCollect: paid || status === "cancelled" ? 0 : total,
    cancelRequest:
      request === null
        ? null
        : {
            id: request.id,
            reason: request.reason,
            at: new Date(request.created_at).toISOString(),
          },
  };
}

export type CasamiaPanel = Awaited<ReturnType<typeof casamiaPanel>>;
