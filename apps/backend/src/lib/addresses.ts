// The shop's and the backend's public addresses, from the CORS settings every environment sets
// (STORE_CORS: the storefront; ADMIN_CORS: the backend, which serves the admin).
import type { ConfigModule, MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";

/** The first origin of a CORS setting, without a trailing slash. */
export const originOf = (cors: string): string =>
  (cors.split(",")[0] as string).trim().replace(/\/$/, "");

/** The storefront's and the backend's addresses as shoppers and Paymob reach them. */
export function addressesOf(container: MedusaContainer): { shop: string; backend: string } {
  const http = container.resolve<ConfigModule>(ContainerRegistrationKeys.CONFIG_MODULE)
    .projectConfig.http as { storeCors: string; adminCors: string };
  return { shop: originOf(http.storeCors), backend: originOf(http.adminCors) };
}

/**
 * The storefront's address as the backend reaches it (contracts/environment.md): inside the
 * server's own network in deploy, or the public one.
 */
export const siteInside = (container: MedusaContainer): string =>
  process.env.STOREFRONT_URL?.trim() || addressesOf(container).shop;
