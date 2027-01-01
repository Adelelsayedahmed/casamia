import { describe, expect, it } from "vitest";
import {
  contentOf,
  isPart,
  homeParts,
  pagesParts,
  type Part,
  type PartValues,
  partSchemas,
  photoSizes,
  readPart,
  savedContentSchema,
  startValues,
} from "./parts";
import { pageParts } from "./pages";
import { homeContentSchema, siteContentSchema } from "./schema";
import { homeContent, siteContent } from "./start";

// T083, data-model.md D41 `site_content.part`: the homepage's content in twelve parts, each with its
// own rules, together exactly what the storefront draws (all but the reviews, which customers
// write); and what a part lacks, named as its form names it (FR-029).
describe("the parts", () => {
  it("are the homepage's twelve of the data model, and the pages' ten", () => {
    expect(pagesParts).toEqual([...pageParts, "seller"]);
    expect(Object.keys(partSchemas)).toEqual([...homeParts, ...pagesParts]);
    expect(homeParts).toEqual([
      "top_bar",
      "header_links",
      "help_links",
      "more_links",
      "contact",
      "newsletter",
      "payment_badges",
      "hero",
      "sale",
      "made_to_measure",
      "designer",
      "showroom",
    ]);
    for (const part of ["hero", "page_terms", "seller"]) expect(isPart(part)).toBe(true);
    for (const other of ["reviews", "photos", "toString", ""]) expect(isPart(other)).toBe(false);
  });

  it("start with today's words and photos, each as its rules want it", () => {
    for (const part of [...homeParts, ...pagesParts]) {
      expect(readPart(part, startValues[part]), part).toEqual({ value: startValues[part] });
    }
  });

  it("are together the site's content and the homepage's, without the reviews", () => {
    const { reviews, ...home } = homeContent;
    expect(reviews.length).toBeGreaterThan(0);
    expect(contentOf(startValues)).toEqual({ site: siteContent, home });
    expect(savedContentSchema.parse(contentOf(startValues))).toEqual({ site: siteContent, home });
    // Every field of both shapes is in a part: none can only be changed in the code.
    expect(Object.keys(savedContentSchema.shape.site.shape)).toEqual(
      Object.keys(siteContentSchema.shape),
    );
    expect(Object.keys(savedContentSchema.shape.home.shape)).toEqual(
      Object.keys(homeContentSchema.shape).filter((key) => key !== "reviews"),
    );
  });

  it("put a changed part in its place, and a sale taken off", () => {
    const { showroom } = startValues;
    const changed: PartValues = {
      ...startValues,
      sale: null,
      showroom: { ...showroom, address: null, hours: { en: "By appointment", ar: "بموعد" } },
    };
    const { site, home } = contentOf(changed);
    expect(home.sale).toBeNull();
    expect(site.showroom).toEqual({
      address: null,
      hours: { en: "By appointment", ar: "بموعد" },
    });
    expect(home.showroom).toEqual({ image: showroom.image, line: showroom.line });
  });

  it("know the size of photo each place needs, for every part that has one", () => {
    const withPhoto = homeParts.filter((part) =>
      JSON.stringify(startValues[part]).includes('"src"'),
    );
    expect(Object.keys(photoSizes)).toEqual(withPhoto);
  });
});

describe("what a part lacks", () => {
  const lacks = <P extends Part>(part: P, change: (value: PartValues[P]) => unknown) => {
    const read = readPart(part, change(structuredClone(startValues[part])));
    return "missing" in read ? read.missing : [];
  };
  const none = { en: "", ar: "" };
  const image = { src: "", alt: none };

  it("keeps a part without the spaces around its words", () => {
    expect(readPart("newsletter", { en: " News ", ar: " أخبار\n" })).toEqual({
      value: { en: "News", ar: "أخبار" },
    });
    expect(partSchemas.newsletter.safeParse({ en: " ", ar: "أخبار" }).success).toBe(false);
  });

  it("is named by its slide, photo, line or link", () => {
    expect(
      lacks("hero", (hero) => {
        const [first, second, ...rest] = hero.slides as [
          (typeof hero.slides)[number],
          (typeof hero.slides)[number],
        ];
        const changed = { ...second, caption: { ...second.caption, ar: " " } };
        return { ...hero, slides: [first, changed, ...rest, { image, caption: none }] };
      }),
    ).toEqual([
      { path: "slides.1.caption.ar", message: "Slide 2: the Arabic line is missing" },
      { path: "slides.4.image.src", message: "Slide 5: the photo is missing" },
      {
        path: "slides.4.image.alt.en",
        message: "Slide 5: the English description of the photo is missing",
      },
      {
        path: "slides.4.image.alt.ar",
        message: "Slide 5: the Arabic description of the photo is missing",
      },
      { path: "slides.4.caption.en", message: "Slide 5: the English line is missing" },
      { path: "slides.4.caption.ar", message: "Slide 5: the Arabic line is missing" },
    ]);
    expect(lacks("top_bar", (bar) => ({ saleLine: null, lines: [none, ...bar.lines] }))).toEqual([
      { path: "lines.0.en", message: "Line 1: the English text is missing" },
      { path: "lines.0.ar", message: "Line 1: the Arabic text is missing" },
    ]);
    expect(
      lacks("help_links", (links) => [
        ...links.slice(0, 5),
        { label: { en: "Care", ar: "" }, href: "" },
        { label: { en: "Care", ar: "العناية" }, href: "care" },
      ]),
    ).toEqual([
      { path: "5.label.ar", message: "Link 6: the Arabic name is missing" },
      { path: "5.href", message: "Link 6: the link is missing" },
      {
        path: "6.href",
        message: "Link 7: the link starts with / for a page of the shop, or with https://",
      },
    ]);
  });

  it("is named by itself when the part has one of it", () => {
    const named = (path: string, message: string) => [{ path, message }];
    expect(lacks("hero", (hero) => ({ ...hero, line: { ...hero.line, ar: "" } }))).toEqual(
      named("line.ar", "The Arabic headline is missing"),
    );
    expect(lacks("hero", (hero) => ({ ...hero, slides: [] }))).toEqual(
      named("slides", "At least one slide is needed"),
    );
    expect(
      lacks("sale", (sale) => ({
        ...sale,
        label: { en: "Sale", ar: "" },
        title: { en: "", ar: "تخفيضات" },
        linkText: { en: "Shop", ar: "" },
        photos: [],
        endDate: "2027-02-30",
      })),
    ).toEqual([
      { path: "label.ar", message: "The Arabic label is missing" },
      { path: "title.en", message: "The English title is missing" },
      { path: "linkText.ar", message: "The Arabic text of the link is missing" },
      { path: "photos", message: "At least one photo is needed" },
      { path: "endDate", message: "The last day is not a day of the calendar" },
    ]);
    // One language filled where both may be empty.
    expect(
      lacks("top_bar", (bar) => ({ ...bar, saleLine: { en: "The Winter Sale", ar: "" } })),
    ).toEqual(named("saleLine.ar", "The Arabic sale line is missing"));
    expect(
      lacks("showroom", (showroom) => ({
        ...showroom,
        address: { en: "", ar: "شارع" },
        hours: { en: "Every day", ar: "" },
      })),
    ).toEqual([
      { path: "address.en", message: "The English address is missing" },
      { path: "hours.ar", message: "The Arabic text of the opening hours is missing" },
    ]);
    expect(
      lacks("designer", (designer) => ({ ...designer, quote: none, by: none, text: none })).map(
        ({ message }) => message,
      ),
    ).toEqual([
      "The English quote is missing",
      "The Arabic quote is missing",
      "The English name under the quote is missing",
      "The Arabic name under the quote is missing",
      "The English text is missing",
      "The Arabic text is missing",
    ]);
    expect(lacks("contact", () => ({ whatsapp: "010 1234", instagram: "@casamia" }))).toEqual([
      {
        path: "whatsapp",
        message: "The WhatsApp number is digits only, with the country code, such as 201234567890",
      },
      {
        path: "instagram",
        message: "The Instagram account is its name only, such as casamia.home",
      },
    ]);
  });
});
