import { describe, expect, it } from "vitest";
import { linksIn, pageParts, pagePaths, type PagePart, plainText } from "./pages";
import { PAGES_WRITTEN, pagesStart, sellerStart } from "./pages-start";

// Feature 006 T005, FR-001, FR-002, FR-036, contracts/pages.md "What the starting words must say".
// The shop's own numbers in them are held to the code's by the backend's page-words.unit.spec.ts.
type Language = "en" | "ar";
const languages: Language[] = ["en", "ar"];
/** A whole page as one line in one language. */
const wordsOf = (part: PagePart, language: Language) =>
  [
    pagesStart[part].title[language],
    ...pagesStart[part].parts.flatMap(({ heading, text }) => [
      heading[language],
      plainText(text[language]),
    ]),
  ].join(" ");

/** What each page must say, in each language. */
const MUST: Record<PagePart, Record<Language, string[]>> = {
  page_delivery: {
    en: [
      "Anywhere in Egypt",
      "one delivery fee",
      "VAT included",
      "arrives together",
      "call you",
      "installs them",
      "courier",
    ],
    ar: [
      "أي مكان في مصر",
      "رسوم توصيل واحدة",
      "شاملة ضريبة القيمة المضافة",
      "معًا",
      "نتصل بك",
      "ويركّبها",
      "شركة شحن",
    ],
  },
  page_returns: {
    en: [
      "14 days",
      "unused",
      "made for your order",
      "30 days",
      "Ask to return",
      "within 7 days",
      "otherwise by bank transfer",
      "5 to 14 working days",
    ],
    ar: [
      "14 يومًا",
      "دون استعمال",
      "صنعناها لطلبك",
      "30 يومًا",
      "طلب إرجاع",
      "خلال 7 أيام",
      "وإلا فبتحويل بنكي",
      "5 إلى 14 يوم عمل",
    ],
  },
  page_warranty: {
    en: [
      "furniture and mattresses",
      "2 years",
      "deliver",
      "30 days",
      "cost you nothing",
      "accidents",
    ],
    ar: ["الأثاث والمراتب", "عامين", "التوصيل", "30 يومًا", "لا تدفع شيئًا", "الحوادث"],
  },
  page_payment: {
    en: [
      "Paymob",
      "full price",
      "Cash on delivery",
      "never reaches us",
      "14% VAT",
      "before we start",
    ],
    ar: ["Paymob", "كاملًا", "الدفع عند الاستلام", "لا يصل إلينا", "14%", "قبل أن نبدأ"],
  },
  page_cancellations: {
    en: [
      "Nothing is cancelled until we answer",
      "everything you paid",
      "up to 30%",
      "card or wallet",
      "5 to 14 working days",
    ],
    ar: ["لا يُلغى الطلب قبل ردنا", "كل ما دفعته", "30%", "البطاقة أو المحفظة", "5 إلى 14 يوم عمل"],
  },
  page_made_to_measure: {
    en: [
      "Custom size",
      "the price you pay",
      "how many weeks",
      "with these only",
      "can't be returned",
    ],
    ar: ["مقاس خاص", "السعر الذي تدفعه", "كم أسبوع", "نعمل بها وحدها", "لا تُرجع"],
  },
  page_care: {
    en: ["Linen, cotton and wool", "Leather", "Wood and stone", "Mattresses"],
    ar: ["الكتان والقطن والصوف", "الجلد", "الخشب والحجر", "المراتب"],
  },
  page_privacy: {
    en: [
      "Paymob",
      "Oracle",
      "Cloudflare",
      "Resend",
      "WhatsApp, which belongs to Meta",
      "the address, to hold the meeting",
      "last four digits",
      "Google",
      "Meta's adverts",
      "6 working days",
      "erase it",
    ],
    ar: [
      "Paymob",
      "Oracle",
      "Cloudflare",
      "Resend",
      "واتساب، وهو تابع لشركة Meta",
      "والعنوان إذا كانت الزيارة",
      "آخر أربعة أرقام",
      "Google",
      "إعلانات Meta",
      "6 أيام عمل",
      "نحذفه",
    ],
  },
  page_terms: {
    en: ["seller", "Place order", "7 working days", "14% VAT", "laws of Egypt"],
    ar: ["البائع", "تأكيد الطلب", "7 أيام عمل", "14%", "لقوانين جمهورية مصر العربية"],
  },
};

describe("the starting words", () => {
  it.each(pageParts)("of %s say what they must, in both languages", (part) => {
    for (const language of languages) {
      for (const said of MUST[part][language]) expect(wordsOf(part, language)).toContain(said);
    }
  });

  it("have the same lists, paragraphs and links in both languages", () => {
    const shape = (text: string) =>
      text.split("\n").map((line) => (line === "" ? "" : line.startsWith("- ") ? "item" : "line"));
    for (const part of pageParts) {
      for (const { heading, text } of pagesStart[part].parts) {
        expect(shape(text.ar), `${part}, ${heading.en}`).toEqual(shape(text.en));
        expect(linksIn(text.ar), `${part}, ${heading.en}`).toEqual(linksIn(text.en));
      }
    }
  });

  it("link only to the other pages, and leave no mark of a link that is not one", () => {
    const pages: string[] = Object.values(pagePaths);
    for (const part of pageParts) {
      for (const language of languages) {
        for (const { text } of pagesStart[part].parts) {
          for (const href of linksIn(text[language])) {
            expect(pages, part).toContain(href);
            expect(href, `${part} links to itself`).not.toBe(pagePaths[part]);
          }
        }
        expect(wordsOf(part, language), part).not.toMatch(/[[\]]|\*\*|https?:/);
      }
    }
  });

  it("never name the city, and use no dash as a pause", () => {
    for (const part of pageParts) {
      expect(wordsOf(part, "en")).not.toMatch(/cairo| [–—-] /i);
      expect(wordsOf(part, "ar")).not.toMatch(/القاهرة| [–—-] /);
    }
  });

  it("know their day, and nothing of the seller", () => {
    expect(PAGES_WRITTEN).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Object.values(sellerStart).every((detail) => detail === null || detail === "")).toBe(
      true,
    );
  });
});
