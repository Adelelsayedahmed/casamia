import { plainText, type PagePart, startValues } from "@casamia/site-content";
import { beforeAll, describe, expect, it } from "@jest/globals";
import { customerText, loadTexts } from "../../emails/format";
import { VAT_PERCENT } from "../bag-money";
import { KEPT_CAP_PERCENT } from "../order-money";
import { LAST_DAY, REFUND_DUE } from "../return-rules";

// Feature 006 T005, FR-002: the days and shares the policy pages start with are the ones the shop
// works by. Change a rule in the code, and the page that promises it fails here until it says so too.
const words = (page: PagePart, language: "en" | "ar") =>
  startValues[page].parts.map(({ text }) => plainText(text[language])).join(" ");

describe("the policy pages' numbers", () => {
  beforeAll(loadTexts);

  it("of a return are the code's", () => {
    const { changed_mind, faulty, wrong_piece } = LAST_DAY;
    expect(wrong_piece).toBe(faulty);
    const en = words("page_returns", "en");
    expect(en).toContain(`You have ${String(changed_mind)} days from the day a piece arrives`);
    expect(en).toContain(`not what you ordered, you have ${String(faulty)} days`);
    expect(en).toContain(`within ${String(REFUND_DUE)} days of the pieces coming back`);
    const ar = words("page_returns", "ar");
    expect(ar).toContain(`خلال ${String(changed_mind)} يومًا من يوم وصولها، دون استعمال`);
    expect(ar).toContain(`فيمكنك إرجاعها خلال ${String(faulty)} يومًا`);
    expect(ar).toContain(`خلال ${String(REFUND_DUE)} أيام من عودة القطع`);
  });

  it("of what a warranty adds to a return are the code's", () => {
    expect(words("page_warranty", "en")).toContain(
      `returned within ${String(LAST_DAY.faulty)} days if something is wrong`,
    );
    expect(words("page_warranty", "ar")).toContain(`خلال ${String(LAST_DAY.faulty)} يومًا`);
  });

  it("of the VAT in every price are the code's", () => {
    for (const page of ["page_payment", "page_terms"] as const) {
      for (const language of ["en", "ar"] as const) {
        expect(words(page, language)).toContain(`${String(VAT_PERCENT)}%`);
      }
    }
  });

  it("of when money shows are the emails'", () => {
    for (const [language, days] of [
      ["en", /\d+ to \d+ working days/],
      ["ar", /\d+ إلى \d+ يوم عمل/],
    ] as const) {
      const said = days.exec(customerText(language)("refund.whenPaymob"))?.[0] as string;
      expect(words("page_returns", language)).toContain(said);
      expect(words("page_cancellations", language)).toContain(said);
    }
  });

  // FR-011: the email an order's customer keeps says the same as the pages it links to.
  it('of a change to an order and of the warranty are the ones "Order placed" says', () => {
    for (const language of ["en", "ar"] as const) {
      const t = customerText(language);
      expect(words("page_terms", language)).toContain(t("goodToKnow.change"));
      expect(words("page_warranty", language)).toContain(t("goodToKnow.warranty"));
    }
  });

  it("of a cancelled order are the code's", () => {
    const most = `${String(KEPT_CAP_PERCENT)}%`;
    expect(words("page_cancellations", "en")).toContain(`we may keep up to ${most} of`);
    expect(words("page_cancellations", "ar")).toContain(`بما لا يزيد على ${most} من`);
  });
});
