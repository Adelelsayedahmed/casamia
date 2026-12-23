// Coupon codes and free-delivery offers as the shop keeps them (feature 003, data-model.md D19,
// D26, D26a): Medusa promotions written by the "Codes and offers" page. A promotion of another
// shape (made in Medusa's own Promotions screens) is neither: no shopper can apply it. One turned
// off there has ended: Medusa applies only promotions that are on.
import { z } from "@medusajs/framework/zod";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import type { CodeFacts } from "./coupons";
import { codeStatus } from "./coupons";
import { type DeliveryOffer, offerStatus } from "./delivery-offers";
import { egyptDay, lastEgyptDay } from "./egypt-days";

/** An offer without the owner's code gets one of these, which no shopper types (D26). */
export const INTERNAL_CODE = "OFFER-";

export const PROMOTION_FIELDS = [
  "id",
  "code",
  "status",
  "is_automatic",
  "limit",
  "used",
  "created_at",
  "metadata",
  "application_method.type",
  "application_method.target_type",
  "application_method.allocation",
  "application_method.value",
  "campaign.id",
  "campaign.starts_at",
  "campaign.ends_at",
];

export interface PromotionRecord {
  id: string;
  code: string;
  /** "active", or "draft" or "inactive" when turned off in Medusa's own Promotions page. */
  status: string;
  is_automatic: boolean;
  limit: number | null;
  used: number;
  created_at: string | Date;
  metadata: Record<string, unknown> | null;
  application_method: {
    type: string;
    target_type: string;
    allocation: string;
    value: number | string;
  } | null;
  campaign: { id: string; starts_at: string | Date | null; ends_at: string | Date | null } | null;
}

/** A coupon code: its facts, its promotion and campaign. */
export interface CouponCode extends CodeFacts {
  id: string;
  campaignId: string;
}

/** A free-delivery offer: its conditions, its name and the promotion's code it is applied by. */
export interface Offer extends DeliveryOffer {
  name: string;
  promotionCode: string;
  used: number;
  campaignId: string;
}

const pounds = z.number().int().min(0);
const offerSchema = z.object({
  name: z.string(),
  min_order: pounds.nullable(),
  province_codes: z.array(z.string()),
  category_ids: z.array(z.string()),
  collection_ids: z.array(z.string()),
});
const minOrderSchema = z.object({ min_order: pounds.nullable().optional() });

const dateOf = (value: string | Date | null) => (value === null ? null : new Date(value));

/** The promotion as a coupon code, or null when it is not one the page made. */
export function couponOf(record: PromotionRecord): CouponCode | null {
  const method = record.application_method;
  const metadata = record.metadata ?? {};
  const minimum = minOrderSchema.safeParse(metadata);
  if (
    method === null ||
    record.campaign === null ||
    record.is_automatic ||
    method.target_type !== "items" ||
    method.allocation !== "across" ||
    "offer" in metadata ||
    !minimum.success
  ) {
    return null;
  }
  const value = Number(method.value);
  const kind = method.type === "percentage" ? "percent" : method.type === "fixed" ? "amount" : null;
  const valid = Number.isInteger(value) && value >= 1 && (kind !== "percent" || value <= 100);
  if (kind === null || !valid) return null;
  return {
    id: record.id,
    campaignId: record.campaign.id,
    code: record.code,
    kind,
    value,
    endsAt: dateOf(record.campaign.ends_at),
    limit: record.limit,
    used: record.used,
    minOrder: minimum.data.min_order ?? null,
    offer: false,
    paused: record.status !== "active",
  };
}

/** The promotion as a free-delivery offer, or null when it is not one the page made. */
export function offerOf(record: PromotionRecord): Offer | null {
  const method = record.application_method;
  const conditions = offerSchema.safeParse(record.metadata?.offer);
  if (
    method === null ||
    record.campaign === null ||
    record.is_automatic ||
    method.target_type !== "shipping_methods" ||
    method.type !== "percentage" ||
    Number(method.value) !== 100 ||
    !conditions.success
  ) {
    return null;
  }
  const offer = conditions.data;
  return {
    id: record.id,
    campaignId: record.campaign.id,
    name: offer.name,
    promotionCode: record.code,
    code: record.code.startsWith(INTERNAL_CODE) ? null : record.code,
    used: record.used,
    startsAt: dateOf(record.campaign.starts_at),
    endsAt: dateOf(record.campaign.ends_at),
    minOrder: offer.min_order,
    governorates: offer.province_codes,
    categoryIds: offer.category_ids,
    collectionIds: offer.collection_ids,
    paused: record.status !== "active",
  };
}

/** An offer's own code as a code the shopper types (its conditions are the offer's). */
export const offerCodeFacts = (offer: Offer): CodeFacts => ({
  code: offer.promotionCode,
  kind: "percent",
  value: 100,
  endsAt: offer.endsAt,
  limit: null,
  used: offer.used,
  minOrder: null,
  offer: true,
  paused: offer.paused,
});

/** The shop's promotions, newest first, optionally only some, or deleted ones too. */
export async function readPromotions(
  container: MedusaContainer,
  filters: {
    code?: string[];
    id?: string | string[];
    application_method?: { target_type: "shipping_methods" };
  } = {},
  withDeleted = false,
): Promise<PromotionRecord[]> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "promotion",
    fields: PROMOTION_FIELDS,
    filters,
    withDeleted,
  });
  const records = data as PromotionRecord[];
  return records.sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

/**
 * These promotions with their uses: the placed orders that used them, cancelled ones too (FR-032).
 * Medusa counts a promotion's uses only while it has a limit, so the orders linked to it count too;
 * Medusa's own count can be ahead of them while an order is being placed.
 */
export async function withUses(
  container: MedusaContainer,
  records: PromotionRecord[],
): Promise<PromotionRecord[]> {
  if (records.length === 0) return records;
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order_promotion",
    fields: ["promotion_id"],
    filters: { promotion_id: records.map((record) => record.id) },
  });
  const orders = new Map<string, number>();
  for (const { promotion_id: id } of data as { promotion_id: string }[]) {
    orders.set(id, (orders.get(id) ?? 0) + 1);
  }
  return records.map((record) => ({
    ...record,
    used: Math.max(record.used, orders.get(record.id) ?? 0),
  }));
}

/**
 * The coupon codes and the free-delivery offers, newest first, with their uses. Given `codes`, only
 * the coupons among them are read, and every offer (the bag check needs no others).
 */
export async function readCodesAndOffers(container: MedusaContainer, codes?: string[]) {
  const found =
    codes === undefined
      ? await readPromotions(container)
      : [
          ...(codes.length === 0 ? [] : await readPromotions(container, { code: codes })),
          ...(await readPromotions(container, {
            application_method: { target_type: "shipping_methods" },
          })),
        ];
  const records = await withUses(
    container,
    found.filter((record, i) => found.findIndex((other) => other.id === record.id) === i),
  );
  return {
    coupons: records.map(couponOf).filter((code) => code !== null),
    offers: records.map(offerOf).filter((offer) => offer !== null),
  };
}

/** A coupon code as the back office lists it (contracts/admin-api.md). */
export const codeRow = (code: CouponCode, now: Date) => ({
  id: code.id,
  code: code.code,
  kind: code.kind,
  value: code.value,
  endsOn: code.endsAt === null ? null : lastEgyptDay(code.endsAt),
  minOrder: code.minOrder,
  limit: code.limit,
  used: code.used,
  status: codeStatus(code, now),
});

export type CodeRow = ReturnType<typeof codeRow>;

/** The categories and collections of these ids that the shop still has. */
export async function existingGroups(
  container: MedusaContainer,
  categoryIds: string[],
  collectionIds: string[],
) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const read = async (entity: string, ids: string[]) =>
    ids.length === 0
      ? new Set<string>()
      : new Set(
          (
            (await query.graph({ entity, fields: ["id"], filters: { id: ids } })).data as {
              id: string;
            }[]
          ).map((record) => record.id),
        );
  return {
    categories: await read("product_category", categoryIds),
    collections: await read("product_collection", collectionIds),
  };
}

/**
 * An offer as the back office lists it (contracts/admin-api.md). A category or collection the shop
 * no longer has is dropped from the list (data-model.md "Validation rules"); `groupsDeleted` says
 * when that leaves none of the offer's, so it fits no order.
 */
export const offerRow = (
  offer: Offer,
  now: Date,
  existing: { categories: ReadonlySet<string>; collections: ReadonlySet<string> },
) => {
  const categoryIds = offer.categoryIds.filter((id) => existing.categories.has(id));
  const collectionIds = offer.collectionIds.filter((id) => existing.collections.has(id));
  const hadGroups = offer.categoryIds.length + offer.collectionIds.length > 0;
  return {
    id: offer.id,
    name: offer.name,
    code: offer.code,
    minOrder: offer.minOrder,
    governorates: [...offer.governorates],
    startsOn: offer.startsAt === null ? null : egyptDay(offer.startsAt),
    endsOn: offer.endsAt === null ? null : lastEgyptDay(offer.endsAt),
    categoryIds,
    collectionIds,
    groupsDeleted: hadGroups && categoryIds.length + collectionIds.length === 0,
    used: offer.used,
    status: offerStatus(offer, now),
  };
};

export type OfferRow = ReturnType<typeof offerRow>;

/** Refuses a code that another code or offer has (data-model.md D19, D26). */
export async function refuseTakenCode(
  container: MedusaContainer,
  code: string,
  exceptId?: string,
): Promise<void> {
  const taken = await readPromotions(container, { code: [code] });
  if (taken.some((record) => record.id !== exceptId)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `${code} is already used by another code or offer`,
    );
  }
}

/** The next internal code for an offer without the owner's: OFFER- and the next number. */
export async function nextInternalCode(container: MedusaContainer): Promise<string> {
  const numbers = (await readPromotions(container)).map((record) => {
    const match = /^OFFER-(\d+)$/.exec(record.code);
    return match === null ? 0 : Number(match[1]);
  });
  return `${INTERNAL_CODE}${String(Math.max(0, ...numbers) + 1)}`;
}

/** The day a date falls on in Egypt, or null; with its stored instant, to keep it unchanged. */
export const keepOrMove = (
  asked: string | null | undefined,
  stored: Date | null,
  storedDay: string | null,
  toInstant: (day: string) => Date,
): Date | null => {
  if (asked === undefined || asked === storedDay) return stored;
  return asked === null ? null : toInstant(asked);
};
