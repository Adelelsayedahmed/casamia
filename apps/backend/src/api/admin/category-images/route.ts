import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils";
import { CATEGORY_MEDIA_MODULE } from "../../../modules/category-media";
import type CategoryMediaModuleService from "../../../modules/category-media/service";
import type { SetCategoryImageBody } from "./validators";

interface CategoryWithPhoto {
  category_image?: { id: string; file_id: string } | null;
}

/**
 * Sets a category's photo (data-model.md D2). The first photo is created and linked to the
 * category; a later one replaces it, and the old file is deleted from storage. If the link cannot
 * be made (another save for the same category linked its photo first), the new record is removed
 * again, so no photo is left without its category.
 */
export async function POST(
  req: AuthenticatedMedusaRequest<SetCategoryImageBody>,
  res: MedusaResponse,
): Promise<void> {
  const { category_id, ...photo } = req.validatedBody;
  const { data } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product_category",
    fields: ["id", "category_image.id", "category_image.file_id"],
    filters: { id: category_id },
  });
  // Read as unknown first: Medusa's generated types (.medusa/types) do not know the link.
  const records: unknown[] = data;
  const [category] = records as (CategoryWithPhoto | undefined)[];
  if (category === undefined) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Category with id: ${category_id} was not found`,
    );
  }

  const media = req.scope.resolve<CategoryMediaModuleService>(CATEGORY_MEDIA_MODULE);
  const current = category.category_image;
  if (!current) {
    const created = await media.createCategoryImages(photo);
    try {
      await req.scope.resolve(ContainerRegistrationKeys.LINK).create({
        [Modules.PRODUCT]: { product_category_id: category_id },
        [CATEGORY_MEDIA_MODULE]: { category_image_id: created.id },
      });
    } catch (error) {
      await media.deleteCategoryImages(created.id);
      throw error;
    }
    res.json({ category_image: created });
    return;
  }

  const updated = await media.updateCategoryImages({ id: current.id, ...photo });
  if (current.file_id !== photo.file_id) {
    await req.scope.resolve(Modules.FILE).deleteFiles(current.file_id);
  }
  res.json({ category_image: updated });
}
