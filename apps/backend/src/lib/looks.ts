// Looks (data-model.md D14) across the modules they touch: the look and its pins, the products the
// pins stand on, the room, the photo and the Arabic name. Used by the "Looks" page's routes.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils";
import {
  createTranslationsWorkflow,
  deleteTranslationsWorkflow,
  updateTranslationsWorkflow,
} from "@medusajs/medusa/core-flows";
import type { SetLookBody } from "../api/admin/looks/validators";
import { LOOK_MODULE } from "../modules/look";
import type LookModuleService from "../modules/look/service";
import { ARABIC } from "../workflows/seed/ensure-translations";

interface Product {
  id: string;
  title: string;
  thumbnail: string | null;
  status: string;
}

interface Pin {
  id: string;
  x: number;
  y: number;
  rank: number;
  product: Product;
}

interface LookRecord {
  id: string;
  name: string;
  rank: number;
  hidden: boolean;
  pins: Pin[];
  product_category?: { id: string; name: string } | null;
  category_image?: {
    id: string;
    url: string;
    file_id: string;
    alt_en: string;
    alt_ar: string;
  } | null;
}

const FIELDS = [
  ...["id", "name", "rank", "hidden", "pins.id", "pins.x", "pins.y", "pins.rank"],
  ...["pins.product.id", "pins.product.title", "pins.product.thumbnail", "pins.product.status"],
  ...["product_category.id", "product_category.name"],
  ...["category_image.id", "category_image.url", "category_image.file_id"],
  ...["category_image.alt_en", "category_image.alt_ar"],
];

/**
 * Looks in the owner's order, each with its pins in theirs; names in the language asked for. A pin
 * without its product (a save that broke off) is left out.
 */
export async function readLooks(
  container: MedusaContainer,
  filters: { id?: string; hidden?: boolean } = {},
  locale?: string,
): Promise<LookRecord[]> {
  const { data } = await container
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({ entity: "look", fields: FIELDS, filters }, { locale });
  // Read as unknown first: Medusa's generated types (.medusa/types) do not know the links.
  const records: unknown[] = data;
  type Found = Omit<LookRecord, "pins"> & { pins: (Omit<Pin, "product"> & Partial<Pin>)[] };
  return (records as Found[])
    .map((look) => ({
      ...look,
      pins: look.pins
        .filter((pin): pin is Pin => Boolean(pin.product))
        .sort((a, b) => a.rank - b.rank),
    }))
    .sort((a, b) => a.rank - b.rank);
}

/** One look; a missing one answers 404. */
async function readLook(container: MedusaContainer, id: string): Promise<LookRecord> {
  const [look] = await readLooks(container, { id });
  if (look === undefined) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, `Look with id: ${id} was not found`);
  }
  return look;
}

/** The Arabic names of some looks, by the look's id. */
async function arabicNames(container: MedusaContainer, ids: string[]) {
  const translations = await container
    .resolve(Modules.TRANSLATION)
    .listTranslations({ reference_id: ids, locale_code: ARABIC }, { take: null });
  return new Map(
    translations.map((t) => [t.reference_id, { id: t.id, name: String(t.translations.name) }]),
  );
}

/** The looks as the back office shows them (contracts/admin-api.md "Looks"). */
export async function shownLooks(container: MedusaContainer, filters: { id?: string } = {}) {
  const looks = await readLooks(container, filters);
  const arabic = await arabicNames(
    container,
    looks.map((look) => look.id),
  );
  return looks.map(({ id, name, hidden, pins, product_category, category_image }) => ({
    id,
    name,
    name_ar: arabic.get(id)?.name ?? "",
    hidden,
    category: product_category ? { id: product_category.id, name: product_category.name } : null,
    photo: category_image ?? null,
    pins: pins.map(({ x, y, product }) => ({ x, y, product_id: product.id })),
    /** Each product once, however many pins it has. */
    products: [...new Map(pins.map(({ product }) => [product.id, product])).values()].map(
      ({ id, title, thumbnail, status }) => ({ id, title, thumbnail, status }),
    ),
  }));
}

/** Refuses pins on products, or a room, that do not exist. */
async function checkKnown(container: MedusaContainer, { pins, category_id }: SetLookBody) {
  const products = container.resolve(Modules.PRODUCT);
  const ids = [...new Set(pins.map((pin) => pin.product_id))];
  const found = new Set(
    (await products.listProducts({ id: ids }, { select: ["id"], take: null })).map(({ id }) => id),
  );
  const unknown = ids.filter((id) => !found.has(id));
  if (unknown.length > 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Unknown products: ${unknown.join(", ")}`,
    );
  }
  if (
    category_id !== null &&
    (await products.listProductCategories({ id: category_id })).length === 0
  ) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, `Unknown room: ${category_id}`);
  }
}

/** Keeps the Arabic name as the look's translation; an empty one removes it. */
async function saveArabicName(container: MedusaContainer, id: string, name: string) {
  const current = (await arabicNames(container, [id])).get(id);
  if (name === "") {
    if (current !== undefined) {
      await deleteTranslationsWorkflow(container).run({ input: { ids: [current.id] } });
    }
  } else if (current === undefined) {
    const translation = {
      reference: "look",
      reference_id: id,
      locale_code: ARABIC,
      translations: { name },
    };
    await createTranslationsWorkflow(container).run({ input: { translations: [translation] } });
  } else if (current.name !== name) {
    await updateTranslationsWorkflow(container).run({
      input: { translations: [{ id: current.id, translations: { name } }] },
    });
  }
}

const pinLink = (pinId: string, productId: string) => ({
  [Modules.PRODUCT]: { product_id: productId },
  [LOOK_MODULE]: { look_pin_id: pinId },
});
const roomLink = (lookId: string, categoryId: string) => ({
  [LOOK_MODULE]: { look_id: lookId },
  [Modules.PRODUCT]: { product_category_id: categoryId },
});

/**
 * Adds a look, or changes one: its names, room, pins and whether it is hidden, all at once. What
 * the owner sends is checked first, so a refused look changes nothing; a new look that cannot be
 * finished is taken away again.
 */
export async function saveLook(container: MedusaContainer, body: SetLookBody, id?: string) {
  const before = id === undefined ? null : await readLook(container, id);
  await checkKnown(container, body);
  const { name, name_ar, hidden, pins, category_id } = body;
  const look = await container
    .resolve<LookModuleService>(LOOK_MODULE)
    .saveLook({ ...(id === undefined ? {} : { id }), name, hidden, pins });
  try {
    const links = container.resolve(ContainerRegistrationKeys.LINK);
    if (before !== null) {
      await links.dismiss([
        ...before.pins.map((pin) => pinLink(pin.id, pin.product.id)),
        ...(before.product_category ? [roomLink(look.id, before.product_category.id)] : []),
      ]);
    }
    await links.create([
      ...look.pins.map((pin, i) => pinLink(pin.id, (pins[i] as { product_id: string }).product_id)),
      ...(category_id === null ? [] : [roomLink(look.id, category_id)]),
    ]);
    await saveArabicName(container, look.id, name_ar);
  } catch (error) {
    if (before === null) await deleteLook(container, look.id);
    throw error;
  }
  const [saved] = await shownLooks(container, { id: look.id });
  return saved as NonNullable<typeof saved>;
}

/** Deletes a look with its pins, links and Arabic name, and its photo with its file. */
export async function deleteLook(container: MedusaContainer, id: string): Promise<void> {
  const { pins, category_image: photo } = await readLook(container, id);
  const links = container.resolve(ContainerRegistrationKeys.LINK);
  if (pins.length > 0) {
    await links.delete({ [LOOK_MODULE]: { look_pin_id: pins.map((pin) => pin.id) } });
  }
  await links.delete({ [LOOK_MODULE]: { look_id: [id] } });
  await container.resolve<LookModuleService>(LOOK_MODULE).deleteLooks([id]);
  await saveArabicName(container, id, "");
  if (photo) await container.resolve(Modules.FILE).deleteFiles([photo.file_id]);
}
