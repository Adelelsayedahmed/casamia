// Sends the emails about an order (contracts/emails.md, research R9). Each one is made from the
// order as it is when it is sent, in its language, and given to Medusa's notification module with
// an idempotency key `<event>:<id>`, so a repeated event sends nothing twice. A refused send is
// marked `failure` and sent again by the retry job (jobs/resend-failed-emails.ts, FR-028); it is
// logged here and never stops the order.
import { formatMobile } from "@casamia/phone";
import { render } from "@react-email/render";
import type { ConfigModule, Logger, MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { type Locale, loadTexts } from "../emails/format";
import { NewOrderEmail, newOrderSubject } from "../emails/new-order";
import { OrderPlacedEmail, orderPlacedSubject } from "../emails/order-placed";
import { GOVERNORATES, type Governorate, provinceCode } from "../scripts/seed-data/governorates";
import { pageKeyFor } from "./order-key";
import { ordersEmailOf, readStore } from "./orders-email";
import { type OrderRecord, orderTotals, orderView, readOrder } from "./order-view";

/** The emails sent when an order is placed: to the customer, and to the team. */
export type OrderTemplate = "order-placed" | "new-order";

/** Products' Arabic names are Medusa translations in the store's Arabic (001, ensure-translations). */
const PRODUCT_LOCALE: Record<Locale, string | undefined> = { en: undefined, ar: "ar-EG" };

/** The first origin of a CORS setting: the shop's address (STORE_CORS) or the admin's (ADMIN_CORS). */
const originOf = (cors: string): string => (cors.split(",")[0] as string).trim().replace(/\/$/, "");

function httpOf(container: MedusaContainer) {
  return container.resolve<ConfigModule>(ContainerRegistrationKeys.CONFIG_MODULE).projectConfig
    .http as { storeCors: string; adminCors: string; cookieSecret: string };
}

/** An email about an order, made now: its subject, HTML and text. */
export async function orderEmail(
  container: MedusaContainer,
  template: OrderTemplate,
  orderId: string,
): Promise<{ subject: string; html: string; text: string }> {
  await loadTexts();
  // Orders are never deleted, so the order an email is about is there.
  const order = (await readOrder(container, orderId)) as OrderRecord;
  const locale: Locale = order.metadata?.locale === "ar" ? "ar" : "en";
  const http = httpOf(container);
  // Placing checks the governorate, so it is one of the 27.
  const governorate = GOVERNORATES.find(
    (g) => provinceCode(g.isoCode) === order.shipping_address.province,
  ) as Governorate;
  if (template === "new-order") {
    const props = {
      number: order.display_id,
      name: order.shipping_address.first_name as string,
      mobile: formatMobile(order.shipping_address.phone as string),
      governorate: governorate.name,
      total: orderTotals(order).total,
      locale,
      link: `${originOf(http.adminCors)}/app/orders/${order.id}`,
    };
    const element = NewOrderEmail(props);
    return {
      subject: newOrderSubject(props),
      html: await render(element),
      text: await render(element, { plainText: true }),
    };
  }
  const view = await orderView(container, order, PRODUCT_LOCALE[locale]);
  const key = pageKeyFor(order.id, http.cookieSecret);
  const props = {
    locale,
    order: view,
    governorate: locale === "ar" ? governorate.nameAr : governorate.name,
    link: `${originOf(http.storeCors)}/${locale}/orders/${order.id}/${key}`,
  };
  const element = OrderPlacedEmail(props);
  return {
    subject: orderPlacedSubject(props),
    html: await render(element),
    text: await render(element, { plainText: true }),
  };
}

/** The team's address: the one set on the "Casamia settings" panel, else the owner's (D24). */
export async function teamAddress(container: MedusaContainer): Promise<string> {
  const set = ordersEmailOf((await readStore(container)).metadata);
  if (set !== null) return set;
  const [owner] = await container
    .resolve(Modules.USER)
    .listUsers({}, { order: { created_at: "ASC" }, take: 1 });
  return (owner as { email: string }).email;
}

export interface EmailToSend {
  to: string;
  template: OrderTemplate;
  orderId: string;
  /** `<event>:<id>`, the same each time this email is sent. */
  key: string;
}

/** Makes and sends one email; a failure is logged, kept as `failure` and sent again later. */
export async function sendOrderEmail(
  container: MedusaContainer,
  email: EmailToSend,
): Promise<boolean> {
  try {
    await container.resolve(Modules.NOTIFICATION).createNotifications({
      to: email.to,
      channel: "email",
      template: email.template,
      trigger_type: "order.placed",
      resource_id: email.orderId,
      resource_type: "order",
      data: { order_id: email.orderId },
      idempotency_key: email.key,
      content: await orderEmail(container, email.template, email.orderId),
    });
    return true;
  } catch (error) {
    container
      .resolve<Logger>(ContainerRegistrationKeys.LOGGER)
      .warn(
        `[emails] ${email.template} for ${email.orderId} not sent: ${(error as Error).message}`,
      );
    return false;
  }
}

/** "Order placed" to the customer and "New order" to the team (FR-027, D24). */
export async function sendOrderPlaced(container: MedusaContainer, orderId: string): Promise<void> {
  const order = (await readOrder(container, orderId)) as OrderRecord;
  await sendOrderEmail(container, {
    to: order.email,
    template: "order-placed",
    orderId,
    key: `order.placed:${orderId}`,
  });
  await sendOrderEmail(container, {
    to: await teamAddress(container),
    template: "new-order",
    orderId,
    key: `order.placed:${orderId}:team`,
  });
}

const DAY_MS = 24 * 3_600_000;

/**
 * Sends again the emails about orders that failed in the last 24 hours (FR-028), each with its own
 * key, so one sent meanwhile is not sent twice. Older failures are left. Answers how many went.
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
    template: ["order-placed", "new-order"],
    created_at: { $gte: new Date(now - DAY_MS).toISOString() },
  } as Parameters<typeof notifications.listNotifications>[0];
  const failed = await notifications.listNotifications(filters, {
    select: ["id", "to", "template", "data", "idempotency_key"],
    take: null,
  });
  let sent = 0;
  for (const notification of failed) {
    const done = await sendOrderEmail(container, {
      to: notification.to,
      template: notification.template as OrderTemplate,
      orderId: (notification.data as { order_id: string }).order_id,
      key: (notification as unknown as { idempotency_key: string }).idempotency_key,
    });
    if (done) sent += 1;
  }
  return sent;
}
