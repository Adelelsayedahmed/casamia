// The shop's policy and help pages and the seller's details (feature 006, data-model.md D44,
// contracts/pages.md): ten more parts of the content the owner edits. A page is a title and parts,
// each a heading and a text. A text is plain: an empty line starts a paragraph, lines that start with
// "- " make a list, and [words](/help/returns) makes a link. Nothing else in it is read as markup
// (research R2), so what is typed can never become HTML.
import { z } from "zod";
import { words } from "./schema";

/** Each page's part, in the order of the footer, and its address on the site. */
export const pagePaths = {
  page_delivery: "/help/delivery",
  page_returns: "/help/returns",
  page_warranty: "/help/warranty",
  page_payment: "/help/payment",
  page_cancellations: "/help/cancellations",
  page_made_to_measure: "/help/made-to-measure",
  page_care: "/help/care",
  page_privacy: "/privacy",
  page_terms: "/terms",
} as const;
export type PagePart = keyof typeof pagePaths;
export const pageParts = Object.keys(pagePaths) as PagePart[];
export const isPagePart = (part: string): part is PagePart => Object.hasOwn(pagePaths, part);

/** [words](address), whatever the address: as it may be typed. */
const TYPED_LINK = /\[([^\][\n]+)\]\(([^\s()]+)\)/g;
/** An address a link may have: a page of the shop, or https. */
const ADDRESS = /^(\/(?!\/)|https:\/\/.)/;

/** A page's text: each link typed in it must be one, as its brackets would show on the site. */
const pageText = words("text", 5000).superRefine((text, context) => {
  for (const language of ["en", "ar"] as const) {
    for (const [, , href] of text[language].matchAll(TYPED_LINK)) {
      if (ADDRESS.test(href as string)) continue;
      const message = `“${href as string}” is not a link: one starts with / for a page of the shop, or with https://`;
      context.addIssue({ code: "custom", path: [language], message });
    }
  }
});

export const pageSchema = z.object({
  title: words("title", 80),
  parts: z
    .array(z.object({ heading: words("heading", 120), text: pageText }))
    .min(1, "the page needs at least one part")
    .max(30, "a page has at most 30 parts"),
});
export type Page = z.infer<typeof pageSchema>;

/** One of the seller's details; "" until it is entered. */
const detail = (rule: RegExp, error: string) =>
  z
    .string()
    .trim()
    .max(60, error)
    .refine((typed) => typed === "" || rule.test(typed), error);

/** Who sells, as the law asks the shop to say (FR-005). What is not entered is left out. */
export const sellerSchema = z.object({
  name: words("legal name", 200).nullable(),
  address: words("address", 300).nullable(),
  phone: detail(/^\+?[\d ()-]{5,30}$/, "the phone is a number, such as +20 2 1234 5678"),
  email: detail(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "the email is an address, such as hello@example.com"),
  register: detail(/\d/, "the commercial register number has digits in it"),
  tax: detail(/\d/, "the tax card number has digits in it"),
});
export type Seller = z.infer<typeof sellerSchema>;

export const pagesPartSchemas = {
  ...(Object.fromEntries(pageParts.map((part) => [part, pageSchema])) as Record<
    PagePart,
    typeof pageSchema
  >),
  seller: sellerSchema,
};

/** A page as the site gets it: its words, which saving of them it is, and the day of it in Egypt. */
export const sitePageSchema = pageSchema.extend({ version: z.number(), day: z.iso.date() });
export type SitePage = z.infer<typeof sitePageSchema>;
export const sitePagesSchema = z.object({
  seller: sellerSchema,
  pages: z.record(z.enum(pageParts as [PagePart, ...PagePart[]]), sitePageSchema),
});
export type SitePages = z.infer<typeof sitePagesSchema>;

/** Some words of a text, and where they lead when they are a link. */
export interface Span {
  text: string;
  href?: string;
}
/** A paragraph, in which a line break is kept as "\n", or a list. */
export type Block = { kind: "paragraph"; spans: Span[] } | { kind: "list"; items: Span[][] };

function spansOf(line: string): Span[] {
  const spans: Span[] = [];
  let read = 0;
  for (const { 0: whole, 1: text, 2: href, index } of line.matchAll(TYPED_LINK)) {
    if (!ADDRESS.test(href as string)) continue;
    if (index > read) spans.push({ text: line.slice(read, index) });
    spans.push({ text: text as string, href });
    read = index + whole.length;
  }
  if (read < line.length) spans.push({ text: line.slice(read) });
  return spans;
}

const ITEM = /^\s*-\s+/;

/** A text of a page as its paragraphs, lists and links. */
export function readText(text: string): Block[] {
  const blocks: { kind: Block["kind"]; lines: string[] }[] = [];
  let open: Block["kind"] | null = null;
  for (const line of text.split(/\r?\n/)) {
    const words = line.replace(ITEM, "").trim();
    const kind = words === "" ? null : ITEM.test(line) ? "list" : "paragraph";
    if (kind !== null && kind === open) blocks.at(-1)?.lines.push(words);
    else if (kind !== null) blocks.push({ kind, lines: [words] });
    open = kind;
  }
  return blocks.map(({ kind, lines }) =>
    kind === "list"
      ? { kind, items: lines.map((line) => spansOf(line)) }
      : { kind, spans: spansOf(lines.join("\n")) },
  );
}

/** The text with each typed link's address changed by `change`. */
export const withLinks = (text: string, change: (href: string) => string): string =>
  text.replace(TYPED_LINK, (_link, words: string, href: string) => `[${words}](${change(href)})`);

/** Where the links of a text lead. */
export const linksIn = (text: string): string[] =>
  readText(text)
    .flatMap((block) => (block.kind === "list" ? block.items.flat() : block.spans))
    .flatMap(({ href }) => href ?? []);

/** The text without its markup, on one line: for search engines and shared links. */
export const plainText = (text: string): string =>
  readText(text)
    .flatMap((block) => (block.kind === "list" ? block.items : [block.spans]))
    .map((spans) => spans.map((span) => span.text).join(""))
    .join(" ")
    .replace(/\s+/g, " ");
