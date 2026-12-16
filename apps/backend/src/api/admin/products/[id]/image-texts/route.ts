import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import type { ProductImageDTO } from "@medusajs/framework/types";
import { MedusaError, Modules } from "@medusajs/framework/utils";
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows";
import type { SetImageTextsBody } from "./validators";

/** The image's metadata with the descriptions set, or without them where they are empty. */
function withTexts(
  metadata: Record<string, unknown> | null | undefined,
  text: { alt_en: string; alt_ar: string },
): Record<string, unknown> {
  const rest = Object.fromEntries(
    Object.entries(metadata ?? {}).filter(([key]) => key !== "alt_en" && key !== "alt_ar"),
  );
  return {
    ...rest,
    ...(text.alt_en === "" ? {} : { alt_en: text.alt_en }),
    ...(text.alt_ar === "" ? {} : { alt_ar: text.alt_ar }),
  };
}

/**
 * Writes the photos' descriptions (data-model.md D8). Every listed photo must be one of the
 * product's; nothing is saved otherwise. Medusa saves a product's photos as one list, so every
 * photo is sent again, in its order, with only the listed ones changed.
 */
export async function POST(
  req: AuthenticatedMedusaRequest<SetImageTextsBody>,
  res: MedusaResponse,
): Promise<void> {
  const { id } = req.params as { id: string };
  const product = await req.scope
    .resolve(Modules.PRODUCT)
    .retrieveProduct(id, { relations: ["images"] });
  const images: ProductImageDTO[] = [...product.images].sort((a, b) => a.rank - b.rank);
  const texts = new Map(req.validatedBody.map((text) => [text.image_id, text]));
  const strangers = [...texts.keys()].filter((imageId) => !images.some((i) => i.id === imageId));
  if (strangers.length > 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Not a photo of this product: ${strangers.join(", ")}`,
    );
  }

  await updateProductsWorkflow(req.scope).run({
    input: {
      selector: { id },
      update: {
        images: images.map((image) => {
          const text = texts.get(image.id);
          return {
            id: image.id,
            url: image.url,
            metadata: text === undefined ? image.metadata : withTexts(image.metadata, text),
          };
        }),
      },
    },
  });
  const updated = await req.scope
    .resolve(Modules.PRODUCT)
    .retrieveProduct(id, { relations: ["images"] });
  res.json({ images: updated.images });
}
