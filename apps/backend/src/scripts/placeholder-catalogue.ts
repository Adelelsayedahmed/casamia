// Loads the placeholder catalogue (seed-data/placeholder-catalogue.ts) and the test catalogue of
// feature 002 (seed-data/placeholder-products.ts) into a seeded store, the way the owner sets
// them up in the admin. Run it after the seed with
// `pnpm --filter @casamia/backend placeholder-catalogue`. Safe to run any number of times: it
// creates a missing child category and fills in an empty caption, homepage section, Arabic text
// or photo; it adds a fabric, tag, product, the sale or a collection only when none of that
// name (or handle) exists, and the example looks and reviews only when the shop has none.
// Whatever is already there, made by the owner or an earlier run, is kept.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type {
  ExecArgs,
  FileDTO,
  Logger,
  MedusaContainer,
  TranslationDTO,
} from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import {
  batchLinkProductsToCollectionWorkflow,
  createCollectionsWorkflow,
  createInventoryLevelsWorkflow,
  createPriceListsWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
  createProductTagsWorkflow,
  createTranslationsWorkflow,
  updateProductCategoriesWorkflow,
  updateProductOptionsWorkflow,
  updateTranslationsWorkflow,
  uploadFilesWorkflow,
} from "@medusajs/medusa/core-flows";
import { fabricOptionId } from "../lib/fabric-library";
import { FABRIC_OPTION } from "../lib/fabric-option";
import { readLooks, saveLook } from "../lib/looks";
import { percentOff } from "../lib/money";
import { addReview, changeReview } from "../lib/reviews";
import { CATEGORY_MEDIA_MODULE } from "../modules/category-media";
import type CategoryMediaModuleService from "../modules/category-media/service";
import { CUSTOM_SIZE_MODULE } from "../modules/custom-size";
import type CustomSizeModuleService from "../modules/custom-size/service";
import { LOOK_MODULE } from "../modules/look";
import { PRODUCT_DETAIL_MODULE } from "../modules/product-detail";
import type ProductDetailModuleService from "../modules/product-detail/service";
import { REVIEW_MODULE } from "../modules/review";
import type ReviewModuleService from "../modules/review/service";
import { pickCustomSizeRuleWorkflow } from "../workflows/custom-size-rule";
import { ARABIC } from "../workflows/seed/ensure-translations";
import { SeedReport } from "../workflows/seed/report";
import {
  PLACEHOLDER_CATEGORIES,
  type PlaceholderCategory,
  type PlaceholderPhoto,
} from "./seed-data/placeholder-catalogue";
import {
  PLACEHOLDER_COLLECTIONS,
  PLACEHOLDER_FABRICS,
  PLACEHOLDER_PRODUCTS,
  PLACEHOLDER_SALE,
  PLACEHOLDER_TAGS,
  type PlaceholderProduct,
  SIZE_OPTION,
} from "./seed-data/placeholder-products";
import { PLACEHOLDER_LOOKS } from "./seed-data/placeholder-looks";
import { PLACEHOLDER_REVIEWS, SAMPLE_BUYER } from "./seed-data/placeholder-reviews";

const PHOTOS = join(__dirname, "seed-data", "photos");

interface CategoryRow {
  id: string;
  handle: string;
  description: string | null;
  metadata: Record<string, unknown> | null;
  category_image?: { id: string } | null;
}

/** Every category, by handle. */
async function readCategories(container: MedusaContainer): Promise<Map<string, CategoryRow>> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product_category",
    fields: ["id", "handle", "description", "metadata", "category_image.id"],
  });
  // Read as unknown first: Medusa's generated types (.medusa/types) do not know the link.
  const records: unknown[] = data;
  return new Map((records as CategoryRow[]).map((c) => [c.handle, c]));
}

/**
 * The seed's categories the catalogue builds on (each starting one and each parent) that are gone.
 * A parent this script makes itself (Storage) is not the seed's.
 */
function missingFromSeed(categories: ReadonlyMap<string, CategoryRow>): string[] {
  const made = new Set(PLACEHOLDER_CATEGORIES.flatMap((p) => (p.newChild ? [p.handle] : [])));
  const needed = PLACEHOLDER_CATEGORIES.map((p) => p.newChild?.parentHandle ?? p.handle);
  return [...new Set(needed)].filter((handle) => !made.has(handle) && !categories.has(handle));
}

/** Creates the child categories that are missing, each parent before its children. */
async function createChildren(
  container: MedusaContainer,
  report: SeedReport,
  categories: ReadonlyMap<string, CategoryRow>,
): Promise<void> {
  const ids = new Map([...categories.values()].map((c) => [c.handle, c.id]));
  for (const p of PLACEHOLDER_CATEGORIES) {
    if (p.newChild === null || ids.has(p.handle)) continue;
    const { result } = await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: [
          {
            name: p.name.en,
            handle: p.handle,
            rank: p.newChild.rank,
            is_active: true,
            is_internal: false,
            parent_category_id: ids.get(p.newChild.parentHandle),
          },
        ],
      },
    });
    ids.set(p.handle, (result[0] as { id: string }).id);
    report.add(`category "${p.handle}"`);
  }
}

/** The caption (ProductCategory.description) and the homepage section, when empty. */
async function fillDetails(
  container: MedusaContainer,
  report: SeedReport,
  category: CategoryRow,
  p: PlaceholderCategory,
): Promise<void> {
  const update: { description?: string; metadata?: Record<string, unknown> } = {};
  if (!category.description) {
    update.description = p.caption.en;
    report.add(`caption of "${p.handle}"`);
  }
  if (p.homeSection !== null && category.metadata?.home_section === undefined) {
    update.metadata = { ...category.metadata, home_section: p.homeSection };
    report.add(`homepage section of "${p.handle}"`);
  }
  if (Object.keys(update).length === 0) return;
  await updateProductCategoriesWorkflow(container).run({
    input: { selector: { id: category.id }, update },
  });
}

/** The ar-EG name and caption (D1): a new translation, or the caption added to the seed's one. */
async function fillArabic(
  container: MedusaContainer,
  report: SeedReport,
  category: CategoryRow,
  translation: TranslationDTO | undefined,
  p: PlaceholderCategory,
): Promise<void> {
  if (translation === undefined) {
    await createTranslationsWorkflow(container).run({
      input: {
        translations: [
          {
            reference: "product_category",
            reference_id: category.id,
            locale_code: ARABIC,
            translations: { name: p.name.ar, description: p.caption.ar },
          },
        ],
      },
    });
    report.add(`Arabic name and caption of "${p.handle}"`);
    return;
  }
  if (translation.translations.description) return;
  await updateTranslationsWorkflow(container).run({
    input: {
      translations: [
        {
          id: translation.id,
          translations: { ...translation.translations, description: p.caption.ar },
        },
      ],
    },
  });
  report.add(`Arabic caption of "${p.handle}"`);
}

/** A file from ./photos, uploaded to the file storage as the admin does. */
async function upload(container: MedusaContainer, name: string): Promise<FileDTO> {
  const content = await readFile(join(PHOTOS, name));
  const { result } = await uploadFilesWorkflow(container).run({
    input: {
      files: [
        {
          filename: name,
          mimeType: "image/jpeg",
          content: content.toString("base64"),
          access: "public",
        },
      ],
    },
  });
  return result[0] as FileDTO;
}

/** An ar-EG translation of one record, unless it already has one. Returns whether it added it. */
async function translate(
  container: MedusaContainer,
  reference: string,
  id: string,
  translations: Record<string, string>,
): Promise<boolean> {
  const existing = await container
    .resolve(Modules.TRANSLATION)
    .listTranslations({ reference_id: id, locale_code: ARABIC }, { take: 1 });
  if (existing.length > 0) return false;
  await createTranslationsWorkflow(container).run({
    input: {
      translations: [{ reference, reference_id: id, locale_code: ARABIC, translations }],
    },
  });
  return true;
}

/** A photo (D2): uploaded to the file storage, then kept and linked like the admin does. */
async function keepPhoto(
  container: MedusaContainer,
  { file, alt }: PlaceholderPhoto,
  owner: Record<string, Record<string, string>>,
): Promise<void> {
  const uploaded = await upload(container, file);
  const photo = await container
    .resolve<CategoryMediaModuleService>(CATEGORY_MEDIA_MODULE)
    .createCategoryImages({
      url: uploaded.url,
      file_id: uploaded.id,
      alt_en: alt.en,
      alt_ar: alt.ar,
    });
  await container.resolve(ContainerRegistrationKeys.LINK).create({
    ...owner,
    [CATEGORY_MEDIA_MODULE]: { category_image_id: photo.id },
  });
}

async function fillPhoto(
  container: MedusaContainer,
  report: SeedReport,
  category: CategoryRow,
  p: PlaceholderCategory,
): Promise<void> {
  if (category.category_image) return;
  await keepPhoto(container, p.photo, {
    [Modules.PRODUCT]: { product_category_id: category.id },
  });
  report.add(`photo of "${p.handle}"`);
}

interface FabricValue {
  id: string;
  value: string;
  category_image?: { id: string } | null;
}

interface FabricOption {
  id: string;
  title: string;
  values: FabricValue[];
}

/** The fabric library (D9), as the store remembers it, with its name as the owner may have
 * changed it and its fabrics with their photos; undefined before the seed. */
async function readFabricOption(container: MedusaContainer): Promise<FabricOption | undefined> {
  const id = await fabricOptionId(container);
  if (id === undefined) return undefined;
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product_option",
    fields: ["id", "title", "values.id", "values.value", "values.category_image.id"],
    filters: { id },
  });
  // Read as unknown first: Medusa's generated types (.medusa/types) do not know the link.
  const records: unknown[] = data;
  return (records as FabricOption[])[0];
}

/** The fabrics of the shared Fabric option, with their photos. */
async function readFabricValues(
  container: MedusaContainer,
  optionId: string,
): Promise<FabricValue[]> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product_option_value",
    fields: ["id", "value", "category_image.id"],
    filters: { option_id: optionId },
  });
  // Read as unknown first: Medusa's generated types (.medusa/types) do not know the link.
  const records: unknown[] = data;
  return records as FabricValue[];
}

/** The fabrics of the test catalogue, with their Arabic names and photos (D9). */
async function fillFabrics(
  container: MedusaContainer,
  report: SeedReport,
  option: FabricOption,
): Promise<Map<string, string>> {
  const have = new Set(option.values.map((v) => v.value));
  const missing = PLACEHOLDER_FABRICS.map((f) => f.name.en).filter((name) => !have.has(name));
  if (missing.length > 0) {
    // The owner's fabrics stay, in their order; the new ones follow.
    const ranks = Object.fromEntries(missing.map((name, i) => [name, option.values.length + i]));
    await updateProductOptionsWorkflow(container).run({
      input: {
        selector: { id: option.id },
        update: { values: [...option.values.map((v) => v.value), ...missing], ranks },
      },
    });
    for (const name of missing) report.add(`fabric "${name}"`);
  }
  const values = await readFabricValues(container, option.id);
  const ids = new Map(values.map((v) => [v.value, v.id]));
  for (const fabric of PLACEHOLDER_FABRICS) {
    const value = values.find((v) => v.value === fabric.name.en) as FabricValue;
    if (await translate(container, "product_option_value", value.id, { value: fabric.name.ar })) {
      report.add(`Arabic name of fabric "${fabric.name.en}"`);
    }
    if (value.category_image) continue;
    await keepPhoto(container, fabric.photo, {
      [Modules.PRODUCT]: { product_option_value_id: value.id },
    });
    report.add(`photo of fabric "${fabric.name.en}"`);
  }
  return ids;
}

/** The colour and material tags (D10), with their Arabic names. Returns their ids by name. */
async function fillTags(
  container: MedusaContainer,
  report: SeedReport,
): Promise<Map<string, string>> {
  const products = container.resolve(Modules.PRODUCT);
  const names = PLACEHOLDER_TAGS.map((t) => t.name.en);
  const have = new Set((await products.listProductTags({ value: names })).map((t) => t.value));
  const missing = PLACEHOLDER_TAGS.filter((t) => !have.has(t.name.en));
  if (missing.length > 0) {
    await createProductTagsWorkflow(container).run({
      input: {
        product_tags: missing.map((t) => ({ value: t.name.en, metadata: { kind: t.kind } })),
      },
    });
    for (const t of missing) report.add(`tag "${t.name.en}"`);
  }
  const tags = await products.listProductTags({ value: names });
  for (const t of PLACEHOLDER_TAGS) {
    const tag = tags.find((found) => found.value === t.name.en) as { id: string };
    if (await translate(container, "product_tag", tag.id, { value: t.name.ar })) {
      report.add(`Arabic name of tag "${t.name.en}"`);
    }
  }
  return new Map(tags.map((t) => [t.value, t.id]));
}

interface Shop {
  channelId: string;
  locationId: string;
  categories: ReadonlyMap<string, CategoryRow>;
  /** The fabric library: its id, its name (the key of a variant's fabric) and its fabrics' ids. */
  fabrics: { optionId: string; title: string; ids: ReadonlyMap<string, string> };
  tags: ReadonlyMap<string, string>;
  /** The ids of the custom size rules, by name. */
  rules: ReadonlyMap<string, string>;
}

const variantTitle = (v: PlaceholderProduct["variants"][number]): string =>
  [v.size?.en, v.fabric].filter((part) => part !== null && part !== undefined).join(" / ");

/** One product as the owner adds it: photo, choices, prices, tags, place in the Shop order (D11),
 *  details and Arabic text. */
async function addProduct(
  container: MedusaContainer,
  shop: Shop,
  p: PlaceholderProduct,
  rank: number,
) {
  const file = await upload(container, p.photo.file);
  const more = await Promise.all((p.more ?? []).map((photo) => upload(container, photo.file)));
  const sizeValues = [...new Set(p.variants.flatMap((v) => (v.size ? [v.size.en] : [])))];
  const fabrics = [...new Set(p.variants.flatMap((v) => (v.fabric ? [v.fabric] : [])))];
  const { result } = await createProductsWorkflow(container).run({
    input: {
      products: [
        {
          title: p.name.en,
          handle: p.handle,
          status: "published",
          material: p.material.en,
          description: p.description.en,
          thumbnail: file.url,
          metadata: { rank },
          images: [p.photo, ...(p.more ?? [])].map((photo, i) => ({
            url: (i === 0 ? file : (more[i - 1] as { url: string })).url,
            metadata: { alt_en: photo.alt.en, alt_ar: photo.alt.ar },
          })),
          category_ids:
            p.category === null ? [] : [(shop.categories.get(p.category) as CategoryRow).id],
          tag_ids: p.tags.map((name) => shop.tags.get(name) as string),
          sales_channels: [{ id: shop.channelId }],
          options: [
            ...(sizeValues.length > 0 ? [{ title: SIZE_OPTION.en, values: sizeValues }] : []),
            ...(fabrics.length > 0
              ? [
                  {
                    id: shop.fabrics.optionId,
                    value_ids: fabrics.map((name) => shop.fabrics.ids.get(name) as string),
                  },
                ]
              : []),
          ],
          variants: p.variants.map((v) => ({
            title: variantTitle(v),
            options: {
              ...(v.size ? { [SIZE_OPTION.en]: v.size.en } : {}),
              ...(v.fabric ? { [shop.fabrics.title]: v.fabric } : {}),
            },
            length: v.dimensions.lengthCm,
            width: v.dimensions.widthCm,
            height: v.dimensions.heightCm,
            manage_inventory: true,
            // Made to order (data-model.md, Adel 16 Dec 2026), as src/workflows/hooks/variant-defaults.ts does.
            allow_backorder: true,
            prices: [{ currency_code: "egp", amount: v.priceEgp }],
          })),
        },
      ],
    },
  });
  const product = result[0] as { id: string; title: string };
  // None for most pieces, and for a rule the owner has renamed or deleted.
  const rule_id = shop.rules.get(p.rule ?? "") ?? null;
  await pickCustomSizeRuleWorkflow(container).run({ input: { product_id: product.id, rule_id } });

  const details = container.resolve<ProductDetailModuleService>(PRODUCT_DETAIL_MODULE);
  const detail = await details.createProductDetails({
    lead_time_weeks: p.leadTimeWeeks,
    delivery_class: p.delivery,
    care_notes: p.care.en,
  });
  await container.resolve(ContainerRegistrationKeys.LINK).create({
    [Modules.PRODUCT]: { product_id: product.id },
    [PRODUCT_DETAIL_MODULE]: { product_detail_id: detail.id },
  });

  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product",
    fields: [
      "options.id",
      "options.title",
      "options.values.id",
      "options.values.value",
      "variants.title",
      "variants.inventory_items.inventory_item_id",
    ],
    filters: { id: product.id },
  });
  const read = data[0] as unknown as {
    options: { id: string; title: string; values: { id: string; value: string }[] }[];
    variants: { title: string; inventory_items: { inventory_item_id: string }[] }[];
  };
  await translate(container, "product", product.id, {
    title: p.name.ar,
    material: p.material.ar,
    description: p.description.ar,
  });
  await translate(container, "product_detail", detail.id, { care_notes: p.care.ar });
  const size = read.options.find((o) => o.title === SIZE_OPTION.en);
  if (size) {
    await translate(container, "product_option", size.id, { title: SIZE_OPTION.ar });
    for (const value of size.values) {
      const text = p.variants.find((v) => v.size?.en === value.value)?.size as { ar: string };
      await translate(container, "product_option_value", value.id, { value: text.ar });
    }
  }

  const levels = p.variants.flatMap((v) => {
    if (v.stock === 0) return [];
    const variant = read.variants.find((found) => found.title === variantTitle(v));
    const item = variant?.inventory_items[0]?.inventory_item_id as string;
    return [{ inventory_item_id: item, location_id: shop.locationId, stocked_quantity: v.stock }];
  });
  if (levels.length > 0) {
    await createInventoryLevelsWorkflow(container).run({ input: { inventory_levels: levels } });
  }
}

/** The products of the test catalogue that no product's handle takes yet. */
async function fillProducts(container: MedusaContainer, report: SeedReport, shop: Shop) {
  const handles = PLACEHOLDER_PRODUCTS.map((p) => p.handle);
  const existing = await container.resolve(Modules.PRODUCT).listProducts({ handle: handles });
  const have = new Set(existing.map((p) => p.handle));
  for (const [rank, p] of PLACEHOLDER_PRODUCTS.entries()) {
    if (have.has(p.handle)) continue;
    await addProduct(container, shop, p, rank);
    report.add(`product "${p.handle}"`);
  }
}

/** The sale (R8), unless a price list of its name exists. */
async function fillSale(container: MedusaContainer, report: SeedReport) {
  const lists = await container.resolve(Modules.PRICING).listPriceLists({}, { take: null });
  if (lists.some((list) => list.title === PLACEHOLDER_SALE.title)) return;
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product",
    fields: ["handle", "variants.id", "variants.prices.amount", "variants.prices.currency_code"],
    filters: { handle: [...PLACEHOLDER_SALE.handles] },
  });
  const products = data as unknown as {
    variants: { id: string; prices: { amount: number; currency_code: string }[] }[];
  }[];
  const prices = products.flatMap((p) =>
    p.variants.flatMap((v) =>
      v.prices
        .filter((price) => price.currency_code === "egp")
        .map((price) => ({
          variant_id: v.id,
          currency_code: "egp",
          amount: percentOff(price.amount, PLACEHOLDER_SALE.percentOff),
        })),
    ),
  );
  // Medusa's input type leaves out the list's type, which its pricing module takes (the admin's
  // price list route sends it the same way): a sale list shows a struck regular price.
  const sale = {
    title: PLACEHOLDER_SALE.title,
    description: PLACEHOLDER_SALE.description,
    type: "sale",
    status: "active" as const,
    prices,
  };
  await createPriceListsWorkflow(container).run({ input: { price_lists_data: [sale] } });
  report.add(`sale "${PLACEHOLDER_SALE.title}"`);
}

/** A collection (D12) with its photo and pieces, unless one has its handle. */
async function fillCollection(
  container: MedusaContainer,
  report: SeedReport,
  c: (typeof PLACEHOLDER_COLLECTIONS)[number],
) {
  const products = container.resolve(Modules.PRODUCT);
  if ((await products.listProductCollections({ handle: c.handle })).length > 0) return;
  const { result } = await createCollectionsWorkflow(container).run({
    input: { collections: [{ title: c.title.en, handle: c.handle, metadata: { ...c.metadata } }] },
  });
  const collection = result[0] as { id: string };
  await translate(container, "product_collection", collection.id, { title: c.title.ar });
  const pieces = await products.listProducts({ handle: [...c.handles] });
  await batchLinkProductsToCollectionWorkflow(container).run({
    input: { id: collection.id, add: pieces.map((piece) => piece.id), remove: [] },
  });
  await keepPhoto(container, c.photo, {
    [Modules.PRODUCT]: { product_collection_id: collection.id },
  });
  report.add(`collection "${c.handle}"`);
}

/** The example looks (D14) with their photos, unless the shop has a look: then they are its own. */
async function fillLooks(
  container: MedusaContainer,
  report: SeedReport,
  categories: ReadonlyMap<string, CategoryRow>,
) {
  if ((await readLooks(container)).length > 0) return;
  const handles = PLACEHOLDER_LOOKS.flatMap((look) => look.pieces.map(([handle]) => handle));
  const products = await container
    .resolve(Modules.PRODUCT)
    .listProducts({ handle: handles }, { select: ["id", "handle"], take: null });
  const idOf = new Map(products.map(({ handle, id }) => [handle, id]));
  for (const { name, room, photo, pieces } of PLACEHOLDER_LOOKS) {
    const look = await saveLook(container, {
      name: name.en,
      name_ar: name.ar,
      category_id: (categories.get(room) as CategoryRow).id,
      hidden: false,
      pins: pieces.flatMap(([handle, ...places]) =>
        places.map(([x, y]) => ({ x, y, product_id: idOf.get(handle) as string })),
      ),
    });
    await keepPhoto(container, photo, { [LOOK_MODULE]: { look_id: look.id } });
    report.add(`look "${name.en}"`);
  }
}

/**
 * The example reviews (D15), unless the shop has a review: each from a sample order of its own,
 * kept straight in the order module so it holds no stock back. Made oldest first, so the first of
 * the list is the newest.
 */
async function fillReviews(container: MedusaContainer, report: SeedReport, channelId: string) {
  const [, count] = await container
    .resolve<ReviewModuleService>(REVIEW_MODULE)
    .listAndCountReviews({}, { take: 1 });
  if (count > 0) return;
  const handles = [...new Set(PLACEHOLDER_REVIEWS.map((review) => review.product))];
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product",
    fields: ["id", "handle", "title", "variants.id", "variants.title"],
    filters: { handle: handles },
  });
  const products = data as { id: string; handle: string; title: string; variants: Variant[] }[];
  const [region] = await container.resolve(Modules.REGION).listRegions({ currency_code: "egp" });
  const orders = container.resolve(Modules.ORDER);
  for (const review of [...PLACEHOLDER_REVIEWS].reverse()) {
    const product = products.find((p) => p.handle === review.product) as (typeof products)[0];
    const first = (
      PLACEHOLDER_PRODUCTS.find((p) => p.handle === review.product) as PlaceholderProduct
    ).variants[0] as PlaceholderProduct["variants"][number];
    const variant = product.variants.find((v) => v.title === variantTitle(first)) as Variant;
    const order = await orders.createOrders({
      region_id: (region as { id: string }).id,
      sales_channel_id: channelId,
      email: SAMPLE_BUYER,
      currency_code: "egp",
      items: [
        {
          title: product.title,
          product_id: product.id,
          variant_id: variant.id,
          variant_title: variant.title,
          quantity: 1,
          unit_price: first.priceEgp,
        },
      ],
    });
    const saved = await addReview(container, {
      product_id: product.id,
      order_id: order.id,
      display_name: review.display_name,
      body: review.body,
      locale: review.locale,
    });
    if (review.status !== "waiting") {
      await changeReview(container, saved.id, { status: review.status });
    }
    report.add(`${review.status} review of "${review.product}"`);
  }
}

interface Variant {
  id: string;
  title: string;
}

/** The store's channel and Workshop location, as the seed set them. */
async function storeDefaults(container: MedusaContainer) {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "store",
    fields: ["default_sales_channel_id", "default_location_id"],
  });
  const store = data[0] as { default_sales_channel_id: string; default_location_id: string };
  return { channelId: store.default_sales_channel_id, locationId: store.default_location_id };
}

/** Returns what this run added; empty when the catalogue was already there. */
export async function runPlaceholderCatalogue(container: MedusaContainer): Promise<string[]> {
  const fabricOption = await readFabricOption(container);
  const missing = missingFromSeed(await readCategories(container));
  if (fabricOption === undefined) missing.push(`the shared option "${FABRIC_OPTION}"`);
  if (missing.length > 0) {
    throw new Error(
      `The placeholder catalogue builds on the seed's categories; missing: ${missing.join(", ")}. ` +
        "Run the seed first (pnpm --filter @casamia/backend seed). Nothing was changed.",
    );
  }

  const report = new SeedReport();
  await createChildren(container, report, await readCategories(container));
  const categories = await readCategories(container);
  const translations = await container
    .resolve(Modules.TRANSLATION)
    .listTranslations(
      { reference_id: [...categories.values()].map((c) => c.id), locale_code: ARABIC },
      { take: null },
    );
  for (const p of PLACEHOLDER_CATEGORIES) {
    const category = categories.get(p.handle) as CategoryRow;
    const translation = translations.find((t) => t.reference_id === category.id);
    await fillDetails(container, report, category, p);
    await fillArabic(container, report, category, translation, p);
    await fillPhoto(container, report, category, p);
  }

  const library = fabricOption as FabricOption;
  const fabrics = await fillFabrics(container, report, library);
  const tags = await fillTags(container, report);
  const rules = await container
    .resolve<CustomSizeModuleService>(CUSTOM_SIZE_MODULE)
    .listCustomSizeRules();
  const defaults = await storeDefaults(container);
  await fillProducts(container, report, {
    ...defaults,
    categories,
    fabrics: { optionId: library.id, title: library.title, ids: fabrics },
    tags,
    rules: new Map(rules.map((rule) => [rule.name, rule.id])),
  });
  await fillSale(container, report);
  for (const collection of PLACEHOLDER_COLLECTIONS) {
    await fillCollection(container, report, collection);
  }
  await fillLooks(container, report, categories);
  await fillReviews(container, report, defaults.channelId);

  const logger = container.resolve<Logger>(ContainerRegistrationKeys.LOGGER);
  if (report.created.length === 0) {
    logger.info("[placeholder-catalogue] nothing to add: the catalogue is already set up.");
  } else {
    const added = report.created;
    logger.info(`[placeholder-catalogue] added ${String(added.length)}: ${added.join("; ")}`);
  }
  return report.created;
}

/** Entry point for `medusa exec ./src/scripts/placeholder-catalogue.ts`. */
export default async function placeholderCatalogue({ container }: ExecArgs): Promise<void> {
  await runPlaceholderCatalogue(container);
}
