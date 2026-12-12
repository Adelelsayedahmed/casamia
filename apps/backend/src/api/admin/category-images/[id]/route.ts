import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { CATEGORY_MEDIA_MODULE } from "../../../../modules/category-media";
import type CategoryMediaModuleService from "../../../../modules/category-media/service";

/**
 * Removes a category's photo: the link goes, the photo record goes with it (deleteCascade in
 * src/links/category-image.ts), and the file is deleted from storage.
 */
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const { id } = req.params as { id: string };
  const media = req.scope.resolve<CategoryMediaModuleService>(CATEGORY_MEDIA_MODULE);
  const photo = await media.retrieveCategoryImage(id);
  await req.scope.resolve(ContainerRegistrationKeys.LINK).delete({
    [CATEGORY_MEDIA_MODULE]: { category_image_id: id },
  });
  await req.scope.resolve(Modules.FILE).deleteFiles(photo.file_id);
  res.json({ id, object: "category_image", deleted: true });
}
