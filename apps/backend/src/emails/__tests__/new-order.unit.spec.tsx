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

  it("links to the order in the back office, in English left to right", async () => {
    const page = await render(<NewOrderEmail {...example} />);
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    expect(page).toContain('href="http://localhost:9000/app/orders/order_1"');
    expect(await textOf(example)).toContain("Open in the back office");
  });
});
