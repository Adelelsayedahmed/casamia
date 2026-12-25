import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { openBag } from "@/test/bag";
import { renderIn } from "@/test/intl";
import { OpenPayment } from "./OpenPayment";

// T024 (feature 004, FR-005; docs/homepage-design.md "Paying online", question 2 A): while a payment
// is open on Paymob's page, a note says until when the bag is kept, with "Return to payment" and
// "Pay on delivery instead", which waits while the shop answers and sends one request.
const { payment } = openBag();

describe("OpenPayment", () => {
  it.each([
    [
      "en",
      "Your payment is open on Paymob's page. Your bag is kept as it is until 14:32.",
      "Return to payment",
      "Pay on delivery instead",
    ],
    [
      "ar",
      "دفعتك مفتوحة على صفحة Paymob. حقيبتك محفوظة كما هي حتى 14:32.",
      "العودة إلى الدفع",
      "الدفع عند الاستلام بدلًا من ذلك",
    ],
  ] as const)("says until when the bag is kept, Egypt time (%s)", (locale, note, back, instead) => {
    renderIn(locale, <OpenPayment payment={payment} onRelease={() => Promise.resolve()} />);
    expect(screen.getByText(note)).toBeTruthy();
    expect(screen.getByRole("link", { name: back }).getAttribute("href")).toBe(payment.paymobUrl);
    expect(screen.getByRole("button", { name: instead })).toBeTruthy();
  });

  it("leaves out Return to payment once its time is over", () => {
    renderIn(
      "en",
      <OpenPayment payment={{ ...payment, paymobUrl: null }} onRelease={() => Promise.resolve()} />,
    );
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByRole("button", { name: "Pay on delivery instead" })).toBeTruthy();
  });

  it("lets go of the payment once, however often it is pressed", async () => {
    let done: () => void = () => undefined;
    const onRelease = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          done = resolve;
        }),
    );
    renderIn("en", <OpenPayment payment={payment} onRelease={onRelease} />);
    const user = userEvent.setup();
    const button = screen.getByRole("button", { name: "Pay on delivery instead" });
    await user.click(button);
    await user.click(button);
    expect(onRelease).toHaveBeenCalledOnce();
    expect(button.getAttribute("aria-busy")).toBe("true");
    await act(async () => {
      done();
      await Promise.resolve();
    });
    expect(button.getAttribute("aria-busy")).toBe("false");
    await user.click(button);
    expect(onRelease).toHaveBeenCalledTimes(2);
  });
});
