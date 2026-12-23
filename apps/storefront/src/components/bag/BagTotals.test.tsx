import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { testBag, testLine } from "@/test/bag";
import { renderIn } from "@/test/intl";
import { BagTotals } from "./BagTotals";

// T016, contracts/pricing.md: the backend's amounts, the VAT they include, and Checkout, which
// waits while a piece can no longer be ordered (FR-008).
const rows = () =>
  [...document.querySelectorAll("dl > div")].map((row) =>
    [...row.children].map((cell) => cell.textContent),
  );
const draw = (locale: "en" | "ar", bag: ReturnType<typeof testBag>) =>
  renderIn(locale, <BagTotals bag={bag} onApplyCode={vi.fn()} onRemoveCode={vi.fn()} />);
const lines = [
  testLine(),
  testLine({ id: "cali_2", quantity: 2, unitPrice: 950, lineTotal: 1_900 }),
];

describe("BagTotals", () => {
  it.each([
    [
      "en",
      [
        ["Pieces (3)", "EGP 69,900"],
        ["Delivery", "Added at checkout"],
        ["Total", "EGP 69,900"],
      ],
      "Includes EGP 8,584 VAT (14%)",
      "Checkout",
    ],
    [
      "ar",
      [
        ["القطع (3)", "69,900 ج.م"],
        ["التوصيل", "يُضاف عند إتمام الطلب"],
        ["الإجمالي", "69,900 ج.م"],
      ],
      "شامل ضريبة القيمة المضافة 8,584 ج.م (14%)",
      "إتمام الطلب",
    ],
  ] as const)("adds up the pieces (%s)", (locale, expected, vat, checkout) => {
    draw(locale, testBag({ lines }));
    expect(rows()).toEqual(expected);
    expect(screen.getByText(vat)).toBeTruthy();
    expect(screen.getByRole("link", { name: checkout }).getAttribute("href")).toBe(
      `/${locale}/checkout`,
    );
  });

  it.each([
    ["en", ["Code SHOWROOM10", "− EGP 6,990"], "Code"],
    ["ar", ["كود SHOWROOM10", "− 6,990 ج.م"], "كود الخصم"],
  ] as const)(
    "opens with the code field, and shows a code's discount (%s)",
    (locale, row, label) => {
      draw(
        locale,
        testBag({ lines, coupon: { code: "SHOWROOM10", discount: 6_990 }, total: 62_910 }),
      );
      expect(rows()[1]).toEqual(row);
      expect(screen.getByLabelText(label)).toBeTruthy();
    },
  );

  it("counts only the pieces that can be ordered, and holds Checkout until the rest go", () => {
    const sold = testLine({ id: "cali_sold", unavailable: "sold_out", lineTotal: 14_900 });
    draw("en", testBag({ lines: [...lines, sold] }));
    expect(rows()[0]).toEqual(["Pieces (3)", "EGP 69,900"]);
    expect(screen.getByText("Remove the pieces marked above to check out.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Checkout" })).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Checkout" }).disabled).toBe(true);
  });
});
