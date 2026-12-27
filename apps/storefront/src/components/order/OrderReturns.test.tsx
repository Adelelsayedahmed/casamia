import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { OrderReturn } from "@/lib/checkout/schema";
import { renderIn } from "@/test/intl";
import { deliveredOrder } from "@/test/order";
import { OrderReturns } from "./OrderReturns";

// T104 (feature 005, FR-037, FR-040): each return asked for, where it stands and what happens next.
const { lines } = deliveredOrder();
const request = (changes: Partial<OrderReturn> = {}): OrderReturn => ({
  id: "rret_1",
  status: "sent",
  items: [{ lineId: "ordli_cushion", quantity: 2, reason: "changed_mind" }],
  backBy: "collected",
  tripFee: 1_500,
  offered: 900,
  amount: null,
  sentBack: null,
  onItsWay: 0,
  answer: null,
  askedAt: "2027-01-07T22:30:00.000Z",
  ...changes,
});
const shown = (one: OrderReturn, locale: "en" | "ar" = "en") => {
  const { unmount } = renderIn(locale, <OrderReturns requests={[one]} lines={lines} />);
  const [item] = screen.getAllByRole("listitem") as [HTMLElement];
  const read = {
    status: within(item).getByRole("heading", { level: 3 }).textContent,
    texts: [...item.querySelectorAll("p")].map((p) => p.textContent),
    pieces: within(item)
      .getAllByRole("listitem")
      .map((piece) => piece.textContent),
    amounts: [...item.querySelectorAll("dl > div")].map((row) =>
      [...row.children].map((cell) => cell.textContent),
    ),
  };
  unmount();
  return read;
};
const TRIP = ["The trip to collect them", "− EGP 1,500"];

describe("the returns on an order's page", () => {
  it("waits for the team's answer, with its pieces, why, and what comes back", () => {
    expect(shown(request())).toEqual({
      status: "Waiting for our answer",
      texts: ["Asked on 8 January", "Our team looks at your request and replies by email."],
      pieces: ["Siwa cushion × 2 · I changed my mind"],
      amounts: [TRIP, ["You get back", "EGP 900"]],
    });
  });

  it.each([
    ["collected", "We will call you to agree on a day to collect the pieces."],
    ["showroom", "Please bring the pieces to our showroom."],
  ] as const)("says what to do once accepted, %s", (backBy, text) => {
    const { status, texts } = shown(request({ status: "accepted", backBy }));
    expect([status, texts[1]]).toEqual(["Accepted", text]);
  });

  it("says when the money comes once the pieces are back, if any does", () => {
    const back = { status: "received", backBy: "showroom", tripFee: 0 } as const;
    expect(shown(request({ ...back, offered: 2_400 }))).toMatchObject({
      status: "The pieces are with us",
      texts: [
        "Asked on 8 January",
        "We send it within 7 days of the pieces being back with us: the way you paid if you paid online, otherwise by bank transfer.",
      ],
      amounts: [["You get back", "EGP 2,400"]],
    });
    expect(shown(request({ ...back, offered: 0 })).texts).toHaveLength(1);
  });

  it("is done with what was refunded, and what came off the money still to pay", () => {
    const done = { status: "refunded", offered: 5_000, amount: 5_000 } as const;
    expect(shown(request({ ...done, sentBack: 5_000 }))).toMatchObject({
      status: "Done",
      texts: ["Asked on 8 January"],
      amounts: [["Refunded", "EGP 5,000"]],
    });
    expect(shown(request({ ...done, sentBack: 3_000 })).amounts).toEqual([
      ["Refunded", "EGP 3,000"],
      ["Taken off what was still to pay", "EGP 2,000"],
    ]);
  });

  it("is on its way until all of it is sent", () => {
    const part = { status: "refunded", amount: 5_000, sentBack: 5_000, onItsWay: 2_000 } as const;
    expect(shown(request(part))).toMatchObject({
      status: "Your refund is on its way",
      amounts: [["Goes back to you", "EGP 5,000"]],
    });
    expect(shown(request(part), "ar").status).toBe("المبلغ في طريقه إليك");
  });

  it("gives the team's reason for not accepting it, and no amounts", () => {
    const answer = "The photos show wear, not a fault";
    expect(shown(request({ status: "declined", answer }))).toMatchObject({
      status: "Not accepted",
      texts: ["Asked on 8 January", `Our team says: ${answer}`],
      amounts: [],
    });
  });

  it("is in Arabic on an Arabic page, one after another", () => {
    const items: OrderReturn["items"] = [
      { lineId: "ordli_cushion", quantity: 1, reason: "faulty" },
      { lineId: "ordli_sofa", quantity: 1, reason: "wrong_piece" },
    ];
    expect(shown(request({ items }), "ar")).toEqual({
      status: "في انتظار ردنا",
      texts: ["طُلب في 8 يناير", "يراجع فريقنا طلبك ويرد عليك بالبريد الإلكتروني."],
      pieces: ["Siwa cushion × 1 · بها عيب أو تلف", "Nile sofa × 1 · ليست ما طلبته"],
      amounts: [
        ["تكلفة استلامها من عندك", "− 1,500 ج.م"],
        ["المبلغ الذي تسترده", "900 ج.م"],
      ],
    });
    renderIn(
      "ar",
      <OrderReturns requests={[request(), request({ id: "rret_2" })]} lines={lines} />,
    );
    expect(screen.getByRole("heading", { level: 2, name: "الإرجاع" })).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(2);
  });
});
