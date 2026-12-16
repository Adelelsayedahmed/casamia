import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import type { HttpTypes } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils";

// The publish check (FR-005). Medusa's own check of the request runs first, on the same routes,
// so these read its checked body (`validatedBody`). A product in the shop is checked on every
// change too, so it cannot lose its last photo or a price while it stays published (code review
// of 16 Dec 2026).

/** Whether a list of prices has an EGP one. */
const hasEgp = (prices: readonly { currency_code?: string }[]): boolean =>
  prices.some((p) => p.currency_code?.toLowerCase() === "egp");

/** What a product still needs before it can be shown in the shop, in the owner's words. */
export function missingToPublish(product: {
  title: string;
  photos: number;
  variants: { title: string; hasPrice: boolean }[];
}): string[] {
  const missing: string[] = [];
  if (product.photos === 0) missing.push("a photo");
  if (product.title.trim() === "") missing.push("an English name");
  if (product.variants.length === 0) missing.push("a choice with a price");
  const unpriced = product.variants.filter((v) => !v.hasPrice).map((v) => `"${v.title}"`);
  if (unpriced.length > 0) missing.push(`a price for ${unpriced.join(", ")}`);
  return missing;
}

function refusal(missing: string[], inShop = false): MedusaError | undefined {
  if (missing.length === 0) return undefined;
  return new MedusaError(
    MedusaError.Types.INVALID_DATA,
    inShop
      ? `Not saved: a product in the shop needs ${missing.join("; ")}.`
      : `Cannot publish yet. Add ${missing.join("; ")}.`,
  );
}

/** A new product created as published: the body is all there is (POST /admin/products). */
export function publishNew(req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) {
  const body = req.validatedBody as HttpTypes.AdminCreateProduct;
  if (body.status !== "published") {
    next();
    return;
  }
  const missing = missingToPublish({
    title: body.title,
    photos: body.images?.length ?? 0,
    variants: (body.variants ?? []).map((v) => ({ title: v.title, hasPrice: hasEgp(v.prices) })),
  });
  next(refusal(missing));
}

/**
 * A product being published, or changed while it is published (POST /admin/products/:id): its
 * stored photos, name and prices, with what the same request changes. A request that makes it a
 * draft, or changes a draft, is not checked.
 */
export async function publishExisting(
  req: MedusaRequest,
  _res: MedusaResponse,
  next: MedusaNextFunction,
) {
  const body = req.validatedBody as HttpTypes.AdminUpdateProduct;
  if (body.status !== undefined && body.status !== "published") {
    next();
    return;
  }
  const { id } = req.params as { id: string };
  const product = await req.scope
    .resolve(Modules.PRODUCT)
    .retrieveProduct(id, { relations: ["images", "variants"] });
  const inShop = body.status === undefined;
  if (inShop && product.status !== "published") {
    next();
    return;
  }
  const priced = await pricedVariants(
    req,
    product.variants.map((v) => v.id),
  );
  // A new choice in the same request has no id yet and is not checked here.
  const changes = new Map((body.variants ?? []).map((v) => [(v as { id?: string }).id, v.prices]));
  const missing = missingToPublish({
    title: body.title ?? product.title,
    photos: (body.images ?? product.images).length,
    variants: product.variants.map((v) => {
      const prices = changes.get(v.id);
      return { title: v.title, hasPrice: prices === undefined ? priced.has(v.id) : hasEgp(prices) };
    }),
  });
  next(refusal(missing, inShop));
}

/** The ids of the variants that have an EGP price. */
async function pricedVariants(req: MedusaRequest, variantIds: string[]): Promise<Set<string>> {
  const { data } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product_variant",
    fields: ["id", "prices.currency_code"],
    filters: { id: variantIds },
  });
  const records: unknown[] = data;
  return new Set(
    (records as { id: string; prices: { currency_code: string }[] }[])
      .filter((v) => hasEgp(v.prices))
      .map((v) => v.id),
  );
}
