import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import { DeliveryDayEmail, type DeliveryDayProps, deliveryDaySubject } from "../delivery-day";
import { loadTexts } from "../format";
import { example1, wordsOf } from "./example-order";

// Feature 005 T055, US2, contracts/emails.md "Delivery day" (FR-012): the day and hours the team agreed
// with the customer, the courier if one brings it, the address and the cash to pay; that it changed
// when there was one before.
const LINK = "http://localhost:3000/en/orders/order_1/key";
const wednesday = { day: "2027-01-06", from: "10:00", to: "14:00", courier: null };
const props = (
  delivery: Partial<DeliveryDayProps["order"]["delivery"]> = {},
  changes: Partial<DeliveryDayProps> = {},
): DeliveryDayProps => ({
  locale: "en",
  order: { ...example1, delivery: { ...wednesday, ...delivery } },
  governorate: "Alexandria",
  moved: false,
  link: LINK,
  ...changes,
});
const html = (p: DeliveryDayProps) => render(<DeliveryDayEmail {...p} />);

beforeAll(loadTexts);

describe("Delivery day, in English", () => {
  it("says the day and hours, where to and what to pay, with the link to the order", async () => {
    expect(deliveryDaySubject(props())).toBe("Your order 1042 comes on Wednesday 6 January");
    const page = await html(props());
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    expect(page).toContain(`href="${LINK}"`);
    const words = wordsOf(page);
    for (const said of [
      "Your delivery day is set, Mona",
      "Your order 1042 comes on: Wednesday 6 January Between 10 am and 2 pm",
      "Mona Hassan +20 10 1234 5678 Fawzy Moaz Street, building 12, floor 4, apartment 8 Smouha, Alexandria Opposite Smouha Club",
      "To pay on delivery: EGP 69,500",
      "If this day does not suit you, message us on WhatsApp",
    ]) {
      expect(words).toContain(said);
    }
    expect(words).not.toContain("courier");
  });

  it("says it changed when there was a day before", async () => {
    const moved = props({}, { moved: true });
    expect(deliveryDaySubject(moved)).toBe(
      "Your delivery day has changed: order 1042 comes on Wednesday 6 January",
    );
    expect(wordsOf(await html(moved))).toContain("Your delivery day has changed, Mona");
  });

  it("leaves out hours that were not agreed, and cash when nothing is left to pay", async () => {
    const { payment } = example1;
    const paid = {
      ...props({ from: null, to: null }).order,
      payment: { ...payment, stillToPay: 0 },
    };
    const words = wordsOf(await html(props({}, { order: paid })));
    expect(words).toContain("Wednesday 6 January");
    expect(words).not.toContain("Between");
    expect(words).not.toContain("To pay");
  });

  it("names the courier, with the link to follow the parcel", async () => {
    const courier = { name: "Bosta", link: "https://bosta.example/track/7" };
    const page = await html(props({ courier }));
    expect(wordsOf(page)).toContain("Bosta brings it. Follow your parcel");
    expect(page).toContain('href="https://bosta.example/track/7"');
    const named = await html(props({ courier: { ...courier, link: null } }));
    expect(wordsOf(named)).toContain("Bosta brings it.");
    expect(wordsOf(named)).not.toContain("Follow");
    const followed = await html(props({ courier: { ...courier, name: null } }));
    expect(wordsOf(followed)).toContain("A courier brings it. Follow your parcel");
  });
});

describe("Delivery day, in Arabic", () => {
  it("runs right to left, in Arabic, with Western digits", async () => {
    const arabic = props({}, { locale: "ar", governorate: "الإسكندرية" });
    expect(deliveryDaySubject(arabic)).toBe("طلبك رقم 1042 يصلك يوم الأربعاء 6 يناير");
    expect(deliveryDaySubject({ ...arabic, moved: true })).toBe(
      "تغيّر موعد التوصيل: طلبك رقم 1042 يصلك يوم الأربعاء 6 يناير",
    );
    const page = await html(arabic);
    expect(page).toMatch(/<html lang="ar" dir="rtl"/);
    const words = wordsOf(page);
    expect(words).toContain("الأربعاء 6 يناير بين 10 صباحًا و2 مساءً");
    expect(words).toContain("المتبقي للدفع عند الاستلام: 69,500 ج.م");
    expect(words).not.toMatch(/[٠-٩]/);
  });
});
