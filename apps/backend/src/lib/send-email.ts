// Sends the emails about an order (contracts/emails.md, research R9): placed, in production, ready,
// its delivery day, delivered, cancelled, a request to cancel it received or declined, a payment asked for, one that
// came in, and a refund sent. Each one is made from the order as it is when it is sent, in its
// language, and given to Medusa's notification module with an idempotency key
// `<event>:<id>`, so a repeated event sends nothing twice. A refused send is
// marked `failure` and sent again by the retry job (jobs/resend-failed-emails.ts, FR-028); it is
// logged here and never stops the order. One that cannot be made now (the database answering
// late) is given without its content, which the SMTP provider refuses: it is kept as `failure`
// too, and the job makes it again.
import { originOf } from "./addresses";
import { formatMobile } from "@casamia/phone";
import { render } from "@react-email/render";
import type {
  ConfigModule,
  INotificationModuleService,
  Logger,
  MedusaContainer,
} from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { createElement, type ReactElement } from "react";
import { CancelDeclinedEmail, cancelDeclinedSubject } from "../emails/cancel-declined";
import {
  CancelRequestReceivedEmail,
  cancelRequestReceivedSubject,
} from "../emails/cancel-request-received";
import {
  DeliveryDayEmail,
  type DeliveryDayProps,
  deliveryDaySubject,
} from "../emails/delivery-day";
import { type Locale, loadTexts } from "../emails/format";
import {
  MoneyToRefundEmail,
  moneyToRefundSubject,
  type OwedBackWhy,
} from "../emails/money-to-refund";
import { WhatsAppNumber } from "../emails/linked";
import { NewCancelRequestEmail, newCancelRequestSubject } from "../emails/new-cancel-request";
import { NewOrderEmail, newOrderSubject } from "../emails/new-order";
import { NewReturnEmail, newReturnSubject } from "../emails/new-return";
import { OrderCancelledEmail, orderCancelledSubject } from "../emails/order-cancelled";
import { OrderDeliveredEmail, orderDeliveredSubject } from "../emails/order-delivered";
import { OrderInProductionEmail, orderInProductionSubject } from "../emails/order-in-production";
import { OrderPlacedEmail, orderPlacedSubject } from "../emails/order-placed";
import { OrderReadyEmail, orderReadySubject } from "../emails/order-ready";
import { PaymentReceivedEmail, paymentReceivedSubject } from "../emails/payment-received";
import { PaymentRequestedEmail, paymentRequestedSubject } from "../emails/payment-requested";
import { RefundEmail, refundSubject } from "../emails/refund";
import { RefundUnexpectedEmail, refundUnexpectedSubject } from "../emails/refund-unexpected";
import {
  RequestedPaymentPaidEmail,
  requestedPaymentPaidSubject,
} from "../emails/requested-payment-paid";
import { ReturnRequestEmail, returnRequestSubject } from "../emails/return-request";
import { SignInLinkEmail, signInLinkSubject } from "../emails/sign-in-link";
import { WelcomeEmail, welcomeSubject } from "../emails/welcome";
import { type Governorate, governorateOf } from "../scripts/seed-data/governorates";
import { orderCodes } from "./casamia-panel";
import { DAY_SET, type Slot, slotOf } from "./delivery-plan";
import { egyptDay } from "./egypt-days";
import { throwUnlessKept } from "./email-kept";
import { keyHash, pageKeyFor } from "./order-key";
import { ordersEmailOf, readStore } from "./orders-email";
import { NEWSLETTER_EVENT, unsubscribeUrl, type WelcomeEvent } from "./newsletter";
import { linkUrl, SIGN_IN_LINK_EVENT as SIGN_IN_LINK_EVENT_NAME } from "./sign-in-links";
import { OWED_BACK, readOrderMoney } from "../workflows/pay-online/confirm";
import { ORDER_MOVED } from "../workflows/move-order";
import { DELIVERY_PLANNED, type DeliveryPlanned } from "../workflows/plan-delivery";
import { PAYMENT_RECEIVED } from "../workflows/record-payment";
import { REFUND_SENT, REFUND_UNEXPECTED } from "../workflows/refund";
import { RETURN_ANSWERED, RETURN_ASKED } from "../workflows/return-request";
import { PAYMENT_REQUEST_CREATED } from "../workflows/request-payment";
import { teamChanges } from "../workflows/team-change";
import {
  type OrderRefundRecord,
  orderPayment,
  type PaymentEntry,
  paymentsOf,
} from "./order-payments";
import type { OrderMoney } from "./order-money";
import type { ShownStage, Stage } from "./order-stages";
import { changesOf } from "./order-progress";
import { openFailures } from "./order-refunds";
import { type PanelReturn, panelReturns, type ReturnView } from "./order-returns";
import { type PaymentRequestRecord, requestService, statusNow } from "./payment-requests";
import { requestedProps } from "./requested-props";
import { sellerNow, shopWhatsApp } from "./site-content";
import { sendOnce } from "./send-once";
import {
  CONSULTATION_TEMPLATES,
  isConsultationTemplate,
  resendConsultationEmail,
} from "./send-consultation-email";
import { INVITATION, sendInvitation } from "./send-staff-email";
import { staffService } from "./staff";
import {
  type CancelRequestRecord,
  localeOf,
  type OrderRecord,
  orderStatus,
  orderTotals,
  orderView,
  readOrder,
  stageOf,
} from "./order-view";

/** Every email about an order: to the customer, and the team's "new-…" ones. */
export const ORDER_TEMPLATES = [
  "order-placed",
  "new-order",
  "order-in-production",
  "order-ready",
  "delivery-day",
  "order-delivered",
  "order-cancelled",
  "cancel-request-received",
  "new-cancel-request",
  "cancel-declined",
  "money-to-refund",
  "payment-received",
  "payment-requested",
  "requested-payment-paid",
  "refund",
  "refund-unexpected",
  "return-new",
  "return-accepted",
  "return-declined",
  "return-received",
] as const;

export type OrderTemplate = (typeof ORDER_TEMPLATES)[number];

/** Products' Arabic names are Medusa translations in the store's Arabic (001, ensure-translations). */
const PRODUCT_LOCALE: Record<Locale, string | undefined> = { en: undefined, ar: "ar-EG" };

function httpOf(container: MedusaContainer) {
  return container.resolve<ConfigModule>(ContainerRegistrationKeys.CONFIG_MODULE).projectConfig
    .http as { storeCors: string; adminCors: string; cookieSecret: string };
}

/** What an email is about: its order, and the request, payment or refund on it. */
export interface EmailSubject {
  template: OrderTemplate;
  orderId: string;
  /** The request the email is about: to cancel the order, or for a payment. */
  requestId?: string;
  /** The payment that came in, for "Payment received" and "Requested payment paid". */
  paymentId?: string;
  /** The refund, for "Refund" and "Check a refund". */
  refundId?: string;
  /** The history's line, for "Delivery day". */
  changeId?: string;
  /** The return, for those about one. */
  returnId?: string;
}

/** Why an order has more money than it costs, for "Money to refund". */
function owedBackWhy(order: OrderRecord, money: OrderMoney & { paidOnline: number }): OwedBackWhy {
  if (openFailures(order, money).length > 0) return "refund_failed";
  if (money.cancelled) return "cancelled";
  return money.paidOnline > 1 ? "twice_online" : "paid_already";
}

/** An email about an order, made now: its subject, HTML and text. */
export async function orderEmail(
  container: MedusaContainer,
  { template, orderId, requestId, paymentId, refundId, changeId, returnId }: EmailSubject,
): Promise<{ subject: string; html: string; text: string }> {
  await loadTexts();
  // Orders are never deleted, so the order an email is about is there.
  const order = (await readOrder(container, orderId)) as OrderRecord;
  const locale = localeOf(order);
  const http = httpOf(container);
  const number = order.display_id;
  const pageLink = `${originOf(http.storeCors)}/${locale}/orders/${order.id}/${pageKeyFor(order.id, http.cookieSecret)}`;
  const adminLink = `${originOf(http.adminCors)}/app/orders/${order.id}`;
  // Placing checks the governorate, so it is one of the 27.
  const governorate = governorateOf(order.shipping_address.province as string) as Governorate;
  const governorateHere = locale === "ar" ? governorate.nameAr : governorate.name;
  // A request's email is sent for a request of this order.
  const request = () =>
    order.cancel_requests.find((r) => r.id === requestId) as CancelRequestRecord;
  const view = () => orderView(container, order, PRODUCT_LOCALE[locale]);

  // Sent for a payment on this order.
  const cameIn = () =>
    paymentsOf(order).find((entry) => entry.paymentId === paymentId) as PaymentEntry;

  const made = async (): Promise<{ subject: string; element: ReactElement }> => {
    switch (template) {
      case "new-order": {
        const props = {
          number,
          name: order.shipping_address.first_name as string,
          mobile: formatMobile(order.shipping_address.phone as string),
          governorate: governorate.name,
          total: orderTotals(order).total,
          ...(await orderCodes(container, order)),
          paidOnline: orderPayment(order, orderTotals(order).total).method === "online",
          locale,
          link: adminLink,
        };
        return { subject: newOrderSubject(props), element: NewOrderEmail(props) };
      }
      case "new-cancel-request": {
        const props = {
          number,
          name: order.shipping_address.first_name as string,
          mobile: formatMobile(order.shipping_address.phone as string),
          reason: request().reason,
          total: orderTotals(order).total,
          locale,
          link: adminLink,
        };
        return {
          subject: newCancelRequestSubject(props),
          element: NewCancelRequestEmail(props),
        };
      }
      case "money-to-refund": {
        const money = await readOrderMoney(container, order.id);
        const props = {
          number,
          name: order.shipping_address.first_name as string,
          why: owedBackWhy(order, money),
          total: money.costs,
          paid: money.net,
          owedBack: money.owedBack,
          link: adminLink,
        };
        return { subject: moneyToRefundSubject(props), element: MoneyToRefundEmail(props) };
      }
      case "cancel-request-received": {
        const props = { locale, number, reason: request().reason, link: pageLink };
        return {
          subject: cancelRequestReceivedSubject(props),
          element: CancelRequestReceivedEmail(props),
        };
      }
      case "cancel-declined": {
        const props = { locale, number, link: pageLink };
        return { subject: cancelDeclinedSubject(props), element: CancelDeclinedEmail(props) };
      }
      case "payment-received": {
        const payment = cameIn();
        const { paid, refunded, stillToPay } = orderPayment(order, orderTotals(order).total);
        const props = {
          locale,
          number,
          name: order.shipping_address.first_name as string,
          way: payment.way,
          online: payment.online,
          amount: payment.amount,
          paidOn: payment.paidOn,
          // What went back is not paid any more: with what is left, it makes what the order costs.
          paid: paid - refunded,
          stillToPay,
          cancelled: order.status === "canceled",
          link: pageLink,
        };
        return { subject: paymentReceivedSubject(props), element: PaymentReceivedEmail(props) };
      }
      case "requested-payment-paid": {
        const payment = cameIn();
        const { total } = orderTotals(order);
        const { paid, refunded, stillToPay } = orderPayment(order, total);
        const props = {
          number,
          name: order.shipping_address.first_name as string,
          amount: payment.amount,
          // Sent only for a request paid through Paymob.
          online: payment.online as NonNullable<PaymentEntry["online"]>,
          total,
          // What went back is not paid any more: with what is left, it makes what the order costs.
          paid: paid - refunded,
          stillToPay,
          link: adminLink,
        };
        return {
          subject: requestedPaymentPaidSubject(props),
          element: RequestedPaymentPaidEmail(props),
        };
      }
      case "payment-requested": {
        const asked = order.payment_requests.find(
          (r) => r.id === requestId,
        ) as PaymentRequestRecord;
        const props = { ...requestedProps(container, order, asked), link: pageLink };
        return { subject: paymentRequestedSubject(props), element: PaymentRequestedEmail(props) };
      }
      case "refund-unexpected": {
        const refund = order.order_refunds.find(({ id }) => id === refundId) as OrderRefundRecord;
        const props = {
          number,
          name: order.shipping_address.first_name as string,
          amount: refund.amount,
          paymobRefundId: refund.paymob_refund_id as string,
          link: adminLink,
        };
        return { subject: refundUnexpectedSubject(props), element: RefundUnexpectedEmail(props) };
      }
      case "refund": {
        const refund = order.order_refunds.find(({ id }) => id === refundId) as OrderRefundRecord;
        const on = paymentsOf(order).find((entry) => entry.paymentId === refund.payment_id);
        const props = {
          locale,
          number,
          amount: refund.amount,
          way: refund.way,
          online: on?.online ?? null,
          // Its event goes out just before the refund is marked sent.
          sentOn: refund.sent_at ?? new Date().toISOString(),
          returned: refund.reason === "returned",
          link: pageLink,
        };
        return { subject: refundSubject(props), element: RefundEmail(props) };
      }
      case "return-new":
      case "return-received": {
        const { returns } = await panelReturns(container, order);
        const props = {
          number,
          name: order.shipping_address.first_name as string,
          mobile: formatMobile(order.shipping_address.phone as string),
          request: returns.find(({ id }) => id === returnId) as PanelReturn,
          link: adminLink,
        };
        return { subject: newReturnSubject(props), element: NewReturnEmail(props) };
      }
      case "return-accepted":
      case "return-declined": {
        const shown = await view();
        const request = shown.returns.requests.find(({ id }) => id === returnId) as ReturnView;
        const props = { locale, order: shown, request, link: pageLink };
        return { subject: returnRequestSubject(props), element: ReturnRequestEmail(props) };
      }
      case "order-in-production": {
        const props = { locale, order: await view(), link: pageLink };
        return {
          subject: orderInProductionSubject(props),
          element: OrderInProductionEmail(props),
        };
      }
      case "order-ready": {
        const props = { locale, order: await view(), link: pageLink };
        return { subject: orderReadySubject(props), element: OrderReadyEmail(props) };
      }
      case "delivery-day": {
        // Sent only while the order still has that day (`isNews`).
        const { from } = await teamChanges(container).retrieveTeamChange(changeId as string);
        const props = {
          locale,
          order: (await view()) as DeliveryDayProps["order"],
          governorate: governorateHere,
          // One they never heard of has not changed to them.
          moved: from !== null && (await dayTold(container, orderId)) !== null,
          link: pageLink,
        };
        return { subject: deliveryDaySubject(props), element: DeliveryDayEmail(props) };
      }
      case "order-delivered": {
        const props = { locale, order: await view(), link: pageLink };
        return { subject: orderDeliveredSubject(props), element: OrderDeliveredEmail(props) };
      }
      case "order-cancelled": {
        const props = {
          locale,
          order: await view(),
          link: pageLink,
          // A cancel answers a waiting request: accepted (hooks/cancel-request-accepted.ts).
          asked: order.cancel_requests.some((r) => r.status === "accepted"),
        };
        return { subject: orderCancelledSubject(props), element: OrderCancelledEmail(props) };
      }
      case "order-placed": {
        const props = {
          locale,
          order: await view(),
          governorate: governorateHere,
          link: pageLink,
          shop: originOf(http.storeCors),
          seller: await sellerNow(container),
        };
        return { subject: orderPlacedSubject(props), element: OrderPlacedEmail(props) };
      }
    }
  };
  const { subject, element: email } = await made();
  const element = createElement(WhatsAppNumber, { value: await shopWhatsApp(container) }, email);
  return {
    subject,
    html: await render(element),
    text: await render(element, { plainText: true }),
  };
}

/** The team's address: the one set on the "Casamia settings" panel, else the owner's (D24). */
export async function teamAddress(container: MedusaContainer): Promise<string> {
  const set = ordersEmailOf((await readStore(container)).metadata);
  if (set !== null) return set;
  // The first Owner still on the team; before anyone signed in to this shop, its first account.
  const [first] = await staffService(container).listStaffMembers(
    { role: "owner", status: "active" },
    { order: { created_at: "ASC" }, take: 1 },
  );
  if (first !== undefined) return first.email;
  const [owner] = await container
    .resolve(Modules.USER)
    .listUsers({}, { order: { created_at: "ASC" }, take: 1 });
  return (owner as { email: string }).email;
}

export interface EmailToSend extends EmailSubject {
  /** Null for an order whose customer was erased (feature 006), which sends nothing. */
  to: string | null;
  /** The event that sends it, e.g. "order.placed". */
  event: string;
  /** `<event>:<id>`, the same each time this email is sent. */
  key: string;
}

/**
 * Makes and sends one email; a failure is logged, kept as `failure` and sent again later. One that could
 * not even be kept is thrown, so that its event comes again.
 */
export async function sendOrderEmail(
  container: MedusaContainer,
  email: EmailToSend,
): Promise<boolean> {
  if (email.to === null) return true;
  const logger = container.resolve<Logger>(ContainerRegistrationKeys.LOGGER);
  const content = await orderEmail(container, email).catch((error: unknown) => {
    logger.warn(
      `[emails] ${email.template} for ${email.orderId} not made: ${(error as Error).message}`,
    );
    return undefined;
  });
  try {
    await container.resolve(Modules.NOTIFICATION).createNotifications({
      to: email.to,
      channel: "email",
      template: email.template,
      trigger_type: email.event,
      resource_id: email.orderId,
      resource_type: "order",
      data: {
        order_id: email.orderId,
        ...(email.requestId === undefined ? {} : { request_id: email.requestId }),
        ...(email.paymentId === undefined ? {} : { payment_id: email.paymentId }),
        ...(email.refundId === undefined ? {} : { refund_id: email.refundId }),
        ...(email.changeId === undefined ? {} : { change_id: email.changeId }),
        ...(email.returnId === undefined ? {} : { return_id: email.returnId }),
      },
      idempotency_key: email.key,
      ...(content === undefined ? {} : { content }),
    });
    return true;
  } catch (error) {
    logger.warn(
      `[emails] ${email.template} for ${email.orderId} not sent: ${(error as Error).message}`,
    );
    await throwUnlessKept(container, email.key, error);
    return false;
  }
}

/** "Order placed" to the customer and "New order" to the team (FR-027, D24). */
export async function sendOrderPlaced(container: MedusaContainer, orderId: string): Promise<void> {
  const order = (await readOrder(container, orderId)) as OrderRecord;
  const event = "order.placed";
  await sendOrderEmail(container, {
    to: order.email,
    template: "order-placed",
    orderId,
    event,
    key: `${event}:${orderId}`,
  });
  await sendOrderEmail(container, {
    to: await teamAddress(container),
    template: "new-order",
    orderId,
    event,
    key: `${event}:${orderId}:team`,
  });
}

/** The order a delivery or a request to cancel belongs to. */
async function orderOf(
  container: MedusaContainer,
  entity: "fulfillment" | "cancel_request",
  id: string,
): Promise<OrderRecord> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity,
    fields: ["order.id"],
    filters: { id },
  });
  // Both are linked to their order when they are made.
  const [{ order }] = data as unknown as [{ order: { id: string } }];
  return (await readOrder(container, order.id)) as OrderRecord;
}

/** The email about each stage the customer hears of (feature 005, FR-012). */
const STAGE_EMAILS = { in_production: "order-in-production", ready: "order-ready" } as const;
/** Where the order may be for that email to be so: quality check shows as in production. */
const WHILE: Record<(typeof STAGE_EMAILS)[keyof typeof STAGE_EMAILS], ShownStage[]> = {
  "order-in-production": ["in_production", "quality_check"],
  "order-ready": ["ready"],
};

/**
 * "In production" or "Ready" to the customer, the first time their order gets there: its key is the
 * order's, so reaching the stage again sends nothing. Quality check has none, nor has a stage the
 * order already left again, or one that ended.
 */
export async function sendOrderMoved(
  container: MedusaContainer,
  { id, stage }: { id: string; stage: Stage },
): Promise<void> {
  if (stage !== "in_production" && stage !== "ready") return;
  const order = (await readOrder(container, id)) as OrderRecord;
  const template = STAGE_EMAILS[stage];
  if (!WHILE[template].includes(stageOf(order))) return;
  await sendOrderEmail(container, {
    to: order.email,
    template,
    orderId: id,
    event: ORDER_MOVED,
    key: `${template}:${id}`,
  });
}

/** The day and hours the customer was last told of, as the history keeps them; null for none. */
async function dayTold(container: MedusaContainer, orderId: string): Promise<string | null> {
  const went = await container.resolve(Modules.NOTIFICATION).listNotifications(
    // Medusa's filter type leaves out `status`, which its notification model holds and filters on.
    { resource_id: orderId, template: "delivery-day", status: "success" } as Parameters<
      INotificationModuleService["listNotifications"]
    >[0],
    { select: ["data"], take: null },
  );
  const told = new Set(went.map(({ data }) => (data as { change_id: string }).change_id));
  const days = await changesOf(container, orderId, [DAY_SET]);
  return days.findLast(({ id }) => told.has(id))?.to ?? null;
}

/**
 * Whether the customer is to hear of the day this line of the history set: it is the last word on it,
 * for today or later, on an open order, and not what they were told already.
 */
async function isNews(
  container: MedusaContainer,
  order: OrderRecord,
  changeId: string,
): Promise<boolean> {
  const last = (await changesOf(container, order.id, [DAY_SET])).at(-1);
  if (last?.id !== changeId || last.to === null) return false;
  const { day } = slotOf(last.to) as Slot;
  return (
    orderStatus(order).status === "placed" &&
    day >= egyptDay(new Date()) &&
    last.to !== (await dayTold(container, order.id))
  );
}

/**
 * "Delivery day" to the customer, once for each day or hours the team sets (feature 005, FR-012);
 * not one already changed again, removed, passed, or on an order that ended: a later email says what
 * is so.
 */
export async function sendDeliveryDay(
  container: MedusaContainer,
  { id, change_id: changeId }: DeliveryPlanned,
): Promise<void> {
  const order = (await readOrder(container, id)) as OrderRecord;
  if (!(await isNews(container, order, changeId))) return;
  await sendOrderEmail(container, {
    to: order.email,
    template: "delivery-day",
    orderId: id,
    changeId,
    event: DELIVERY_PLANNED,
    key: `delivery-day:${changeId}`,
  });
}

/** "Order delivered" to the customer, once per delivery (`delivery.created`, FR-027). */
export async function sendOrderDelivered(
  container: MedusaContainer,
  fulfillmentId: string,
): Promise<void> {
  const order = await orderOf(container, "fulfillment", fulfillmentId);
  const event = "delivery.created";
  await sendOrderEmail(container, {
    to: order.email,
    template: "order-delivered",
    orderId: order.id,
    event,
    key: `${event}:${fulfillmentId}`,
  });
}

/** "Order cancelled" to the customer (`order.canceled`, FR-023, FR-027). */
export async function sendOrderCancelled(
  container: MedusaContainer,
  orderId: string,
): Promise<void> {
  const order = (await readOrder(container, orderId)) as OrderRecord;
  const event = "order.canceled";
  await sendOrderEmail(container, {
    to: order.email,
    template: "order-cancelled",
    orderId,
    event,
    key: `${event}:${orderId}`,
  });
}

/** A request to cancel: "received" to the customer and the request to the team (FR-022). */
export async function sendCancelRequested(
  container: MedusaContainer,
  requestId: string,
): Promise<void> {
  const order = await orderOf(container, "cancel_request", requestId);
  const event = "casamia.cancel_request.created";
  await sendOrderEmail(container, {
    to: order.email,
    template: "cancel-request-received",
    orderId: order.id,
    requestId,
    event,
    key: `${event}:${requestId}`,
  });
  await sendOrderEmail(container, {
    to: await teamAddress(container),
    template: "new-cancel-request",
    orderId: order.id,
    requestId,
    event,
    key: `${event}:${requestId}:team`,
  });
}

/** Where a return stands for its email to be so still. */
const RETURN_WHILE = {
  "return-new": "sent",
  "return-accepted": "accepted",
  "return-declined": "declined",
  "return-received": "received",
} as const;
type ReturnTemplate = keyof typeof RETURN_WHILE;

const returnStillSo = (order: OrderRecord, returnId: string, template: ReturnTemplate): boolean =>
  order.return_requests.find(({ id }) => id === returnId)?.status === RETURN_WHILE[template];

/**
 * An email about a return, once (feature 005, contracts/emails.md): to the team when it is asked for and
 * when its pieces are back, and the team's answer to the customer; none that is no longer so.
 */
export async function sendAboutReturn(
  container: MedusaContainer,
  { id: returnId, order_id: orderId }: { id: string; order_id: string },
  event: string,
): Promise<void> {
  const order = (await readOrder(container, orderId)) as OrderRecord;
  const asked = event === RETURN_ASKED;
  const templates: ReturnTemplate[] =
    event === RETURN_ANSWERED
      ? ["return-accepted", "return-declined"]
      : [asked ? "return-new" : "return-received"];
  const template = templates.find((one) => returnStillSo(order, returnId, one));
  if (template === undefined) return;
  await sendOrderEmail(container, {
    to: event === RETURN_ANSWERED ? order.email : await teamAddress(container),
    ...{ template, orderId, returnId, event },
    key: `${template}:${returnId}`,
  });
}

/**
 * "Money to refund" to the team when Paymob's money on an order is above what it costs (FR-006,
 * FR-012): once for each transaction that made it so, and for each refund Paymob did not make.
 */
export async function sendOwedBack(
  container: MedusaContainer,
  owed: { id: string; transaction_id: number | string },
): Promise<void> {
  await sendOrderEmail(container, {
    to: await teamAddress(container),
    template: "money-to-refund",
    orderId: owed.id,
    event: OWED_BACK,
    key: `${OWED_BACK}:${String(owed.transaction_id)}`,
  });
}

/** "Payment requested" to the customer, once for each request (FR-008, FR-022). */
export async function sendPaymentRequested(
  container: MedusaContainer,
  asked: { id: string; request_id: string },
): Promise<void> {
  const order = (await readOrder(container, asked.id)) as OrderRecord;
  await sendOrderEmail(container, {
    to: order.email,
    template: "payment-requested",
    orderId: order.id,
    requestId: asked.request_id,
    event: PAYMENT_REQUEST_CREATED,
    key: `${PAYMENT_REQUEST_CREATED}:${asked.request_id}`,
  });
}

/**
 * "Payment received" to the customer, once for each payment that came in, and, for one the team
 * asked for and the customer paid online, "Requested payment paid" to the team (FR-022, FR-023).
 */
export async function sendPaymentReceived(
  container: MedusaContainer,
  received: { id: string; payment_id: string },
): Promise<void> {
  const order = (await readOrder(container, received.id)) as OrderRecord;
  await sendOrderEmail(container, {
    to: order.email,
    template: "payment-received",
    orderId: order.id,
    paymentId: received.payment_id,
    event: PAYMENT_RECEIVED,
    key: `${PAYMENT_RECEIVED}:${received.payment_id}`,
  });
  const payment = paymentsOf(order).find((entry) => entry.paymentId === received.payment_id);
  if (payment?.way !== "online") return;
  await sendOrderEmail(container, {
    to: await teamAddress(container),
    template: "requested-payment-paid",
    orderId: order.id,
    paymentId: received.payment_id,
    event: PAYMENT_RECEIVED,
    key: `${PAYMENT_RECEIVED}:${received.payment_id}:team`,
  });
}

/** "Refund" to the customer, once for each refund sent (feature 004 phase 4, FR-022). */
export async function sendRefundSent(
  container: MedusaContainer,
  refund: { id: string; refund_id: string },
): Promise<void> {
  const order = (await readOrder(container, refund.id)) as OrderRecord;
  await sendOrderEmail(container, {
    to: order.email,
    template: "refund",
    orderId: order.id,
    refundId: refund.refund_id,
    event: REFUND_SENT,
    key: `${REFUND_SENT}:${refund.refund_id}`,
  });
}

/** "Check a refund" to the team, once for each refund Paymob made that the order was not waiting for. */
export async function sendRefundUnexpected(
  container: MedusaContainer,
  refund: { id: string; refund_id: string },
): Promise<void> {
  await sendOrderEmail(container, {
    to: await teamAddress(container),
    template: "refund-unexpected",
    orderId: refund.id,
    refundId: refund.refund_id,
    event: REFUND_UNEXPECTED,
    key: `${REFUND_UNEXPECTED}:${refund.refund_id}`,
  });
}

/** A request declined: "your order goes on" to the customer (FR-023). */
export async function sendCancelDeclined(
  container: MedusaContainer,
  requestId: string,
): Promise<void> {
  const order = await orderOf(container, "cancel_request", requestId);
  const event = "casamia.cancel_request.declined";
  await sendOrderEmail(container, {
    to: order.email,
    template: "cancel-declined",
    orderId: order.id,
    requestId,
    event,
    key: `${event}:${requestId}`,
  });
}

const DAY_MS = 24 * 3_600_000;

/**
 * Sends again the emails about orders and consultations, and the team's invitations, that failed in
 * the last 24 hours (FR-028), each with its own key, so one sent meanwhile is not sent twice. Older
 * failures are left. Answers how many went.
 */
export async function resendFailedEmails(
  container: MedusaContainer,
  now = Date.now(),
): Promise<number> {
  const notifications = container.resolve(Modules.NOTIFICATION);
  // Medusa's filter type leaves out `status`, which its notification model holds and filters on.
  const filters = {
    status: "failure",
    channel: "email",
    template: [...ORDER_TEMPLATES, INVITATION, ...CONSULTATION_TEMPLATES],
    created_at: { $gte: new Date(now - DAY_MS).toISOString() },
  } as Parameters<typeof notifications.listNotifications>[0];
  const failed = await notifications.listNotifications(filters, {
    select: ["id", "to", "template", "trigger_type", "data", "idempotency_key"],
    take: null,
  });
  let sent = 0;
  for (const notification of failed) {
    const { idempotency_key: key } = notification as unknown as { idempotency_key: string };
    if (notification.template === INVITATION) {
      const { invite_id } = notification.data as { invite_id: string };
      if (await sendInvitation(container, invite_id, key)) sent += 1;
      continue;
    }
    const { template, to } = notification;
    if (isConsultationTemplate(template)) {
      const again = { template, to, data: notification.data };
      if (await resendConsultationEmail(container, again)) sent += 1;
      continue;
    }
    const data = notification.data as {
      order_id: string;
      request_id?: string;
      payment_id?: string;
      refund_id?: string;
      change_id?: string;
      return_id?: string;
    };
    // A link that stopped working since is not sent.
    if (notification.template === "payment-requested") {
      const asked = await requestService(container).listPaymentRequests({ id: data.request_id });
      if (!asked.some((request) => statusNow(request) === "waiting")) continue;
    }
    // Neither is "In production" or "Ready", once the order is no longer there.
    const stages = (WHILE as Partial<Record<string, ShownStage[]>>)[notification.template];
    if (stages !== undefined) {
      const order = (await readOrder(container, data.order_id)) as OrderRecord;
      if (!stages.includes(stageOf(order))) continue;
    }
    // Nor a delivery day that changed or passed since.
    if (data.change_id !== undefined) {
      const order = (await readOrder(container, data.order_id)) as OrderRecord;
      if (!(await isNews(container, order, data.change_id))) continue;
    }
    // Nor one about a return that went on since.
    if (data.return_id !== undefined) {
      const order = (await readOrder(container, data.order_id)) as OrderRecord;
      const about = notification.template as ReturnTemplate;
      if (!returnStillSo(order, data.return_id, about)) continue;
    }
    const done = await sendOrderEmail(container, {
      to: notification.to,
      template: notification.template as OrderTemplate,
      orderId: data.order_id,
      ...(data.request_id === undefined ? {} : { requestId: data.request_id }),
      ...(data.payment_id === undefined ? {} : { paymentId: data.payment_id }),
      ...(data.refund_id === undefined ? {} : { refundId: data.refund_id }),
      ...(data.change_id === undefined ? {} : { changeId: data.change_id }),
      ...(data.return_id === undefined ? {} : { returnId: data.return_id }),
      event: notification.trigger_type as string,
      key,
    });
    if (done) sent += 1;
  }
  return sent;
}

/** A sign-in link asked for (src/api/store/sign-in-links): the email, its page's language, the key. */
export interface SignInLinkEvent {
  email: string;
  locale: Locale;
  key: string;
  next: string | null;
  save: string | null;
}

/**
 * The "Sign-in link" email (contracts/emails.md, FR-033). Its idempotency key is made from the
 * key's hash, so a repeated event sends it once and the key itself is kept nowhere but the email.
 * A failure is logged; it is not sent again later (src/subscribers/sign-in-link.ts).
 */
export async function sendSignInLink(
  container: MedusaContainer,
  link: SignInLinkEvent,
): Promise<boolean> {
  await loadTexts();
  const props = {
    locale: link.locale,
    link: linkUrl(originOf(httpOf(container).storeCors), link),
  };
  return sendOnce(container, {
    to: link.email,
    template: "sign-in-link",
    event: SIGN_IN_LINK_EVENT_NAME,
    key: `${SIGN_IN_LINK_EVENT_NAME}:${keyHash(link.key)}`,
    subject: signInLinkSubject(props),
    element: SignInLinkEmail(props),
  });
}

/**
 * Sends the newsletter's welcome to a new address, in its page's language (contracts/emails.md
 * "Welcome", FR-038), with the shop's link and its unsubscribe link. Its idempotency key is the
 * key's hash, so a repeated event sends nothing twice. One that is not sent is logged and not sent
 * again later: the key travels only in the event, and the address stays signed up.
 */
export async function sendWelcome(
  container: MedusaContainer,
  welcome: WelcomeEvent,
): Promise<boolean> {
  await loadTexts();
  const site = originOf(httpOf(container).storeCors);
  const props = {
    locale: welcome.locale,
    email: welcome.email,
    shop: `${site}/${welcome.locale}`,
    unsubscribe: unsubscribeUrl(site, welcome),
  };
  return sendOnce(container, {
    to: welcome.email,
    template: "welcome",
    event: NEWSLETTER_EVENT,
    key: `${NEWSLETTER_EVENT}:${keyHash(welcome.key)}`,
    subject: welcomeSubject(props),
    element: WelcomeEmail(props),
  });
}
