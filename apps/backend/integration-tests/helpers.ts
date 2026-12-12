import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";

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
