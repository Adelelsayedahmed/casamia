import { type Seller, sellerStart } from "@casamia/site-content";
import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import { loadTexts } from "../format";
import { GoodToKnow, type GoodToKnowProps } from "../good-to-know";
import { sofa } from "./example-order";

// Feature 006 T021, FR-011, contracts/pages.md "The order's terms": the end of "Order placed" says
// how long the order can be changed and returned, by what it holds, its warranty, where the full
// words are, and who sells.
const throwReady = { ...sofa, title: "Akhmim throw", madeToOrder: false, leadTimeWeeks: null };
const seller: Seller = {
  ...sellerStart,
  name: { en: "Casamia Furniture", ar: "كازاميا للأثاث" },
  address: { en: "12 Workshop Road, Damietta", ar: "12 طريق الورش، دمياط" },
  phone: "+201012345678",
  email: "hello@casamia.example",
  register: "123456",
  tax: "111-222-333",
};
const html = (changes: Partial<GoodToKnowProps> = {}) =>
  render(
    <GoodToKnow
      locale="en"
      lines={[sofa]}
      shop="https://casamia.example"
      seller={seller}
      {...changes}
    />,
  );
const textOf = async (changes: Partial<GoodToKnowProps> = {}) =>
  (await html(changes))
    .replace(/<!--.*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ");

describe("Good to know", () => {
  beforeAll(loadTexts);

  it("says how long a change, a return of something wrong and the warranty are", async () => {
    const text = await textOf();
    expect(text).toContain("You can correct or change your order within 7 working days");
    expect(text).toContain(
      "If something is faulty, damaged or not what you ordered, you can return it within 30 days of its delivery, at no cost to you.",
    );
    expect(text).toContain("a warranty of 2 years");
  });

  it.each([
    [
      "en",
      "If you change your mind, you can return your order within 14 days of its delivery",
      "Your order is made for you, so it can't be returned because of a change of mind.",
      "you can return what is ready to ship within 14 days of its delivery, unused and as it came. What we make for you can't be returned for that reason: Nile sofa and Siwa bench.",
    ],
    [
      "ar",
      "يمكنك إرجاع طلبك خلال 14 يومًا من وصوله",
      "طلبك مصنوع لك، لذلك لا يمكن إرجاعه بسبب تغيير الرأي.",
      "يمكنك إرجاع القطع الجاهزة للشحن خلال 14 يومًا من وصولها، دون استعمال وكما استلمتها. أما ما نصنعه لك فلا يمكن إرجاعه لهذا السبب: Nile sofa وSiwa bench.",
    ],
  ] as const)("says what a change of mind allows (%s)", async (locale, stock, made, both) => {
    const bench = { ...sofa, title: "Siwa bench" };
    const fromStock = await textOf({ locale, lines: [throwReady] });
    expect(fromStock).toContain(stock);
    const allMade = await textOf({ locale, lines: [sofa, bench] });
    expect(allMade).toContain(made);
    // Each piece is named once, however many lines it has.
    const mixed = await textOf({ locale, lines: [sofa, throwReady, bench, sofa] });
    expect(mixed).toContain(both);
    for (const [text, others] of [
      [fromStock, [made, both]],
      [allMade, [stock, both]],
      [mixed, [stock, made]],
    ] as const) {
      for (const other of others) expect(text).not.toContain(other);
    }
  });

  it.each(["en", "ar"] as const)(
    "links to the pages in the order's language (%s)",
    async (locale) => {
      const page = await html({ locale });
      const links = [...page.matchAll(/href="(https:\/\/casamia\.example[^"]*)"/g)].map(
        ([, to]) => to,
      );
      expect(links).toEqual(
        ["/terms", "/help/returns", "/help/warranty", "/help/cancellations"].map(
          (path) => `https://casamia.example/${locale}${path}`,
        ),
      );
    },
  );

  it("names the seller, its numbers left to right", async () => {
    const text = await textOf();
    expect(text).toContain(
      "The seller Name Casamia Furniture Address 12 Workshop Road, Damietta Phone +201012345678 Email hello@casamia.example Commercial register 123456 Tax card 111-222-333",
    );
    const arabic = await html({ locale: "ar" });
    expect(arabic).toContain("كازاميا للأثاث");
    expect(arabic).toContain('<span dir="ltr">111-222-333</span>');
  });

  it("leaves out what the owner has not entered, and the whole part when nothing is", async () => {
    const text = await textOf({ seller: { ...seller, address: null, register: "", tax: "" } });
    expect(text).toContain("The seller Name Casamia Furniture Phone +201012345678");
    for (const label of ["Address", "Commercial register", "Tax card"]) {
      expect(text).not.toContain(label);
    }
    expect(await textOf({ seller: sellerStart })).not.toContain("The seller");
  });
});
