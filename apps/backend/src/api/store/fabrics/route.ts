import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { fabricOptionId } from "../../../lib/fabric-library";

/** A fabric as the storefront reads it (contracts/store-api.md "Fabrics"). */
export interface Fabric {
  optionValueId: string;
  name: string;
  photoUrl: string | null;
  photoAlt: string;
}

interface Value {
  id: string;
  value: string;
  rank: number | null;
  category_image?: { url: string; alt_en: string; alt_ar: string } | null;
}

/**
 * The fabric library (data-model.md D9): the values of the shared option the store remembers, in
 * the owner's order, each with its name in the request's language (falling back to English) and
 * its photo. A photo without a description in that language is described by the fabric's name.
 * Before the seed there is no fabric library, and no fabrics.
 */
export async function GET(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  const id = await fabricOptionId(req.scope);
  if (id === undefined) {
    res.json({ fabrics: [] });
    return;
  }
  const { data } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph(
    {
      entity: "product_option",
      fields: [
        "values.id",
        "values.value",
        "values.rank",
        "values.category_image.url",
        "values.category_image.alt_en",
        "values.category_image.alt_ar",
      ],
      filters: { id },
    },
    { locale: req.locale },
  );
  // Read as unknown first: Medusa's generated types (.medusa/types) do not know the link.
  const records: unknown[] = data;
  const values = (records as { values: Value[] }[]).flatMap((option) => option.values);
  const arabic = req.locale?.startsWith("ar") ?? false;
  const fabrics: Fabric[] = values
    .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || a.value.localeCompare(b.value))
    .map((value) => {
      const photo = value.category_image ?? null;
      const alt = arabic ? photo?.alt_ar : photo?.alt_en;
      return {
        optionValueId: value.id,
        name: value.value,
        photoUrl: photo?.url ?? null,
        photoAlt: alt === undefined || alt === "" ? value.value : alt,
      };
    });
  res.json({ fabrics });
}
