import type { CreateOrderDTO, MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { createOrderWorkflow } from "@medusajs/medusa/core-flows";
import { runSeed } from "../src/scripts/seed";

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
