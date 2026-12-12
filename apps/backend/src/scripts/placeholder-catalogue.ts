// Loads the placeholder catalogue (seed-data/placeholder-catalogue.ts) into a seeded store, the
// way the owner sets it up in the admin. Run it after the seed with
// `pnpm --filter @casamia/backend placeholder-catalogue`. Safe to run any number of times: it
// creates a missing child category and fills in an empty caption, homepage section, Arabic text
// or photo; whatever is already set, by the owner or an earlier run, is kept.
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
  createProductCategoriesWorkflow,
  createTranslationsWorkflow,
  updateProductCategoriesWorkflow,
  updateTranslationsWorkflow,
  uploadFilesWorkflow,
} from "@medusajs/medusa/core-flows";
import { CATEGORY_MEDIA_MODULE } from "../modules/category-media";
import type CategoryMediaModuleService from "../modules/category-media/service";
import { ARABIC } from "../workflows/seed/ensure-translations";
import { SeedReport } from "../workflows/seed/report";
import {
  PLACEHOLDER_CATEGORIES,
  type PlaceholderCategory,
} from "./seed-data/placeholder-catalogue";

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

/** The seed's categories the catalogue builds on (each starting one and each parent) that are gone. */
function missingFromSeed(categories: ReadonlyMap<string, CategoryRow>): string[] {
  const needed = PLACEHOLDER_CATEGORIES.map((p) => p.newChild?.parentHandle ?? p.handle);
  return [...new Set(needed)].filter((handle) => !categories.has(handle));
}

async function createChildren(
  container: MedusaContainer,
  report: SeedReport,
  categories: ReadonlyMap<string, CategoryRow>,
): Promise<void> {
  for (const p of PLACEHOLDER_CATEGORIES) {
    if (p.newChild === null || categories.has(p.handle)) continue;
    const parent = categories.get(p.newChild.parentHandle) as CategoryRow;
    await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: [
          {
            name: p.name.en,
            handle: p.handle,
            rank: p.newChild.rank,
            is_active: true,
            is_internal: false,
            parent_category_id: parent.id,
          },
        ],
      },
    });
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

/** The photo (D2): uploaded to the file storage, then kept and linked like the admin does. */
async function fillPhoto(
  container: MedusaContainer,
  report: SeedReport,
  category: CategoryRow,
  p: PlaceholderCategory,
): Promise<void> {
  if (category.category_image) return;
  const content = await readFile(join(PHOTOS, p.photo.file));
  const { result } = await uploadFilesWorkflow(container).run({
    input: {
      files: [
        {
          filename: p.photo.file,
          mimeType: "image/jpeg",
          content: content.toString("base64"),
          access: "public",
        },
      ],
    },
  });
  const file = result[0] as FileDTO;
  const photo = await container
    .resolve<CategoryMediaModuleService>(CATEGORY_MEDIA_MODULE)
    .createCategoryImages({
      url: file.url,
      file_id: file.id,
      alt_en: p.photo.alt.en,
      alt_ar: p.photo.alt.ar,
    });
  await container.resolve(ContainerRegistrationKeys.LINK).create({
    [Modules.PRODUCT]: { product_category_id: category.id },
    [CATEGORY_MEDIA_MODULE]: { category_image_id: photo.id },
  });
  report.add(`photo of "${p.handle}"`);
}

/** Returns what this run added; empty when the catalogue was already there. */
export async function runPlaceholderCatalogue(container: MedusaContainer): Promise<string[]> {
  const missing = missingFromSeed(await readCategories(container));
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
