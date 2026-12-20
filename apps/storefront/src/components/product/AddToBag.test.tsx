import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CustomSize } from "@/lib/catalog/custom-size";
import { testBag, testLine } from "@/test/bag";
import { renderIn } from "@/test/intl";
import { AddToBag } from "./AddToBag";

// T016, FR-001, FR-008, US1 scenarios 1, 2 and 7: "Add to bag" adds the choice or its custom size,
// never a price, and opens the "added" panel with the line as the backend priced it.
const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

const standard = testLine({ variantId: "variant_220" });
const sized = testLine({
  id: "cali_custom",
  variantId: "variant_220",
  customSize: { lengthCm: 242, widthCm: 100, heightCm: 85 },
  unitPrice: 83_658,
  lineTotal: 83_658,
});
const answers = (status: number, body: unknown) => {
  fetchMock.mockResolvedValue(Response.json(body, { status }));
};
const draw = (customSize: CustomSize | null = null, soldOut = false, locale: "en" | "ar" = "en") =>
  renderIn(locale, <AddToBag variantId="variant_220" customSize={customSize} soldOut={soldOut} />);
const press = async (name = "Add to bag") => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
    await Promise.resolve();
  });
};
const bodies = () =>
  fetchMock.mock.calls.map(([, init]) => JSON.parse(init?.body as string) as unknown);

describe("AddToBag", () => {
  it("adds the choice and shows the line added", async () => {
    answers(200, testBag({ lines: [standard, sized] }));
    draw();
    await press();
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/bag/lines?locale=en");
    expect(bodies()).toEqual([{ variantId: "variant_220" }]);
    expect(screen.getByRole("dialog", { name: "Added to your bag" }).textContent).toContain(
      "EGP 68,000",
    );
  });

  it("adds a custom size with its measurements, and shows that line (EGP 83,658)", async () => {
    answers(200, testBag({ lines: [standard, sized] }));
    const size = { lengthCm: 242, widthCm: 100, heightCm: 85 };
    draw(size);
    await press();
    expect(bodies()).toEqual([{ variantId: "variant_220", customSize: size }]);
    const panel = screen.getByRole("dialog");
    expect(panel.textContent).toContain("Custom size 242 × 100 × 85 cm");
    expect(panel.textContent).toContain("EGP 83,658");
  });

  it("tells one custom size from another", async () => {
    answers(200, testBag({ lines: [sized] }));
    draw({ lengthCm: 242, widthCm: 100, heightCm: 90 });
    await press();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("sends one request for a double press", async () => {
    let answer: (response: Response) => void = () => undefined;
    fetchMock.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    draw();
    const button = screen.getByRole("button", { name: "Add to bag" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(button.getAttribute("aria-busy")).toBe("true");
    await act(async () => {
      answer(Response.json(testBag({ lines: [standard] })));
      await Promise.resolve();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(button.getAttribute("aria-busy")).toBe("false");
  });

  it.each([
    ["sold_out", 400, "This piece has just sold out."],
    ["quantity", 400, "Choose a quantity from 1 to 99."],
    ["not_found", 404, "This can't be added to the bag."],
    ["try_again", 503, "We couldn't reach the shop. Please try again."],
  ])("says why %s could not be added", async (code, status, words) => {
    answers(status, { error: code });
    draw();
    await press();
    expect(screen.getByRole("alert").textContent).toBe(words);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("says it in Arabic, and clears it on the next try", async () => {
    answers(503, { error: "try_again" });
    draw(null, false, "ar");
    await press("أضف إلى الحقيبة");
    expect(screen.getByRole("alert").textContent).toBe("تعذّر الاتصال بالمتجر. حاول مرة أخرى.");
    answers(200, testBag({ lines: [standard] }));
    await press("أضف إلى الحقيبة");
    expect(screen.getByRole("alert").textContent).toBe("");
    expect(screen.getByRole("dialog", { name: "أُضيفت إلى حقيبتك" })).toBeTruthy();
  });

  it("shows a sold-out choice as Sold out, which cannot be added", () => {
    draw(null, true);
    const button = screen.getByRole<HTMLButtonElement>("button", { name: "Sold out" });
    expect(button.disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "Add to bag" })).toBeNull();
    fireEvent.click(button);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
