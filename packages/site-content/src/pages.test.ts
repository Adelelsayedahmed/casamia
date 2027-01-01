import { describe, expect, it } from "vitest";
import {
  isPagePart,
  linksIn,
  pageParts,
  pagePaths,
  pagesPartSchemas,
  plainText,
  readText,
  sitePagesSchema,
  withLinks,
} from "./pages";
import { readPart } from "./parts";

// Feature 006 T003, data-model.md D44 (`page_*.title`, `page_*.parts.heading`, `page_*.parts.text`,
// `seller.*`), contracts/pages.md, research R2.
const both = (text: string) => ({ en: text, ar: `${text} ع` });
const page = (parts = 1) => ({
  title: both("Returns"),
  parts: Array.from({ length: parts }, () => ({ heading: both("When"), text: both("14 days") })),
});
const messages = (part: Parameters<typeof readPart>[0], value: unknown) => {
  const read = readPart(part, value);
  return "missing" in read ? read.missing.map(({ path, message }) => `${path}: ${message}`) : [];
};

describe("the nine pages", () => {
  it("have the addresses of the contract", () => {
    expect(pagePaths).toEqual({
      page_delivery: "/help/delivery",
      page_returns: "/help/returns",
      page_warranty: "/help/warranty",
      page_payment: "/help/payment",
      page_cancellations: "/help/cancellations",
      page_made_to_measure: "/help/made-to-measure",
      page_care: "/help/care",
      page_privacy: "/privacy",
      page_terms: "/terms",
    });
    expect(Object.keys(pagesPartSchemas)).toEqual([...pageParts, "seller"]);
    expect([isPagePart("page_terms"), isPagePart("seller"), isPagePart("hero")]).toEqual([
      true,
      false,
      false,
    ]);
  });

  it("are saved with a title and 1 to 30 parts", () => {
    expect(readPart("page_returns", page())).toEqual({ value: page() });
    expect(readPart("page_terms", page(30))).toEqual({ value: page(30) });
    expect(messages("page_returns", page(0))).toEqual(["parts: The page needs at least one part"]);
    expect(messages("page_returns", page(31))).toEqual(["parts: A page has at most 30 parts"]);
  });

  it("say which part lacks which language", () => {
    const value = page(2);
    value.parts[1] = { heading: { en: "Who pays", ar: " " }, text: { en: "", ar: "أنت" } };
    expect(messages("page_returns", { ...value, title: { en: "Returns", ar: "" } })).toEqual([
      "title.ar: The Arabic title is missing",
      "parts.1.heading.ar: Part 2: the Arabic heading is missing",
      "parts.1.text.en: Part 2: the English text is missing",
    ]);
  });

  it("keep to their lengths", () => {
    const long = {
      title: both("t".repeat(81)),
      parts: [{ heading: both("h".repeat(121)), text: both("x".repeat(5001)) }],
    };
    expect(messages("page_care", long)).toEqual([
      "title.en: The English title is longer than 80 characters",
      "title.ar: The Arabic title is longer than 80 characters",
      "parts.0.heading.en: Part 1: the English heading is longer than 120 characters",
      "parts.0.heading.ar: Part 1: the Arabic heading is longer than 120 characters",
      "parts.0.text.en: Part 1: the English text is longer than 5,000 characters",
      "parts.0.text.ar: Part 1: the Arabic text is longer than 5,000 characters",
    ]);
    const most = { title: { en: "t".repeat(80), ar: "ع".repeat(80) }, parts: page().parts };
    expect(readPart("page_care", most)).toEqual({ value: most });
  });
});

describe("a link typed in a page's text", () => {
  const typed = (en: string, ar = "نص") => ({
    ...page(),
    parts: [{ heading: both("Who"), text: { en, ar } }],
  });

  it("is refused when it would show as brackets on the site", () => {
    expect(
      messages(
        "page_care",
        typed("See [Returns](help/returns) and [x](//evil.example).", "[م](http://a.b)"),
      ),
    ).toEqual([
      "parts.0.text.en: Part 1: “help/returns” is not a link: one starts with / for a page of the shop, or with https://",
      "parts.0.text.en: Part 1: “//evil.example” is not a link: one starts with / for a page of the shop, or with https://",
      "parts.0.text.ar: Part 1: “http://a.b” is not a link: one starts with / for a page of the shop, or with https://",
    ]);
    const value = typed("See [Returns](/help/returns), [x](https://a.b/c) and (a) [b] (c).");
    expect(readPart("page_care", value)).toEqual({ value });
  });

  it("is refused when its two halves are apart, or its address has a space or a bracket", () => {
    for (const [half, before] of [
      ["See [Returns] (/help/returns).", "See [Returns]"],
      ["[the law]  (https://example.com)", "[the law]"],
      ["[x]()", "[x]"],
      ["[x](/help/ returns)", "[x]"],
      ["[oak](https://example.com/Oak_(wood))", "[oak]"],
      ["[Care](/help/care) [a [b]](/help/care)", "· [a [b]]"],
    ] as const) {
      expect(messages("page_care", typed(half)), half).toEqual([
        `parts.0.text.en: Part 1: “${before}” is not a link: write [words](/help/returns), with no space between the two and no space or bracket in the address`,
      ]);
    }
  });

  it("is refused when its https address can't be opened, or has a password in it", () => {
    for (const address of ["https://?", "https://[", "https://user:pw@example.com"]) {
      expect(messages("page_care", typed(`[x](${address})`)), address).toEqual([
        `parts.0.text.en: Part 1: “${address}” is not a link: one starts with / for a page of the shop, or with https://`,
      ]);
    }
  });
});

describe("the seller's details", () => {
  const none = { name: null, address: null, phone: "", email: "", register: "", tax: "" };
  const all = {
    name: both("Casamia for Furniture"),
    address: both("1 Example Street"),
    phone: "+20 2 1234-5678",
    email: "hello@example.com",
    register: "12345",
    tax: "123-456-789",
  };

  it("may each be left empty, and are kept as typed", () => {
    expect(readPart("seller", none)).toEqual({ value: none });
    expect(readPart("seller", all)).toEqual({ value: all });
    for (const key of ["phone", "email", "register", "tax"] as const) {
      expect(readPart("seller", { ...all, [key]: " " })).toEqual({ value: { ...all, [key]: "" } });
    }
  });

  it("are refused when they can't be right", () => {
    expect(
      messages("seller", { ...all, phone: "call us", email: "hello", register: "soon", tax: "-" }),
    ).toEqual([
      "phone: The phone is a number, such as +20 2 1234 5678",
      "email: The email is an address, such as hello@example.com",
      "register: The commercial register number has digits in it",
      "tax: The tax card number has digits in it",
    ]);
    expect(messages("seller", { ...all, name: { en: "Casamia", ar: "" } })).toEqual([
      "name.ar: The Arabic legal name is missing",
    ]);
    expect(messages("seller", { ...all, tax: "1".repeat(61) })).toHaveLength(1);
  });
});

describe("the text of a part", () => {
  it("has paragraphs after an empty line, and keeps a line break inside one", () => {
    expect(readText("One.\nStill one.\n\n\n Two. \r\n")).toEqual([
      { kind: "paragraph", spans: [{ text: "One.\nStill one." }] },
      { kind: "paragraph", spans: [{ text: "Two." }] },
    ]);
    expect(readText(" \n ")).toEqual([]);
  });

  it("has a list after another, with an empty line between them", () => {
    expect(readText("- a\n\n- b\n- \n- c").map((block) => block.kind)).toEqual(
      Array.from({ length: 3 }, () => "list"),
    );
  });

  it("has lists, beside a paragraph without an empty line too", () => {
    expect(readText("We need:\n- your order\n-  a photo\nThen we call.")).toEqual([
      { kind: "paragraph", spans: [{ text: "We need:" }] },
      { kind: "list", items: [[{ text: "your order" }], [{ text: "a photo" }]] },
      { kind: "paragraph", spans: [{ text: "Then we call." }] },
    ]);
    // As Word pastes them, and after the mark that keeps an Arabic line right to left.
    for (const typed of [
      "•\ta\n•\tb",
      "– a\n– b",
      "\u200f- a\n\u200f- b",
      " \u061c• a\n\u200e- b",
    ]) {
      expect(readText(typed), typed).toEqual([
        { kind: "list", items: [[{ text: "a" }], [{ text: "b" }]] },
      ]);
    }
    // A dash inside words is a dash.
    expect(readText("70-300 cm -5")).toEqual([
      { kind: "paragraph", spans: [{ text: "70-300 cm -5" }] },
    ]);
  });

  it("has links to pages of the shop and to https, and to nothing else", () => {
    expect(
      readText("See [Returns](/help/returns), or [the law](https://example.com/a?b=1)."),
    ).toEqual([
      {
        kind: "paragraph",
        spans: [
          { text: "See " },
          { text: "Returns", href: "/help/returns" },
          { text: ", or " },
          { text: "the law", href: "https://example.com/a?b=1" },
          { text: "." },
        ],
      },
    ]);
    for (const typed of [
      "[x](javascript:alert(1))",
      "[x](//evil.example)",
      "[x](http://example.com)",
      "[x](https://)",
      "[x]",
      "<a href='/'>x</a>",
      "**x** # x",
    ]) {
      expect(readText(typed), typed).toEqual([{ kind: "paragraph", spans: [{ text: typed }] }]);
    }
  });

  it("gives its links, lets them be changed, and reads as one plain line", () => {
    const text = "See [Returns](/help/returns).\n\n- [Care](/help/care)\n- wood";
    expect(linksIn(text)).toEqual(["/help/returns", "/help/care"]);
    expect(linksIn("none")).toEqual([]);
    expect(withLinks(text, (href) => `/en${href}`)).toBe(
      "See [Returns](/en/help/returns).\n\n- [Care](/en/help/care)\n- wood",
    );
    expect(plainText(text)).toBe("See Returns. Care wood");
    // One typed in full is changed too, before it is checked.
    expect(withLinks("[Care](http://localhost:3000/en/help/care)", () => "/help/care")).toBe(
      "[Care](/help/care)",
    );
  });
});

describe("what the site reads", () => {
  it("is every page with its version and day, and the seller", () => {
    const pages = Object.fromEntries(
      pageParts.map((part) => [part, { ...page(), version: 0, day: "2027-01-01" }]),
    );
    const seller = { name: null, address: null, phone: "", email: "", register: "", tax: "" };
    expect(sitePagesSchema.parse({ seller, pages })).toEqual({ seller, pages });
  });

  it("is still read when a page is missing, unknown, or saved before a rule was made stricter", () => {
    const seller = {
      name: null,
      address: null,
      phone: "call us",
      email: "",
      register: "",
      tax: "",
    };
    const old = {
      title: both("t".repeat(200)),
      parts: [{ heading: { en: "", ar: "" }, text: both("[x](http://a.b)") }],
      version: 3,
      day: "2027-01-01",
    };
    expect(
      sitePagesSchema.parse({ seller, pages: { page_returns: old, page_gifts: old } }),
    ).toEqual({ seller, pages: { page_returns: old } });
    for (const page of [{ ...old, parts: [] }, { ...old, day: "soon" }, { title: old.title }]) {
      expect(sitePagesSchema.safeParse({ seller, pages: { page_returns: page } }).success).toBe(
        false,
      );
    }
  });
});
