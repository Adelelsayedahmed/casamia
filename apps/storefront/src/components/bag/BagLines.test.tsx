import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import type { BagLine } from "@/lib/bag/schema";
import { testLine } from "@/test/bag";
import { renderIn } from "@/test/intl";
import { BagLines } from "./BagLines";

// T016, FR-002 to FR-008, docs/homepage-design.md "The bag": each piece with its choice or custom
// measurements, its price from the backend, what changed, and its controls.
interface Drawn {
  locale?: Locale;
  busy?: string | null;
  whatsApp?: string;
}
const draw = (
  lines: BagLine[],
  { locale = "en", busy = null, whatsApp = "201000000000" }: Drawn = {},
) => {
  const onQuantity = vi.fn();
  renderIn(
    locale,
    <BagLines lines={lines} whatsApp={whatsApp} busy={busy} onQuantity={onQuantity} />,
  );
  return onQuantity;
};
const items = () => screen.getAllByRole("listitem");
const textOf = (item: HTMLElement) => item.textContent.replace(/\s+/g, " ").trim();

const sofa = testLine({
  options: [
    { name: "Size", value: "220 cm" },
    { name: "Fabric", value: "Linen" },
  ],
  leadTimeWeeks: 6,
});
const custom = testLine({
  id: "cali_custom",
  options: [{ name: "Fabric", value: "Velvet" }],
  customSize: { lengthCm: 242, widthCm: 100, heightCm: 85 },
  unitPrice: 83_658,
  lineTotal: 83_658,
  leadTimeWeeks: 6,
});
const mattress = testLine({
  id: "cali_mattress",
  title: "Nuweiba mattress",
  handle: "nuweiba-mattress",
  options: [],
  customSize: { lengthCm: 230, widthCm: 210, heightCm: null },
  unitPrice: 29_600,
  lineTotal: 29_600,
  unavailable: "size_not_allowed",
});
const cushions = testLine({
  id: "cali_cushion",
  title: "Damietta cushion",
  handle: "damietta-cushion",
  thumbnail: null,
  options: [{ name: "Size", value: "50 × 50 cm" }],
  quantity: 2,
  unitPrice: 950,
  lineTotal: 1_900,
  leadTimeWeeks: null,
});

describe("BagLines", () => {
  it("shows each piece with its choice, price and when it will be ready", () => {
    draw([sofa, custom, cushions]);
    expect(items().map(textOf)).toEqual([
      "Nile sofaEGP 68,000220 cm · LinenMade to order, ready in about 6 weeks−1+Remove",
      "Nile sofaEGP 83,658Custom size 242 × 100 × 85 cm · VelvetMade to order, ready in about 6 weeks−1+Remove",
      "Damietta cushionEGP 1,900EGP 950 each50 × 50 cmReady to ship−2+Remove",
    ]);
    expect(
      within(items()[0] as HTMLElement)
        .getByRole("link", { name: "Nile sofa" })
        .getAttribute("href"),
    ).toBe("/en/products/nile-sofa");
  });

  it("writes prices and sizes in Arabic, a mattress width first", () => {
    draw([{ ...mattress, unavailable: null, leadTimeWeeks: 2 }, cushions], { locale: "ar" });
    expect(items().map(textOf)).toEqual([
      "Nuweiba mattress29,600 ج.ممقاس خاص 210 × 230 سميُصنع حسب الطلب، جاهز خلال أسبوعين تقريبًا−1+إزالة",
      "Damietta cushion1,900 ج.م950 ج.م للقطعة50 × 50 cmجاهز للشحن−2+إزالة",
    ]);
  });

  it("says a line made in under a week is ready in less than a week", () => {
    draw([{ ...sofa, leadTimeWeeks: 0 }]);
    expect(screen.getByText("Made to order, ready in less than a week")).toBeTruthy();
  });

  it("says when a price has changed since the piece was added (FR-007)", () => {
    draw([{ ...sofa, priceChanged: { from: 72_000 } }]);
    expect(
      screen.getByText("The price has changed since you added it. It was EGP 72,000."),
    ).toBeTruthy();
  });

  it.each([
    ["sold_out", "Sold out. Remove it to check out."],
    ["hidden", "No longer available. Remove it to check out."],
  ] as const)(
    "marks a %s piece, faded, struck through, with Remove only (FR-008)",
    (mark, note) => {
      const onQuantity = draw([{ ...sofa, unavailable: mark }]);
      const item = items()[0] as HTMLElement;
      expect(within(item).getByText(note)).toBeTruthy();
      expect(within(item).getByText("EGP 68,000").tagName).toBe("S");
      expect(item.querySelector(".opacity-45")).not.toBeNull();
      expect(within(item).queryByRole("group")).toBeNull();
      expect(within(item).queryByText(/Made to order/)).toBeNull();
      fireEvent.click(within(item).getByRole("button", { name: "Remove Nile sofa" }));
      expect(onQuantity).toHaveBeenCalledWith("cali_sofa", 0);
    },
  );

  it("does not link to the page of a piece no longer shown", () => {
    draw([
      { ...sofa, unavailable: "hidden" },
      { ...custom, unavailable: "sold_out" },
    ]);
    expect(screen.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([
      "/en/products/nile-sofa",
    ]);
  });

  it("offers WhatsApp for a custom size no longer allowed, as the product page does", () => {
    draw([mattress]);
    expect(screen.getByText(/This size can no longer be ordered online\./)).toBeTruthy();
    const ask = screen.getByRole("link", { name: "Ask on WhatsApp" });
    expect(ask.getAttribute("href")).toBe(
      `https://wa.me/201000000000?text=${encodeURIComponent(
        "Hello, I'd like to order the Nuweiba mattress, Custom size 210 × 230 cm.",
      )}`,
    );
    expect([ask.getAttribute("target"), ask.getAttribute("rel")]).toEqual(["_blank", "noopener"]);
  });

  it("leaves WhatsApp out when the shop has no number", () => {
    draw([mattress], { whatsApp: "" });
    expect(screen.getByText("This size can no longer be ordered online.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Ask on WhatsApp" })).toBeNull();
  });

  it("asks for one more, one less, or none", () => {
    const onQuantity = draw([cushions]);
    const group = screen.getByRole("group", { name: "Quantity of Damietta cushion" });
    expect(within(group).getByRole("status").textContent).toBe("2");
    fireEvent.click(within(group).getByRole("button", { name: "One more Damietta cushion" }));
    fireEvent.click(within(group).getByRole("button", { name: "One less Damietta cushion" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove Damietta cushion" }));
    expect(onQuantity.mock.calls).toEqual([
      ["cali_cushion", 3],
      ["cali_cushion", 1],
      ["cali_cushion", 0],
    ]);
  });

  it("keeps a quantity between 1 and 99", () => {
    draw([sofa, { ...cushions, quantity: 99 }]);
    const less = screen.getByRole<HTMLButtonElement>("button", { name: "One less Nile sofa" });
    const more = screen.getByRole<HTMLButtonElement>("button", {
      name: "One more Damietta cushion",
    });
    expect([less.disabled, more.disabled]).toEqual([true, true]);
  });

  it("waits for the answer before another change of the same line", () => {
    draw([sofa, cushions], { busy: "cali_cushion" });
    const [first, second] = items() as [HTMLElement, HTMLElement];
    expect([first.getAttribute("aria-busy"), second.getAttribute("aria-busy")]).toEqual([
      "false",
      "true",
    ]);
    expect(
      within(second)
        .getAllByRole<HTMLButtonElement>("button")
        .map((b) => b.disabled),
    ).toEqual([true, true, true]);
    expect(within(first).getByRole<HTMLButtonElement>("button", { name: /^Remove/ }).disabled).toBe(
      false,
    );
  });

  it("runs a line along the box of the piece that waits, hidden from screen readers (option C)", () => {
    draw([sofa, cushions], { busy: "cali_cushion" });
    const [first, second] = items() as [HTMLElement, HTMLElement];
    const box = within(second).getByRole("group", { name: "Quantity of Damietta cushion" });
    const wait = box.querySelector(".bag-wait");
    expect(wait?.getAttribute("aria-hidden")).toBe("true");
    expect(first.querySelector(".bag-wait")).toBeNull();
  });
});
