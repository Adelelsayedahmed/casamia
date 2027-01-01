// Every text a customer can meet, in the order they meet it (feature 006, FR-037): read from the
// shop's own files each time, so the sheet is never out of date. A text that is in no group here
// fails words.test.ts. The back office's words, and the emails to the team, stay in English and are
// not among them.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { startValues } from "@casamia/site-content";
import { STARTING_CATEGORIES } from "../../../apps/backend/src/scripts/seed-data/categories.ts";
import { GOVERNORATES } from "../../../apps/backend/src/scripts/seed-data/governorates.ts";

export interface Text {
  /** Its name, to ask for a change by, such as "checkout.place". */
  name: string;
  en: string;
  ar: string;
}
export interface Section {
  title: string;
  /** Whether it can be changed in the back office, where it may say something else by now. */
  owned: boolean;
  /** Whether its texts are written as messages, with {names} the shop fills in. */
  messages: boolean;
  texts: Text[];
}
export interface Group {
  title: string;
  sections: Section[];
}

type Node = string | readonly Node[] | { readonly [key: string]: Node };
type Languages = Record<"en" | "ar", Record<string, Node>>;

const root = new URL("../../../", import.meta.url);
const messagesIn = (folder: string): Languages => {
  const read = (language: string) =>
    JSON.parse(readFileSync(new URL(`${folder}/${language}.json`, root), "utf8")) as Record<
      string,
      Node
    >;
  return { en: read("en"), ar: read("ar") };
};
const { startValues: start } = createRequire(import.meta.url)("@casamia/site-content") as {
  startValues: typeof startValues;
};

/** The shop's own texts, by where they are kept. */
export const SOURCES = {
  site: messagesIn("apps/storefront/src/messages"),
  email: messagesIn("apps/backend/src/emails/messages"),
  content: start as unknown as Record<string, unknown>,
  names: {
    categories: STARTING_CATEGORIES.map(({ handle, name, nameAr }) => ({
      name: handle,
      en: name,
      ar: nameAr,
    })),
    governorates: GOVERNORATES.map(({ isoCode, name, nameAr }) => ({
      name: isoCode,
      en: name,
      ar: nameAr,
    })),
  } as Record<string, Text[]>,
};
export type Source = keyof typeof SOURCES;

/** The parts of each page, with what they are called on the sheet. */
export const GROUPS: [title: string, sections: [source: Source, key: string, title: string][]][] = [
  [
    "On every page",
    [
      ["content", "top_bar", "The line above the menu"],
      ["site", "topBar", "The line above the menu: its link"],
      ["content", "header_links", "The menu's own links"],
      ["site", "header", "The menu"],
      ["names", "categories", "The categories"],
      ["site", "search", "Searching"],
      ["site", "language", "The other language"],
      ["site", "cookies", "The cookie notice"],
      ["content", "newsletter", "The newsletter's line"],
      ["site", "newsletter", "The newsletter"],
      ["content", "help_links", "The foot of the page: help"],
      ["content", "more_links", "The foot of the page: more"],
      ["content", "contact", "WhatsApp and Instagram"],
      ["site", "footer", "The foot of the page"],
      ["site", "a11y", "Read aloud to people who can't see the page"],
    ],
  ],
  [
    "Homepage",
    [
      ["content", "hero", "The opening photos"],
      ["content", "sale", "The sale"],
      ["content", "made_to_measure", "Made to measure"],
      ["content", "designer", "The designer"],
      ["content", "showroom", "The showroom"],
      ["site", "home", "Around them"],
      ["site", "booking", "Booking a consultation"],
    ],
  ],
  [
    "The shop",
    [
      ["site", "shop", "The lists of pieces"],
      ["site", "looks", "Shop the look"],
      ["site", "product", "A piece's page"],
      ["site", "wishlist", "The wishlist"],
    ],
  ],
  [
    "Buying",
    [
      ["site", "bag", "The bag"],
      ["site", "checkout", "Checkout"],
      ["names", "governorates", "The governorates"],
      ["site", "payWays", "Ways to pay"],
      ["site", "paying", "While a payment is confirmed"],
      ["site", "order", "An order's page"],
      ["site", "pay", "A payment the team asks for"],
    ],
  ],
  [
    "The account",
    [
      ["site", "account", "Signing in, and the account"],
      ["site", "addresses", "Saved addresses"],
    ],
  ],
  [
    "Help and policies",
    [
      ["content", "page_delivery", "Delivery"],
      ["content", "page_returns", "Returns"],
      ["content", "page_warranty", "Warranty"],
      ["content", "page_payment", "Payment"],
      ["content", "page_cancellations", "Cancellations"],
      ["content", "page_made_to_measure", "Made-to-measure orders"],
      ["content", "page_care", "Care"],
      ["content", "page_privacy", "Privacy"],
      ["content", "page_terms", "Terms"],
      ["content", "seller", "Who sells"],
      ["site", "page", "Around these pages"],
    ],
  ],
  [
    "When something is not there",
    [
      ["site", "comingSoon", "Coming soon"],
      ["site", "notFound", "No such page"],
      ["site", "error", "Something went wrong"],
    ],
  ],
  ["In Google and in shared links", [["site", "meta", "The shop's name and line"]]],
  [
    "Emails",
    [
      ["email", "common", "In every email"],
      ["email", "signInLink", "The link to sign in"],
      ["email", "welcome", "Welcome to the newsletter"],
      ["email", "consultation", "A consultation"],
      ["email", "orderPlaced", "An order is placed"],
      ["email", "goodToKnow", "Good to know, under an order"],
      ["email", "paymentRequested", "A payment is asked for"],
      ["email", "paymentReceived", "A payment has come in"],
      ["email", "ways", "Ways to pay"],
      ["email", "orderInProduction", "An order is being made"],
      ["email", "orderReady", "An order is ready"],
      ["email", "deliveryDay", "The day of a delivery"],
      ["email", "orderDelivered", "An order is delivered"],
      ["email", "cancelReceived", "A cancellation is asked for"],
      ["email", "cancelDeclined", "A cancellation is declined"],
      ["email", "orderCancelled", "An order is cancelled"],
      ["email", "returnAccepted", "A return is accepted"],
      ["email", "returnDeclined", "A return is declined"],
      ["email", "refund", "Money goes back"],
      ["email", "refundWays", "How money goes back"],
    ],
  ],
];

/** The texts under a place of the messages, each with its Arabic at the same place. */
function messagesAt(name: string, en: Node, ar: Node): Text[] {
  if (typeof en === "string") return [{ name, en, ar: ar as string }];
  return Object.entries(en).flatMap(([key, node]) =>
    messagesAt(`${name}.${key}`, node, (ar as Record<string, Node>)[key] as Node),
  );
}

/** The texts in both languages anywhere in a part's starting value. */
function pairsIn(name: string, value: unknown): Text[] {
  if (typeof value !== "object" || value === null) return [];
  const { en, ar } = value as Record<string, unknown>;
  if (typeof en === "string" && typeof ar === "string") return [{ name, en, ar }];
  return Object.entries(value).flatMap(([key, inner]) => pairsIn(`${name}.${key}`, inner));
}

function textsOf(source: Source, key: string): Text[] {
  if (source === "content") return pairsIn(key, SOURCES.content[key]);
  if (source === "names") {
    return (SOURCES.names[key] as Text[]).map((text) => ({ ...text, name: `${key}.${text.name}` }));
  }
  const { en, ar } = SOURCES[source];
  const place = source === "email" ? `email.${key}` : key;
  return messagesAt(place, en[key] as Node, ar[key] as Node);
}

/** Every text, in the order of GROUPS. A part without words of its own, such as a number, is left out. */
export const shopWords = (): Group[] =>
  GROUPS.map(([title, sections]) => ({
    title,
    sections: sections
      .map(([source, key, name]) => ({
        title: name,
        owned: source === "content" || source === "names",
        messages: source === "site" || source === "email",
        texts: textsOf(source, key),
      }))
      .filter(({ texts }) => texts.length > 0),
  }));
