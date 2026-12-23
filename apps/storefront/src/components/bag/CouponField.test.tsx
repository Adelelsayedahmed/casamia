import { act, fireEvent, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import type { BagAnswer } from "@/lib/bag/client";
import type { BagView } from "@/lib/bag/schema";
import { testBag } from "@/test/bag";
import { renderIn } from "@/test/intl";
import type { Locale } from "@/i18n/locales";
import { CouponField } from "./CouponField";

// T093, FR-029–FR-031, FR-048 (Adel's pick B, 23 Dec 2026): the shopper's one code, always open;
// "applied" with Remove; a refusal said under the field, the bag left as it was; a code a check
// took off said once.
const applied = testBag({ code: "SHOWROOM10", coupon: { code: "SHOWROOM10", discount: 6_800 } });

function draw(
  locale: Locale,
  bag = testBag(),
  onApply: (code: string) => Promise<BagAnswer> = () => Promise.resolve({ bag: applied }),
  onRemove: () => Promise<BagAnswer> = () => Promise.resolve({ bag: testBag() }),
) {
  return renderIn(locale, <CouponField bag={bag} onApply={onApply} onRemove={onRemove} />);
}
const field = () => screen.getByRole<HTMLInputElement>("textbox");
const message = () => screen.getByRole("status").textContent;
async function send(code: string, name = "Apply") {
  fireEvent.change(field(), { target: { value: code } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
    await Promise.resolve();
  });
}

describe("CouponField", () => {
  it.each([
    ["en", "Code", "Enter a code", "Apply"],
    ["ar", "كود الخصم", "اكتب الكود", "تطبيق"],
  ] as const)("is open, with its label and Apply (%s)", (locale, label, placeholder, apply) => {
    draw(locale);
    expect(screen.getByLabelText(label).getAttribute("placeholder")).toBe(placeholder);
    expect(field().getAttribute("dir")).toBe("ltr");
    expect(screen.getByRole("button", { name: apply })).toBeTruthy();
    expect(message()).toBe("");
  });

  it("sends the code as typed, empties the field once applied, and asks for a code first", async () => {
    const onApply = vi.fn(() => Promise.resolve({ bag: applied }));
    draw("en", testBag(), onApply);
    await send("  ");
    expect(onApply).not.toHaveBeenCalled();
    expect(message()).toBe("Please enter a code.");
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(field().getAttribute("aria-describedby")).toBe(screen.getByRole("status").id);
    await send("showroom10");
    expect(onApply).toHaveBeenCalledWith("showroom10");
    expect(field().value).toBe("");
    expect(message()).toBe("");
    expect(field().getAttribute("aria-invalid")).toBe("false");
    expect(field().hasAttribute("aria-describedby")).toBe(false);
  });

  it("waits while the shop answers", async () => {
    let finish: (answer: BagAnswer) => void = () => undefined;
    draw(
      "en",
      testBag(),
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    await send("SHOWROOM10");
    const button = screen.getByRole("button", { name: "Applying…" });
    expect(button.hasAttribute("disabled")).toBe(true);
    await act(async () => {
      finish({ bag: applied });
      await Promise.resolve();
    });
    expect(screen.getByRole("button", { name: "Apply" }).hasAttribute("disabled")).toBe(false);
  });

  it.each([
    ["unknown", undefined, "This code isn't valid. Please check it and try again."],
    ["ended", undefined, "This code has ended."],
    ["used_up", undefined, "This code has reached its limit of uses."],
    ["below_minimum", 50_000, "This code works on orders of EGP 50,000 or more."],
    ["try_again", undefined, "We couldn't reach the shop. Please try again."],
    ["invalid", undefined, "This code isn't valid. Please check it and try again."],
    ["too_many_tries", undefined, "Too many tries. Please wait a few minutes and try again."],
  ] as const)("says why %s was refused, keeping what was typed", async (error, minOrder, words) => {
    draw("en", testBag(), () =>
      Promise.resolve(minOrder === undefined ? { error } : { error, minOrder }),
    );
    await send("MIN50K");
    expect(message()).toBe(words);
    expect(field().value).toBe("MIN50K");
  });

  // Review of PR #34, finding 12: only a code that is wrong marks the field.
  it.each([
    ["unknown", "true"],
    ["below_minimum", "true"],
    ["try_again", "false"],
    ["too_many_tries", "false"],
  ] as const)("a refusal %s marks the field wrong: %s", async (error, invalid) => {
    draw("en", testBag(), () => Promise.resolve({ error, minOrder: 50_000 }));
    await send("MIN50K");
    expect(field().getAttribute("aria-invalid")).toBe(invalid);
    expect(field().getAttribute("aria-describedby")).toBe(screen.getByRole("status").id);
  });

  it.each([
    ["below_minimum", "يسري هذا الكود على الطلبات من 50,000 ج.م فأكثر."],
    ["too_many_tries", "محاولات كثيرة. انتظر بضع دقائق ثم حاول مرة أخرى."],
  ] as const)("says why in Arabic: %s", async (error, words) => {
    draw("ar", testBag(), () => Promise.resolve({ error, minOrder: 50_000 }));
    await send("MIN50K", "تطبيق");
    expect(message()).toBe(words);
  });

  // Review of PR #34, finding 11: focus follows the change, so a screen reader reads it.
  describe("focus", () => {
    function Bag({ answer }: { answer?: BagAnswer }) {
      const [bag, setBag] = useState(testBag());
      const change = (next: BagView) => {
        const reply = answer ?? { bag: next };
        if ("bag" in reply) setBag(reply.bag);
        return Promise.resolve(reply);
      };
      return (
        <CouponField bag={bag} onApply={() => change(applied)} onRemove={() => change(testBag())} />
      );
    }

    it("moves to the code applied after Apply, and back to the field after Remove", async () => {
      renderIn("en", <Bag />);
      await send("showroom10");
      expect(document.activeElement?.textContent).toBe("SHOWROOM10 applied");
      expect(document.activeElement?.getAttribute("tabindex")).toBe("-1");
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Remove the code SHOWROOM10" }));
        await Promise.resolve();
      });
      expect(document.activeElement).toBe(field());
    });

    it("stays where it was when the code is refused", async () => {
      renderIn("en", <Bag answer={{ error: "unknown" }} />);
      const apply = screen.getByRole("button", { name: "Apply" });
      apply.focus();
      await send("NOPE");
      expect(document.activeElement).toBe(apply);
    });

    it("is not moved by a bag that changes by itself", () => {
      const { rerender } = draw("en");
      const apply = screen.getByRole("button", { name: "Apply" });
      apply.focus();
      rerender(
        <CouponField
          bag={applied}
          onApply={() => Promise.resolve({ bag: applied })}
          onRemove={() => Promise.resolve({ bag: testBag() })}
        />,
      );
      expect(document.activeElement).toBe(document.body);
    });
  });

  it.each([
    ["en", "SHOWROOM10 applied", "Remove the code SHOWROOM10"],
    ["ar", "تم تطبيق SHOWROOM10", "إزالة الكود SHOWROOM10"],
  ] as const)("shows the code applied, with Remove (%s)", (locale, words, remove) => {
    draw(locale, applied);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText("SHOWROOM10").tagName).toBe("BDI");
    expect(screen.getByText("SHOWROOM10").parentElement?.textContent).toBe(words);
    expect(screen.getByRole("button", { name: remove })).toBeTruthy();
  });

  it("removes the code, and says when the shop could not be reached", async () => {
    const onRemove = vi
      .fn<() => Promise<BagAnswer>>()
      .mockResolvedValueOnce({ error: "try_again" })
      .mockResolvedValueOnce({ bag: testBag() });
    draw("en", applied, undefined, onRemove);
    const remove = screen.getByRole("button", { name: "Remove the code SHOWROOM10" });
    await act(async () => {
      fireEvent.click(remove);
      await Promise.resolve();
    });
    expect(message()).toBe("We couldn't reach the shop. Please try again.");
    await act(async () => {
      fireEvent.click(remove);
      await Promise.resolve();
    });
    expect(onRemove).toHaveBeenCalledTimes(2);
    expect(message()).toBe("");
  });

  it.each([
    ["below_minimum", 50_000, "Code MIN50K was removed: it works on orders of EGP 50,000 or more."],
    ["ended", null, "Code MIN50K was removed: it has ended."],
    ["used_up", null, "Code MIN50K was removed: it has reached its limit of uses."],
    ["unknown", null, "Code MIN50K was removed: it is no longer valid."],
  ] as const)("says a code a check took off, and why: %s", (reason, minOrder, words) => {
    draw("en", testBag({ codeRemoved: { code: "MIN50K", reason, minOrder } }));
    expect(message()).toBe(words);
    // Not a refusal of what was typed: the field is not marked.
    expect(field().getAttribute("aria-invalid")).toBe("false");
  });

  // Adel's pick A, 23 Dec 2026 (data-model.md D27): an offer's code stays applied until the
  // offer's conditions hold; a calm note says so, not a refusal.
  const waiting = (delivery: BagView["delivery"]) =>
    testBag({ code: "GIZAFREE", coupon: null, delivery });
  it.each([
    [
      "en",
      "Code GIZAFREE is applied. Delivery becomes free once your order meets the offer's conditions.",
    ],
    ["ar", "تم تطبيق الكود GIZAFREE. يصبح التوصيل مجانًا عندما يستوفي طلبك شروط العرض."],
  ] as const)("an offer's code waiting for its conditions says so (%s)", (locale, words) => {
    draw(locale, waiting(null));
    expect(message()).toBe(words);
    expect(screen.getByRole("status").querySelector("[aria-hidden]")).toBeNull();
    expect(screen.getByRole("button", { name: /GIZAFREE/ })).toBeTruthy();
  });

  it("an offer's code waiting with the governorate's fee still charged says so too", () => {
    draw("en", waiting({ governorate: "eg-alx", fee: 1_500, waivedBy: null }));
    expect(message()).toBe(
      "Code GIZAFREE is applied. Delivery becomes free once your order meets the offer's conditions.",
    );
  });

  it.each([
    ["its own offer", "GIZAFREE"],
    ["another offer", "OFFER-1"],
  ])("nothing to say once delivery is free by %s", (_, waivedBy) => {
    draw("en", waiting({ governorate: "eg-gz", fee: 1_000, waivedBy }));
    expect(message()).toBe("");
  });

  it("nothing to say where delivery is free anyway (a fee of 0)", () => {
    draw("en", waiting({ governorate: "eg-gz", fee: 0, waivedBy: null }));
    expect(message()).toBe("");
  });

  it("a coupon applied has nothing to say", () => {
    draw("en", applied);
    expect(message()).toBe("");
  });

  it("says it in Arabic", () => {
    draw(
      "ar",
      testBag({ codeRemoved: { code: "MIN50K", reason: "below_minimum", minOrder: 50_000 } }),
    );
    expect(message()).toBe("أُزيل الكود MIN50K: يسري على الطلبات من 50,000 ج.م فأكثر.");
  });
});
