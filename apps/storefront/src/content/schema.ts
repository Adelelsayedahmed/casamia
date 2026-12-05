// The shape of the storefront's admin-editable content (contracts/content-source.md, FR-039).
// In feature 001 the content is a typed file (home.ts); the admin content page (feature 005)
// replaces the file, not this shape.
import { z } from "zod";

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

/** A category (a group or a room) until phase 5 reads them from the backend (FR-042). */
export interface CategoryContent {
  id: string;
  handle: string;
  name: Localized;
  caption: Localized | null;
  /** A path under public/, e.g. "/img/r-bedroom.jpg". */
  imageUrl: string | null;
  rank: number;
  children: CategoryContent[];
}

export const categoryContentSchema: z.ZodType<CategoryContent> = z.object({
  id: text,
  handle: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "a-z, 0-9 and dashes"),
  name: localizedSchema,
  caption: localizedSchema.nullable(),
  imageUrl: z
    .string()
    .regex(/^\/(?!\/)/, "a path under public/")
    .nullable(),
  rank: z.number().int().min(0),
  get children() {
    return z.array(categoryContentSchema);
  },
});
