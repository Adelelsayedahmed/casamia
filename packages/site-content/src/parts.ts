// The parts the site's content is saved in, each with its own rules. Twelve are the homepage's
// (feature 005, data-model.md D41), taken from the shapes the storefront draws, so together they are
// exactly its content; the reviews are not among them, as customers write those (feature 002). Ten
// more are the shop's pages and the seller's details (feature 006, D44).
import { z } from "zod";
import { pagesPartSchemas } from "./pages";
import { pagesStart, sellerStart } from "./pages-start";
import { type HomeContent, homeContentSchema, type SiteContent, siteContentSchema } from "./schema";
import { homeContent, siteContent } from "./start";

const site = siteContentSchema.shape;
const home = homeContentSchema.shape;

const homePartSchemas = {
  top_bar: site.topBar,
  header_links: site.headerLinks,
  help_links: site.helpLinks,
  more_links: site.footerShopLinks,
  contact: site.contact,
  newsletter: site.newsletterLine,
  payment_badges: site.paymentBadges,
  hero: home.hero,
  sale: home.sale,
  made_to_measure: home.madeToMeasure,
  designer: home.designer,
  showroom: home.showroom.extend(site.showroom.shape),
};
export const partSchemas = { ...homePartSchemas, ...pagesPartSchemas };
export type Part = keyof typeof partSchemas;
export type HomePart = keyof typeof homePartSchemas;
export type PagesPart = keyof typeof pagesPartSchemas;
export type PartValues = { [P in Part]: z.infer<(typeof partSchemas)[P]> };

/** The parts of the back office's "Homepage content" page, and those of its "Pages" page. */
export const homeParts = Object.keys(homePartSchemas) as HomePart[];
export const pagesParts = Object.keys(pagesPartSchemas) as PagesPart[];
export const isPart = (name: string): name is Part => Object.hasOwn(partSchemas, name);

/** The homepage's whole content, as the backend gives it to the storefront. */
export const savedContentSchema = z.object({
  site: siteContentSchema,
  home: homeContentSchema.omit({ reviews: true }),
});
export type SavedContent = z.infer<typeof savedContentSchema>;

/** The parts put together, in the storefront's shapes. */
export function contentOf(values: Pick<PartValues, HomePart>): SavedContent {
  const { address, hours, ...showroom } = values.showroom;
  return {
    site: {
      topBar: values.top_bar,
      headerLinks: values.header_links,
      helpLinks: values.help_links,
      footerShopLinks: values.more_links,
      contact: values.contact,
      showroom: { address, hours },
      newsletterLine: values.newsletter,
      paymentBadges: values.payment_badges,
    },
    home: {
      hero: values.hero,
      sale: values.sale,
      madeToMeasure: values.made_to_measure,
      designer: values.designer,
      showroom,
    },
  };
}

const partsOf = (site: SiteContent, home: HomeContent): Pick<PartValues, HomePart> => ({
  top_bar: site.topBar,
  header_links: site.headerLinks,
  help_links: site.helpLinks,
  more_links: site.footerShopLinks,
  contact: site.contact,
  newsletter: site.newsletterLine,
  payment_badges: site.paymentBadges,
  hero: home.hero,
  sale: home.sale,
  made_to_measure: home.madeToMeasure,
  designer: home.designer,
  showroom: { ...home.showroom, ...site.showroom },
});

/** Each part before it is ever saved: the words and photos the site started with (FR-032). */
export const startValues: PartValues = {
  ...partsOf(siteContent, homeContent),
  ...pagesStart,
  seller: sellerStart,
};

/** One thing that keeps a part from being saved: where it is in the value, and what it is. */
export interface Missing {
  path: string;
  message: string;
}

/** What one entry of a list is called; every other list is of links. */
const ENTRY: Record<string, string> = {
  slides: "Slide",
  photos: "Photo",
  lines: "Line",
  parts: "Part",
};

/** What this place of a part lacks, as its page says it: "Slide 2: the Arabic line is missing". */
export function missingAt(path: PropertyKey[], what: string): Missing {
  const at = path.findIndex((step) => typeof step === "number");
  const entry = ENTRY[String(path[at - 1])] ?? "Link";
  return {
    path: path.join("."),
    message:
      at === -1
        ? `${what.charAt(0).toUpperCase()}${what.slice(1)}`
        : `${entry} ${String((path[at] as number) + 1)}: ${what}`,
  };
}

/** The part's value as it is kept, or everything it lacks. */
export function readPart<P extends Part>(
  part: P,
  value: unknown,
): { value: PartValues[P] } | { missing: Missing[] } {
  const read = partSchemas[part].safeParse(value);
  return read.success
    ? { value: read.data as PartValues[P] }
    : { missing: read.error.issues.map(({ path, message }) => missingAt(path, message)) };
}

/** The smallest photo that stays sharp in each place, in pixels. */
export const photoSizes = {
  hero: { width: 1600, height: 1000 },
  sale: { width: 1600, height: 1000 },
  made_to_measure: { width: 1600, height: 1000 },
  designer: { width: 1000, height: 1250 },
  showroom: { width: 1600, height: 900 },
} satisfies Partial<Record<HomePart, { width: number; height: number }>>;
export type PhotoPart = keyof typeof photoSizes;
