import { act, fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { testLine } from "@/test/bag";
import { messages, renderIn } from "@/test/intl";
import type { Locale } from "@/i18n/locales";
import { Place } from "./Place";

// T047, FR-013–FR-015, SC-004: "Your order" with "Place order", which waits while the shop answers
// and sends one request on a double press; a changed total is shown with what went wrong.
const rows = () =>
  [...document.querySelectorAll("dl > div")].map((row) =>
    [...row.children].map((cell) => cell.textContent),
  );
const sofa = { ...testLine({ leadTimeWeeks: 6 }), key: "cali_sofa" };

function draw(
  locale: Locale,
  more: Partial<Parameters<typeof Place>[0]> = {},
  onPlace: () => Promise<void> = () => Promise.resolve(),
) {
  return renderIn(
    locale,
    <Place
      lines={[sofa]}
      together={null}
      pieces={68_000}
      coupon={null}
      deliveryFee={1_500}
      deliveryWaived={false}
      codeField={null}
      total={69_500}
      vat={8_535}
      problem={null}
      canPlace
      onPlace={onPlace}
      {...more}
    />,
  );
}

describe("Place", () => {
  // T023 (feature 004): paying online, the button says it goes on to pay.
  it.each([
    ["en", "Place order and pay"],
    ["ar", "تأكيد الطلب والدفع"],
  ] as const)("says Place order and pay when paying online (%s)", (locale, name) => {
    draw(locale, { online: true });
    expect(screen.getByRole("button", { name })).toBeTruthy();
  });

  it.each([
    [
      "en",
      [
        ["Pieces (1)", "EGP 68,000"],
        ["Delivery", "EGP 1,500"],
        ["Total", "EGP 69,500"],
      ],
      "Includes EGP 8,535 VAT (14%)",
      "Made to order, ready in about 6 weeks",
    ],
    [
      "ar",
      [
        ["القطع (1)", "68,000 ج.م"],
        ["التوصيل", "1,500 ج.م"],
        ["الإجمالي", "69,500 ج.م"],
      ],
      "شامل ضريبة القيمة المضافة 8,535 ج.م (14%)",
      null,
    ],
  ] as const)(
    "shows the order, the fee, the total and its VAT (%s)",
    (locale, expected, vat, made) => {
      draw(locale);
      const m = messages[locale].checkout;
      expect(screen.getByRole("heading", { name: m.order })).toBeTruthy();
      expect(screen.getByRole("heading", { name: "Nile sofa" })).toBeTruthy();
      expect(rows()).toEqual(expected);
      expect(screen.getByText(vat)).toBeTruthy();
      if (made !== null) expect(screen.getByText(made)).toBeTruthy();
      expect(screen.getByRole("button", { name: m.place })).toBeTruthy();
    },
  );

  it("says what is ready, what is made and in how many weeks, and that they arrive together", () => {
    const lines = [
      sofa,
      { ...testLine({ title: "Siwa cushion" }), key: "cali_cushion" },
      { ...testLine({ title: "Atlas chair", madeToOrder: true }), key: "cali_chair" },
    ];
    draw("en", { lines, together: "Your pieces arrive together." });
    const said = screen
      .getAllByRole("listitem")
      .map((line) => [...line.querySelectorAll("p")].at(-2)?.textContent);
    expect(said).toEqual([
      "Made to order, ready in about 6 weeks",
      "Ready to ship",
      "Made to order",
    ]);
    expect(screen.getByText("Your pieces arrive together.")).toBeTruthy();
  });

  it("shows a dash until a governorate with a fee is picked, and Free for 0", () => {
    const { unmount } = draw("en", { deliveryFee: null });
    expect(rows()[1]).toEqual(["Delivery", "—"]);
    unmount();
    draw("en", { deliveryFee: 0 });
    expect(rows()[1]).toEqual(["Delivery", "Free"]);
  });

  it.each([
    ["en", ["Code SHOWROOM10", "− EGP 6,800"], ["Delivery", "EGP 1,500 Free"], "EGP 1,500"],
    ["ar", ["كود SHOWROOM10", "− 6,800 ج.م"], ["التوصيل", "1,500 ج.م مجانًا"], "1,500 ج.م"],
  ] as const)(
    "shows a code's discount, and the fee an offer waived crossed out, then Free (%s)",
    (locale, code, delivery, crossed) => {
      draw(locale, {
        coupon: { code: "SHOWROOM10", discount: 6_800 },
        deliveryWaived: true,
        total: 61_200,
        codeField: <p>the code field</p>,
      });
      expect(rows()[1]).toEqual(code);
      expect(rows()[2]).toEqual(delivery);
      expect(document.querySelector("del")?.textContent).toBe(crossed);
      // The code field opens the summary, before the pieces.
      const field = screen.getByText("the code field");
      expect(
        field.compareDocumentPosition(screen.getByRole("heading", { name: "Nile sofa" })) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    },
  );

  it("shows each line's choice, custom size, quantity and readiness", () => {
    draw("en", {
      lines: [
        {
          ...testLine({
            id: "cali_bed",
            title: "Nile mattress",
            options: [],
            customSize: { lengthCm: 200, widthCm: 170, heightCm: null },
            quantity: 2,
            lineTotal: 40_000,
          }),
          key: "cali_bed",
        },
      ],
    });
    expect(screen.getByText("Custom size 170 × 200 cm")).toBeTruthy();
    expect(screen.getByText("Quantity 2")).toBeTruthy();
    expect(screen.getByText("Ready to ship")).toBeTruthy();
  });

  it("waits while the shop answers, and sends one request on a double press", async () => {
    let finish: () => void = () => undefined;
    const onPlace = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    draw("en", {}, onPlace);
    const button = screen.getByRole("button", { name: "Place order" });
    act(() => {
      fireEvent.click(button);
      fireEvent.click(button);
    });
    expect(onPlace).toHaveBeenCalledOnce();
    expect(button.textContent).toBe("Placing your order…");
    expect(button.hasAttribute("disabled")).toBe(true);
    await act(async () => {
      finish();
      await Promise.resolve();
    });
    expect(button.textContent).toBe("Place order");
    expect(button.hasAttribute("disabled")).toBe(false);
  });

  it("shows the changed total, the price before, and what went wrong", () => {
    draw("en", {
      lines: [{ ...sofa, lineTotal: 69_000, was: 68_000 }],
      pieces: 69_000,
      total: 70_500,
      vat: 8_658,
      problem: "The total has changed since you opened checkout.",
    });
    expect(rows()[2]).toEqual(["Total", "EGP 70,500"]);
    expect(screen.getByText("The price has changed. It was EGP 68,000.")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe(
      "The total has changed since you opened checkout.",
    );
  });

  // Feature 006 T022, FR-010.
  it.each([
    [
      "en",
      "By placing your order you agree to the terms (opens in a new tab) and the returns policy (opens in a new tab).",
      "Place order",
    ],
    [
      "ar",
      "بتأكيد الطلب، توافق على الشروط (تفتح في نافذة جديدة) وسياسة الإرجاع (تفتح في نافذة جديدة).",
      "تأكيد الطلب",
    ],
  ] as const)(
    "says above the button what placing the order agrees to, to read in a new tab (%s)",
    (locale, line, name) => {
      draw(locale);
      const links = screen.getAllByRole("link").filter((link) => link.hasAttribute("target"));
      expect(links.map((link) => [link.getAttribute("href"), link.getAttribute("target")])).toEqual(
        [
          [`/${locale}/terms`, "_blank"],
          [`/${locale}/help/returns`, "_blank"],
        ],
      );
      const said = links[0]?.closest("p") as HTMLElement;
      expect(said.textContent).toBe(line);
      expect(said.nextElementSibling).toBe(screen.getByRole("button", { name }));
    },
  );

  it("holds Place order when delivery can't be booked online", () => {
    draw("en", { canPlace: false });
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText(/you agree to/)).toBeNull();
  });
});
