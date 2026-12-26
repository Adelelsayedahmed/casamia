import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import type { BagLine } from "@/lib/bag/schema";
import { testLine } from "@/test/bag";
import { renderIn } from "@/test/intl";
import { BagLines } from "./BagLines";
import { PAUSE_MS } from "./useQuantity";

// T016, FR-002 to FR-008, docs/homepage-design.md "The bag": each piece with its choice or custom
// measurements, its price from the backend, what changed, and its controls.
interface Drawn {
  locale?: Locale;
  whatsApp?: string;
}
/** The shop's answers to the line's changes, given when a test says so. */
let answers: (() => void)[] = [];
const draw = (lines: BagLine[], { locale = "en", whatsApp = "201000000000" }: Drawn = {}) => {
  answers = [];
  const onQuantity = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        answers.push(resolve);
      }),
  );
  const onProblem = vi.fn();
  const view = renderIn(
    locale,
    <BagLines lines={lines} whatsApp={whatsApp} onQuantity={onQuantity} onProblem={onProblem} />,
  );
  return Object.assign(onQuantity, { onProblem, unmount: view.unmount });
};
/** The shop answers every change sent so far. */
const answerAll = async () => {
  await act(async () => {
    for (const answer of answers.splice(0)) answer();
    await Promise.resolve();
  });
};
const pause = () => {
  act(() => {
    vi.advanceTimersByTime(PAUSE_MS);
  });
};
const box = (name: string) => screen.getByRole<HTMLInputElement>("textbox", { name });
afterEach(() => {
  vi.useRealTimers();
});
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
    const made = { ...mattress, unavailable: null, madeToOrder: true, leadTimeWeeks: 2 };
    draw([made, cushions], { locale: "ar" });
    expect(items().map(textOf)).toEqual([
      "Nuweiba mattress29,600 ج.ممقاس خاص 210 × 230 سميُصنع حسب الطلب، جاهز خلال أسبوعين تقريبًا−1+إزالة",
      "Damietta cushion1,900 ج.م950 ج.م للقطعة50 × 50 cmجاهز للشحن−2+إزالة",
    ]);
  });

  it("says a line made in under a week is ready in less than a week", () => {
    draw([{ ...sofa, leadTimeWeeks: 0 }]);
    expect(screen.getByText("Made to order, ready in less than a week")).toBeTruthy();
  });

  it("says a line is made to order when nobody knows how long it takes", () => {
    const some = { ...sofa, leadTimeWeeks: null };
    const { unmount } = draw([some]);
    expect(screen.getByText("Made to order")).toBeTruthy();
    unmount();
    draw([some], { locale: "ar" });
    expect(screen.getByText("يُصنع حسب الطلب")).toBeTruthy();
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

  it("counts every press at once and saves once, half a second after the last", async () => {
    vi.useFakeTimers();
    const onQuantity = draw([sofa, cushions]);
    const more = screen.getByRole("button", { name: "One more Damietta cushion" });
    fireEvent.click(more);
    fireEvent.click(more);
    fireEvent.click(more);
    expect(box("Quantity of Damietta cushion").value).toBe("5");
    expect(onQuantity).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(PAUSE_MS - 1);
    });
    expect(onQuantity).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onQuantity.mock.calls).toEqual([["cali_cushion", 5]]);
    // The bag's number shows again once the shop has answered (here it still holds 2).
    await answerAll();
    expect(box("Quantity of Damietta cushion").value).toBe("2");
  });

  it("runs a line along the box until the shop has answered (option C)", async () => {
    vi.useFakeTimers();
    draw([sofa, cushions]);
    const [first, second] = items() as [HTMLElement, HTMLElement];
    fireEvent.click(screen.getByRole("button", { name: "One less Damietta cushion" }));
    const group = within(second).getByRole("group", { name: "Quantity of Damietta cushion" });
    expect(group.querySelector(".bag-wait")?.getAttribute("aria-hidden")).toBe("true");
    expect(second.getAttribute("aria-busy")).toBe("true");
    expect(first.getAttribute("aria-busy")).toBe("false");
    expect(first.querySelector(".bag-wait")).toBeNull();
    pause();
    expect(group.querySelector(".bag-wait")).not.toBeNull();
    await answerAll();
    expect(group.querySelector(".bag-wait")).toBeNull();
    expect(second.getAttribute("aria-busy")).toBe("false");
  });

  it("keeps counting while the shop answers, and sends the new number after", async () => {
    vi.useFakeTimers();
    const onQuantity = draw([cushions]);
    const more = screen.getByRole("button", { name: "One more Damietta cushion" });
    fireEvent.click(more);
    pause();
    fireEvent.click(more);
    await answerAll();
    expect(box("Quantity of Damietta cushion").value).toBe("4");
    pause();
    expect(onQuantity.mock.calls).toEqual([
      ["cali_cushion", 3],
      ["cali_cushion", 4],
    ]);
  });

  it("takes a typed number, Arabic digits too, on Enter or leaving the box", () => {
    const onQuantity = draw([cushions], { locale: "ar" });
    const input = box("كمية Damietta cushion");
    input.focus();
    fireEvent.change(input, { target: { value: "٢١" } });
    expect(input.value).toBe("21");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(document.activeElement).not.toBe(input);
    input.focus();
    fireEvent.keyDown(input, { key: "Tab" });
    expect(document.activeElement).toBe(input);
    fireEvent.change(input, { target: { value: "7a" } });
    fireEvent.blur(input);
    expect(onQuantity.mock.calls).toEqual([
      ["cali_cushion", 21],
      ["cali_cushion", 7],
    ]);
    expect(input.value).toBe("7");
  });

  it("removes the line for a typed 0 (FR-004)", () => {
    const onQuantity = draw([cushions]);
    const input = box("Quantity of Damietta cushion");
    fireEvent.change(input, { target: { value: "0" } });
    fireEvent.blur(input);
    expect(onQuantity.mock.calls).toEqual([["cali_cushion", 0]]);
    expect(onQuantity.onProblem).not.toHaveBeenCalled();
  });

  it("refuses 100 or more whole, never cut to fewer digits (review findings 2 and 9)", () => {
    const onQuantity = draw([cushions]);
    const input = box("Quantity of Damietta cushion");
    // Typed or pasted, every digit stays in the box until Enter or leaving it.
    fireEvent.change(input, { target: { value: "100" } });
    expect(input.value).toBe("100");
    fireEvent.blur(input);
    fireEvent.change(input, { target: { value: "١٢٣٤٥" } });
    expect(input.value).toBe("12345");
    fireEvent.blur(input);
    expect(onQuantity).not.toHaveBeenCalled();
    expect(onQuantity.onProblem.mock.calls).toEqual([["quantity"], ["quantity"]]);
    expect(input.value).toBe("2");
  });

  it("leaves an emptied or unchanged box as it was", () => {
    const onQuantity = draw([cushions]);
    const input = box("Quantity of Damietta cushion");
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.blur(input);
    expect(input.value).toBe("2");
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.change(input, { target: { value: "2" } });
    fireEvent.blur(input);
    fireEvent.blur(input);
    expect(onQuantity).not.toHaveBeenCalled();
    expect(onQuantity.onProblem).not.toHaveBeenCalled();
    expect(input.value).toBe("2");
  });

  it("removes a line at once, even with a press still waiting", () => {
    vi.useFakeTimers();
    const onQuantity = draw([cushions]);
    fireEvent.click(screen.getByRole("button", { name: "One more Damietta cushion" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove Damietta cushion" }));
    pause();
    expect(onQuantity.mock.calls).toEqual([["cali_cushion", 0]]);
  });

  it("sends a press still waiting when the page is left", () => {
    vi.useFakeTimers();
    const onQuantity = draw([cushions]);
    fireEvent.click(screen.getByRole("button", { name: "One more Damietta cushion" }));
    onQuantity.unmount();
    expect(onQuantity.mock.calls).toEqual([["cali_cushion", 3]]);
  });

  it("keeps a quantity between 1 and 99", () => {
    vi.useFakeTimers();
    draw([sofa, { ...cushions, quantity: 98 }]);
    const less = screen.getByRole<HTMLButtonElement>("button", { name: "One less Nile sofa" });
    const more = screen.getByRole<HTMLButtonElement>("button", {
      name: "One more Damietta cushion",
    });
    expect([less.disabled, more.disabled]).toEqual([true, false]);
    fireEvent.click(more);
    expect(more.disabled).toBe(true);
    expect(box("Quantity of Damietta cushion").value).toBe("99");
  });
});
