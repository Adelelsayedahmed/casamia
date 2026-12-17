import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import CategoryImageLink from "../links/category-image";
import CollectionImageLink from "../links/collection-image";
import { CATEGORY_MEDIA_MODULE } from "../modules/category-media";
import type CategoryMediaModuleService from "../modules/category-media/service";

/** Each event's photo link, and how the link names the deleted record. */
const OWNERS = {
  "product-category.deleted": { link: CategoryImageLink, key: "product_category_id" },
  "product-collection.deleted": { link: CollectionImageLink, key: "product_collection_id" },
} as const;

/**
 * Deletes a deleted category's or collection's photo file from storage (Adel, 12 Dec 2026, option C
 * of the review choices). Medusa soft-deletes the record, its photo link and the photo record
 * (deleteCascade in src/links/category-image.ts and collection-image.ts), so the record still names
 * its file. A backup restored later brings the category back with a broken photo, which the owner
 * uploads again. A photo removed earlier had its file deleted then; deleting a missing file again
 * does nothing.
 */
export default async function deletePhotoFile({
  event,
  container,
}: SubscriberArgs<{ id: string }>): Promise<void> {
  const { link, key } = OWNERS[event.name as keyof typeof OWNERS];
  const { data: links } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: link.entryPoint,
    fields: ["category_image_id"],
    filters: { [key]: event.data.id },
    withDeleted: true,
  });
  const ids = (links as { category_image_id: string }[]).map((found) => found.category_image_id);
  if (ids.length === 0) return;
  const media = container.resolve<CategoryMediaModuleService>(CATEGORY_MEDIA_MODULE);
  const photos = await media.listCategoryImages({ id: ids }, { withDeleted: true });
  await container.resolve(Modules.FILE).deleteFiles(photos.map((photo) => photo.file_id));
}

export const config: SubscriberConfig = { event: Object.keys(OWNERS) };
