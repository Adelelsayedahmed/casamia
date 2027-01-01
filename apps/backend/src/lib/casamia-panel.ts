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
import { type Governorate, governorateOf } from "../scripts/seed-data/governorates";
import type { Role } from "./access";
import { customSizeOf } from "./bag-check";
import { addressView, type AddressView } from "./checkout-details";
import { type PromotionRecord, readPromotions } from "./codes-and-offers";
import { loadTexts } from "../emails/format";
import { whatsappText } from "../emails/payment-requested";
import { askSettingsOf, DEFAULT_LINK_DAYS, DEFAULT_SHARE_PERCENT, lastDayOf } from "./ask-settings";
import { planOf } from "./delivery-plan";
import {
  bankTransferAllowed,
  keptAllowed,
  keptOf,
  offeredAmount,
  type OrderMoney,
  refundableNow,
} from "./order-money";
import { productionStarted } from "./order-progress";
import { goneBack, onlinePaid, openFailures, refundsInOrder, removable } from "./order-refunds";
import { panelReturns } from "./order-returns";
import { agreedTo } from "./order-terms";
import { movesOf } from "./order-stages";
import { lateNow, timelineOf, whatItNeeds } from "./order-timeline";
import { readStore } from "./orders-email";
import { latestPaymentRequest, type PaymentRequestRecord, statusNow } from "./payment-requests";
import { requestedProps } from "./requested-props";
import { methodOf, moneyOf, type PaymentEntry, paymentsOf } from "./order-payments";
import {
  localeOf,
  type OrderRecord,
  type OrderStatus,
  orderStatus,
  orderTotals,
  stageOf,
  waitingRequest,
} from "./order-view";

/** For the role that asks: `money.can` says what only the Owner does (feature 005, FR-016). */
export async function casamiaPanel(container: MedusaContainer, order: OrderRecord, role: Role) {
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
      governorateName: (governorateOf(address.governorate) as Governorate).name,
    },
    locale: localeOf(order),
    agreedTo: await agreedTo(container, order.metadata),
    customSizes: sized.map(({ item, size }, at) => ({
      title: item.product_title as string,
      ...size,
      // Rules are only ever soft-deleted, so the one that priced it is found.
      rule: (rules.find((rule) => rule.id === ruleIds[at]) as { name: string }).name,
    })),
    ...(await orderCodes(container, order)),
    status: status satisfies OrderStatus,
    statusAt: at,
    progress: await panelProgress(container, order, role),
    delivery: planOf(order.order_progress),
    ...(await panelReturns(container, order)),
    total,
    money: await panelMoney(container, order, total, role),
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

/** The order's stage, where this role can move it, its due day and its timeline (FR-002, FR-006). */
async function panelProgress(container: MedusaContainer, order: OrderRecord, role: Role) {
  const stage = stageOf(order);
  const { hasMadeToOrder, dueDay } = await whatItNeeds(container, order);
  return {
    stage,
    dueDay,
    late: lateNow(stage, dueDay),
    ...movesOf(stage, hasMadeToOrder, role),
    timeline: await timelineOf(container, order),
  };
}

/**
 * The panel's "Payments" part (contracts/admin-api.md `PanelMoney`, feature 004 phase 2): every
 * payment with its way, day, note and who recorded it, a removed one with who removed it and when,
 * the payment the team asked for last with its link and the WhatsApp message that sends it, what
 * asking again offers (D34), every refund with where it stands and what can still go back (phase
 * 4), what cancelling it would keep and return, and the money from contracts/money.md.
 */
async function panelMoney(
  container: MedusaContainer,
  order: OrderRecord,
  total: number,
  role: Role,
) {
  const entries = paymentsOf(order);
  const money = moneyOf(order, total);
  const asked = latestPaymentRequest(order.payment_requests);
  const online = onlinePaid(order);
  const failures = openFailures(order, money);
  const placed = orderStatus(order).status === "placed";
  const ids = [
    ...new Set([
      ...entries.flatMap((entry) => [entry.recordedBy, entry.removed?.by ?? null]),
      ...order.order_refunds.flatMap((refund) => [refund.created_by, refund.sent_by]),
      asked?.created_by ?? null,
    ]),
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
      paymentId: entry.paymentId,
      way: entry.way,
      online: entry.online,
      amount: entry.amount,
      paidOn: entry.paidOn,
      note: entry.note,
      recordedBy: emailOf(entry.recordedBy),
      removed:
        entry.removed === null ? null : { by: emailOf(entry.removed.by), at: entry.removed.at },
      // Paid through a request's link, or recorded on one: the day it was asked for.
      requestedOn:
        order.payment_requests.find(
          (r) => r.payment_collection.id === entry.collectionId || r.id === entry.requestId,
        )?.created_at ?? null,
      // Recorded by mistake, it can be removed while none of its money went back.
      removable: entry.online === null && entry.removed === null && removable(order, money, entry),
    })),
    refunds: refundsInOrder(order).map((refund) => ({
      id: refund.id,
      way: refund.way,
      reason: refund.reason,
      amount: refund.amount,
      status: refund.status,
      failure: refund.failure,
      at: refund.created_at,
      by: emailOf(refund.created_by),
      sentAt: refund.sent_at,
      sentBy: emailOf(refund.sent_by),
      paymentId: refund.payment_id,
      canRetry: failures.some(({ id }) => id === refund.id),
    })),
    // What one refund can send back now: on each payment made online, and by bank transfer.
    refundable: {
      online: online
        .map((payment) => ({ paymentId: payment.id, ...refundableNow(money, payment) }))
        .filter(({ max }) => max > 0),
      bankTransfer: bankTransferAllowed(money),
    },
    // The payments made online, newest first: what a return settled goes back on (feature 005).
    online: online.map(({ id, amount, back, method }) => ({ id, amount, back, method })),
    // With money paid on it, cancelling asks what is kept (FR-017); the panel splits the rest.
    cancel:
      placed && money.net > 0
        ? {
            most: keptAllowed({ total, money, productionStarted: productionStarted(order) }),
            net: money.net - money.held,
            online: online.map(({ id, amount, back, method }) => ({ id, amount, back, method })),
          }
        : null,
    request:
      asked === null
        ? null
        : {
            id: asked.id,
            amount: asked.amount,
            status: statusNow(asked),
            until: lastDayOf(asked.expires_at),
            askedAt: asked.created_at,
            askedBy: emailOf(asked.created_by),
            ...(await requestLinks(container, order, asked)),
          },
    offer: await requestOffer(container, total, money),
    paid: money.paid,
    refunded: money.refunded,
    // Refunded or on its way: a refund says what the team saw of it (`Seen`).
    goneBack: goneBack(money),
    costs: money.costs,
    stillToPay: money.stillToPay,
    owedBack: money.owedBack,
    kept: keptOf(order.metadata),
    can: {
      record: !money.cancelled && money.stillToPay > 0,
      request: !money.cancelled && money.stillToPay > 0,
      cancel: placed,
      // Money going back, or a payment taken off the order, is the Owner's (feature 005, FR-016).
      refund: role === "owner",
      removePayment: role === "owner",
      cancelPaid: role === "owner",
      settleReturn: role === "owner",
    },
  };
}

/** The request's link, and the team's own WhatsApp opened with the message (research R9). */
async function requestLinks(
  container: MedusaContainer,
  order: OrderRecord,
  request: PaymentRequestRecord,
) {
  await loadTexts();
  const props = requestedProps(container, order, request);
  const mobile = (order.shipping_address.phone as string).replace(/\D/g, "");
  return {
    link: props.payLink,
    whatsapp: `https://wa.me/${mobile}?text=${encodeURIComponent(whatsappText(props))}`,
  };
}

/** What "Request payment" offers (contracts/money.md, D34); null when nothing can be asked for. */
async function requestOffer(container: MedusaContainer, total: number, money: OrderMoney) {
  const { sharePercent, linkDays } = askSettingsOf((await readStore(container)).metadata);
  const amount = offeredAmount({ total, money, sharePercent });
  return amount === null
    ? null
    : {
        amount,
        sharePercent: sharePercent ?? DEFAULT_SHARE_PERCENT,
        linkDays: linkDays ?? DEFAULT_LINK_DAYS,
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
