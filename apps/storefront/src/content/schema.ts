// The shape of the storefront's admin-editable content (contracts/content-source.md, FR-039).
// In feature 001 the content is a typed file (home.ts); the admin content page (feature 005)
// replaces the file, not this shape.
import { z } from "zod";
import { homeSections } from "./sections";

const text = z.string().trim().min(1);

export const localizedSchema = z.object({ en: text, ar: text });
export type Localized = z.infer<typeof localizedSchema>;

/** A site path ("/showroom", "/#rooms") or an https address. */
const href = z.string().regex(/^(\/(?!\/)|https:\/\/)/, "a site path or an https address");

export const linkSchema = z.object({ label: localizedSchema, href });
export type Link = z.infer<typeof linkSchema>;

export const paymentBadges = ["visa", "mastercard", "meeza", "applepay", "valu"] as const;
export type PaymentBadge = (typeof paymentBadges)[number];

export const siteContentSchema = z.object({
  topBar: z.object({ saleLine: localizedSchema.nullable(), lines: z.array(localizedSchema) }),
  headerLinks: z.array(linkSchema),
  helpLinks: z.array(linkSchema),
  footerShopLinks: z.array(linkSchema),
  contact: z.object({
    /** Digits with the country code, e.g. 201234567890; "" hides the WhatsApp button and link. */
    whatsapp: z.union([
      z.literal(""),
      z.string().regex(/^[1-9]\d{7,14}$/, "digits with the country code"),
    ]),
    /** The account name without "@"; "" hides the link. */
    instagram: z.union([
      z.literal(""),
      z.string().regex(/^[A-Za-z0-9._]{1,30}$/, "an Instagram account name"),
    ]),
  }),
  newsletterLine: localizedSchema,
  paymentBadges: z
    .array(z.enum(paymentBadges))
    .refine((list) => new Set(list).size === list.length, "each badge once"),
});
export type SiteContent = z.infer<typeof siteContentSchema>;

/**
 * A category's own text: English is required; Arabic may be missing (empty) and then falls back
 * to English (FR-043), since the admin may add a category before its Arabic name.
 */
export const categoryTextSchema = z.object({ en: text, ar: z.string().trim() });
export type CategoryText = z.infer<typeof categoryTextSchema>;

/** A path under public/, e.g. "/img/r-bedroom.jpg". */
const publicPath = z.string().regex(/^\/(?!\/)/, "a path under public/");

/** A category (a group or a room) until phase 5 reads them from the backend (FR-042). */
export interface CategoryContent {
  id: string;
  handle: string;
  name: CategoryText;
  /** What the category holds, e.g. "Sofas, armchairs, TV units" (D3: the description). */
  caption: CategoryText | null;
  imageUrl: string | null;
  /** The photo's alt text (D2); without one the photo is described by the category's name. */
  imageAlt: CategoryText | null;
  /** The homepage section the category's card appears in (D3), or null. */
  homeSection: (typeof homeSections)[number] | null;
  rank: number;
  children: CategoryContent[];
}

export const categoryContentSchema: z.ZodType<CategoryContent> = z.object({
  id: text,
  handle: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "a-z, 0-9 and dashes"),
  name: categoryTextSchema,
  caption: categoryTextSchema.nullable(),
  imageUrl: publicPath.nullable(),
  imageAlt: categoryTextSchema.nullable(),
  homeSection: z.enum(homeSections).nullable(),
  rank: z.number().int().min(0),
  get children() {
    return z.array(categoryContentSchema);
  },
});

/** A photo with its alt text in both languages (FR-037). */
export const imageSchema = z.object({
  src: publicPath,
  alt: localizedSchema,
  /**
   * Which part of the photo stays in view when it is cropped (CSS object-position), across then
   * down, each from 0% to 100%: more would push the photo out of its frame.
   */
  focus: z
    .string()
    .regex(/^(100|[1-9]?\d)% (100|[1-9]?\d)%$/, 'two percentages from 0 to 100, e.g. "50% 72%"')
    .optional(),
});
export type Image = z.infer<typeof imageSchema>;

/** A day as "YYYY-MM-DD" (a real calendar date). */
const day = z.iso.date();

export const homeContentSchema = z.object({
  hero: z.object({
    slides: z.array(z.object({ image: imageSchema, caption: localizedSchema })).min(1),
    /** The serif line over the slides; a line break ("\n") splits it in two. */
    line: localizedSchema,
  }),
  sale: z
    .object({
      label: localizedSchema,
      /** A line break ("\n") splits the title in two. */
      title: localizedSchema,
      linkText: localizedSchema,
      href,
      photos: z.array(imageSchema).min(1),
      /** The last day of the sale, Egypt time; null = no end date (FR-029). */
      endDate: day.nullable(),
    })
    .nullable(),
  pickedForYou: z.array(
    z.object({
      name: localizedSchema,
      material: localizedSchema,
      /** Whole Egyptian pounds; formatted only by lib/format/price.ts (FR-019). */
      priceEgp: z.number().int().min(0),
      image: imageSchema,
      href,
    }),
  ),
  /** Placeholders until the reviews module exists; the reviews section arrives in phase 5. */
  reviews: z.array(z.object({ name: text, text, lang: z.enum(["en", "ar"]) })),
});
export type HomeContent = z.infer<typeof homeContentSchema>;
