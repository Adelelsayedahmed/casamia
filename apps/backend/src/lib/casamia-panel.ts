// The "Casamia order" panel's answer (contracts/admin-api.md "New panels", data-model.md D17, D25,
// research R16): what Medusa's own order page does not show. Every part of the address, the
// mobile, the checkout's language, each custom size with the rule that priced it, the payment,
// where the order is, and the request to cancel it that waits for the team (only while the order
// is placed: Medusa's own buttons may have delivered or cancelled it meanwhile). A coupon code
// with what it takes off, and the offer that waived the delivery fee (feature 003 PR 4, Adel, 23
// Dec 2026), read even if the code or offer was deleted since.
import { formatMobile } from "@casamia/phone";
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { CUSTOM_SIZE_MODULE } from "../modules/custom-size";
import type CustomSizeModuleService from "../modules/custom-size/service";
import { GOVERNORATES, type Governorate, provinceCode } from "../scripts/seed-data/governorates";
import { customSizeOf } from "./bag-check";
import { addressView, type AddressView } from "./checkout-details";
import { type PromotionRecord, readPromotions } from "./codes-and-offers";
import { keptOf } from "./order-money";
import { methodOf, moneyOf, type PaymentEntry, paymentsOf } from "./order-payments";
import {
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
    ...(await orderCodes(container, order)),
    status: status satisfies OrderStatus,
    statusAt: at,
    total,
    money: await panelMoney(container, order, total),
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

/**
 * The panel's "Payments" part (contracts/admin-api.md `PanelMoney`, feature 004 phase 2): every
 * payment with its way, day, note and who recorded it, a removed one with who removed it and when,
 * and the money from contracts/money.md. Requests and refunds join it in phases 3 and 4.
 */
async function panelMoney(container: MedusaContainer, order: OrderRecord, total: number) {
  const entries = paymentsOf(order);
  const money = moneyOf(order, total);
  const ids = [
    ...new Set(entries.flatMap((entry) => [entry.recordedBy, entry.removed?.by ?? null])),
  ].filter((id): id is string => id !== null);
  // A team member removed since is still found, as Medusa only soft-deletes users.
  const users =
    ids.length === 0
      ? []
      : await container
          .resolve(Modules.USER)
          .listUsers({ id: ids }, { select: ["id", "email"], withDeleted: true });
  const emailOf = (id: string | null) => users.find((user) => user.id === id)?.email ?? null;
  return {
    method: methodOf(order),
    payments: entries.map((entry: PaymentEntry) => ({
      id: entry.collectionId,
      way: entry.way,
      online: entry.online,
      amount: entry.amount,
      paidOn: entry.paidOn,
      note: entry.note,
      recordedBy: emailOf(entry.recordedBy),
      removed:
        entry.removed === null ? null : { by: emailOf(entry.removed.by), at: entry.removed.at },
    })),
    paid: money.paid,
    refunded: money.refunded,
    costs: money.costs,
    stillToPay: money.stillToPay,
    owedBack: money.owedBack,
    kept: keptOf(order.metadata),
    can: { record: !money.cancelled && money.stillToPay > 0 },
  };
}

export type PanelMoney = Awaited<ReturnType<typeof panelMoney>>;

/**
 * The order's coupon code with what it takes off, and the delivery fee an offer waived with the
 * offer's name, for the team (the panel and the "New order" email). Read from the codes and offers
 * the order's discounts came from, even if deleted since.
 */
export async function orderCodes(container: MedusaContainer, order: OrderRecord) {
  const { coupon, deliveryFee, deliveryWaived } = orderTotals(order);
  const ids = [
    ...order.items.flatMap((item) => item.adjustments),
    ...order.shipping_methods.flatMap((method) => method.adjustments),
  ].map((adjustment) => adjustment.promotion_id);
  const records = ids.length === 0 ? [] : await readPromotions(container, { id: ids }, true);
  const promotion = (id: string | undefined) =>
    records.find((record) => record.id === id) as PromotionRecord;
  const couponMethod = (id: string | undefined) =>
    promotion(id).application_method as { type: string; value: number | string };
  const couponId = order.items.flatMap((item) => item.adjustments)[0]?.promotion_id;
  const offerId = order.shipping_methods[0]?.adjustments[0]?.promotion_id;
  return {
    coupon:
      coupon === null
        ? null
        : {
            ...coupon,
            kind:
              couponMethod(couponId).type === "percentage"
                ? ("percent" as const)
                : ("amount" as const),
            value: Number(couponMethod(couponId).value),
          },
    waivedFee: deliveryWaived
      ? {
          fee: deliveryFee,
          // Only the team sees an offer's name.
          offer: (promotion(offerId).metadata as { offer: { name: string } }).offer.name,
        }
      : null,
  };
}

export type CasamiaPanel = Awaited<ReturnType<typeof casamiaPanel>>;
