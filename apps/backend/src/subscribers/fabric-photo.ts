import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import FabricImageLink from "../links/fabric-image";
import { CATEGORY_MEDIA_MODULE } from "../modules/category-media";
import type CategoryMediaModuleService from "../modules/category-media/service";

/**
 * Removes a deleted fabric's photo (data-model.md D9: "removed with the value"): its link, its
 * record (deleteCascade in src/links/fabric-image.ts) and its file in storage, as a deleted
 * category's photo is (Adel, 12 Dec 2026). Medusa's delete of an option value leaves its links,
 * so this does it. The file goes first: were it last and to fail, the link it is found by would be gone
 * when the event comes again. Deleting a file that is not there does nothing.
 */
export default async function removeFabricPhoto({
  event,
  container,
}: SubscriberArgs<{ id: string }>): Promise<void> {
  const { data: links } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: FabricImageLink.entryPoint,
    fields: ["category_image_id"],
    filters: { product_option_value_id: event.data.id },
  });
  const ids = (links as { category_image_id: string }[]).map((link) => link.category_image_id);
  if (ids.length === 0) return;
  const media = container.resolve<CategoryMediaModuleService>(CATEGORY_MEDIA_MODULE);
  const photos = await media.listCategoryImages({ id: ids });
  await container.resolve(Modules.FILE).deleteFiles(photos.map((photo) => photo.file_id));
  await container.resolve(ContainerRegistrationKeys.LINK).delete({
    [Modules.PRODUCT]: { product_option_value_id: event.data.id },
  });
}

export const config: SubscriberConfig = { event: "product-option-value.deleted" };
