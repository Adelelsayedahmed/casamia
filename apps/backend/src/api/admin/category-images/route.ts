import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils";
import { CATEGORY_MEDIA_MODULE } from "../../../modules/category-media";
import type CategoryMediaModuleService from "../../../modules/category-media/service";
import type { SetCategoryImageBody } from "./validators";

interface OwnerWithPhoto {
  category_image?: { id: string; file_id: string } | null;
}

/** Where a photo's owner is read and how the link names it. */
interface Owner {
  entity: "product_category" | "product_collection" | "product_option_value";
  /** The owner's key in the link (src/links: category-image, collection-image, fabric-image). */
  key: "product_category_id" | "product_collection_id" | "product_option_value_id";
  id: string;
  /** For the 404 message. */
  name: string;
}

function ownerOf(body: SetCategoryImageBody): Owner {
  if (body.category_id !== undefined) {
    return {
      entity: "product_category",
      key: "product_category_id",
      id: body.category_id,
      name: "Category",
    };
  }
  if (body.collection_id !== undefined) {
    return {
      entity: "product_collection",
      key: "product_collection_id",
      id: body.collection_id,
      name: "Collection",
    };
  }
  return {
    entity: "product_option_value",
    key: "product_option_value_id",
    // The validator lets a body through only with one of the three ids.
    id: body.option_value_id as string,
    name: "Option value",
  };
}

/**
 * Sets the photo of a category (data-model.md D2), a collection (feature 002 D12) or a fabric (D9).
 * The first photo is created and linked to its owner; a later one replaces it, and the old file is deleted from
 * storage. If the link cannot be made (another save for the same owner linked its photo first),
 * the new record is removed again, so no photo is left without its owner.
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
        [Modules.PRODUCT]: { [owner.key]: owner.id },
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
