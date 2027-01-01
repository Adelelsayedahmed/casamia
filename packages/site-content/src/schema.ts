// The shape of the site's admin-editable content (feature 001, contracts/content-source.md, FR-039;
// feature 005, research R8). The backend checks each part by it before a save, and the storefront
// checks the whole again as it reads. What a rule says when it is broken is what the content page
// shows, in the words of its form ("the Arabic line is missing").
import { z } from "zod";

/** A text that can't be empty, called this on the content page, of at most `most` characters. */
const text = (name: string, most = Infinity) => {
  const missing = `the ${name} is missing`;
  return (
    z
      .string(missing)
      .trim()
      // Nothing more is said of a text that isn't there.
      .min(1, { error: missing, abort: true })
      .max(most, `the ${name} is longer than ${most.toLocaleString("en")} characters`)
  );
};

/** A text in both languages. */
export const words = (name: string, most?: number) =>
  z.object({ en: text(`English ${name}`, most), ar: text(`Arabic ${name}`, most) });
export interface Localized {
  en: string;
  ar: string;
}

/** An address that opens, without a name and password in it. */
export const opens = (address: string) => {
  if (!URL.canParse(address)) return false;
  const { username, password } = new URL(address);
  return username === "" && password === "";
};

/** A site path ("/showroom", "/#rooms") or an https address. */
const href = text("link")
  .regex(/^(\/(?!\/)|https:\/\/)/, {
    error: "the link starts with / for a page of the shop, or with https://",
    abort: true,
  })
  .refine((link) => link.startsWith("/") || opens(link), "the link is not a web address");

export const linkSchema = z.object({ label: words("name"), href });
export type Link = z.infer<typeof linkSchema>;

export const paymentBadges = [
  "visa",
  "mastercard",
  "meeza",
  "applepay",
  "valu",
  "souhoola",
  "seven",
] as const;
export type PaymentBadge = (typeof paymentBadges)[number];

export const siteContentSchema = z.object({
  topBar: z.object({ saleLine: words("sale line").nullable(), lines: z.array(words("text")) }),
  headerLinks: z.array(linkSchema),
  helpLinks: z.array(linkSchema),
  footerShopLinks: z.array(linkSchema),
  contact: z.object({
    /** Digits with the country code, e.g. 201234567890; "" hides the WhatsApp links. */
    whatsapp: z
      .string()
      .regex(
        /^([1-9]\d{7,14})?$/,
        "the WhatsApp number is digits only, with the country code, such as 201234567890",
      ),
    /** The account name without "@"; "" hides the link. */
    instagram: z
      .string()
      .regex(
        /^[A-Za-z0-9._]{0,30}$/,
        "the Instagram account is its name only, such as casamia.home",
      ),
  }),
  /** The showroom's address and opening hours (FR-035); null leaves one out. "\n" is kept. */
  showroom: z.object({
    address: words("address").nullable(),
    hours: words("text of the opening hours").nullable(),
  }),
  newsletterLine: words("line"),
  paymentBadges: z
    .array(z.enum(paymentBadges, "the badge is not one of the shop's"))
    .refine((list) => new Set(list).size === list.length, "each badge shows once"),
});
export type SiteContent = z.infer<typeof siteContentSchema>;

/** A photo with its alt text in both languages (FR-037). */
export const imageSchema = z.object({
  /**
   * A path under the site's public/, e.g. "/img/r-bedroom.jpg", or the address of a photo uploaded
   * on the content page. The backend saves only addresses of its own photo storage.
   */
  src: text("photo").regex(/^(\/(?!\/)|https?:\/\/)/, "the photo is not one of the shop's"),
  alt: words("description of the photo"),
  /**
   * Which part of the photo stays in view when it is cropped (CSS object-position), across then
   * down, each from 0% to 100%: more would push the photo out of its frame.
   */
  focus: z
    .string()
    .regex(
      /^(100|[1-9]?\d)% (100|[1-9]?\d)%$/,
      'the point of focus is two percentages from 0 to 100, e.g. "50% 72%"',
    )
    .optional(),
});
export type Image = z.infer<typeof imageSchema>;

/** A day as "YYYY-MM-DD" (a real calendar date). */
const day = z.iso.date("the last day is not a day of the calendar");

export const homeContentSchema = z.object({
  hero: z.object({
    slides: z
      .array(z.object({ image: imageSchema, caption: words("line") }))
      .min(1, "at least one slide is needed"),
    /** The serif line over the slides; a line break ("\n") splits it in two. */
    line: words("headline"),
  }),
  sale: z
    .object({
      label: words("label"),
      /** A line break ("\n") splits the title in two. */
      title: words("title"),
      linkText: words("text of the link"),
      href,
      photos: z.array(imageSchema).min(1, "at least one photo is needed"),
      /** The last day of the sale, Egypt time; null = no end date (FR-029). */
      endDate: day.nullable(),
    })
    .nullable(),
  /** The made-to-measure banner (FR-032): one photo, one line ("\n" splits it in two). */
  madeToMeasure: z.object({ image: imageSchema, line: words("line") }),
  /** The designer spread (FR-032): photo, quote, who says it, and a short text. */
  designer: z.object({
    image: imageSchema,
    quote: words("quote"),
    by: words("name under the quote"),
    text: words("text"),
  }),
  /** The showroom's line and photo (FR-035); its address and hours are in the site content. */
  showroom: z.object({ image: imageSchema, line: words("line") }),
  /**
   * The homepage's reviews (FR-036), names or initials only: placeholders that say they are, kept
   * in the code. The approved reviews the team picks replace them (feature 002).
   */
  reviews: z.array(
    z.object({ name: text("name"), text: text("text"), lang: z.enum(["en", "ar"]) }),
  ),
});
export type HomeContent = z.infer<typeof homeContentSchema>;
