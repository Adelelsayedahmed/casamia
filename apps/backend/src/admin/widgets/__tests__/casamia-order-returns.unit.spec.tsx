/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it } from "@jest/globals";
import type { HttpTypes } from "@medusajs/framework/types";
import { Toaster } from "@medusajs/ui";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { egyptDay } from "../../../lib/egypt-days";
import { daysAfter } from "../../../lib/return-rules";
import CasamiaOrderWidget, { type CasamiaOrder } from "../casamia-order";
import { browserShims, dismissMessages, fakeBackend, InMedusa } from "./jsdom";

// Feature 005 T103, US6, FR-036 to FR-040, contracts/admin-api.md "Returns": the returns' part of the
// "Casamia order" panel. Each return with its pieces, why, and what the customer was told; accepted, or
// declined with a reason; its pieces back, each with its condition; refunded by the Owner, who sees
// what goes back and how; and one started for a customer who called.
const ID = "order_1042";
const RETURNS = `/admin/orders/${ID}/returns`;
const on = (action: string) => `/admin/return-requests/casret_1/${action}`;
type Request = CasamiaOrder["returns"][number];
type Money = CasamiaOrder["money"];

/** The pieces, as the order has them. */
const cushions = {
  ...{ lineId: "ordli_siwa", name: "Siwa cushion", photo: null, customSize: null, quantity: 2 },
  options: [{ name: "Color", value: "Olive" }],
};
const sofas = {
  ...{ lineId: "ordli_nile", name: "Nile sofa", photo: null, quantity: 1, options: [] },
  customSize: { lengthCm: 242, widthCm: 100, heightCm: 85 },
};
const cushion: Request["items"][number] = {
  ...cushions,
  ...{ reason: "changed_mind", paid: 2_400, condition: null, sellAgain: null, madeToOrder: false },
};
const sofa: Request["items"][number] = {
  ...sofas,
  ...{ reason: "faulty", paid: 68_000, condition: null, sellAgain: null, madeToOrder: true },
};
const sent: Request = {
  ...{ id: "casret_1", status: "sent", items: [cushion, sofa], backBy: "collected" },
  ...{ tripFee: 0, offered: 70_400, amount: null, sentBack: null, onItsWay: 0, answer: null },
  ...{ askedAt: "2027-02-03T10:00:00.000Z", askedBy: "customer" },
  ...{ explanation: "ذراع الكنبة مكسور.", receivedAt: null, comesTo: null, refundDue: null },
};
const back = (request: Request): Request => ({
  ...request,
  status: "received",
  items: request.items.map((item) => ({
    ...item,
    condition: "good",
    sellAgain: !item.madeToOrder,
  })),
  receivedAt: "2027-02-10T10:00:00.000Z",
  comesTo: request.offered,
});
/** Delivered at EGP 73,300: 40,000 paid by card and the rest in cash. */
const CARD = 40_000;
const TOTAL = 73_300;
const payment: Money["payments"][number] = {
  ...{ id: "pay_col_1", paymentId: "pay_1", way: "online", amount: CARD },
  online: { method: "card", cardLast4: "4242", reference: 31_415_926 },
  ...{ paidOn: "2026-12-24T09:00:00.000Z", note: null, recordedBy: null, removed: null },
  ...{ requestedOn: null, removable: false },
};
const order: CasamiaOrder = {
  ...{ name: "Mona Hassan", mobile: "+20 10 1234 5678", locale: "ar", customSizes: [] },
  address: {
    ...{ governorate: "eg-alx", governorateName: "Alexandria", city: "Smouha" },
    ...{ street: "Fawzy Moaz Street", building: "12", floor: null, apartment: null },
    landmark: null,
  },
  ...{ status: "delivered", statusAt: "2027-02-01T22:30:00.000Z", total: TOTAL },
  progress: {
    ...{ stage: "delivered", dueDay: null, late: false, next: null, back: [], timeline: [] },
  },
  ...{ delivery: null, cancelRequest: null, coupon: null, waivedFee: null, agreedTo: null },
  returns: [sent],
  returnable: [],
  money: {
    ...{ payments: [payment], refunds: [], cancel: null, request: null, offer: null },
    refundable: { online: [{ paymentId: "pay_1", max: CARD, wholeOnly: false }], bankTransfer: 0 },
    online: [{ id: "pay_1", amount: CARD, back: 0, method: "card" }],
    ...{ paid: TOTAL, refunded: 0, goneBack: 0, costs: TOTAL, stillToPay: 0, owedBack: 0 },
    kept: null,
    can: {
      ...{ record: false, request: false, cancel: false, refund: true, removePayment: true },
      ...{ cancelPaid: true, settleReturn: true },
    },
  },
};
const withReturn = (...returns: Request[]): CasamiaOrder => ({ ...order, returns });

type Answers = Partial<Record<string, { status: number; body: unknown }>>;
const open = async (shown: CasamiaOrder, answers: Answers = {}) => {
  const server = fakeBackend(({ method, path }) =>
    method === "GET" && path === `/admin/orders/${ID}/casamia`
      ? { status: 200, body: shown }
      : answers[`${method} ${path}`],
  );
  globalThis.fetch = server.fetch;
  render(
    <InMedusa>
      <Toaster />
      <CasamiaOrderWidget data={{ id: ID, display_id: 1042 } as HttpTypes.AdminOrder} />
    </InMedusa>,
  );
  await screen.findByText("Casamia order");
  return { server, user: userEvent.setup({ pointerEventsCheck: 0 }) };
};
const returns = () => screen.getByRole("list", { name: "Returns" });
/** The whole of the return at the top, as one line of text. */
const first = () =>
  (returns().firstElementChild as HTMLElement).textContent.replace(/\s+/g, " ").trim();
const press = async (
  user: ReturnType<typeof userEvent.setup>,
  name: string,
  within_ = document.body,
) => user.click(await within(within_).findByRole("button", { name }));
const closed = () =>
  waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
const field = (name: string | RegExp) => screen.getByLabelText<HTMLInputElement>(name);

describe("the returns' part of the Casamia order panel", () => {
  beforeEach(() => {
    browserShims({ create: () => "blob:photo", revoke: () => undefined });
    dismissMessages();
  });

  it("is not there on an order with nothing to return", async () => {
    await open(withReturn());
    expect(screen.queryByText("Returns")).toBeNull();
  });

  it("shows each return, the latest first, with its pieces, their words and what they were told", async () => {
    const earlier: Request = {
      ...{ ...sent, id: "casret_0", items: [cushion], askedBy: "team", explanation: null },
      ...{ status: "refunded", backBy: "showroom", amount: 2_400, sentBack: 1_900 },
      items: [{ ...cushion, condition: "damaged", sellAgain: false }],
      askedAt: "2027-02-02T10:00:00.000Z",
    };
    await open(withReturn(earlier, { ...sent, tripFee: 300 }));
    expect(first()).toBe(
      "Asked for by the customer on 3 Feb 2027Waiting for your answer" +
        "2 × Siwa cushion, OliveChanged their mind" +
        "1 × Nile sofa, custom size 242 × 100 × 85 cmFaulty or damaged" +
        "They say: “ذراع الكنبة مكسور.”" +
        "We collect it · They get back EGP 70,400, after EGP 300 for the trip" +
        "AcceptDecline",
    );
    expect(returns().lastElementChild?.textContent).toBe(
      "Started by the team on 2 Feb 2027Closed" +
        "2 × Siwa cushion, OliveChanged their mind · came back damaged · not sold again" +
        "They bring it to the showroom · Refund: EGP 2,400, EGP 500 of it taken off what was still to pay",
    );
    // What it costs less since is with the money.
    expect(document.body.textContent).toContain("Order totalEGP 73,300Less returnsEGP 2,400");
  });

  it("accepts once confirmed, naming what they get back; the keyboard goes on from the return", async () => {
    const accepted = withReturn({ ...sent, status: "accepted" });
    const { server, user } = await open(order, {
      [`POST ${on("accept")}`]: { status: 200, body: accepted },
    });
    await press(user, "Accept", returns());
    const question = await screen.findByRole("alertdialog");
    expect(question.textContent).toContain("Accept the return on order 1042?");
    expect(question.textContent).toContain("they get EGP 70,400 back");
    await press(user, "Accept the return", question);
    const status = await screen.findByText("Accepted: on its way back");
    expect(server.changes()).toEqual([
      { method: "POST", path: on("accept"), search: "", body: {} },
    ]);
    expect(screen.queryByRole("button", { name: "Accept" })).toBeNull();
    expect(document.activeElement?.contains(status)).toBe(true);
  });

  it("can still be declined once accepted, as when the pieces never come", async () => {
    const answer = "لم تصل القطع إلينا.";
    const { server, user } = await open(withReturn({ ...sent, status: "accepted" }), {
      [`POST ${on("decline")}`]: {
        status: 200,
        body: withReturn({ ...sent, status: "declined", answer }),
      },
    });
    await press(user, "Decline", returns());
    const form = await screen.findByRole("dialog");
    await user.type(field("Why"), answer);
    await press(user, "Decline the return", form);
    await closed();
    expect(server.changes().map(({ path, body }) => [path, body])).toEqual([
      [on("decline"), { answer }],
    ]);
    expect(first()).toContain(`Your answer: “${answer}”`);
  });

  it("declines with a reason in the customer's language", async () => {
    const answer = "الصور لا توضح عيبًا.";
    const declined = withReturn({ ...sent, status: "declined", answer });
    const { server, user } = await open(order, {
      [`POST ${on("decline")}`]: { status: 200, body: declined },
    });
    await press(user, "Decline", returns());
    const form = await screen.findByRole("dialog");
    expect(form.textContent).toContain("Decline the return · order 1042");
    expect(form.textContent).toContain("write it in Arabic, the language they ordered in");
    expect(field("Why").required).toBe(true);
    await user.type(field("Why"), answer);
    await press(user, "Decline the return", form);
    await closed();
    expect(server.changes()).toEqual([
      { method: "POST", path: on("decline"), search: "", body: { answer } },
    ]);
    expect(first()).toContain(`Your answer: “${answer}”`);
    expect(first()).not.toContain("They get back");
    // The button that opened the form is gone: the keyboard goes on from the return itself.
    expect(document.activeElement).toBe(returns().firstElementChild);
  });

  it("asks for the reason in English when they ordered in English", async () => {
    const { user } = await open({ ...order, locale: "en" });
    await press(user, "Decline", returns());
    expect((await screen.findByRole("dialog")).textContent).toContain("write it in English");
  });

  it("records how each piece came back, and never offers to sell again one made for them", async () => {
    const due = daysAfter(egyptDay(new Date()), 7);
    const { server, user } = await open(withReturn({ ...sent, status: "accepted" }), {
      [`POST ${on("receive")}`]: {
        status: 200,
        body: withReturn({ ...back(sent), refundDue: due }),
      },
    });
    await press(user, "The pieces are back");
    const form = await screen.findByRole("dialog");
    expect(form.textContent).toContain("Made for this customer, so it isn't put back in stock.");
    const again = within(form).getByRole("checkbox", { name: "Sell again: 2 back in stock" });
    const ticked = () => again.getAttribute("aria-checked");
    const [small, made] = within(form).getAllByRole("radiogroup") as [HTMLElement, HTMLElement];
    expect(ticked()).toBe("true");
    // Damaged, it isn't sold as new, unless the team says so.
    await user.click(within(small).getByRole("radio", { name: "Damaged" }));
    expect(ticked()).toBe("false");
    await user.click(again);
    expect(ticked()).toBe("true");
    await user.click(within(small).getByRole("radio", { name: "Good" }));
    await user.click(within(made).getByRole("radio", { name: "Damaged" }));
    await press(user, "Record as back", form);
    await closed();
    expect(server.changes()).toEqual([
      {
        ...{ method: "POST", path: on("receive"), search: "" },
        body: {
          items: [
            { lineId: "ordli_siwa", condition: "good", sellAgain: true },
            { lineId: "ordli_nile", condition: "damaged", sellAgain: false },
          ],
        },
      },
    ]);
    expect(first()).toContain("Pieces are back");
    expect(first()).toContain("Changed their mind · came back good · back in stock");
    expect(first()).toContain("Refund due by");
    expect(first()).not.toContain("Late");
  });

  it("says there is nothing to refund when the trip cost all of it", async () => {
    const { user } = await open(withReturn({ ...sent, status: "accepted", offered: 0 }));
    await press(user, "The pieces are back");
    expect((await screen.findByRole("dialog")).textContent).toContain(
      "The owner then closes it. Nothing is to be refunded.",
    );
  });

  describe("the Owner's refund", () => {
    const received: Request = { ...back(sent), refundDue: "2026-12-20" };
    const settled = withReturn({
      ...received,
      ...{ status: "refunded", amount: 60_000, sentBack: 60_000, refundDue: null },
    });

    it("fills in what they were told, says what goes back and how, and sends the money seen", async () => {
      const { server, user } = await open(withReturn(received), {
        [`POST ${on("settle")}`]: { status: 200, body: { ...settled } },
      });
      expect(first()).toContain("Late: the refund was due by 20 Dec 2026");
      await press(user, "Refund the return");
      const form = await screen.findByRole("dialog");
      expect(field("Refund (EGP)").value).toBe("70400");
      expect(field("Refund (EGP)").max).toBe("73300");
      expect(form.textContent).toContain("The customer was told EGP 70,400.");
      expect(form.textContent).toContain("EGP 40,000 through Paymob, to card ending 4242");
      expect(form.textContent).toContain(
        "EGP 30,400 by bank transfer, which you send and then record as sent",
      );
      fireEvent.change(field("Refund (EGP)"), { target: { value: "60000" } });
      expect(form.textContent).toContain("EGP 20,000 by bank transfer");
      for (const none of ["", "73301", "-1", "1.5"]) {
        fireEvent.change(field("Refund (EGP)"), { target: { value: none } });
        expect(form.textContent).not.toContain("to the customer");
      }
      fireEvent.change(field("Refund (EGP)"), { target: { value: "60000" } });
      await press(user, "Refund", form);
      await closed();
      expect(server.changes()).toEqual([
        {
          ...{ method: "POST", path: on("settle"), search: "" },
          body: { amount: 60_000, seen: { goneBack: 0, owedBack: 0, stillToPay: 0 } },
        },
      ]);
      expect(first()).toContain("Closed");
      expect(first()).toContain("Refund: EGP 60,000");
      expect(first()).not.toContain("due");
    });

    it("is not closed, and keeps its day, until all of it is sent", async () => {
      const waiting = { ...settled.returns[0], onItsWay: 20_000, refundDue: "2026-12-20" };
      await open(withReturn(waiting as Request));
      expect(first()).toContain("Refund not sent yet");
      expect(first()).not.toContain("Closed");
      expect(first()).toContain("Late: the refund was due by 20 Dec 2026");
    });

    it.each([
      [
        "left out while the rest of the order is not back",
        { offered: 71_900, comesTo: 70_400 },
        "EGP 1,500 for the delivery is left out, as the rest of the order is not back.",
      ],
      [
        "added to the one that makes the whole order",
        { offered: 68_900, comesTo: 70_400 },
        "This makes the whole order, so EGP 1,500 for the delivery is added.",
      ],
    ])("has the first delivery %s", async (_, changes, says) => {
      const { user } = await open(withReturn({ ...received, ...changes }));
      await press(user, "Refund the return");
      const form = await screen.findByRole("dialog");
      expect(field("Refund (EGP)").value).toBe("70400");
      expect(form.textContent).toContain(says);
    });

    it("closes it with nothing to send, and says so", async () => {
      const zero = withReturn({ ...received, offered: 0, comesTo: 0, refundDue: null });
      const { user } = await open(zero, {
        [`POST ${on("settle")}`]: {
          status: 200,
          body: withReturn({
            ...received,
            status: "refunded",
            amount: 0,
            sentBack: 0,
            refundDue: null,
          }),
        },
      });
      await press(user, "Refund the return");
      const form = await screen.findByRole("dialog");
      expect(form.textContent).toContain("Nothing goes back to the customer");
      await press(user, "Close the return", form);
      await closed();
      expect(first()).toContain("Nothing to refund");
    });

    it("takes off first what was still to pay, and never offers more than the order costs", async () => {
      const { user } = await open({
        ...withReturn({ ...received, offered: 90_000, comesTo: 90_000 }),
        // The cash recorded by mistake was removed: only the card's money is paid.
        money: { ...order.money, paid: CARD, stillToPay: TOTAL - CARD },
      });
      await press(user, "Refund the return");
      const form = await screen.findByRole("dialog");
      expect(field("Refund (EGP)").value).toBe("73300");
      expect(form.textContent).toContain("EGP 40,000 through Paymob");
      expect(form.textContent).toContain("EGP 33,300 is taken off what was still to pay");
      expect(form.textContent).not.toContain("bank transfer");
      expect(form.textContent).not.toContain("for the delivery");
    });

    it("refused as the money moved, stays open and says why", async () => {
      const message = "The money on this order has moved since you opened this";
      const { server, user } = await open(withReturn(received), {
        [`POST ${on("settle")}`]: { status: 409, body: { code: "money_moved", message } },
      });
      await press(user, "Refund the return");
      const form = await screen.findByRole("dialog");
      await press(user, "Refund", form);
      expect(await screen.findByText(message)).toBeTruthy();
      expect(screen.getByRole("dialog")).toBeTruthy();
      // The panel was read again.
      expect(server.calls.filter(({ method }) => method === "GET")).toHaveLength(2);
    });

    it("is left to the owner by Sales", async () => {
      const can = { ...order.money.can, settleReturn: false };
      await open({ ...withReturn(received), money: { ...order.money, can } });
      expect(screen.queryByRole("button", { name: "Refund the return" })).toBeNull();
      expect(first()).toContain("Refund the return: the owner does this");
    });
  });

  describe("Start a return", () => {
    const calling: CasamiaOrder = {
      ...withReturn(),
      returnable: [
        {
          ...cushions,
          quantity: 4,
          quantityLeft: 3,
          reasons: ["changed_mind", "faulty", "wrong_piece"],
        },
        { ...sofas, quantityLeft: 1, reasons: ["faulty", "wrong_piece"] },
      ],
    };
    const offer = { pieces: 2_400, tripFee: 300, delivery: 0, offered: 2_100 };
    const asked = {
      items: [{ lineId: "ordli_siwa", quantity: 2, reason: "changed_mind" }],
      backBy: "collected",
    };

    it("asks how many, why and how they come back, and says what they get back before it is sent", async () => {
      const started = {
        ...calling,
        returns: [{ ...sent, status: "accepted" as const, askedBy: "team" as const }],
      };
      const { server, user } = await open(calling, {
        [`POST ${RETURNS}/quote`]: { status: 200, body: offer },
        [`POST ${RETURNS}`]: { status: 201, body: started },
      });
      expect(screen.getByText("None asked for")).toBeTruthy();
      await press(user, "Start a return");
      const form = await screen.findByRole("dialog");
      // Nothing chosen: said in the form, and nothing is sent.
      await press(user, "Start the return", form);
      expect(within(form).getByRole("alert").textContent).toBe(
        "Say how many of at least one piece come back",
      );
      expect(server.changes()).toEqual([]);
      const many = field("3 × Siwa cushion, Olive");
      expect(many.max).toBe("3");
      expect(within(form).getAllByRole("radiogroup")).toHaveLength(1);
      fireEvent.change(many, { target: { value: "2" } });
      expect(within(form).queryByRole("alert")).toBeNull();
      expect(
        within(within(form).getByRole("radiogroup", { name: "Why" }))
          .getAllByRole("radio")
          .map((radio) => radio.id),
      ).toHaveLength(3);
      // The customer is emailed the amount: it is seen first.
      const start = within(form).getByRole<HTMLButtonElement>("button", {
        name: "Start the return",
      });
      expect(start.disabled).toBe(true);
      expect(
        await within(form).findByText("They get back EGP 2,100, after EGP 300 for the trip"),
      ).toBeTruthy();
      expect(start.disabled).toBe(false);
      await user.type(field("What the customer said (optional)"), "Too big");
      await press(user, "Start the return", form);
      await closed();
      expect(server.changes()).toEqual([
        { method: "POST", path: `${RETURNS}/quote`, search: "", body: asked },
        { method: "POST", path: RETURNS, search: "", body: { ...asked, explanation: "Too big" } },
      ]);
      expect(first()).toContain("Started by the team on 3 Feb 2027");
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Start a return" }));
    });

    it("offers a piece made for them only when something is wrong with it, and works it out again", async () => {
      const quoted = {
        status: 200,
        body: { ...offer, tripFee: 0, delivery: 1_500, offered: 69_500 },
      };
      const { server, user } = await open(calling, { [`POST ${RETURNS}/quote`]: quoted });
      await press(user, "Start a return");
      const form = await screen.findByRole("dialog");
      fireEvent.change(field(/Nile sofa/), { target: { value: "1" } });
      const why = within(form).getByRole("radiogroup", { name: "Why" });
      expect(within(why).queryByRole("radio", { name: "Changed their mind" })).toBeNull();
      await user.click(within(why).getByRole("radio", { name: "Not what they ordered" }));
      await user.click(within(form).getByRole("radio", { name: "They bring it to the showroom" }));
      expect(
        await within(form).findByText("They get back EGP 69,500, with EGP 1,500 for the delivery"),
      ).toBeTruthy();
      expect(server.changes().at(-1)?.body).toEqual({
        items: [{ lineId: "ordli_nile", quantity: 1, reason: "wrong_piece" }],
        backBy: "showroom",
      });
      // More than are left is nothing to work out: the browser refuses it.
      const before = server.changes().length;
      fireEvent.change(field(/Siwa cushion/), { target: { value: "9" } });
      expect(within(form).queryByText(/They get back EGP/)).toBeNull();
      await new Promise((resolve) => setTimeout(resolve, 400));
      expect(server.changes()).toHaveLength(before);
    });

    it("says when what they get back could not be worked out", async () => {
      const { user } = await open(calling, {
        [`POST ${RETURNS}/quote`]: { status: 409, body: { message: "no" } },
      });
      await press(user, "Start a return");
      const form = await screen.findByRole("dialog");
      fireEvent.change(field(/Siwa cushion/), { target: { value: "1" } });
      expect(
        await within(form).findByText(/^What they get back could not be worked out/),
      ).toBeTruthy();
    });

    it("goes on from the returns once nothing is left to start", async () => {
      const { user } = await open(calling, {
        [`POST ${RETURNS}/quote`]: { status: 200, body: offer },
        [`POST ${RETURNS}`]: { status: 201, body: withReturn({ ...sent, status: "accepted" }) },
      });
      await press(user, "Start a return");
      const form = await screen.findByRole("dialog");
      fireEvent.change(field(/Siwa cushion/), { target: { value: "3" } });
      await within(form).findByText(/^They get back/);
      await press(user, "Start the return", form);
      await closed();
      expect(screen.queryByRole("button", { name: "Start a return" })).toBeNull();
      expect(document.activeElement?.contains(returns())).toBe(true);
      expect(document.activeElement).not.toBe(document.body);
    });
  });
});
