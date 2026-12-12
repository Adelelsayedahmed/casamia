import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import CategoryImageLink from "../links/category-image";
import { CATEGORY_MEDIA_MODULE } from "../modules/category-media";
import type CategoryMediaModuleService from "../modules/category-media/service";

/**
 * Deletes a deleted category's photo file from storage (Adel, 12 Dec 2026, option C of the review
 * choices). Medusa soft-deletes the category, its photo link and the photo record (deleteCascade
 * in src/links/category-image.ts), so the record still names its file. A backup restored later
 * brings the category back with a broken photo, which the owner uploads again. A photo removed
 * earlier had its file deleted then; deleting a missing file again does nothing.
 */
export default async function deleteCategoryPhotoFile({
  event,
  container,
}: SubscriberArgs<{ id: string }>): Promise<void> {
  const { data: links } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: CategoryImageLink.entryPoint,
    fields: ["category_image_id"],
    filters: { product_category_id: event.data.id },
    withDeleted: true,
  });
  const ids = (links as { category_image_id: string }[]).map((link) => link.category_image_id);
  if (ids.length === 0) return;
  const media = container.resolve<CategoryMediaModuleService>(CATEGORY_MEDIA_MODULE);
  const photos = await media.listCategoryImages({ id: ids }, { withDeleted: true });
  await container.resolve(Modules.FILE).deleteFiles(photos.map((photo) => photo.file_id));
}

export const config: SubscriberConfig = { event: "product-category.deleted" };
