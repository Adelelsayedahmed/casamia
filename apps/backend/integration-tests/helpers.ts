import type { CreateOrderDTO, MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { createOrderFulfillmentWorkflow, createOrderWorkflow } from "@medusajs/medusa/core-flows";
import type { DeliveryPlan } from "../src/lib/delivery-plan";
import { egyptDay } from "../src/lib/egypt-days";
import type { RecordedWay } from "../src/lib/order-payments";
import type { PanelReturn, ReturnableLine, ReturnsView } from "../src/lib/order-returns";
import type { TimelineLine } from "../src/lib/order-timeline";
import type { DeliveryView } from "../src/lib/order-view";
import type { PieceOrdered } from "../src/lib/piece-ordered";
import type { Offer } from "../src/lib/return-rules";
import { runSeed } from "../src/scripts/seed";
import type { PaymobDriver } from "./paymob";

/** Owner credentials used by every seed test. */
export const OWNER_ENV = {
  ADMIN_EMAIL: "owner@casamia.test",
  ADMIN_PASSWORD: "Owner-Password-1",
} as const;

export const ARABIC = "ar-EG";

/** Number of records of every kind the seed writes (SC-008). */
export async function countAll(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const count = async (entity: string) =>
    (await query.graph({ entity, fields: ["id"] })).data.length;
  return {
    stores: await count("store"),
    salesChannels: await count("sales_channel"),
    apiKeys: await count("api_key"),
    regions: await count("region"),
    stockLocations: await count("stock_location"),
    fulfillmentSets: await count("fulfillment_set"),
    serviceZones: await count("service_zone"),
    geoZones: await count("geo_zone"),
    categories: await count("product_category"),
    translations: (
      await container.resolve(Modules.TRANSLATION).listTranslations({ locale_code: ARABIC })
    ).length,
    users: await count("user"),
    authIdentities: await count("auth_identity"),
  };
}

/** The Arabic translation of a record's name, if any. */
export async function arabicName(
  container: MedusaContainer,
  referenceId: string,
): Promise<unknown> {
  const [translation] = await container
    .resolve(Modules.TRANSLATION)
    .listTranslations({ reference_id: referenceId, locale_code: ARABIC });
  return translation?.translations.name;
}

/** Whether the email/password sign-in accepts these credentials. */
export async function canSignIn(
  container: MedusaContainer,
  email: string,
  password: string,
): Promise<boolean> {
  const { success } = await container
    .resolve(Modules.AUTH)
    .authenticate("emailpass", { body: { email, password } });
  return success;
}

/** The value, or a failed test naming what was missing. */
export function defined<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`Expected ${what} to exist`);
  return value;
}

/** The only item of a list, or a failed test when there is not exactly one. */
export function single<T>(list: readonly T[]): T {
  if (list.length !== 1) throw new Error(`Expected exactly 1 item, got ${String(list.length)}`);
  return list[0] as T;
}

interface RequestConfig {
  headers?: Record<string, string>;
}
export interface HttpResponse<T> {
  status: number;
  data: T;
}

/** The test runner's HTTP client (axios), typed for these tests. Errors carry the response. */
export interface HttpClient {
  get<T>(url: string, config?: RequestConfig): Promise<HttpResponse<T>>;
  post<T>(url: string, body: unknown, config?: RequestConfig): Promise<HttpResponse<T>>;
  delete<T>(url: string, config?: RequestConfig): Promise<HttpResponse<T>>;
}

/** The HTTP status of a request, whether it succeeded or was refused. */
export async function statusOf(request: Promise<HttpResponse<unknown>>): Promise<number> {
  try {
    return (await request).status;
  } catch (error) {
    return (error as { response: HttpResponse<unknown> }).response.status;
  }
}

/** What most feature 002 tests start from: a seeded store and the owner signed in. */
export interface Shop {
  /** The storefront's publishable key. */
  key: string;
  /** Request settings with the owner's session, for /admin routes. */
  admin: RequestConfig & { headers: Record<string, string> };
  /** Request settings with the key, for /store routes (English unless a locale is given). */
  store: (locale?: string) => RequestConfig;
  regionId: string;
  channelId: string;
}

/** Seed the store, sign the owner in, and find the Egypt region and the sales channel. */
export async function openShop(container: MedusaContainer, api: HttpClient): Promise<Shop> {
  const key = (await runSeed(container, OWNER_ENV)).publishableKey;
  const { data } = await api.post<{ token: string }>("/auth/user/emailpass", {
    email: OWNER_ENV.ADMIN_EMAIL,
    password: OWNER_ENV.ADMIN_PASSWORD,
  });
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: stores } = await query.graph({
    entity: "store",
    fields: ["default_region_id", "default_sales_channel_id"],
  });
  const store = single(stores as { default_region_id: string; default_sales_channel_id: string }[]);
  return {
    key,
    admin: { headers: { authorization: `Bearer ${data.token}` } },
    store: (locale) => ({
      headers: {
        "x-publishable-api-key": key,
        ...(locale === undefined ? {} : { "x-medusa-locale": locale }),
      },
    }),
    regionId: store.default_region_id,
    channelId: store.default_sales_channel_id,
  };
}

/**
 * The body of `POST /admin/products` for a product that may be published: a photo, an English
 * name, and one size with a price in whole pounds. `changes` replace any field.
 */
export function productBody(shop: Shop, changes: Record<string, unknown> = {}) {
  return {
    title: "Nile sofa",
    status: "published",
    images: [{ url: "http://localhost:9000/static/nile.jpg" }],
    sales_channels: [{ id: shop.channelId }],
    options: [{ title: "Size", values: ["220 cm"] }],
    variants: [
      {
        title: "220 cm",
        options: { Size: "220 cm" },
        manage_inventory: false,
        prices: [{ currency_code: "egp", amount: 68_000 }],
      },
    ],
    ...changes,
  };
}

/** The 400 message of a refused request (Medusa answers `{ type, message }`). */
export async function refusal(request: Promise<HttpResponse<unknown>>) {
  try {
    await request;
  } catch (error) {
    const { status, data } = (error as { response: HttpResponse<{ message?: string }> }).response;
    return { status, message: data.message };
  }
  throw new Error("Expected the request to be refused");
}

/** A custom size rule as the back office sends it: the starting Sofa rule (data-model.md). */
export const SOFA_RULE = {
  name: "Sofa",
  measure: "volume",
  price_method: "straight_line",
  length_min_cm: 130,
  length_max_cm: 320,
  width_min_cm: 75,
  width_max_cm: 120,
  height_min_cm: 65,
  height_max_cm: 100,
};

export interface RuleAnswer {
  id: string;
  name: string;
  product_count: number;
}

/** The starting rules' ids, by name. */
export async function ruleIds(api: HttpClient, shop: Shop): Promise<Record<string, string>> {
  const { data } = await api.get<{ custom_size_rules: RuleAnswer[] }>(
    "/admin/custom-size-rules",
    shop.admin,
  );
  return Object.fromEntries(data.custom_size_rules.map(({ name, id }) => [name, id]));
}

/** A size of a product: its values of each option, its sides in cm and its price. */
export interface SizeRow {
  options: Record<string, string>;
  sides?: { length?: number; width?: number; height?: number };
  price: number;
}

export interface SizedProductAnswer {
  id: string;
  /** Variant ids by title: "220 cm / Velvet". */
  variants: Record<string, string>;
}

/** Add a published product with these sizes. */
export async function addSized(
  api: HttpClient,
  shop: Shop,
  title: string,
  rows: SizeRow[],
  changes: Record<string, unknown> = {},
): Promise<SizedProductAnswer> {
  const names = [...new Set(rows.flatMap((row) => Object.keys(row.options)))];
  const { data } = await api.post<{
    product: { id: string; variants: { id: string; title: string }[] };
  }>(
    "/admin/products",
    productBody(shop, {
      title,
      options: names.map((name) => ({
        title: name,
        values: [...new Set(rows.map((row) => row.options[name]))],
      })),
      variants: rows.map((row) => ({
        title: Object.values(row.options).join(" / "),
        options: row.options,
        manage_inventory: false,
        ...row.sides,
        prices: [{ currency_code: "egp", amount: row.price }],
      })),
      ...changes,
    }),
    shop.admin,
  );
  return {
    id: data.product.id,
    variants: Object.fromEntries(data.product.variants.map((v) => [v.title, v.id])),
  };
}

/**
 * An order of these choices (variant ids), one of each, as a test stands in for checkout (feature
 * 003): what a review is linked to (data-model.md D15).
 */
export async function placeOrder(
  container: MedusaContainer,
  shop: Shop,
  variantIds: string[],
  email = "buyer@casamia.test",
): Promise<string> {
  const { result } = await createOrderWorkflow(container).run({
    input: {
      region_id: shop.regionId,
      sales_channel_id: shop.channelId,
      email,
      currency_code: "egp",
      // The workflow takes each title and price from the choice; Medusa's type asks for them anyway.
      items: variantIds.map((variant_id) => ({
        variant_id,
        quantity: 1,
      })) as CreateOrderDTO["items"],
    },
  });
  return result.id;
}

/** A new bag (feature 003): a Medusa cart in the Egypt region, in the key's channel. */
export async function openBag(api: HttpClient, shop: Shop): Promise<string> {
  const { data } = await api.post<{ cart: { id: string } }>(
    "/store/carts",
    { region_id: shop.regionId },
    shop.store(),
  );
  return data.cart.id;
}

/** How a test product's stock is kept: tracked at the Workshop, with backorder on or off. */
export interface StockSettings {
  stock: number;
  backorder: boolean;
}

export interface StockedProductAnswer {
  productId: string;
  variantId: string;
}

/**
 * Add a published product of one size (EGP 68,000 unless `changes` say otherwise) whose stock is
 * tracked: `stock` pieces at the Workshop, backorder on or off (feature 003, sold out and lead
 * times). Every new choice is orderable without stock (002, variant-defaults.ts); backorder off is
 * the owner unticking it afterwards, as for a one-off piece.
 */
export async function addStocked(
  api: HttpClient,
  shop: Shop,
  title: string,
  { stock, backorder }: StockSettings,
  changes: Record<string, unknown> = {},
): Promise<StockedProductAnswer> {
  const { data } = await api.post<{ product: { id: string; variants: { id: string }[] } }>(
    "/admin/products",
    productBody(shop, {
      title,
      variants: [
        {
          title: "220 cm",
          options: { Size: "220 cm" },
          manage_inventory: true,
          prices: [{ currency_code: "egp", amount: 68_000 }],
        },
      ],
      ...changes,
    }),
    shop.admin,
  );
  const productId = data.product.id;
  const variantId = single(data.product.variants).id;
  if (!backorder) {
    await api.post(
      `/admin/products/${productId}/variants/${variantId}`,
      { allow_backorder: false },
      shop.admin,
    );
  }
  await setStock(api, shop, productId, variantId, stock);
  return { productId, variantId };
}

/** Set a tracked choice's stock at the Workshop, the store's only stock location. */
export async function setStock(
  api: HttpClient,
  shop: Shop,
  productId: string,
  variantId: string,
  stock: number,
): Promise<void> {
  const { data: locations } = await api.get<{ stock_locations: { id: string }[] }>(
    "/admin/stock-locations",
    shop.admin,
  );
  const locationId = single(locations.stock_locations).id;
  const { data } = await api.get<{
    variant: { inventory_items: { inventory_item_id: string }[] };
  }>(`/admin/products/${productId}/variants/${variantId}?fields=*inventory_items`, shop.admin);
  const itemId = single(data.variant.inventory_items).inventory_item_id;
  const { data: levels } = await api.get<{ inventory_levels: { location_id: string }[] }>(
    `/admin/inventory-items/${itemId}/location-levels`,
    shop.admin,
  );
  const path = `/admin/inventory-items/${itemId}/location-levels`;
  if (levels.inventory_levels.some((level) => level.location_id === locationId)) {
    await api.post(`${path}/${locationId}`, { stocked_quantity: stock }, shop.admin);
  } else {
    await api.post(path, { location_id: locationId, stocked_quantity: stock }, shop.admin);
  }
}

/** A delivery fee for each governorate code ("eg-alx"); null removes it (feature 003, D18). */
export async function setFees(
  api: HttpClient,
  shop: Shop,
  fees: Record<string, number | null>,
): Promise<void> {
  await api.post(
    "/admin/delivery-fees",
    { fees: Object.entries(fees).map(([code, fee]) => ({ code, fee })) },
    shop.admin,
  );
}

/** The checkout's address as the storefront saves it on the bag (data-model.md D17). */
export interface AddressBody {
  first_name: string;
  last_name: string;
  phone: string;
  country_code: string;
  province: string;
  city: string;
  address_1: string;
  metadata: { building: string; floor: string; apartment: string; landmark: string };
}

/** Mona's details, sent to Alexandria (quickstart Phase 2). */
export const MONA: { email: string; shipping_address: AddressBody } = {
  email: "mona@example.com",
  shipping_address: {
    first_name: "Mona Hassan",
    last_name: "",
    phone: "+201012345678",
    country_code: "eg",
    province: "eg-alx",
    city: "Smouha",
    address_1: "Fawzy Moaz Street",
    metadata: { building: "12", floor: "4", apartment: "8", landmark: "Opposite Smouha Club" },
  },
};

/** The checkout's contact and address saved on the bag, Mona's unless changed. */
export async function fillDetails(
  api: HttpClient,
  shop: Shop,
  cartId: string,
  changes: { email?: string; shipping_address?: Partial<AddressBody> } = {},
): Promise<void> {
  await api.post(
    `/store/carts/${cartId}`,
    {
      email: changes.email ?? MONA.email,
      shipping_address: { ...MONA.shipping_address, ...changes.shipping_address },
    },
    shop.store(),
  );
}

/** The bag as the storefront reads it (contracts/store-api.md `BagView`), the fields checkout uses. */
export interface BagViewAnswer {
  id: string;
  lines: { id: string; unitPrice: number; quantity: number; unavailable: string | null }[];
  count: number;
  pieces: number;
  code: string | null;
  coupon: { code: string; discount: number } | null;
  codeRemoved: { code: string; reason: string; minOrder: number | null } | null;
  delivery: { governorate: string; fee: number; waivedBy: string | null } | null;
  /** Pieces from stock and made to order in one order (feature 005). */
  together: { weeks: number | null } | null;
  total: number;
  vat: number;
  canPlace: boolean;
  email: string | null;
  name: string | null;
  mobile: string | null;
  address: {
    governorate: string;
    city: string;
    street: string;
    building: string;
    floor: string | null;
    apartment: string | null;
    landmark: string | null;
  } | null;
}

/** Add a piece to the bag through `bag-lines` (feature 003). */
export async function addLine(
  api: HttpClient,
  shop: Shop,
  cartId: string,
  variantId: string,
  body: Record<string, unknown> = {},
): Promise<BagViewAnswer> {
  const { data } = await api.post<BagViewAnswer>(
    `/store/carts/${cartId}/bag-lines`,
    { variant_id: variantId, ...body },
    shop.store(),
  );
  return data;
}

/** The bag check, as the bag and checkout pages run it. */
export async function checkBag(
  api: HttpClient,
  shop: Shop,
  cartId: string,
  locale?: string,
): Promise<BagViewAnswer> {
  const { data } = await api.post<BagViewAnswer>(
    `/store/carts/${cartId}/check`,
    {},
    shop.store(locale),
  );
  return data;
}

/** The answer of `place` (contracts/store-api.md). */
export interface PlacedAnswer {
  orderId: string;
  number: number;
  pageKey: string;
}

/**
 * Place the bag as an order, with the total the shopper saw. Each call comes from its own made-up
 * address unless `headers` say otherwise, so the limit of 10 orders an address an hour (research
 * R7) counts only the orders a test means it to.
 */
export function placeBag(
  api: HttpClient,
  shop: Shop,
  cartId: string,
  expected_total: number,
  locale = "en",
  headers: Record<string, string> = {
    "x-forwarded-for": someAddress(),
  },
) {
  const config = shop.store();
  return api.post<PlacedAnswer>(
    `/store/carts/${cartId}/place`,
    { expected_total, locale },
    { headers: { ...config.headers, ...headers } },
  );
}

/** The answer of `place` when paying online (feature 004, contracts/store-api.md). */
export interface OnlineAnswer {
  paymobUrl: string;
  until: string;
}

/** Start paying the bag online, with the total the shopper saw: the hold and a Paymob attempt. */
export function placeOnline(
  api: HttpClient,
  shop: Shop,
  cartId: string,
  expected_total: number,
  locale = "en",
  headers: Record<string, string> = { "x-forwarded-for": someAddress() },
) {
  const config = shop.store();
  return api.post<OnlineAnswer>(
    `/store/carts/${cartId}/place`,
    { expected_total, locale, payment: "online" },
    { headers: { ...config.headers, ...headers } },
  );
}

/** `GET /store/carts/:id/payment`, the return page's question (contracts/store-api.md). */
export type CartPaymentAnswer =
  | ({ state: "placed" } & PlacedAnswer)
  | { state: "pending"; until: string }
  | { state: "failed" }
  | { state: "none" };

export async function cartPayment(
  api: HttpClient,
  shop: Shop,
  cartId: string,
): Promise<CartPaymentAnswer> {
  return (await api.get<CartPaymentAnswer>(`/store/carts/${cartId}/payment`, shop.store())).data;
}

/**
 * Mona's bag of these pieces to Alexandria (fee 1,500, set first) paid online through the Paymob
 * stand-in (`usePaymob()`): the order Paymob's paid notice placed.
 */
export async function placePaidOnline(
  api: HttpClient,
  shop: Shop,
  paymob: Pick<PaymobDriver, "pay">,
  lines: { variantId: string; quantity?: number }[],
  { locale = "en", email }: { locale?: string; email?: string } = {},
): Promise<PlacedAnswer & { cartId: string; paymobUrl: string }> {
  const cartId = await openBag(api, shop);
  for (const { variantId, quantity } of lines) {
    await addLine(api, shop, cartId, variantId, quantity === undefined ? {} : { quantity });
  }
  await fillDetails(api, shop, cartId, email === undefined ? {} : { email });
  const { total } = await checkBag(api, shop, cartId);
  const { paymobUrl } = (await placeOnline(api, shop, cartId, total, locale)).data;
  await paymob.pay(api, paymobUrl);
  const answer = await cartPayment(api, shop, cartId);
  if (answer.state !== "placed") throw new Error(`Expected the order placed, got ${answer.state}`);
  return {
    orderId: answer.orderId,
    number: answer.number,
    pageKey: answer.pageKey,
    cartId,
    paymobUrl,
  };
}

/** What a refusal answers: our routes' code, Medusa's message, and what some refusals add. */
export interface Refused {
  code: string;
  message: string;
  fields?: string[];
  bag?: BagViewAnswer;
}

/** A refused request's status and body (`{ code, message, … }`). */
export async function refusedWith(
  request: Promise<HttpResponse<unknown>>,
): Promise<{ status: number; data: Refused }> {
  try {
    await request;
  } catch (error) {
    return (error as { response: HttpResponse<Refused> }).response;
  }
  throw new Error("Expected the request to be refused");
}

/**
 * A bag with the EGP 68,000 sofa and Mona's details to Alexandria (fee 1,500): what most checkout
 * tests start from. The fees are set first.
 */
export async function readyBag(
  api: HttpClient,
  shop: Shop,
  variantId: string,
  changes: Parameters<typeof fillDetails>[3] = {},
): Promise<{ cartId: string; bag: BagViewAnswer }> {
  const cartId = await openBag(api, shop);
  await addLine(api, shop, cartId, variantId);
  await fillDetails(api, shop, cartId, changes);
  return { cartId, bag: await checkBag(api, shop, cartId) };
}

/** An order's page as the customer reads it (contracts/store-api.md `OrderView`), the parts tests check. */
export interface OrderViewAnswer {
  number: number;
  status: "placed" | "delivered" | "cancelled";
  statusAt: string | null;
  /** Its way from placed to delivered, and pieces that arrive together (feature 005). */
  steps: { key: string; state: "done" | "now" | "next"; on: string | null }[];
  together: { weeks: number | null } | null;
  lines: { id: string; title: string; madeToOrder: boolean; leadTimeWeeks: number | null }[];
  delivery: DeliveryView | null;
  returns: ReturnsView;
  cancelRequest: { status: "waiting" | "accepted" | "declined"; at: string } | null;
  total: number;
  /** Feature 004's `OrderPayment` (contracts/store-api.md). */
  payment: {
    method: "cash_on_delivery" | "online";
    payments: {
      way: "online" | RecordedWay;
      online: { method: string; cardLast4: string | null } | null;
      amount: number;
      paidOn: string;
      removed: boolean;
    }[];
    /** The refunds, oldest first (phase 4). */
    refunds: {
      way: "paymob" | "bank_transfer";
      online: { method: string; cardLast4: string | null } | null;
      amount: number;
      status: "to_send" | "pending" | "sent";
      at: string;
    }[];
    paid: number;
    refunded: number;
    stillToPay: number;
    /** What a cancelled order keeps. */
    kept: number | null;
    /** The payment the team asked for, while its link works. */
    request: { id: string; key: string; amount: number; until: string } | null;
  };
}

/**
 * Mona's order to Alexandria (fee 1,500, set first) of these pieces, placed at the total the bag
 * shows, in `locale`.
 */
export async function placeLines(
  api: HttpClient,
  shop: Shop,
  lines: { variantId: string; quantity?: number }[],
  { locale = "en", email }: { locale?: string; email?: string } = {},
): Promise<PlacedAnswer> {
  const cartId = await openBag(api, shop);
  for (const { variantId, quantity } of lines) {
    await addLine(api, shop, cartId, variantId, quantity === undefined ? {} : { quantity });
  }
  await fillDetails(api, shop, cartId, email === undefined ? {} : { email });
  const { total } = await checkBag(api, shop, cartId);
  return (await placeBag(api, shop, cartId, total, locale)).data;
}

/** The order's private page. */
export async function orderPage(
  api: HttpClient,
  shop: Shop,
  { orderId, pageKey }: PlacedAnswer,
): Promise<OrderViewAnswer> {
  return (await api.get<OrderViewAnswer>(`/store/order-pages/${orderId}/${pageKey}`, shop.store()))
    .data;
}

/** The panel's "Payments" part (contracts/admin-api.md `PanelMoney`, feature 004 phase 2). */
export interface PanelMoneyAnswer {
  goneBack: number;
  method: "cash_on_delivery" | "online";
  payments: {
    id: string;
    paymentId: string;
    way: "online" | RecordedWay;
    online: { method: string; cardLast4: string | null; reference: number } | null;
    amount: number;
    paidOn: string;
    note: string | null;
    recordedBy: string | null;
    removed: { by: string | null; at: string } | null;
    requestedOn: string | null;
    removable: boolean;
  }[];
  /** The refunds the team made, oldest first (feature 004 phase 4). */
  refunds: {
    id: string;
    way: "paymob" | "bank_transfer";
    reason: "cancelled" | "overpaid" | "given_back" | "returned";
    amount: number;
    status: "to_send" | "pending" | "sent" | "failed";
    failure: string | null;
    at: string;
    by: string | null;
    sentAt: string | null;
    sentBy: string | null;
    paymentId: string | null;
    canRetry: boolean;
  }[];
  /** What one refund can send back now. */
  refundable: {
    online: { paymentId: string; max: number; wholeOnly: boolean }[];
    bankTransfer: number;
  };
  /** What cancelling it asks, with money paid on it. */
  cancel: { most: number; net: number } | null;
  /** The payment the team asked for last (data-model.md D31). */
  request: {
    id: string;
    amount: number;
    status: "waiting" | "paid" | "ended" | "replaced";
    until: string;
    askedAt: string;
    askedBy: string | null;
    link: string;
    whatsapp: string;
  } | null;
  /** What "Request payment" offers; null when nothing can be asked for. */
  offer: { amount: number; sharePercent: number; linkDays: number } | null;
  paid: number;
  refunded: number;
  costs: number;
  stillToPay: number;
  owedBack: number;
  kept: number | null;
  can: { record: boolean; request: boolean; cancel: boolean };
}

/** Where an order stands before it is delivered (feature 005). */
export type StageName = "placed" | "in_production" | "quality_check" | "ready";

/** The panel's "Progress" part (contracts/admin-api.md "Stages", feature 005 phase 2). */
export interface PanelProgressAnswer {
  stage: StageName | "delivered" | "cancelled";
  dueDay: string | null;
  late: boolean;
  next: StageName | null;
  back: StageName[];
  timeline: TimelineLine[];
}

/** The "Casamia order" panel, the parts tests check. */
export interface PanelAnswer {
  status: "placed" | "delivered" | "cancelled";
  statusAt: string | null;
  total: number;
  money: PanelMoneyAnswer;
  progress: PanelProgressAnswer;
  /** Feature 005 phase 3, contracts/admin-api.md "Deliveries". */
  delivery: DeliveryPlan | null;
  /** Feature 005 phase 6, contracts/admin-api.md "Returns". */
  returns: PanelReturn[];
  returnable: (ReturnableLine & PieceOrdered)[];
}

export async function orderPanel(
  api: HttpClient,
  shop: Shop,
  orderId: string,
): Promise<PanelAnswer> {
  return (await api.get<PanelAnswer>(`/admin/orders/${orderId}/casamia`, shop.admin)).data;
}

/**
 * An order whose every piece was sent with Medusa's own "Fulfill items" before that button was
 * closed (feature 005), by the workflow behind it. Answers the fulfillment's id.
 */
export async function sendWithMedusa(
  container: MedusaContainer,
  api: HttpClient,
  shop: Shop,
  orderId: string,
): Promise<string> {
  const { data } = await api.get<{ order: { items: { id: string; quantity: number }[] } }>(
    `/admin/orders/${orderId}?fields=items.id,items.quantity`,
    shop.admin,
  );
  const { result } = await createOrderFulfillmentWorkflow(container).run({
    input: {
      order_id: orderId,
      items: data.order.items.map(({ id, quantity }) => ({ id, quantity })),
    },
  });
  return result.id;
}

/** "Record payment" on the panel: cash at the showroom, today, unless `body` says otherwise. */
export function recordPayment(
  api: HttpClient,
  shop: Shop,
  orderId: string,
  body: { amount: number } & Record<string, unknown>,
): Promise<HttpResponse<PanelAnswer>> {
  return api.post<PanelAnswer>(
    `/admin/orders/${orderId}/payments`,
    { way: "cash_showroom", paidOn: egyptDay(new Date()), ...body },
    shop.admin,
  );
}

/** "Refund" on the panel: through Paymob on one payment, or by bank transfer. */
export async function makeRefund(
  api: HttpClient,
  shop: Shop,
  orderId: string,
  body: Record<string, unknown>,
): Promise<HttpResponse<PanelAnswer>> {
  const seen = body.seen ?? (await seenOn(api, shop, orderId));
  return api.post<PanelAnswer>(`/admin/orders/${orderId}/refunds`, { ...body, seen }, shop.admin);
}

/** "Try again" on a refund Paymob did not make, with the money as the panel shows it now. */
export async function retryRefund(
  api: HttpClient,
  shop: Shop,
  orderId: string,
  refundId: string,
  seen?: { goneBack: number; owedBack: number },
): Promise<HttpResponse<PanelAnswer>> {
  return api.post<PanelAnswer>(
    `/admin/orders/${orderId}/refunds/${refundId}/retry`,
    { seen: seen ?? (await seenOn(api, shop, orderId)) },
    shop.admin,
  );
}

/** The money the team sees on the panel as it refunds. */
export async function seenOn(api: HttpClient, shop: Shop, orderId: string) {
  const { goneBack, owedBack } = (await orderPanel(api, shop, orderId)).money;
  return { goneBack, owedBack };
}

/** The money the Owner sees as they settle a return. */
export async function seenToSettle(api: HttpClient, shop: Shop, orderId: string) {
  const { goneBack, owedBack, stillToPay } = (await orderPanel(api, shop, orderId)).money;
  return { goneBack, owedBack, stillToPay };
}

/** "Cancel order" on the panel, keeping `kept` of the money paid. */
export function cancelPaid(
  api: HttpClient,
  shop: Shop,
  orderId: string,
  body: Record<string, unknown> = {},
): Promise<HttpResponse<PanelAnswer>> {
  return api.post<PanelAnswer>(`/admin/orders/${orderId}/cancel-paid`, body, shop.admin);
}

/** What Medusa itself has as refunded on the order, with what each of its refunds stands for. */
export async function medusaRefunds(container: MedusaContainer, orderId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "order",
    fields: [
      "payment_collections.payments.id",
      "payment_collections.payments.refunds.amount",
      "payment_collections.payments.refunds.metadata",
      "payment_collections.payments.refunds.created_by",
      "transactions.amount",
      "transactions.reference",
    ],
    filters: { id: orderId },
  });
  const [order] = JSON.parse(JSON.stringify(data)) as [
    {
      payment_collections: {
        payments: {
          id: string;
          refunds: {
            amount: number;
            metadata: Record<string, unknown> | null;
            created_by: string;
          }[];
        }[];
      }[];
      transactions: { amount: number; reference: string }[];
    },
  ];
  return {
    refunds: order.payment_collections
      .flatMap((collection) => collection.payments)
      .flatMap(({ id, refunds }) => refunds.map((refund) => ({ paymentId: id, ...refund }))),
    counted: order.transactions
      .filter(({ reference }) => reference === "refund")
      .map(({ amount }) => amount),
  };
}

/** "Request payment" on the panel. */
export function requestPayment(
  api: HttpClient,
  shop: Shop,
  orderId: string,
  amount: unknown,
): Promise<HttpResponse<PanelAnswer>> {
  return api.post<PanelAnswer>(`/admin/orders/${orderId}/payment-requests`, { amount }, shop.admin);
}

/** The panel's latest request, which the caller has made. */
export const requestIn = (panel: PanelAnswer) =>
  defined(panel.money.request, "the payment request");

/** The store routes of a request's link: `/pay/{id}/{key}` on the shop. */
export function payPath(link: string): string {
  const [id, key] = new URL(link).pathname.split("/").slice(-2) as [string, string];
  return `/store/payment-requests/${id}/${key}`;
}

/** What the order keeps of how it was sold: its row, and each line in the bag's order (D37, D39). */
export async function progressOf(container: MedusaContainer, orderId: string) {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order",
    fields: ["order_progress.*", "items.product_title", "items.metadata"],
    filters: { id: orderId },
  });
  const [order] = data as unknown as [
    {
      order_progress?: { has_made_to_order: boolean; due_day: string | null; stage: string } | null;
      items: { product_title: string; metadata: Record<string, unknown> | null }[];
    },
  ];
  return {
    row: order.order_progress ?? null,
    told: Object.fromEntries(
      order.items.map(({ product_title, metadata }) => [
        product_title,
        [metadata?.made_to_order, metadata?.lead_time_weeks],
      ]),
    ),
  };
}

/** Moves the order from the stage the person saw to another (feature 005). */
export function moveOrder<T = PanelAnswer>(
  api: HttpClient,
  as: { headers?: Record<string, string> },
  orderId: string,
  [from, to]: readonly [string, string],
  body: Record<string, unknown> = {},
): Promise<HttpResponse<T>> {
  return api.post<T>(`/admin/orders/${orderId}/stage`, { from, to, ...body }, as);
}

/** Reads again until it is so, for 20 s at most: what the worker does a moment later. */
export async function until<T>(read: () => Promise<T>, done: (now: T) => boolean): Promise<T> {
  for (const end = Date.now() + 20_000; ;) {
    const now = await read();
    if (done(now) || Date.now() > end) return now;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

/**
 * The panel, once each email its timeline tells of went: the worker sends them a moment later, and a
 * panel read before that differs from one read after.
 */
export const toldPanel = (api: HttpClient, shop: Shop, orderId: string): Promise<PanelAnswer> =>
  until(
    () => orderPanel(api, shop, orderId),
    ({ progress }) => progress.timeline.every(({ told }) => told),
  );

/**
 * Sets, changes or, with `day: null`, removes an order's delivery day (feature 005, FR-008), as someone
 * who has just opened the panel, unless `body` says what they saw.
 */
export async function planDelivery(
  api: HttpClient,
  as: { headers?: Record<string, string> },
  orderId: string,
  body: object,
): Promise<HttpResponse<PanelAnswer>> {
  const seen = await api.get<PanelAnswer>(`/admin/orders/${orderId}/casamia`, as).then(
    ({ data }) => data.delivery,
    // Whoever can't see the panel, or an order that isn't there: the change is refused as well.
    () => null,
  );
  return api.post<PanelAnswer>(`/admin/orders/${orderId}/delivery`, { seen, ...body }, as);
}

/** What is asked to be returned (feature 005, contracts/store-api.md "Orders"). */
export interface ReturnBody {
  items: { lineId: string; quantity: number; reason: "changed_mind" | "faulty" | "wrong_piece" }[];
  backBy: "collected" | "showroom";
  explanation?: string;
}

/** What would come back for it, as the order's page asks. */
export const quoteReturn = async (
  api: HttpClient,
  shop: Shop,
  { orderId, pageKey }: PlacedAnswer,
  body: ReturnBody,
): Promise<Offer> =>
  (
    await api.post<Offer>(
      `/store/order-pages/${orderId}/${pageKey}/returns/quote`,
      body,
      shop.store(),
    )
  ).data;

/** "Ask to return" on the order's page, at what it quotes unless `expectedRefund` says otherwise. */
export async function askReturn(
  api: HttpClient,
  shop: Shop,
  order: PlacedAnswer,
  body: ReturnBody & { expectedRefund?: number },
): Promise<HttpResponse<OrderViewAnswer>> {
  const { expectedRefund, ...asked } = body;
  const expected = expectedRefund ?? (await quoteReturn(api, shop, order, asked)).offered;
  return api.post<OrderViewAnswer>(
    `/store/order-pages/${order.orderId}/${order.pageKey}/returns`,
    { ...asked, expectedRefund: expected },
    shop.store(),
  );
}

/** One of the team's buttons on a return (contracts/admin-api.md "Returns"). */
export const changeReturn = (
  api: HttpClient,
  as: { headers?: Record<string, string> },
  returnId: string,
  action: "accept" | "decline" | "receive" | "settle",
  body: object = {},
): Promise<HttpResponse<PanelAnswer>> =>
  api.post<PanelAnswer>(`/admin/return-requests/${returnId}/${action}`, body, as);

/** The workshop starts making it: from now on some of the money paid may be kept (FR-007). */
export const startProduction = async (api: HttpClient, shop: Shop, orderId: string) =>
  (await moveOrder(api, shop.admin, orderId, ["placed", "in_production"])).data;

/** "Mark delivered" on the panel, collecting the cash still to pay, if any. */
export async function deliver(
  api: HttpClient,
  shop: Shop,
  orderId: string,
): Promise<HttpResponse<PanelAnswer>> {
  const { stillToPay } = (await orderPanel(api, shop, orderId)).money;
  return api.post<PanelAnswer>(
    `/admin/orders/${orderId}/mark-delivered`,
    stillToPay === 0 ? {} : { collected: stillToPay },
    shop.admin,
  );
}

/** A tracked choice's stock records: what the Workshop holds and what orders keep of it. */
export async function stockOf(
  container: MedusaContainer,
  variantId: string,
): Promise<{ stocked_quantity: number; reserved_quantity: number }[]> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product_variant",
    fields: [
      "inventory_items.inventory.location_levels.stocked_quantity",
      "inventory_items.inventory.location_levels.reserved_quantity",
    ],
    filters: { id: variantId },
  });
  const [variant] = JSON.parse(JSON.stringify(data)) as {
    inventory_items: {
      inventory: { location_levels: { stocked_quantity: number; reserved_quantity: number }[] };
    }[];
  }[];
  return single(defined(variant, "variant").inventory_items).inventory.location_levels;
}

/** The customer's "Ask to cancel" on the order's page (contracts/store-api.md). */
export function askToCancel(
  api: HttpClient,
  shop: Shop,
  { orderId, pageKey }: PlacedAnswer,
  body: Record<string, unknown> = {},
) {
  return api.post<OrderViewAnswer>(
    `/store/order-pages/${orderId}/${pageKey}/cancel-request`,
    body,
    shop.store(),
  );
}

/** The request waiting on the order, as the "Casamia order" panel shows it, or null. */
export async function waitingRequest(
  api: HttpClient,
  shop: Shop,
  orderId: string,
): Promise<{ id: string; reason: string | null; at: string } | null> {
  const { data } = await api.get<{
    cancelRequest: { id: string; reason: string | null; at: string } | null;
  }>(`/admin/orders/${orderId}/casamia`, shop.admin);
  return data.cancelRequest;
}

/** A coupon code made on the "Codes and offers" page (feature 003, D19); 10% off unless changed. */
export async function addCode(
  api: HttpClient,
  shop: Shop,
  code: string,
  changes: Record<string, unknown> = {},
): Promise<string> {
  const { data } = await api.post<{ code: { id: string } }>(
    "/admin/coupon-codes",
    { code, kind: "percent", value: 10, endsOn: null, minOrder: null, limit: null, ...changes },
    shop.admin,
  );
  return data.code.id;
}

/** A free-delivery offer made on the "Codes and offers" page (feature 003, D26). */
export async function addOffer(
  api: HttpClient,
  shop: Shop,
  body: Record<string, unknown>,
): Promise<string> {
  const { data } = await api.post<{ offer: { id: string } }>(
    "/admin/delivery-offers",
    body,
    shop.admin,
  );
  return data.offer.id;
}

/** A made-up shopper's address, so the limits per address count only what a test means them to. */
export const someAddress = () =>
  `198.51.${String(Math.floor(Math.random() * 250))}.${String(Math.floor(Math.random() * 250) + 1)}`;

/**
 * The shopper's code applied to the bag (contracts/store-api.md "coupon"), from its own made-up
 * address unless `address` says otherwise.
 */
export function applyCode(
  api: HttpClient,
  shop: Shop,
  cartId: string,
  code: string,
  address = someAddress(),
) {
  const config = shop.store();
  return api.post<BagViewAnswer>(
    `/store/carts/${cartId}/coupon`,
    { code },
    { headers: { ...config.headers, "x-forwarded-for": address } },
  );
}

/** Mona's order to Alexandria of this piece with `code` applied (or none), at the bag's total. */
export async function placeWithCode(
  api: HttpClient,
  shop: Shop,
  variantId: string,
  code: string | null,
): Promise<PlacedAnswer> {
  const { cartId, bag } = await readyBag(api, shop, variantId);
  const total = code === null ? bag.total : (await applyCode(api, shop, cartId, code)).data.total;
  return (await placeBag(api, shop, cartId, total)).data;
}

/** A published piece at this price, in these categories, ready to ship from stock. */
export async function addPriced(
  api: HttpClient,
  shop: Shop,
  title: string,
  price: number,
  changes: Record<string, unknown> = {},
): Promise<StockedProductAnswer> {
  return addStocked(
    api,
    shop,
    title,
    { stock: 50, backorder: true },
    {
      variants: [
        {
          title: "220 cm",
          options: { Size: "220 cm" },
          manage_inventory: true,
          prices: [{ currency_code: "egp", amount: price }],
        },
      ],
      ...changes,
    },
  );
}

/**
 * A published piece at this price made after it is ordered: none in stock, and a lead time of so many
 * weeks (feature 005: only an order with one can go into production).
 */
export async function addMade(
  api: HttpClient,
  shop: Shop,
  title: string,
  price: number,
  weeks: number | null = 6,
): Promise<StockedProductAnswer> {
  const piece = await addPriced(api, shop, title, price);
  await setStock(api, shop, piece.productId, piece.variantId, 0);
  if (weeks !== null) await setLeadTime(api, shop, piece.productId, weeks);
  return piece;
}

/** The lead time on the product's page (feature 002). */
export const setLeadTime = (api: HttpClient, shop: Shop, productId: string, weeks: number) =>
  api.post(`/admin/products/${productId}/detail`, { lead_time_weeks: weeks }, shop.admin);

/** The bag's discounts as Medusa keeps them: each line's coupon share and the delivery's. */
export async function adjustmentsOf(container: MedusaContainer, cartId: string) {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "cart",
    fields: [
      "items.variant_id",
      "items.adjustments.code",
      "items.adjustments.amount",
      "shipping_methods.adjustments.code",
      "shipping_methods.adjustments.amount",
    ],
    filters: { id: cartId },
  });
  const [cart] = JSON.parse(JSON.stringify(data)) as {
    items: { variant_id: string; adjustments: { code: string; amount: number | string }[] }[];
    shipping_methods: { adjustments: { code: string; amount: number | string }[] }[];
  }[];
  const found = defined(cart, "cart");
  return {
    items: Object.fromEntries(
      found.items.map((item) => [
        item.variant_id,
        item.adjustments.map((a) => ({ code: a.code, amount: Number(a.amount) })),
      ]),
    ),
    delivery: found.shipping_methods.flatMap((m) =>
      m.adjustments.map((a) => ({ code: a.code, amount: Number(a.amount) })),
    ),
  };
}

/** The bag's totals as Medusa works them out, which become the order's and its payment's. */
export async function medusaTotals(api: HttpClient, shop: Shop, cartId: string) {
  const { data } = await api.get<{
    cart: { total: number; item_total: number; shipping_total: number; discount_total: number };
  }>(`/store/carts/${cartId}?fields=total,item_total,shipping_total,discount_total`, shop.store());
  const { total, item_total, shipping_total, discount_total } = data.cart;
  return { total, item_total, shipping_total, discount_total };
}

// Feature 004: what the shop keeps while a bag is being paid (data-model.md D33).

export interface Hold {
  session_id: string;
  amount: number;
  until: string;
  locale: string;
}

/** The bag's hold (D33 `Cart.metadata.payment_hold`), or null. */
export async function holdOf(container: MedusaContainer, cartId: string): Promise<Hold | null> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "cart",
    fields: ["metadata"],
    filters: { id: cartId },
  });
  const [cart] = data as { metadata: Record<string, unknown> | null }[];
  return (cart?.metadata?.payment_hold as Hold | undefined) ?? null;
}

/** The bag's Paymob attempts, as their sessions keep them. */
export async function bagAttempts(container: MedusaContainer, cartId: string) {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "cart",
    fields: ["payment_collection.id", "payment_collection.payment_sessions.*"],
    filters: { id: cartId },
  });
  const [cart] = data as unknown as [
    {
      payment_collection: {
        id: string;
        payment_sessions: {
          id: string;
          provider_id: string;
          status: string;
          amount: number;
          data: Record<string, unknown>;
        }[];
      };
    },
  ];
  return {
    collectionId: cart.payment_collection.id,
    sessions: cart.payment_collection.payment_sessions.filter(
      (s) => s.provider_id === "pp_paymob_paymob",
    ),
  };
}

/** Moves the end of a held bag's payment: the hold's, and its attempt's at Paymob, always the same. */
export async function moveHoldEnd(
  container: MedusaContainer,
  cartId: string,
  move: (until: Date) => Date,
): Promise<void> {
  const hold = (await holdOf(container, cartId)) as Hold;
  const until = move(new Date(hold.until)).toISOString();
  await container
    .resolve(Modules.CART)
    .updateCarts(cartId, { metadata: { payment_hold: { ...hold, until } } });
  const session = (await bagAttempts(container, cartId)).sessions.find(
    (s) => s.id === hold.session_id,
  ) as { id: string; amount: number; data: Record<string, unknown> };
  await container.resolve(Modules.PAYMENT).updatePaymentSession({
    id: session.id,
    amount: session.amount,
    currency_code: "egp",
    data: { ...session.data, expires_at: until },
  });
}

/**
 * For a test that counts up to a limit: the limits count by the clock's own hours, or ten minutes
 * (src/lib/limits.ts), so a count begun just before one ends would start again half way. With less
 * than a minute left, waits for the next (ten minutes also begin with every hour).
 */
export async function insideOneWindow(): Promise<void> {
  const left = 600_000 - (Date.now() % 600_000);
  if (left < 60_000) await new Promise((resolve) => setTimeout(resolve, left + 100));
}

/** The Owner changes an order with Medusa's own "Edit order": `change` gets the edit's address. */
export async function editOrder(
  api: HttpClient,
  shop: Shop,
  orderId: string,
  change: (edit: string) => Promise<unknown>,
): Promise<void> {
  const edit = `/admin/order-edits/${orderId}`;
  await api.post("/admin/order-edits", { order_id: orderId }, shop.admin);
  await change(edit);
  await api.post(`${edit}/request`, {}, shop.admin);
  await api.post(`${edit}/confirm`, {}, shop.admin);
}

/** The ids of an order's lines, by the choice each is of. */
export async function lineIds(
  api: HttpClient,
  shop: Shop,
  orderId: string,
): Promise<Map<string, string>> {
  const { data } = await api.get<{ order: { items: { id: string; variant_id: string }[] } }>(
    `/admin/orders/${orderId}?fields=items.id,items.variant_id`,
    shop.admin,
  );
  return new Map(data.order.items.map(({ id, variant_id }) => [variant_id, id]));
}

/** While `act` runs, the database refuses to write the rows of `table` that `rows` says (SQL). */
export async function whileRefused(
  container: MedusaContainer,
  { table, on, rows = "true" }: { table: string; on: "INSERT" | "UPDATE"; rows?: string },
  act: () => Promise<void>,
): Promise<void> {
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  await pg.raw(
    "CREATE FUNCTION refuse_write() RETURNS trigger AS $$ BEGIN " +
      "RAISE EXCEPTION 'The database refused it'; END $$ LANGUAGE plpgsql",
  );
  await pg.raw(
    `CREATE TRIGGER refuse_write BEFORE ${on} ON "${table}" FOR EACH ROW WHEN (${rows}) EXECUTE FUNCTION refuse_write()`,
  );
  try {
    await act();
  } finally {
    await pg.raw(`DROP TRIGGER refuse_write ON "${table}"; DROP FUNCTION refuse_write()`);
  }
}

/** The reservations set aside for a bag while it is paid (D33 `ReservationItem.metadata`). */
export async function heldReservations(container: MedusaContainer, cartId: string) {
  const all = await container.resolve(Modules.INVENTORY).listReservationItems({}, { take: null });
  return all.filter((r) => r.metadata?.payment_hold === cartId);
}

/** A code's uses as Medusa counts them. */
export async function usesOf(container: MedusaContainer, code: string): Promise<number> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "promotion",
    fields: ["used"],
    filters: { code },
  });
  return Number((data as { used: number }[])[0]?.used);
}
