// The parts of the site's content as the "Homepage content" page (feature 005, FR-028) and the "Pages"
// page (feature 006, FR-003) show them: what each is called, where it shows, and the fields of its
// form. What a field may hold is
// checked by the backend with packages/site-content; its message comes back beside the field.
import type { Part, PartValues } from "@casamia/site-content";

/** A part as the backend answers it (contracts/admin-api.md "Homepage content"). */
export interface SavedPart {
  part: Part;
  value: unknown;
  version: number;
  changedBy: string | null;
  changedAt: string | null;
}

export const CONTENT_PATH = "/admin/site-content";

/** `at` is the field's place in the part's value, or in its entry of a list; "" is the whole. */
export type Field = { at: string } & (
  | {
      /** A text in English and Arabic. */
      kind: "words";
      label: string;
      hint?: string;
      /** Several lines to type in; a number is how many show at once. */
      long?: boolean | number;
      /** Left out of the site while empty in both languages. */
      optional?: boolean;
    }
  | {
      kind: "text" | "link" | "day";
      label: string;
      hint: string;
      /** A day: what is said in place of the hint once it has passed in Egypt. */
      past?: string;
    }
  | { kind: "photo" | "badges" }
  | {
      /** Entries that are added, removed and moved, each with the same fields. */
      kind: "list";
      /** What one entry is called: "Slide" makes "Slide 2" and "Add a slide". */
      one: string;
      fields: Field[];
      blank: unknown;
      /** The site needs one: the last can't be removed. */
      needed?: boolean;
    }
  | {
      /** Shown on the site or not at all. */
      kind: "switch";
      label: string;
      hint: string;
      fields: Field[];
      blank: unknown;
    }
);

const BREAK = "A new line here starts a new line on the site.";
const words = { en: "", ar: "" };
const photo = { src: "", alt: words };

const links: Field = {
  at: "",
  kind: "list",
  one: "Link",
  blank: { label: words, href: "" },
  fields: [
    { at: "label", kind: "words", label: "Name" },
    {
      at: "href",
      kind: "link",
      label: "Link",
      hint: "Open the page on the site, copy its address and paste it here; one made just now opens after 5 minutes. An address elsewhere starts with https://",
    },
  ],
};

interface PartForm {
  name: string;
  about: string;
  fields: Field[];
}

/** One of the shop's pages: its title and its parts. */
const page = (name: string, about: string): PartForm => ({
  name,
  about,
  fields: [
    { at: "title", kind: "words", label: "Title" },
    {
      at: "parts",
      kind: "list",
      one: "Part",
      needed: true,
      blank: { heading: words, text: words },
      fields: [
        { at: "heading", kind: "words", label: "Heading" },
        {
          at: "text",
          kind: "words",
          label: "Text",
          long: 8,
          hint: "An empty line starts a new paragraph. Lines that start with “- ” make a list. A link is written [Returns](/help/returns).",
        },
      ],
    },
  ],
});

const NOT_SHOWN = "Empty: not shown.";

export const PARTS: Record<Part, PartForm> = {
  top_bar: {
    name: "Top bar",
    about: "The sale line and the lines that take turns above the menu",
    fields: [
      {
        at: "saleLine",
        kind: "words",
        label: "Sale line",
        optional: true,
        hint: "Shows first, with a link to the sale. It goes by itself after the sale's last day. Empty in both languages: none.",
      },
      {
        at: "lines",
        kind: "list",
        one: "Line",
        blank: words,
        fields: [{ at: "", kind: "words", label: "Text" }],
      },
    ],
  },
  header_links: {
    name: "Links in the menu",
    about: "Beside the rooms and the collections",
    fields: [links],
  },
  hero: {
    name: "Opening photos",
    about: "The large photos the homepage opens with, each with its line, and the headline",
    fields: [
      { at: "line", kind: "words", label: "Headline", long: true, hint: BREAK },
      {
        at: "slides",
        kind: "list",
        one: "Slide",
        needed: true,
        blank: { image: photo, caption: words },
        fields: [
          { at: "image", kind: "photo" },
          { at: "caption", kind: "words", label: "Line" },
        ],
      },
    ],
  },
  sale: {
    name: "Sale",
    about: "The sale's photos, title and last day",
    fields: [
      {
        at: "",
        kind: "switch",
        label: "Show a sale on the homepage",
        hint: "The sale line above the menu is in Top bar, and shows without a sale too: change or empty it there as well.",
        blank: {
          label: words,
          title: words,
          linkText: words,
          href: "/sale",
          photos: [photo],
          endDate: null,
        } satisfies PartValues["sale"],
        fields: [
          { at: "label", kind: "words", label: "Label", hint: "The small line over the title." },
          { at: "title", kind: "words", label: "Title", long: true, hint: BREAK },
          { at: "linkText", kind: "words", label: "Text of the link" },
          {
            at: "href",
            kind: "link",
            label: "Link",
            hint: "The sale's own page is /sale. For another, open it on the site, copy its address and paste it here.",
          },
          {
            at: "endDate",
            kind: "day",
            label: "Last day (optional)",
            hint: "The sale leaves the site at the end of that day, Egypt time. Empty: it stays until you take it off.",
            past: "That day has passed: the site shows neither the sale nor the sale line above the menu.",
          },
          {
            at: "photos",
            kind: "list",
            one: "Photo",
            needed: true,
            blank: photo,
            fields: [{ at: "", kind: "photo" }],
          },
        ],
      },
    ],
  },
  made_to_measure: {
    name: "Made to measure",
    about: "The photo and its line",
    fields: [
      { at: "line", kind: "words", label: "Line", long: true, hint: BREAK },
      { at: "image", kind: "photo" },
    ],
  },
  designer: {
    name: "Designer",
    about: "The photo, the quote and the text beside it",
    fields: [
      { at: "quote", kind: "words", label: "Quote", long: true },
      { at: "by", kind: "words", label: "Name under the quote" },
      { at: "text", kind: "words", label: "Text", long: true },
      { at: "image", kind: "photo" },
    ],
  },
  showroom: {
    name: "Showroom",
    about: "The photo, the line, the address and the opening hours",
    fields: [
      { at: "line", kind: "words", label: "Line", long: true },
      {
        at: "address",
        kind: "words",
        label: "Address",
        long: true,
        optional: true,
        hint: `${BREAK} Empty in both languages: not shown.`,
      },
      {
        at: "hours",
        kind: "words",
        label: "Opening hours",
        long: true,
        optional: true,
        hint: `${BREAK} Empty in both languages: not shown.`,
      },
      { at: "image", kind: "photo" },
    ],
  },
  more_links: {
    name: "More links",
    about: "In the footer, after the shop's groups",
    fields: [links],
  },
  help_links: { name: "Help links", about: "In the footer, under Help", fields: [links] },
  contact: {
    name: "WhatsApp and Instagram",
    about: "The number and the account, wherever the site shows them",
    fields: [
      {
        at: "whatsapp",
        kind: "text",
        label: "WhatsApp number",
        hint: "Digits only, with the country code, such as 201234567890. Empty: the site shows no WhatsApp link.",
      },
      {
        at: "instagram",
        kind: "text",
        label: "Instagram account",
        hint: "The name without @, such as casamia.home. Empty: the site shows no Instagram link.",
      },
    ],
  },
  newsletter: {
    name: "Newsletter line",
    about: "Over the newsletter's email field in the footer",
    fields: [{ at: "", kind: "words", label: "Line" }],
  },
  payment_badges: {
    name: "Payment logos",
    about: "The ways to pay shown at the end of the footer",
    fields: [{ at: "", kind: "badges" }],
  },
  page_delivery: page("Delivery", "Above the delivery fees, which are set in Delivery fees"),
  page_returns: page("Returns", "What can be returned, until when, and who pays for the trip"),
  page_warranty: page("Warranty", "What is covered, for how long, and how to ask"),
  page_payment: page("Payment", "The ways to pay, and what the prices include"),
  page_cancellations: page("Cancellation policy", "How to cancel, and what goes back"),
  page_made_to_measure: page("Made-to-measure orders", "Sizes, fabrics and measuring"),
  page_care: page("Care", "How to look after linen, leather, wood, stone and mattresses"),
  page_privacy: page("Privacy", "What the shop keeps about a customer, why, and their rights"),
  page_terms: page("Terms", "What a customer agrees to with an order"),
  seller: {
    name: "Seller's details",
    about: "Who sells, at the end of Terms and Privacy. The law asks a shop to show all of them",
    fields: [
      {
        at: "name",
        kind: "words",
        label: "Legal name",
        optional: true,
        hint: "As in the commercial register. Empty in both languages: not shown.",
      },
      {
        at: "address",
        kind: "words",
        label: "Address",
        long: true,
        optional: true,
        hint: "Empty in both languages: not shown.",
      },
      { at: "phone", kind: "text", label: "Phone", hint: `As it should show. ${NOT_SHOWN}` },
      { at: "email", kind: "text", label: "Email", hint: NOT_SHOWN },
      { at: "register", kind: "text", label: "Commercial register number", hint: NOT_SHOWN },
      { at: "tax", kind: "text", label: "Tax card number", hint: NOT_SHOWN },
    ],
  },
};

export interface Group {
  title: string;
  parts: Part[];
}

/** The homepage's parts in the order a visitor meets them. */
export const GROUPS: Group[] = [
  { title: "Top of every page", parts: ["top_bar", "header_links"] },
  {
    title: "Homepage",
    parts: ["hero", "sale", "made_to_measure", "designer", "showroom"],
  },
  {
    title: "Footer of every page",
    parts: ["newsletter", "more_links", "help_links", "contact", "payment_badges"],
  },
];

/** The shop's pages in the order of the footer. */
export const PAGE_GROUPS: Group[] = [
  {
    title: "Help",
    parts: [
      "page_delivery",
      "page_returns",
      "page_warranty",
      "page_payment",
      "page_cancellations",
      "page_made_to_measure",
      "page_care",
    ],
  },
  { title: "Terms and privacy", parts: ["page_terms", "page_privacy", "seller"] },
];

/** The value at a place such as "slides.1.caption"; "" is the whole. */
export function at(value: unknown, path: string): unknown {
  if (path === "") return value;
  return path
    .split(".")
    .reduce<unknown>((held, step) => (held as Record<string, unknown> | null)?.[step], value);
}

/** The value with something else at that place; the rest is kept as it is. */
export function put(value: unknown, path: string, next: unknown): unknown {
  if (path === "") return next;
  const [step, ...rest] = path.split(".") as [string, ...string[]];
  const within = put(at(value, step), rest.join("."), next);
  return Array.isArray(value)
    ? value.with(Number(step), within)
    : { ...(value as object), [step]: within };
}

export const place = (base: string, field: string) => [base, field].filter(Boolean).join(".");

/** "26 Dec 2026, 14:05", in Egypt. "Africa/Cairo" is only the time zone's identifier. */
const moment = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Cairo",
});

/** Who saved a part last, and when. */
export const savedOn = ({ changedBy, changedAt }: SavedPart): string =>
  changedAt === null
    ? "As the site started"
    : `${String(changedBy)} saved it on ${moment.format(new Date(changedAt))}`;
