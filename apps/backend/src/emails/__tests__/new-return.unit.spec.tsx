import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import type { PanelReturn } from "../../lib/order-returns";
import { loadTexts } from "../format";
import { NewReturnEmail, type NewReturnProps, newReturnSubject } from "../new-return";
import { wordsOf } from "./example-order";

// Feature 005 T103, US6, contracts/emails.md "New return" and "Return to refund", FR-037, FR-040: to
// the team in English: who, which pieces and why, how they come back and what the customer was told
// they get back; and once the pieces are back, the day the refund is due.
const LINK = "http://localhost:9000/app/orders/order_1";
const piece = {
  name: "Siwa cushion",
  options: [{ name: "Color", value: "Olive" }],
  customSize: null,
  madeToOrder: false,
  condition: null,
  sellAgain: null,
};
const request: PanelReturn = {
  id: "casret_1",
  status: "sent",
  items: [
    { ...piece, lineId: "ordli_1", quantity: 2, reason: "changed_mind" },
    { ...piece, lineId: "ordli_2", options: [], quantity: 1, reason: "faulty" },
    { ...piece, lineId: "ordli_3", name: "Rosetta glasses", quantity: 1, reason: "wrong_piece" },
  ],
  explanation: "اللون مختلف عن الصورة.",
  backBy: "collected",
  tripFee: 0,
  offered: 3_400,
  amount: null,
  sentBack: null,
  answer: null,
  askedAt: "2027-02-03T10:00:00.000Z",
  askedBy: "customer",
  receivedAt: null,
  comesTo: null,
  refundDue: null,
} as PanelReturn;
const props = (changes: Partial<PanelReturn> = {}): NewReturnProps => ({
  number: 1042,
  name: "Mona Hassan",
  mobile: "+20 10 1234 5678",
  request: { ...request, ...changes },
  link: LINK,
});

describe("New return", () => {
  beforeAll(loadTexts);

  it("has the order's number in its subject", () => {
    expect(newReturnSubject(props())).toBe("Return request for order 1042");
  });

  it("names the customer, each piece with its reason, their words, and what they were told", async () => {
    const page = await render(<NewReturnEmail {...props()} />);
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    expect(page).toContain(`href="${LINK}"`);
    // Their words keep their own direction inside the English email.
    expect(page).toContain("<bdi>اللون مختلف عن الصورة.</bdi>");
    const words = wordsOf(page);
    expect(words).toContain("Customer Mona Hassan");
    expect(words).toContain("Mobile +20 10 1234 5678");
    expect(words).toContain("2 × Siwa cushion, Olive: changed their mind");
    expect(words).toContain("1 × Siwa cushion: faulty or damaged");
    expect(words).toContain("1 × Rosetta glasses, Olive: not what they ordered");
    expect(words).toContain("They say اللون مختلف عن الصورة.");
    expect(words).toContain("Comes back We collect it");
    expect(words).toContain("They get back EGP 3,400");
    expect(words).toContain(
      "Nothing is refunded until you accept it on the order and the pieces are back.",
    );
    expect(words).not.toContain("Refund due by");
  });

  it("says when they wrote nothing more, and bring it themselves", async () => {
    const words = wordsOf(
      await render(<NewReturnEmail {...props({ explanation: null, backBy: "showroom" })} />),
    );
    expect(words).toContain("They say Nothing more");
    expect(words).toContain("Comes back They bring it to the showroom");
  });
});

describe("Return to refund", () => {
  beforeAll(loadTexts);

  it("says the pieces are back, how much is owed and by when", async () => {
    const back = props({
      ...{ status: "received", receivedAt: "2027-02-10T09:00:00.000Z" },
      ...{ comesTo: 1_900, refundDue: "2027-02-17" },
    });
    expect(newReturnSubject(back)).toBe("Return to refund: order 1042");
    const words = wordsOf(await render(<NewReturnEmail {...back} />));
    // What it comes to now, without the delivery it was told: the rest of the order is not back.
    expect(words).toContain("They get back EGP 1,900");
    expect(words).toContain("Refund due by 17 February 2027");
    expect(words).toContain(
      "The pieces are back. The owner sends the refund from the order’s “Casamia order” panel.",
    );
  });
});
