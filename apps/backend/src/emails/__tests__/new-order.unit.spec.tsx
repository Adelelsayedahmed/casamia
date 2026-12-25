import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import { loadTexts } from "../format";
import { NewOrderEmail, type NewOrderProps, newOrderSubject } from "../new-order";

// T043: "New order", to the team in English (contracts/emails.md, D24, Adel's pick: plain).
const example: NewOrderProps = {
  number: 1042,
  name: "Mona Hassan",
  mobile: "+201012345678",
  governorate: "Alexandria",
  total: 69_500,
  coupon: null,
  waivedFee: null,
  paidOnline: false,
  locale: "ar",
  link: "http://localhost:9000/app/orders/order_1",
};
const textOf = async (props: NewOrderProps) =>
  (await render(<NewOrderEmail {...props} />))
    .replace(/<!--.*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");

describe("New order", () => {
  beforeAll(loadTexts);

  it("has the number and total in its subject", () => {
    expect(newOrderSubject(example)).toBe("New order 1042: EGP 69,500");
  });

  it("lists the customer, mobile, governorate, total and the checkout's language", async () => {
    const text = await textOf(example);
    expect(text).toContain("New order 1042");
    expect(text).toContain("Customer Mona Hassan");
    expect(text).toContain("Mobile +201012345678");
    expect(text).toContain("Governorate Alexandria");
    expect(text).toContain("Total EGP 69,500, cash on delivery");
    expect(text).toContain("Language Arabic");
    expect(await textOf({ ...example, locale: "en" })).toContain("Language English");
  });

  // T021 (feature 004): an order paid online says so instead of cash on delivery.
  it("says an order paid online is paid online", async () => {
    const text = await textOf({ ...example, paidOnline: true });
    expect(text).toContain("Total EGP 69,500, paid online");
    expect(text).not.toContain("cash on delivery");
  });

  it("has no code or delivery lines when the order has neither", async () => {
    const text = await textOf(example);
    expect(text).not.toContain("Coupon code");
    expect(text).not.toContain("waived");
  });

  it("adds the coupon code's discount, and the fee an offer waived", async () => {
    const text = await textOf({
      ...example,
      total: 23_220,
      coupon: { code: "SHOWROOM10", discount: 2_580 },
      waivedFee: { fee: 1_500, offer: "Mattresses and Textiles from 20,000" },
    });
    expect(text).toContain("Coupon code SHOWROOM10: − EGP 2,580");
    expect(text).toContain(
      "Delivery Alexandria: Free (EGP 1,500 waived, “Mattresses and Textiles from 20,000”)",
    );
    expect(text).toContain("Total EGP 23,220, cash on delivery");
  });

  it("links to the order in the back office, in English left to right", async () => {
    const page = await render(<NewOrderEmail {...example} />);
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    expect(page).toContain('href="http://localhost:9000/app/orders/order_1"');
    expect(await textOf(example)).toContain("Open in the back office");
  });
});
