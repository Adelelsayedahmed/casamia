import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils";
import { CATEGORY_MEDIA_MODULE } from "../../../modules/category-media";
import type CategoryMediaModuleService from "../../../modules/category-media/service";
import { LOOK_MODULE } from "../../../modules/look";
import { PHOTO_OWNERS, type PhotoOwnerField, type SetCategoryImageBody } from "./validators";

interface OwnerWithPhoto {
  category_image?: { id: string; file_id: string } | null;
}

/** Where each kind of owner is read, how its link names it (src/links/*-image.ts), and its name. */
const OWNERS = {
  category_id: {
    entity: "product_category",
    module: Modules.PRODUCT,
    key: "product_category_id",
    name: "Category",
  },
  collection_id: {
    entity: "product_collection",
    module: Modules.PRODUCT,
    key: "product_collection_id",
    name: "Collection",
  },
  look_id: { entity: "look", module: LOOK_MODULE, key: "look_id", name: "Look" },
  option_value_id: {
    entity: "product_option_value",
    module: Modules.PRODUCT,
    key: "product_option_value_id",
    name: "Option value",
  },
} as const;

/** The photo's owner: the validator lets a body through only with exactly one. */
function ownerOf(body: SetCategoryImageBody) {
  const [field] = PHOTO_OWNERS.filter((owner) => body[owner] !== undefined) as [PhotoOwnerField];
  return { ...OWNERS[field], id: body[field] as string };
}

/**
 * Sets the photo of a category (data-model.md D2), a collection (feature 002 D12), a look (D14) or a
 * fabric (D9). The first photo is created and linked to its owner; a later one replaces it, and the
 * old file is deleted from storage. If the link cannot be made (another save for the same owner
 * linked its photo first), the new record is removed again, so no photo is left without its owner.
 */
export async function POST(
  req: AuthenticatedMedusaRequest<SetCategoryImageBody>,
  res: MedusaResponse,
): Promise<void> {
  const { url, file_id, alt_en, alt_ar } = req.validatedBody;
  const photo = { url, file_id, alt_en, alt_ar };
  const owner = ownerOf(req.validatedBody);
  const { data } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: owner.entity,
    fields: ["id", "category_image.id", "category_image.file_id"],
    filters: { id: owner.id },
  });
  // Read as unknown first: Medusa's generated types (.medusa/types) do not know the links.
  const records: unknown[] = data;
  const [found] = records as (OwnerWithPhoto | undefined)[];
  if (found === undefined) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `${owner.name} with id: ${owner.id} was not found`,
    );
  }

  const media = req.scope.resolve<CategoryMediaModuleService>(CATEGORY_MEDIA_MODULE);
  const current = found.category_image;
  if (!current) {
    const created = await media.createCategoryImages(photo);
    try {
      await req.scope.resolve(ContainerRegistrationKeys.LINK).create({
        [owner.module]: { [owner.key]: owner.id },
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
