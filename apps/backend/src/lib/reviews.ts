// Reviews (data-model.md D15) across the modules they touch: the review, the product it is about
// and the order it came from. Used by the "Reviews" page's routes, the storefront's routes and the
// test catalogue; customers write reviews from a delivered order in feature 003.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils";
import { REVIEW_MODULE } from "../modules/review";
import type ReviewModuleService from "../modules/review/service";
import type { ReviewChange } from "../modules/review/service";

export type ReviewStatus = "waiting" | "approved" | "rejected";
export const REVIEW_STATUSES = ["waiting", "approved", "rejected"] as const;

interface Written {
  id: string;
  display_name: string;
  body: string;
  locale: "en" | "ar";
  created_at: Date;
}

interface ReviewRecord extends Written {
  status: ReviewStatus;
  on_homepage: boolean;
  approved_at: Date | null;
  product: { id: string; title: string; status: string };
  order: { id: string; display_id: number };
}

const WRITTEN = ["id", "display_name", "body", "locale", "created_at"];
const FIELDS = [
  ...WRITTEN,
  ...["status", "on_homepage", "approved_at"],
  ...["product.id", "product.title", "product.status", "order.id", "order.display_id"],
];

const newestFirst = <T extends { created_at: Date }>(list: T[]) =>
  list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

/**
 * Reviews, newest first. One without its product or order (a save that broke off) is left out.
 */
async function readReviews(
  container: MedusaContainer,
  filters: { id?: string | string[]; status?: ReviewStatus; on_homepage?: boolean } = {},
): Promise<ReviewRecord[]> {
  const { data } = await container
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({ entity: "review", fields: FIELDS, filters });
  // Read as unknown first: Medusa's generated types (.medusa/types) do not know the links.
  const records: unknown[] = data;
  return newestFirst(
    (records as Partial<ReviewRecord>[]).filter(
      (r): r is ReviewRecord => Boolean(r.product) && Boolean(r.order),
    ),
  );
}

/** A review as the "Reviews" page shows it (contracts/admin-api.md "Reviews"). */
const forAdmin = ({ product, order, ...review }: ReviewRecord) => ({
  ...review,
  product: { id: product.id, title: product.title },
  order: { id: order.id, display_id: order.display_id },
});

/** A review as the storefront shows it (contracts/store-api.md "Reviews"). */
const forShop = ({ id, display_name, body, locale, created_at }: Written) => ({
  id,
  display_name,
  body,
  locale,
  created_at,
});

/** The reviews of the "Reviews" page, every one or those of one status. */
export async function adminReviews(
  container: MedusaContainer,
  filters: { id?: string; status?: ReviewStatus } = {},
) {
  return (await readReviews(container, filters)).map(forAdmin);
}

/** Approves or rejects a review, or puts it on or off the homepage (data-model.md "Review"). */
export async function changeReview(container: MedusaContainer, id: string, change: ReviewChange) {
  await container.resolve<ReviewModuleService>(REVIEW_MODULE).changeReview(id, change);
  const [saved] = await adminReviews(container, { id });
  return saved as NonNullable<typeof saved>;
}

/** The approved reviews of a product the shop shows, newest first; a product it does not, 404. */
export async function productReviews(container: MedusaContainer, productId: string) {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product",
    fields: ["id", ...["status", ...WRITTEN].map((field) => `reviews.${field}`)],
    filters: { id: productId, status: "published" },
  });
  // Read as unknown first: Medusa's generated types (.medusa/types) do not know the link.
  const [product] = data as unknown[] as { reviews: (Written & { status: ReviewStatus })[] }[];
  if (product === undefined) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Product with id: ${productId} was not found`,
    );
  }
  return newestFirst(product.reviews.filter((r) => r.status === "approved")).map(forShop);
}

/** The approved reviews picked for the homepage, of products the shop shows, newest first. */
export async function homepageReviews(container: MedusaContainer) {
  return (await readReviews(container, { status: "approved", on_homepage: true }))
    .filter((r) => r.product.status === "published")
    .map(forShop);
}

/** A new review, as the customer writes it from a delivered order (feature 003). */
export interface NewReview {
  product_id: string;
  order_id: string;
  display_name: string;
  body: string;
  locale: "en" | "ar";
}

/**
 * Keeps a review, waiting for the team, linked to its product and order: one per product per
 * order. Feature 003 adds the check that the order was delivered and holds the product.
 */
export async function addReview(container: MedusaContainer, review: NewReview) {
  const { product_id, order_id, ...written } = review;
  const [product] = await container
    .resolve(Modules.PRODUCT)
    .listProducts({ id: product_id }, { select: ["id", "title"] });
  if (product === undefined) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, `Unknown product: ${product_id}`);
  }
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order",
    fields: ["id", "reviews.id"],
    filters: { id: order_id },
  });
  // Read as unknown first: Medusa's generated types (.medusa/types) do not know the link.
  const [order] = data as unknown[] as { reviews: { id: string }[] }[];
  if (order === undefined) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, `Unknown order: ${order_id}`);
  }
  const before =
    order.reviews.length === 0
      ? []
      : await readReviews(container, { id: order.reviews.map((r) => r.id) });
  if (before.some((r) => r.product.id === product_id)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `This order already has a review of ${product.title}`,
    );
  }
  const reviews = container.resolve<ReviewModuleService>(REVIEW_MODULE);
  const { id } = await reviews.createReviews(written);
  try {
    await container.resolve(ContainerRegistrationKeys.LINK).create([
      { [Modules.PRODUCT]: { product_id }, [REVIEW_MODULE]: { review_id: id } },
      { [Modules.ORDER]: { order_id }, [REVIEW_MODULE]: { review_id: id } },
    ]);
  } catch (error) {
    // Never a review without its product and order: it is taken back.
    await reviews.deleteReviews(id);
    throw error;
  }
  const [saved] = await adminReviews(container, { id });
  return saved as NonNullable<typeof saved>;
}
