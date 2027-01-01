/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it } from "@jest/globals";
import { startValues } from "@casamia/site-content";
import type { HttpTypes } from "@medusajs/framework/types";
import { Toaster } from "@medusajs/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { egyptDay } from "../../../lib/egypt-days";
import { longDay } from "../../lib/order-delivery";
import CasamiaOrderWidget, { type CasamiaOrder, config } from "../casamia-order";
import { browserShims, dismissMessages, fakeBackend } from "./jsdom";

// T045, T067, T081, D17, D25 (option A, Adel, 22 Dec 2026): the "Casamia order" panel under
// Medusa's order summary. What to collect or paid, the delivery, "Mark delivered", and a waiting
// cancellation request with Decline and "Accept and cancel", each asking to confirm first.
// Feature 004 T047 (Adel's picks A, 25 Dec 2026): the "Payments" part, "Record payment", "Remove",
// and the cash collected with "Mark delivered". T094: refunds with where each stands, "Refund", "Try
// again", "Record as sent", and cancelling an order money was paid on, with what is kept.
const ID = "order_1042";
const PATH = `/admin/orders/${ID}/casamia`;
type Money = CasamiaOrder["money"];
const TOTAL = 153_158;
/** What the Owner alone does (feature 005, FR-016). */
const OWNER = { refund: true, removePayment: true, cancelPaid: true, settleReturn: true };
/** The money with this much paid, by these payments. */
const paidSo = (paid: number, payments: Money["payments"] = []): Money => ({
  payments,
  refunds: [],
  refundable: { online: [], bankTransfer: 0 },
  cancel: null,
  request: null,
  offer: paid < TOTAL ? { amount: 45_947, sharePercent: 30, linkDays: 7 } : null,
  paid,
  refunded: 0,
  goneBack: 0,
  costs: TOTAL,
  online: [],
  stillToPay: TOTAL - paid,
  owedBack: 0,
  kept: null,
  can: { record: paid < TOTAL, request: paid < TOTAL, cancel: true, ...OWNER },
});
const cash: Money["payments"][number] = {
  id: "pay_col_1",
  paymentId: "pay_1",
  way: "cash_showroom",
  online: null,
  amount: 10_000,
  paidOn: "2026-12-24",
  note: null,
  recordedBy: "sara@casamia.test",
  removed: null,
  requestedOn: null,
  removable: true,
};
/** The payment asked for: 30% of the order, on 25 December 2026. */
const asked: NonNullable<Money["request"]> = {
  id: "preq_1",
  amount: 45_947,
  status: "waiting",
  until: "2027-01-01",
  askedAt: "2026-12-25T09:00:00.000Z",
  askedBy: "sara@casamia.test",
  link: "https://casamia.test/ar/pay/preq_1/key",
  whatsapp: "https://wa.me/201012345678?text=hello",
};
const allCash = paidSo(TOTAL, [{ ...cash, way: "cash_on_delivery", amount: TOTAL }]);
/** Cancelled with nothing paid. */
const nothing: Money = {
  ...paidSo(0),
  offer: null,
  stillToPay: 0,
  can: { record: false, request: false, cancel: false, ...OWNER },
};
const online = (
  method: NonNullable<Money["payments"][number]["online"]>["method"],
  cardLast4: string | null,
  reference = 31_415_926,
): Money["payments"][number] => ({
  ...cash,
  id: `pay_col_${String(reference)}`,
  paymentId: `pay_${String(reference)}`,
  removable: false,
  way: "online",
  online: { method, cardLast4, reference },
  amount: TOTAL,
  paidOn: "2026-12-24T09:00:00.000Z",
  recordedBy: null,
});
const mona: CasamiaOrder = {
  name: "Mona Hassan",
  mobile: "+20 10 1234 5678",
  address: {
    governorate: "eg-alx",
    governorateName: "Alexandria",
    city: "Smouha",
    street: "Fawzy Moaz Street",
    building: "12",
    floor: "4",
    apartment: "8",
    landmark: "Opposite Smouha Club",
  },
  locale: "ar",
  customSizes: [
    { title: "Sahel outdoor sofa", lengthCm: 242, widthCm: 100, heightCm: 85, rule: "Sofa" },
    { title: "Nile mattress", lengthCm: 200, widthCm: 160, heightCm: null, rule: "Mattress" },
  ],
  status: "placed",
  statusAt: null,
  total: TOTAL,
  progress: {
    stage: "placed",
    dueDay: "2027-02-03",
    late: false,
    next: "in_production",
    back: [],
    timeline: [{ from: null, to: "placed", at: "2026-12-23T08:00:00.000Z", by: null, told: true }],
  },
  delivery: null,
  returns: [],
  returnable: [],
  money: paidSo(0),
  cancelRequest: null,
  coupon: null,
  waivedFee: null,
  agreedTo: null,
};
// 2 February 2027, 00:30 in Egypt.
const DELIVERED = "2027-02-01T22:30:00.000Z";
const waiting: CasamiaOrder["cancelRequest"] = {
  id: "creq_1",
  reason: "سننتقل إلى بيت جديد قبل الموعد المخطط.",
  at: "2026-12-23T08:00:00.000Z",
};

let medusaQueries: QueryClient;
type Answers = Partial<Record<string, { status: number; body: unknown }>>;

const open = (answer: CasamiaOrder, answers: Answers = {}) => {
  const server = fakeBackend(({ method, path }) =>
    method === "GET" && path === PATH
      ? { status: 200, body: answer }
      : answers[`${method} ${path}`],
  );
  globalThis.fetch = server.fetch;
  render(
    <QueryClientProvider client={medusaQueries}>
      <Toaster />
      <CasamiaOrderWidget data={{ id: ID, display_id: 1042 } as HttpTypes.AdminOrder} />
    </QueryClientProvider>,
  );
  return { server, user: userEvent.setup({ pointerEventsCheck: 0 }) };
};
const text = () => document.body.textContent.replace(/\s+/g, " ");
const confirmWindow = () => screen.findByRole("alertdialog");

describe("the Casamia order panel", () => {
  beforeEach(() => {
    browserShims({ create: () => "blob:photo", revoke: () => undefined });
    dismissMessages();
    medusaQueries = new QueryClient();
  });

  it("is in the order page's main column", () => {
    expect(config.zone).toBe("order.details.after");
  });

  it("shows the whole address, the mobile, the language, the custom sizes and what is still to pay", async () => {
    open(mona);
    expect(screen.getByText("Loading the Casamia details…")).toBeTruthy();
    expect(await screen.findByText("Language: Arabic")).toBeTruthy();
    expect(text()).toContain("Mona Hassan");
    expect(text()).toContain("Fawzy Moaz Street, building 12, floor 4, apartment 8");
    expect(text()).toContain("Smouha, Alexandria");
    expect(text()).toContain("Landmark: Opposite Smouha Club");
    expect(text()).toContain("+20 10 1234 5678");
    expect(text()).toContain('Sahel outdoor sofa: 242 × 100 × 85 cm, priced by the rule "Sofa"');
    expect(text()).toContain('Nile mattress: 160 × 200 cm, priced by the rule "Mattress"');
    expect(text()).toContain("Cash on delivery: nothing paid yet");
    expect(text()).toContain("Order totalEGP 153,158PaidEGP 0Still to payEGP 153,158");
    expect(text()).toContain("Not delivered yet");
  });

  it("leaves out the parts left empty, and says None without custom sizes", async () => {
    open({
      ...mona,
      locale: "en",
      address: { ...mona.address, floor: null, apartment: null, landmark: null },
      customSizes: [],
    });
    expect(await screen.findByText("Language: English")).toBeTruthy();
    expect(text()).toContain("Fawzy Moaz Street, building 12Smouha, Alexandria");
    expect(text()).not.toContain("floor");
    expect(text()).not.toContain("Landmark");
    expect(screen.getByText("None")).toBeTruthy();
  });

  it("shows only the governorate once the customer was erased", async () => {
    const nothing = { city: "", street: "", building: "", floor: null, apartment: null };
    open({
      ...mona,
      ...{ name: "Erased customer", mobile: "" },
      address: { ...mona.address, ...nothing, landmark: null },
    });
    await screen.findByText("Language: Arabic");
    expect(text()).toContain("Delivery addressErased customerAlexandriaCustom sizes");
  });

  it("has no code or fee rows when the order has neither", async () => {
    open(mona);
    await screen.findByText("Language: Arabic");
    expect(screen.queryByText("Coupon code")).toBeNull();
    expect(screen.queryByText("Delivery fee")).toBeNull();
  });

  it("shows the coupon code with what it takes off, and the fee an offer waived", async () => {
    open({
      ...mona,
      coupon: { code: "SHOWROOM10", kind: "percent", value: 10, discount: 2_580 },
      waivedFee: { fee: 1_500, offer: "Mattresses and Textiles from 20,000" },
    });
    await screen.findByText("Coupon code");
    expect(text()).toContain("Coupon codeSHOWROOM10, 10% off: − EGP 2,580");
    expect(text()).toContain(
      "Delivery feeEGP 1,500, waived by the offer “Mattresses and Textiles from 20,000”",
    );
  });

  it("an amount off shows in pounds", async () => {
    open({ ...mona, coupon: { code: "SAVE500", kind: "amount", value: 500, discount: 500 } });
    await screen.findByText("Coupon code");
    expect(text()).toContain("SAVE500, EGP 500 off: − EGP 500");
  });

  it("says when the details could not be loaded", async () => {
    globalThis.fetch = fakeBackend(() => undefined).fetch;
    render(
      <QueryClientProvider client={medusaQueries}>
        <CasamiaOrderWidget data={{ id: ID } as HttpTypes.AdminOrder} />
      </QueryClientProvider>,
    );
    expect(
      await screen.findByText(
        "The Casamia details could not be loaded. Reload the page to try again.",
      ),
    ).toBeTruthy();
  });

  describe("after Medusa's own buttons change the order", () => {
    const placedOrder = {
      id: ID,
      display_id: 1042,
      status: "pending",
      payment_status: "authorized",
      fulfillment_status: "not_fulfilled",
    } as HttpTypes.AdminOrder;
    const panel = (data: HttpTypes.AdminOrder) => (
      <QueryClientProvider client={medusaQueries}>
        <CasamiaOrderWidget data={data} />
      </QueryClientProvider>
    );

    it("loads again after a payment, Cancel order or a fulfillment", async () => {
      let answer: CasamiaOrder = mona;
      const server = fakeBackend(({ path }) =>
        path === PATH ? { status: 200, body: answer } : undefined,
      );
      globalThis.fetch = server.fetch;
      const { rerender } = render(panel(placedOrder));
      expect(await screen.findByText("Cash on delivery: nothing paid yet")).toBeTruthy();

      answer = { ...mona, money: allCash };
      rerender(panel({ ...placedOrder, payment_status: "captured" }));
      expect(await screen.findByText("Cash on delivery · 24 Dec 2026")).toBeTruthy();

      answer = {
        ...mona,
        status: "cancelled",
        statusAt: "2026-12-24T09:00:00.000Z",
        money: nothing,
      };
      rerender(panel({ ...placedOrder, payment_status: "captured", status: "canceled" }));
      expect(await screen.findByText("Nothing was paid")).toBeTruthy();

      answer = { ...mona, status: "delivered", statusAt: DELIVERED };
      rerender(panel({ ...placedOrder, fulfillment_status: "delivered" }));
      expect(await screen.findByText("Delivered on 2 Feb 2027")).toBeTruthy();
      expect(server.calls.filter((call) => call.path === PATH)).toHaveLength(4);
    });

    it("keeps an open form as it was opened", async () => {
      let answer: CasamiaOrder = mona;
      const server = fakeBackend(({ path }) =>
        path === PATH ? { status: 200, body: answer } : undefined,
      );
      globalThis.fetch = server.fetch;
      const { rerender } = render(panel(placedOrder));
      const user = userEvent.setup({ pointerEventsCheck: 0 });
      await user.click(await screen.findByRole("button", { name: "Request payment" }));
      const form = within(await screen.findByRole("dialog"));

      answer = { ...mona, money: allCash };
      rerender(panel({ ...placedOrder, payment_status: "captured" }));
      await waitFor(() => {
        expect(text()).toContain("Still to payEGP 0");
      });
      expect(form.getByText("Request payment · order 1042")).toBeTruthy();
    });

    it("keeps the newer details when an older answer comes late", async () => {
      let late: (value: Response) => void = () => undefined;
      const reply = (body: CasamiaOrder) =>
        ({ ok: true, status: 200, json: () => Promise.resolve(body) }) as Response;
      let first = true;
      globalThis.fetch = () => {
        if (!first) return Promise.resolve(reply({ ...mona, money: allCash }));
        first = false;
        return new Promise<Response>((resolve) => {
          late = resolve;
        });
      };
      const { rerender } = render(panel(placedOrder));
      rerender(panel({ ...placedOrder, payment_status: "captured" }));
      expect(await screen.findByText("Cash on delivery · 24 Dec 2026")).toBeTruthy();

      late(reply(mona));
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(text()).toContain("PaidEGP 153,158Still to payEGP 0");
      expect(text()).not.toContain("nothing paid yet");
    });
  });

  describe("Payments", () => {
    it("lists each payment with who recorded it, a removed one struck through, then the totals", async () => {
      const mistake = {
        ...cash,
        id: "pay_col_2",
        removable: false,
        removed: { by: "omar@casamia.test", at: "2026-12-25T08:00:00.000Z" },
      };
      open({ ...mona, money: paidSo(10_000, [{ ...cash, note: "Receipt 12" }, mistake]) });
      const list = await screen.findByRole("list", { name: "Payments" });
      const [kept, removed] = within(list).getAllByRole("listitem") as [HTMLElement, HTMLElement];
      expect(kept.textContent).toBe(
        "Cash at the showroom · 24 Dec 2026Recorded by sara@casamia.testNote: Receipt 12EGP 10,000Remove",
      );
      expect(within(kept).getByText("EGP 10,000").className).not.toContain("line-through");
      expect(removed.textContent).toBe(
        "Cash at the showroom · 24 Dec 2026Removed by omar@casamia.test on 25 Dec 2026EGP 10,000Removed",
      );
      expect(within(removed).getByText("EGP 10,000").className).toContain("line-through");
      expect(within(removed).queryByRole("button")).toBeNull();
      expect(text()).toContain("Order totalEGP 153,158PaidEGP 10,000Still to payEGP 143,158");
      expect(text()).not.toContain("Owed back");
    });

    it("leaves out who recorded or removed it when that is not known", async () => {
      open({
        ...mona,
        money: paidSo(10_000, [
          { ...cash, recordedBy: null },
          {
            ...cash,
            id: "pay_col_2",
            removable: false,
            removed: { by: null, at: "2026-12-25T08:00:00.000Z" },
          },
        ]),
      });
      await screen.findAllByRole("listitem");
      expect(text()).not.toContain("Recorded by");
      expect(text()).toContain("Removed by the team on 25 Dec 2026");
    });

    // Quickstart Phase 1 step 1: Paymob's reference, so the team finds it in Paymob's dashboard.
    it("shows payments made online with Paymob's reference, without Remove, and what is owed back", async () => {
      open({
        ...mona,
        money: {
          ...paidSo(TOTAL, [online("card", "4242"), online("wallet", null, 31_415_927)]),
          paid: 2 * TOTAL,
          owedBack: TOTAL,
        },
      });
      await screen.findAllByRole("listitem");
      expect(text()).toContain("Paid online, card ending 4242 · 24 Dec 2026Paymob 31415926");
      expect(text()).toContain("Paid online, mobile wallet · 24 Dec 2026Paymob 31415927");
      expect(text()).toContain("Owed backEGP 153,158Still to payEGP 0");
      expect(screen.queryByRole("button", { name: /^Remove/ })).toBeNull();
      expect(screen.queryByRole("button", { name: "Record payment" })).toBeNull();
    });

    it.each([
      ["apple_pay", "Apple Pay"],
      ["valu", "valU"],
      ["souhoola", "souhoola"],
      ["seven", "seven"],
    ] as const)("names %s by its own name", async (method, name) => {
      open({ ...mona, money: paidSo(TOTAL, [online(method, null)]) });
      expect(await screen.findByText(`Paid online, ${name} · 24 Dec 2026`)).toBeTruthy();
    });
  });

  describe("Record payment", () => {
    const ROUTE = `POST /admin/orders/${ID}/payments`;
    const openForm = async (answers: Answers = {}) => {
      const opened = open(mona, answers);
      await opened.user.click(await screen.findByRole("button", { name: "Record payment" }));
      const form = within(await screen.findByRole("dialog"));
      return { ...opened, form };
    };

    it("offers the four ways, what is left and today", async () => {
      const { form } = await openForm();
      expect(form.getByText("Record payment · order 1042")).toBeTruthy();
      expect(form.getAllByRole("radio")).toHaveLength(4);
      expect(form.getByRole("radio", { name: "Cash at the showroom" })).toHaveProperty(
        "ariaChecked",
        "true",
      );
      expect(form.getByLabelText<HTMLInputElement>("Amount (EGP)").value).toBe("153158");
      expect(form.getByText("Up to EGP 153,158 still to pay")).toBeTruthy();
      expect(form.getByLabelText<HTMLInputElement>("Date paid").value).toBe(egyptDay(new Date()));
      expect(form.getByText("The customer is emailed “Payment received”.")).toBeTruthy();
    });

    it("records it, closes and shows the answer", async () => {
      medusaQueries.setQueryData(["orders", "detail", ID], {});
      const after = paidSo(20_000, [
        { ...cash, way: "card_machine", amount: 20_000, note: "Receipt 9" },
      ]);
      const { server, user, form } = await openForm({
        [ROUTE]: { status: 201, body: { ...mona, money: after } },
      });
      await user.click(form.getByRole("radio", { name: "Card machine at the showroom" }));
      await user.clear(form.getByLabelText("Amount (EGP)"));
      await user.type(form.getByLabelText("Amount (EGP)"), "20000");
      fireEvent.change(form.getByLabelText("Date paid"), { target: { value: "2026-12-24" } });
      await user.type(form.getByLabelText("Note (optional)"), "Receipt 9");
      await user.click(form.getByRole("button", { name: "Record payment" }));
      expect(await screen.findByText("Card machine at the showroom · 24 Dec 2026")).toBeTruthy();
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).toBeNull();
      });
      expect(server.changes()).toEqual([
        expect.objectContaining({
          method: "POST",
          path: `/admin/orders/${ID}/payments`,
          body: { way: "card_machine", amount: 20_000, paidOn: "2026-12-24", note: "Receipt 9" },
        }),
      ]);
      expect(medusaQueries.getQueryState(["orders", "detail", ID])?.isInvalidated).toBe(true);
    });

    it.each([
      ["Amount (EGP)", ""],
      ["Amount (EGP)", "0"],
      ["Amount (EGP)", "153159"],
      ["Amount (EGP)", "10.5"],
      ["Date paid", ""],
      ["Date paid", "2999-01-01"],
    ])("does not send %s “%s”", async (label, value) => {
      const { server, user, form } = await openForm();
      fireEvent.change(form.getByLabelText(label), { target: { value } });
      await user.click(form.getByRole("button", { name: "Record payment" }));
      expect(form.getByLabelText<HTMLInputElement>(label).validity.valid).toBe(false);
      expect(server.changes()).toEqual([]);
    });

    it("stays open with the backend's message when it is refused", async () => {
      const { server, user, form } = await openForm();
      server.failing.push(ROUTE);
      await user.click(form.getByRole("button", { name: "Record payment" }));
      expect(await screen.findByText(server.refusal.message)).toBeTruthy();
      expect(form.getByText("Record payment · order 1042")).toBeTruthy();
    });

    it("Cancel closes it and records nothing", async () => {
      const { server, user, form } = await openForm();
      await user.click(form.getByRole("button", { name: "Cancel" }));
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).toBeNull();
      });
      expect(server.changes()).toEqual([]);
    });
  });

  // Feature 006 T020, FR-012.
  describe("Agreed to", () => {
    const placedUnder: CasamiaOrder = {
      ...mona,
      agreedTo: [
        { part: "page_terms", id: "contv_1", day: "2027-01-01" },
        { part: "page_returns", id: "contv_2", day: "2027-02-03" },
        { part: "page_warranty", id: "contv_3", day: "2027-01-01" },
        { part: "page_cancellations", id: "contv_4", day: "2027-01-01" },
        { part: "page_delivery", id: "contv_5", day: "2027-01-01" },
        { part: "page_made_to_measure", id: "contv_6", day: "2027-01-01" },
      ],
    };
    const ROUTE = "GET /admin/site-content/versions/contv_2";
    const wording = {
      ...startValues.page_returns,
      parts: [
        {
          heading: { en: "How", ar: "كيف" },
          text: {
            en: "Write to us,\nor call.\n\n- See [Care](/help/care) first\n- Then call",
            ar: "راسلنا.\n\n- اقرأ [العناية](/help/care) أولًا\n- ثم اتصل",
          },
        },
      ],
      day: "2027-02-03",
    };
    const openWords = async (order: CasamiaOrder, answers: Answers) => {
      const opened = open(order, answers);
      await opened.user.click(
        await screen.findByRole("button", { name: "Returns policy of 3 Feb 2027" }),
      );
      return { ...opened, words: within(await screen.findByRole("dialog")) };
    };

    it("says under which terms, by their days", async () => {
      open(placedUnder);
      expect(await screen.findByText("Agreed to")).toBeTruthy();
      expect(
        screen.getAllByRole("button", { name: / of \d+ \w+ 2027$/ }).map((one) => one.textContent),
      ).toEqual([
        "Terms of 1 Jan 2027",
        "Returns policy of 3 Feb 2027",
        "Warranty of 1 Jan 2027",
        "Cancellation policy of 1 Jan 2027",
        "Delivery of 1 Jan 2027",
        "Made-to-measure orders of 1 Jan 2027",
      ]);
    });

    it("says nothing of an order from before this was noted", async () => {
      open(mona);
      expect(await screen.findByText("Language: Arabic")).toBeTruthy();
      expect(screen.queryByText("Agreed to")).toBeNull();
    });

    it.each([
      ["en", "ltr", "How", "Write to us,\nor call.", ["See Care first", "Then call"]],
      ["ar", "rtl", "كيف", "راسلنا.", ["اقرأ العناية أولًا", "ثم اتصل"]],
    ] as const)(
      "opens that day's words in the customer's language (%s)",
      async (locale, dir, heading, paragraph, items) => {
        const { user, words } = await openWords(
          { ...placedUnder, locale },
          { [ROUTE]: { status: 200, body: wording } },
        );
        expect(words.getByText("Returns policy of 3 Feb 2027")).toBeTruthy();
        const title = await words.findByRole("heading", { name: heading });
        expect(title.closest("[lang]")?.getAttribute("lang")).toBe(locale);
        expect(title.closest("[dir]")?.getAttribute("dir")).toBe(dir);
        // A line's end stays one, as on the site.
        const said = words.getByText(paragraph, { normalizer: (text) => text });
        expect(said.className).toContain("whitespace-pre-line");
        expect(words.getAllByRole("listitem").map((item) => item.textContent)).toEqual(items);
        await user.keyboard("{Escape}");
        await waitFor(() => {
          expect(screen.queryByRole("dialog")).toBeNull();
        });
        // The keyboard is back where it was.
        expect(document.activeElement).toBe(
          screen.getByRole("button", { name: "Returns policy of 3 Feb 2027" }),
        );
      },
    );

    it("says so when the words can't be loaded", async () => {
      medusaQueries = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const { words } = await openWords(placedUnder, {
        [ROUTE]: { status: 404, body: { code: "not_found", message: "Gone" } },
      });
      expect(
        await words.findByText("These words could not be loaded. Close this and try again"),
      ).toBeTruthy();
    });
  });

  describe("Request payment", () => {
    const ROUTE = `POST /admin/orders/${ID}/payment-requests`;
    const button = (name: string) => screen.queryByRole("button", { name });
    const openForm = async (order: CasamiaOrder, name: string, answers: Answers = {}) => {
      const opened = open(order, answers);
      await opened.user.click(await screen.findByRole("button", { name }));
      return { ...opened, form: within(await screen.findByRole("dialog")) };
    };
    const waitingOrder: CasamiaOrder = { ...mona, money: { ...paidSo(0), request: asked } };

    it("offers the share, says how long the link works, and sends it", async () => {
      const { server, user, form } = await openForm(mona, "Request payment", {
        [ROUTE]: { status: 201, body: waitingOrder },
      });
      expect(form.getByText("Request payment · order 1042")).toBeTruthy();
      const amount = form.getByLabelText<HTMLInputElement>("Amount (EGP)");
      expect(amount.value).toBe("45947");
      expect(
        form.getByText(
          "30% of the order. Change it to any amount up to EGP 153,158, what is still to pay",
        ),
      ).toBeTruthy();
      expect(
        form.getByText(
          "The customer is emailed a link to pay, which works for 7 days. You can then send it on WhatsApp too.",
        ),
      ).toBeTruthy();
      await user.click(form.getByRole("button", { name: "Send request" }));
      expect(await screen.findByText("Waiting for EGP 45,947")).toBeTruthy();
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).toBeNull();
      });
      expect(server.changes()).toEqual([
        expect.objectContaining({
          path: `/admin/orders/${ID}/payment-requests`,
          body: { amount: 45_947 },
        }),
      ]);
    });

    it("less than the share is left: names no share; a link of one day", async () => {
      const left: Money = {
        ...paidSo(TOTAL - 5_000),
        offer: { amount: 5_000, sharePercent: 30, linkDays: 1 },
      };
      const { form } = await openForm({ ...mona, money: left }, "Request payment");
      expect(form.getByText("Any amount up to EGP 5,000, what is still to pay")).toBeTruthy();
      expect(form.getByText(/which works for 1 day\./)).toBeTruthy();
    });

    it.each(["", "0", "153159", "10.5"])("does not send “%s”", async (value) => {
      const { server, user, form } = await openForm(mona, "Request payment");
      const amount = form.getByLabelText<HTMLInputElement>("Amount (EGP)");
      fireEvent.change(amount, { target: { value } });
      await user.click(form.getByRole("button", { name: "Send request" }));
      expect(amount.validity.valid).toBe(false);
      expect(server.changes()).toEqual([]);
    });

    it("stays open with the backend's message when it is refused", async () => {
      const { server, user, form } = await openForm(mona, "Request payment");
      server.failing.push(ROUTE);
      await user.click(form.getByRole("button", { name: "Send request" }));
      expect(await screen.findByText(server.refusal.message)).toBeTruthy();
      expect(form.getByText("Request payment · order 1042")).toBeTruthy();
    });

    it("while it waits: says so with the link's end, and opens WhatsApp in a new tab", async () => {
      open(waitingOrder);
      expect(await screen.findByText("Waiting for EGP 45,947")).toBeTruthy();
      expect(
        screen.getByText(
          "Asked on 25 Dec 2026 by sara@casamia.test · the link works until 1 Jan 2027",
        ),
      ).toBeTruthy();
      const whatsapp = screen.getByRole("link", { name: "Send on WhatsApp" });
      expect(whatsapp.getAttribute("href")).toBe(asked.whatsapp);
      expect(whatsapp.getAttribute("target")).toBe("_blank");
      expect(button("Request payment")).toBeNull();
      expect(button("Record payment")).not.toBeNull();
    });

    it("leaves out who asked when that is not known", async () => {
      open({ ...mona, money: { ...paidSo(0), request: { ...asked, askedBy: null } } });
      expect(
        await screen.findByText("Asked on 25 Dec 2026 · the link works until 1 Jan 2027"),
      ).toBeTruthy();
    });

    it("copies the link, and says when the browser refuses", async () => {
      const { user } = open(waitingOrder);
      await user.click(await screen.findByRole("button", { name: "Copy link" }));
      expect(await screen.findByText("Link copied")).toBeTruthy();
      expect(await navigator.clipboard.readText()).toBe(asked.link);

      const { clipboard } = navigator;
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
      try {
        await user.click(screen.getByRole("button", { name: "Copy link" }));
        expect(await screen.findByText("The link could not be copied")).toBeTruthy();
      } finally {
        Object.defineProperty(navigator, "clipboard", { configurable: true, value: clipboard });
      }
    });

    it("Record as paid records the request itself, whose amount stands", async () => {
      const after: Money = {
        ...paidSo(45_947, [{ ...cash, amount: 45_947 }]),
        request: { ...asked, status: "paid" },
      };
      const { server, user, form } = await openForm(waitingOrder, "Record as paid", {
        [`POST /admin/orders/${ID}/payments`]: { status: 201, body: { ...mona, money: after } },
      });
      expect(
        form.getByText(
          "EGP 45,947, the payment requested on 25 Dec 2026. Its link then stops working.",
        ),
      ).toBeTruthy();
      expect(form.queryByLabelText("Amount (EGP)")).toBeNull();
      await user.click(form.getByRole("button", { name: "Record payment" }));
      expect(await screen.findByText("Cash at the showroom · 24 Dec 2026")).toBeTruthy();
      expect(screen.queryByText("Waiting for EGP 45,947")).toBeNull();
      expect(button("Request payment")).not.toBeNull();
      expect(server.changes()[0]?.body).toEqual({
        way: "cash_showroom",
        paidOn: egyptDay(new Date()),
        note: "",
        requestId: "preq_1",
      });
    });

    it("Change amount starts from the waiting one, and says its link ends", async () => {
      const changed: Money = { ...paidSo(0), request: { ...asked, id: "preq_2", amount: 20_000 } };
      const { server, user, form } = await openForm(waitingOrder, "Change amount", {
        [ROUTE]: { status: 201, body: { ...mona, money: changed } },
      });
      expect(form.getByText("Change amount · order 1042")).toBeTruthy();
      expect(form.getByText("Any amount up to EGP 153,158, what is still to pay")).toBeTruthy();
      expect(form.getByText(/The link sent before stops working\.$/)).toBeTruthy();
      const amount = form.getByLabelText<HTMLInputElement>("Amount (EGP)");
      expect(amount.value).toBe("45947");
      fireEvent.change(amount, { target: { value: "20000" } });
      await user.click(form.getByRole("button", { name: "Send request" }));
      expect(await screen.findByText("Waiting for EGP 20,000")).toBeTruthy();
      expect(server.changes()[0]?.body).toEqual({ amount: 20_000 });
    });

    it("paid online: the payment says when it was asked for", async () => {
      const paid = {
        ...online("card", "4242"),
        amount: 45_947,
        requestedOn: "2026-12-25T09:00:00.000Z",
      };
      open({
        ...mona,
        money: { ...paidSo(45_947, [paid]), request: { ...asked, status: "paid" } },
      });
      expect(
        await screen.findByText("Paymob 31415926 · the payment requested on 25 Dec 2026"),
      ).toBeTruthy();
      expect(screen.queryByText(/^Waiting for/)).toBeNull();
    });

    it("ended unpaid: says so, and offers to ask again", async () => {
      open({ ...mona, money: { ...paidSo(0), request: { ...asked, status: "ended" } } });
      expect(
        await screen.findByText(
          "The link to pay EGP 45,947, asked for on 25 Dec 2026, has ended unpaid",
        ),
      ).toBeTruthy();
      expect(button("Request payment")).not.toBeNull();
    });

    it("nothing to ask for on a cancelled order, even one that was asked", async () => {
      open({
        ...mona,
        status: "cancelled",
        statusAt: DELIVERED,
        money: { ...nothing, request: { ...asked, status: "ended" } },
      });
      expect(await screen.findByText("Nothing was paid")).toBeTruthy();
      expect(button("Request payment")).toBeNull();
      expect(screen.queryByText(/has ended unpaid/)).toBeNull();
    });
  });

  it("removes a payment once confirmed", async () => {
    const removed = {
      ...cash,
      removable: false,
      removed: { by: "sara@casamia.test", at: DELIVERED },
    };
    const { server, user } = open(
      { ...mona, money: paidSo(10_000, [cash]) },
      {
        [`DELETE /admin/orders/${ID}/payments/pay_col_1`]: {
          status: 200,
          body: { ...mona, money: paidSo(0, [removed]) },
        },
      },
    );
    await user.click(
      await screen.findByRole("button", { name: "Remove EGP 10,000, Cash at the showroom" }),
    );
    const ask = await confirmWindow();
    expect(within(ask).getByText("Remove this payment?")).toBeTruthy();
    expect(
      within(ask).getByText(
        "EGP 10,000, Cash at the showroom, 24 Dec 2026. It stays on the order struck through, with who removed it and when, and stops counting as paid. The customer isn't emailed.",
      ),
    ).toBeTruthy();
    await user.click(within(ask).getByRole("button", { name: "Remove" }));
    expect(await screen.findByText("Removed by sara@casamia.test on 2 Feb 2027")).toBeTruthy();
    expect(server.changes()).toEqual([
      expect.objectContaining({ method: "DELETE", path: `/admin/orders/${ID}/payments/pay_col_1` }),
    ]);
  });

  describe("Refunds", () => {
    const card = online("card", "4242");
    const sent: Money["refunds"][number] = {
      id: "oref_1",
      way: "paymob",
      amount: 5_000,
      status: "sent",
      failure: null,
      at: "2026-12-25T09:00:00.000Z",
      by: "sara@casamia.test",
      sentAt: "2026-12-25T09:00:01.000Z",
      sentBy: null,
      paymentId: card.paymentId,
      canRetry: false,
    };
    const transfer = { ...sent, id: "oref_2", way: "bank_transfer", paymentId: null } as const;
    const refunds = (list: Money["refunds"], changes: Partial<Money> = {}): CasamiaOrder => ({
      ...mona,
      money: { ...paidSo(TOTAL, [card]), refunds: list, ...changes },
    });
    const lines = async () =>
      within(await screen.findByRole("list", { name: "Refunds" }))
        .getAllByRole("listitem")
        .map((line) => line.textContent.replace(/\s+/g, " "));

    it("shows each with where it went, who made it and where it stands", async () => {
      open(
        refunds(
          [
            sent,
            { ...sent, id: "oref_3", by: null, sentAt: null, status: "pending" },
            { ...transfer, status: "to_send", sentAt: null },
            { ...transfer, id: "oref_4", sentBy: "omar@casamia.test" },
            { ...transfer, id: "oref_5" },
          ],
          { refunded: 15_000 },
        ),
      );
      expect(await lines()).toEqual([
        "Refund to card ending 4242Refunded by sara@casamia.test on 25 Dec 2026− EGP 5,000Sent",
        "Refund to card ending 4242Refunded on 25 Dec 2026− EGP 5,000On its way",
        "Refund by bank transferRefunded by sara@casamia.test on 25 Dec 2026− EGP 5,000To sendRecord as sent",
        "Refund by bank transferRefunded by sara@casamia.test on 25 Dec 2026 · sent on 25 Dec 2026, recorded by omar@casamia.test− EGP 5,000Sent",
        "Refund by bank transferRefunded by sara@casamia.test on 25 Dec 2026 · sent on 25 Dec 2026− EGP 5,000Sent",
      ]);
      expect(text()).toContain("PaidEGP 153,158RefundedEGP 15,000Still to payEGP 0");
      // Nothing more can go back.
      expect(screen.queryByRole("button", { name: "Refund" })).toBeNull();
    });

    it("one Paymob did not make says why, and is tried again once confirmed", async () => {
      const failed = {
        ...sent,
        status: "failed",
        failure: "Card expired",
        canRetry: true,
      } as const;
      const { server, user } = open(refunds([failed], { goneBack: 700, owedBack: 5_000 }), {
        [`POST /admin/orders/${ID}/refunds/oref_1/retry`]: { status: 200, body: refunds([sent]) },
      });
      expect((await lines())[0]).toContain("Paymob did not make it: Card expired");
      await user.click(screen.getByRole("button", { name: "Try the refund of EGP 5,000 again" }));
      const ask = within(await confirmWindow());
      expect(ask.getByText(/Paymob is asked again to send EGP 5,000 back/)).toBeTruthy();
      await user.click(ask.getByRole("button", { name: "Try again" }));
      await waitFor(async () => {
        expect((await lines())[0]).toMatch(/Sent$/);
      });
      // With the money as it was seen here.
      expect(server.changes()).toMatchObject([
        {
          path: `/admin/orders/${ID}/refunds/oref_1/retry`,
          body: { seen: { goneBack: 700, owedBack: 5_000 } },
        },
      ]);
    });

    it("one whose money went back another way is only told", async () => {
      open(refunds([{ ...sent, status: "failed", failure: "Card expired" }]));
      expect((await lines())[0]).toMatch(/Card expired− EGP 5,000Failed$/);
    });

    it("records a transfer as sent once confirmed", async () => {
      const { server, user } = open(refunds([{ ...transfer, status: "to_send", sentAt: null }]), {
        [`POST /admin/orders/${ID}/refunds/oref_2/sent`]: {
          status: 200,
          body: refunds([transfer]),
        },
      });
      await user.click(
        await screen.findByRole("button", { name: "Record the refund of EGP 5,000 as sent" }),
      );
      const ask = within(await confirmWindow());
      expect(ask.getByText(/^EGP 5,000 by bank transfer\. Record it once/)).toBeTruthy();
      await user.click(ask.getByRole("button", { name: "Record as sent" }));
      await waitFor(async () => {
        expect((await lines())[0]).toMatch(/Sent$/);
      });
      expect(server.changes().map(({ path }) => path)).toEqual([
        `/admin/orders/${ID}/refunds/oref_2/sent`,
      ]);
    });

    describe("Refund", () => {
      const seven = online("seven", null, 27_182_818);
      const openRefund = async (answer: CasamiaOrder, answers: Answers = {}) => {
        const { server, user } = open(answer, answers);
        await user.click(await screen.findByRole("button", { name: "Refund" }));
        return { server, user, form: within(await screen.findByRole("dialog")) };
      };
      const amount = (form: Awaited<ReturnType<typeof openRefund>>["form"]) =>
        form.getByRole<HTMLInputElement>("spinbutton", { name: "Amount (EGP)" });

      it("money owed back: filled in, through Paymob or by bank transfer", async () => {
        const owed = refunds([], {
          payments: [card, seven],
          owedBack: 50_000,
          refundable: {
            online: [{ paymentId: card.paymentId, max: 50_000, wholeOnly: false }],
            bankTransfer: 50_000,
          },
        });
        const { server, user, form } = await openRefund(owed, {
          [`POST /admin/orders/${ID}/refunds`]: {
            status: 201,
            body: refunds([{ ...transfer, status: "to_send", amount: 40_000 }]),
          },
        });
        expect(form.getByText("Refund · order 1042")).toBeTruthy();
        expect(form.getByText("EGP 50,000 is owed back to the customer.")).toBeTruthy();
        const ways = form.getAllByRole("radio").map((radio) => radio.getAttribute("aria-checked"));
        expect(ways).toEqual(["true", "false"]);
        expect(amount(form).value).toBe("50000");
        expect(form.getByText("Up to EGP 50,000")).toBeTruthy();
        expect(form.getByText(/A refund can't be undone/)).toBeTruthy();

        await user.click(form.getByLabelText("By bank transfer, which you send"));
        expect(form.getByText(/Send the transfer from your bank/)).toBeTruthy();
        fireEvent.change(amount(form), { target: { value: "40000" } });
        await user.click(form.getByRole("button", { name: "Refund" }));
        expect((await lines())[0]).toContain("− EGP 40,000To send");
        expect(server.changes()).toMatchObject([
          {
            path: `/admin/orders/${ID}/refunds`,
            body: {
              way: "bank_transfer",
              amount: 40_000,
              seen: { goneBack: 0, owedBack: 50_000 },
            },
          },
        ]);
        await waitFor(() => {
          expect(screen.queryByRole("dialog")).toBeNull();
        });
      });

      it("money given back: the amount is the team's to type", async () => {
        const { server, user, form } = await openRefund(
          refunds([], {
            refundable: {
              online: [{ paymentId: card.paymentId, max: TOTAL, wholeOnly: false }],
              bankTransfer: 0,
            },
          }),
          { [`POST /admin/orders/${ID}/refunds`]: { status: 201, body: refunds([sent]) } },
        );
        expect(form.getByText(/^Nothing is owed back on this order\./)).toBeTruthy();
        expect(form.getAllByRole("radio")).toHaveLength(1);
        expect(form.getByLabelText("Through Paymob, to card ending 4242")).toBeTruthy();
        expect(amount(form).value).toBe("");
        fireEvent.change(amount(form), { target: { value: "5000" } });
        await user.click(form.getByRole("button", { name: "Refund" }));
        expect(await lines()).toHaveLength(1);
        expect(server.changes()).toMatchObject([
          {
            body: {
              way: "paymob",
              paymentId: card.paymentId,
              amount: 5_000,
              seen: { goneBack: 0, owedBack: 0 },
            },
          },
        ]);
      });

      it("two payments with one card: Paymob's number tells them apart", async () => {
        const again = {
          ...card,
          id: "pay_col_again",
          paymentId: "pay_again",
          online: { ...(card.online as NonNullable<typeof card.online>), reference: 27182818 },
        };
        const { form } = await openRefund(
          refunds([{ ...sent, paymentId: again.paymentId }], {
            payments: [card, seven, again],
            owedBack: TOTAL,
            refundable: {
              online: [again, seven, card].map(({ paymentId }) => ({
                paymentId,
                max: TOTAL,
                wholeOnly: false,
              })),
              bankTransfer: 0,
            },
          }),
        );
        expect(
          form
            .getAllByRole("radio")
            .map((radio) => (radio as HTMLButtonElement).labels[0]?.textContent),
        ).toEqual([
          "Through Paymob, to card ending 4242 (Paymob 27182818)",
          "Through Paymob, to seven",
          "Through Paymob, to card ending 4242 (Paymob 31415926)",
        ]);
        expect(text()).toContain("Refund to card ending 4242 (Paymob 27182818)");
      });

      it("a seven payment goes back whole, with nothing to type", async () => {
        const { server, user, form } = await openRefund(
          refunds([], {
            payments: [card, seven],
            refundable: {
              online: [
                { paymentId: card.paymentId, max: TOTAL, wholeOnly: false },
                { paymentId: seven.paymentId, max: TOTAL, wholeOnly: true },
              ],
              bankTransfer: 0,
            },
          }),
          { [`POST /admin/orders/${ID}/refunds`]: { status: 201, body: refunds([sent]) } },
        );
        await user.click(form.getByLabelText("Through Paymob, to seven"));
        expect(
          form.getByText("EGP 153,158: seven only sends back the whole payment."),
        ).toBeTruthy();
        expect(form.queryByRole("spinbutton")).toBeNull();
        await user.click(form.getByRole("button", { name: "Refund" }));
        await lines();
        expect(server.changes()).toMatchObject([
          { body: { way: "paymob", paymentId: seven.paymentId, amount: TOTAL } },
        ]);
      });

      it("refused: stays open with the backend's message, and the panel shows what changed", async () => {
        const refundable = { online: [], bankTransfer: 1_000 };
        const answer = refunds([], { owedBack: 1_000, refundable });
        const { server, user, form } = await openRefund(answer);
        // Someone else sent it back meanwhile.
        answer.money = refunds([{ ...transfer, amount: 1_000 }], { goneBack: 1_000 }).money;
        server.failing.push(`POST /admin/orders/${ID}/refunds`);
        await user.click(form.getByRole("button", { name: "Refund" }));
        expect(await screen.findByText(server.refusal.message)).toBeTruthy();
        // The page behind the form has the refund now.
        await waitFor(() => {
          expect(text()).toContain("Refund by bank transfer");
        });
        expect(screen.getByRole("dialog")).toBeTruthy();
        // Pressed again as it stands, it still says what was seen when it was opened.
        await user.click(form.getByRole("button", { name: "Refund" }));
        await waitFor(() => {
          expect(server.changes().map(({ body }) => body)).toEqual(
            Array(2).fill({
              way: "bank_transfer",
              amount: 1_000,
              seen: { goneBack: 0, owedBack: 1_000 },
            }),
          );
        });
      });
    });
  });

  describe("Cancel order", () => {
    const card = online("card", "4242");
    const paid: CasamiaOrder = {
      ...mona,
      money: {
        ...paidSo(TOTAL, [card, { ...cash, amount: 30_000 }]),
        cancel: {
          most: 45_947,
          net: TOTAL,
          online: [{ id: card.paymentId, amount: 123_158, back: 0, method: "card" }],
        },
      },
    };
    const cancelled: CasamiaOrder = {
      ...mona,
      status: "cancelled",
      statusAt: "2026-12-25T09:00:00.000Z",
      money: { ...nothing, payments: [card], paid: TOTAL, refunded: 108_158, kept: 45_000 },
    };
    const kept = () =>
      screen.getByRole<HTMLInputElement>("spinbutton", { name: "Casamia keeps (EGP)" });
    /** What the form says goes back, a line each. */
    const goesBack = (form: HTMLElement) =>
      [...(form.querySelector("[aria-live]") as HTMLElement).querySelectorAll("p")].map(
        (line) => line.textContent,
      );

    it("with money paid: asks what is kept, and says what goes back and how", async () => {
      const { server, user } = open(paid, {
        [`POST /admin/orders/${ID}/cancel-paid`]: { status: 200, body: cancelled },
      });
      await user.click(await screen.findByRole("button", { name: "Cancel order" }));
      const form = await screen.findByRole("dialog");
      expect(within(form).getByText("Cancel order 1042")).toBeTruthy();
      expect(kept().value).toBe("0");
      expect(within(form).getByText(/^From 0 up to EGP 45,947\./)).toBeTruthy();
      expect(goesBack(form)).toEqual([
        "Goes back to the customer",
        "EGP 123,158 through Paymob, to card ending 4242",
        "EGP 30,000 by bank transfer, which you send and then record as sent",
      ]);
      // Not an amount that can be kept: nothing is said to go back.
      for (const value of ["", "45948", "-1", "10.5"]) {
        fireEvent.change(kept(), { target: { value } });
        expect(goesBack(form)).toEqual([]);
      }
      fireEvent.change(kept(), { target: { value: "45000" } });
      expect(goesBack(form)).toEqual([
        "Goes back to the customer",
        "EGP 108,158 through Paymob, to card ending 4242",
      ]);
      await user.click(within(form).getByRole("button", { name: "Cancel order" }));
      expect(await screen.findByText("Not delivered: cancelled on 25 Dec 2026")).toBeTruthy();
      expect(server.changes()).toMatchObject([
        { path: `/admin/orders/${ID}/cancel-paid`, body: { kept: 45_000 } },
      ]);
      expect(text()).toContain("RefundedEGP 108,158Kept by CasamiaEGP 45,000Still to payEGP 0");
      expect(screen.queryByRole("button", { name: "Cancel order" })).toBeNull();
    });

    it("all of it kept: nothing goes back; Go back changes nothing", async () => {
      const { server, user } = open({
        ...paid,
        money: {
          ...paid.money,
          cancel: { ...(paid.money.cancel as NonNullable<Money["cancel"]>), net: 45_947 },
        },
      });
      await user.click(await screen.findByRole("button", { name: "Cancel order" }));
      const form = await screen.findByRole("dialog");
      fireEvent.change(kept(), { target: { value: "45947" } });
      expect(goesBack(form)).toEqual(["Nothing goes back to the customer"]);
      await user.click(within(form).getByRole("button", { name: "Go back" }));
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).toBeNull();
      });
      expect(server.changes()).toEqual([]);
    });

    it("before production ever started: everything goes back, and it says why nothing can be kept", async () => {
      const { server, user } = open(
        {
          ...paid,
          money: {
            ...paid.money,
            cancel: { ...(paid.money.cancel as NonNullable<Money["cancel"]>), most: 0 },
          },
        },
        { [`POST /admin/orders/${ID}/cancel-paid`]: { status: 200, body: cancelled } },
      );
      await user.click(await screen.findByRole("button", { name: "Cancel order" }));
      const form = await screen.findByRole("dialog");
      expect(form.textContent).toContain(
        "Everything paid goes back. Part of it, up to 30% of the order, can be kept only once production has started.",
      );
      expect(within(form).queryByRole("spinbutton")).toBeNull();
      expect(goesBack(form)[0]).toBe("Goes back to the customer");
      await user.click(within(form).getByRole("button", { name: "Cancel order" }));
      await waitFor(() => {
        expect(server.changes()).toMatchObject([{ body: { kept: 0 } }]);
      });
    });

    it("with nothing paid: only asks to confirm", async () => {
      const { server, user } = open(mona, {
        [`POST /admin/orders/${ID}/cancel-paid`]: {
          status: 200,
          body: { ...cancelled, money: nothing },
        },
      });
      await user.click(await screen.findByRole("button", { name: "Cancel order" }));
      const ask = within(await confirmWindow());
      expect(ask.getByText("Cancel order 1042?")).toBeTruthy();
      expect(ask.getByRole("button", { name: "Go back" })).toBeTruthy();
      await user.click(ask.getByRole("button", { name: "Cancel order" }));
      expect(await screen.findByText("Not delivered: cancelled on 25 Dec 2026")).toBeTruthy();
      expect(server.changes()).toMatchObject([
        { path: `/admin/orders/${ID}/cancel-paid`, body: {} },
      ]);
      // Nothing kept is not worth a row.
      expect(text()).not.toContain("Kept by Casamia");
    });

    it("Accept and cancel asks the same with money paid, and answers the request", async () => {
      const { server, user } = open(
        { ...paid, cancelRequest: waiting },
        { "POST /admin/cancel-requests/creq_1/accept": { status: 200, body: cancelled } },
      );
      await user.click(await screen.findByRole("button", { name: "Accept and cancel" }));
      const form = within(await screen.findByRole("dialog"));
      expect(form.getByText("Accept and cancel order 1042")).toBeTruthy();
      await user.click(form.getByRole("button", { name: "Accept and cancel" }));
      expect(await screen.findByText("Not delivered: cancelled on 25 Dec 2026")).toBeTruthy();
      expect(server.changes()).toMatchObject([
        { path: "/admin/cancel-requests/creq_1/accept", body: { kept: 0 } },
      ]);
    });

    it("is left to the request's own answer while one waits", async () => {
      open({ ...mona, cancelRequest: waiting });
      await screen.findByRole("button", { name: "Accept and cancel" });
      expect(screen.queryByRole("button", { name: "Cancel order" })).toBeNull();
    });
  });

  describe("Mark delivered", () => {
    it("asks first, and Cancel changes nothing", async () => {
      const { server, user } = open({ ...mona, money: allCash });
      await user.click(await screen.findByRole("button", { name: "Mark delivered" }));
      const ask = await confirmWindow();
      expect(within(ask).getByText("Mark order 1042 delivered?")).toBeTruthy();
      expect(
        within(ask).getByText(
          "This records the delivery of every piece and emails the customer, with an invitation to review.",
        ),
      ).toBeTruthy();
      await user.click(within(ask).getByRole("button", { name: "Cancel" }));
      await waitFor(() => {
        expect(screen.queryByRole("alertdialog")).toBeNull();
      });
      expect(server.changes()).toEqual([]);
    });

    it("delivers once confirmed, shows the day, and refreshes Medusa's own order page", async () => {
      medusaQueries.setQueryData(["orders", "detail", ID], {});
      const { server, user } = open(
        { ...mona, money: allCash },
        {
          [`POST /admin/orders/${ID}/mark-delivered`]: {
            status: 200,
            body: { ...mona, status: "delivered", statusAt: DELIVERED, money: allCash },
          },
        },
      );
      await user.click(await screen.findByRole("button", { name: "Mark delivered" }));
      await user.click(
        within(await confirmWindow()).getByRole("button", { name: "Mark delivered" }),
      );
      expect(await screen.findByText("Delivered on 2 Feb 2027")).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Mark delivered" })).toBeNull();
      expect(server.changes()).toEqual([
        expect.objectContaining({
          method: "POST",
          path: `/admin/orders/${ID}/mark-delivered`,
          body: {},
        }),
      ]);
      expect(medusaQueries.getQueryState(["orders", "detail", ID])?.isInvalidated).toBe(true);
    });

    it("names the cash still to pay, and records it as collected", async () => {
      const { server, user } = open(
        { ...mona, money: paidSo(10_000, [cash]) },
        {
          [`POST /admin/orders/${ID}/mark-delivered`]: {
            status: 200,
            body: { ...mona, status: "delivered", statusAt: DELIVERED, money: allCash },
          },
        },
      );
      await user.click(await screen.findByRole("button", { name: "Mark delivered" }));
      const ask = await confirmWindow();
      expect(
        within(ask).getByText(
          "EGP 143,158 is still to pay. This records EGP 143,158 collected in cash on delivery today, by you. The customer is emailed that the order is delivered and paid in full.",
        ),
      ).toBeTruthy();
      await user.click(within(ask).getByRole("button", { name: "Collected and delivered" }));
      expect(await screen.findByText("Delivered on 2 Feb 2027")).toBeTruthy();
      expect(server.changes()).toEqual([expect.objectContaining({ body: { collected: 143_158 } })]);
    });

    it("shows the backend's message when it is refused, and keeps the button", async () => {
      const { server, user } = open({ ...mona, money: allCash });
      server.failing.push(`POST /admin/orders/${ID}/mark-delivered`);
      await user.click(await screen.findByRole("button", { name: "Mark delivered" }));
      await user.click(
        within(await confirmWindow()).getByRole("button", { name: "Mark delivered" }),
      );
      expect(await screen.findByText(server.refusal.message)).toBeTruthy();
      expect(screen.getByRole("button", { name: "Mark delivered" })).toBeTruthy();
    });

    it("is gone once the order is delivered", async () => {
      open({ ...mona, status: "delivered", statusAt: DELIVERED, money: allCash });
      expect(await screen.findByText("Delivered on 2 Feb 2027")).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Mark delivered" })).toBeNull();
    });

    it("is gone once the order is cancelled, which has nothing to pay", async () => {
      open({ ...mona, status: "cancelled", statusAt: "2026-12-24T09:00:00.000Z", money: nothing });
      expect(await screen.findByText("Not delivered: cancelled on 24 Dec 2026")).toBeTruthy();
      expect(text()).toContain("Nothing was paid");
      expect(screen.queryByRole("button", { name: "Mark delivered" })).toBeNull();
    });
  });

  describe("a waiting cancellation request", () => {
    it("shows its day and reason at the top, with Decline and Accept, and no Mark delivered", async () => {
      open({ ...mona, cancelRequest: waiting });
      expect(await screen.findByText("Cancellation requested on 23 Dec 2026")).toBeTruthy();
      expect(text()).toContain("Reason: “سننتقل إلى بيت جديد قبل الموعد المخطط.”");
      expect(screen.getByRole("button", { name: "Decline" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "Accept and cancel" })).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Mark delivered" })).toBeNull();
    });

    it("says when no reason was given", async () => {
      open({ ...mona, cancelRequest: { ...waiting, reason: null } });
      expect(await screen.findByText("No reason given")).toBeTruthy();
    });

    it("accepts once confirmed: the order shows cancelled and Medusa's page is refreshed", async () => {
      medusaQueries.setQueryData(["orders", "detail", ID], {});
      const { server, user } = open(
        { ...mona, cancelRequest: waiting },
        {
          "POST /admin/cancel-requests/creq_1/accept": {
            status: 200,
            body: { ...mona, status: "cancelled", statusAt: "2026-12-24T09:00:00.000Z" },
          },
        },
      );
      await user.click(await screen.findByRole("button", { name: "Accept and cancel" }));
      const ask = await confirmWindow();
      expect(within(ask).getByText("Accept and cancel order 1042?")).toBeTruthy();
      expect(
        within(ask).getByText(
          "The order is cancelled, its stock comes back, and the customer is emailed.",
        ),
      ).toBeTruthy();
      await user.click(within(ask).getByRole("button", { name: "Accept and cancel" }));
      expect(await screen.findByText("Not delivered: cancelled on 24 Dec 2026")).toBeTruthy();
      expect(screen.queryByText(/Cancellation requested/)).toBeNull();
      expect(server.changes().map((call) => call.path)).toEqual([
        "/admin/cancel-requests/creq_1/accept",
      ]);
      expect(medusaQueries.getQueryState(["orders", "detail", ID])?.isInvalidated).toBe(true);
    });

    it("declines once confirmed: the strip goes and Mark delivered comes back", async () => {
      const { server, user } = open(
        { ...mona, cancelRequest: waiting },
        { "POST /admin/cancel-requests/creq_1/decline": { status: 200, body: mona } },
      );
      await user.click(await screen.findByRole("button", { name: "Decline" }));
      const ask = await confirmWindow();
      expect(within(ask).getByText("Decline the request?")).toBeTruthy();
      expect(
        within(ask).getByText(
          "The order goes on, and the customer is emailed. They may ask again.",
        ),
      ).toBeTruthy();
      await user.click(within(ask).getByRole("button", { name: "Decline" }));
      expect(await screen.findByRole("button", { name: "Mark delivered" })).toBeTruthy();
      expect(screen.queryByText(/Cancellation requested/)).toBeNull();
      expect(server.changes().map((call) => call.path)).toEqual([
        "/admin/cancel-requests/creq_1/decline",
      ]);
    });

    it("changes nothing when the confirmation is cancelled", async () => {
      const { server, user } = open({ ...mona, cancelRequest: waiting });
      await user.click(await screen.findByRole("button", { name: "Accept and cancel" }));
      await user.click(within(await confirmWindow()).getByRole("button", { name: "Cancel" }));
      await waitFor(() => {
        expect(screen.queryByRole("alertdialog")).toBeNull();
      });
      expect(server.changes()).toEqual([]);
      expect(screen.getByText("Cancellation requested on 23 Dec 2026")).toBeTruthy();
    });

    it("shows the backend's message when an answer is refused", async () => {
      const { server, user } = open({ ...mona, cancelRequest: waiting });
      server.failing.push("POST /admin/cancel-requests/creq_1/decline");
      await user.click(await screen.findByRole("button", { name: "Decline" }));
      await user.click(within(await confirmWindow()).getByRole("button", { name: "Decline" }));
      expect(await screen.findByText(server.refusal.message)).toBeTruthy();
      expect(screen.getByText("Cancellation requested on 23 Dec 2026")).toBeTruthy();
    });
  });

  // Feature 005 T014, FR-016, contracts/access.md: Sales reads the order's money, records and asks
  // for payments; where money would go back, or a payment come off, it reads who does that.
  describe("for Sales", () => {
    const card = online("card", "4242");
    const asSales = (order: CasamiaOrder): CasamiaOrder => ({
      ...order,
      money: {
        ...order.money,
        can: { ...order.money.can, refund: false, removePayment: false, cancelPaid: false },
      },
    });
    const buttons = () => screen.getAllByRole("button").map((button) => button.textContent);
    const ownerDoes = () =>
      screen.queryAllByText(/: the owner does this$/).map((line) => line.textContent);
    const paid: CasamiaOrder = {
      ...mona,
      money: {
        ...paidSo(30_000, [card, { ...cash, amount: 30_000 }]),
        refundable: { online: [], bankTransfer: 30_000 },
        cancel: { most: 30_000, net: 30_000, online: [] },
        refunds: [
          {
            id: "oref_1",
            way: "paymob",
            amount: 5_000,
            status: "failed",
            failure: "Card expired",
            at: "2026-12-25T09:00:00.000Z",
            by: null,
            sentAt: null,
            sentBy: null,
            paymentId: card.paymentId,
            canRetry: true,
          },
          {
            id: "oref_2",
            way: "bank_transfer",
            amount: 1_000,
            status: "to_send",
            failure: null,
            at: "2026-12-25T09:00:00.000Z",
            by: null,
            sentAt: null,
            sentBy: null,
            paymentId: null,
            canRetry: false,
          },
        ],
      },
    };

    it("says the owner refunds, tries again, records a transfer, removes and cancels", async () => {
      open(asSales(paid));
      await screen.findByText("Casamia order");
      expect(ownerDoes()).toEqual([
        "Cancel order: the owner does this",
        "Refund: the owner does this",
        "Remove: the owner does this",
        "Try again: the owner does this",
        "Record as sent: the owner does this",
      ]);
      expect(buttons()).toEqual([
        "Mark delivered",
        "Start production",
        "Set the day",
        "Request payment",
        "Record payment",
      ]);
    });

    it("gives the Owner each of those buttons, and no such words", async () => {
      open(paid);
      await screen.findByText("Casamia order");
      expect(ownerDoes()).toEqual([]);
      expect(buttons()).toEqual([
        "Cancel order",
        "Mark delivered",
        "Start production",
        "Set the day",
        "Refund",
        "Request payment",
        "Record payment",
        "Remove",
        "Try again",
        "Record as sent",
      ]);
    });

    it("leaves accepting a request on a paid order to the owner, and declining to Sales", async () => {
      open(asSales({ ...paid, cancelRequest: waiting }));
      await screen.findByText("Cancellation requested on 23 Dec 2026");
      expect(ownerDoes()[0]).toBe("Accept and cancel: the owner does this");
      expect(buttons()).toContain("Decline");
      expect(buttons()).not.toContain("Accept and cancel");
    });

    it("lets Sales cancel, and accept a request, while nothing is paid", async () => {
      open(asSales({ ...mona, cancelRequest: waiting }));
      await screen.findByText("Cancellation requested on 23 Dec 2026");
      expect(ownerDoes()).toEqual([]);
      expect(buttons()).toEqual([
        "Decline",
        "Accept and cancel",
        "Set the day",
        "Request payment",
        "Record payment",
      ]);
    });

    it("offers Cancel order while nothing is paid", async () => {
      open(asSales(mona));
      expect(await screen.findByRole("button", { name: "Cancel order" })).toBeTruthy();
    });
  });

  // Feature 005 T056, US2, FR-008, SC-010: the day agreed with the customer, set, changed and removed.
  describe("the delivery day", () => {
    const DAY = `/admin/orders/${ID}/delivery`;
    const day = (offset: number) => egyptDay(new Date(Date.now() + offset * 86_400_000));
    const soon = day(30);
    const soonName = longDay(soon);
    const plan = {
      ...{ day: soon, from: "10:00", to: "14:00", carrier: "casamia" as const },
      ...{ note: "Third floor, no lift", courierName: null, courierLink: null },
    };
    const planned: CasamiaOrder = {
      ...mona,
      delivery: plan,
      progress: {
        ...mona.progress,
        timeline: [
          ...mona.progress.timeline,
          {
            ...{ from: null, to: "delivery_day", at: "2026-12-26T09:00:00.000Z" },
            ...{ by: "Salma Adel", told: true },
            slot: { day: soon, from: "10:00", to: "14:00" },
          },
          {
            ...{ from: null, to: "delivery_day", at: "2026-12-27T09:00:00.000Z" },
            ...{ by: "Salma Adel", told: false, slot: null },
          },
        ],
      },
    };
    const field = (name: string | RegExp) => screen.getByLabelText<HTMLInputElement>(name);
    const opened = async (user: ReturnType<typeof userEvent.setup>, button: string) => {
      await user.click(await screen.findByRole("button", { name: button }));
      return screen.findByRole("dialog");
    };

    it("is set with hours, who brings it and a note, in one form", async () => {
      const { server, user } = open(mona, { [`POST ${DAY}`]: { status: 200, body: planned } });
      expect(await screen.findByText("No day agreed yet")).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Remove the day" })).toBeNull();
      const form = await opened(user, "Set the day");
      expect(within(form).getByText("Delivery day · order 1042")).toBeTruthy();
      expect([field("Day").min, field("Day").max]).toEqual([day(0), day(365)]);
      expect(
        screen.getByRole("radio", { name: "Casamia's team" }).getAttribute("aria-checked"),
      ).toBe("true");
      fireEvent.change(field("Day"), { target: { value: soon } });
      // Both hours, or neither.
      expect(field("From (optional)").required).toBe(false);
      fireEvent.change(field("From (optional)"), { target: { value: "10:00" } });
      expect(field("To (optional)").required).toBe(true);
      fireEvent.change(field("To (optional)"), { target: { value: "14:00" } });
      await user.type(field("Note for the driver (optional)"), "Third floor, no lift");
      await user.click(within(form).getByRole("button", { name: "Save" }));

      expect(await screen.findByText(`${soonName}, 10:00 to 14:00`)).toBeTruthy();
      expect(server.changes()).toEqual([
        {
          ...{ method: "POST", path: DAY, search: "" },
          body: {
            ...{ day: soon, from: "10:00", to: "14:00", carrier: "casamia" },
            ...{ note: "Third floor, no lift", courierName: "", courierLink: "" },
            seen: null,
          },
        },
      ]);
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).toBeNull();
      });
      expect(screen.getByText("Note for the driver:", { exact: false })).toBeTruthy();
      // The keyboard goes on from the button that opened the form.
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Change" }));
      expect(
        within(screen.getByRole("list", { name: "Timeline, latest first" }))
          .getAllByRole("listitem")
          .map((line) => line.textContent),
      ).toEqual([
        "Delivery day removed27 Dec 2026, 11:00 · by Salma Adel",
        `Delivery day: ${soonName}, 10:00 to 14:0026 Dec 2026, 11:00 · by Salma Adel · the customer was emailed`,
        "Placed23 Dec 2026, 10:00 · the customer was emailed",
      ]);
    });

    it("asks for the courier's name and link only with a courier, and forgets them without", async () => {
      const courier: CasamiaOrder = {
        ...mona,
        delivery: {
          ...{ ...plan, from: null, to: null, note: null, carrier: "courier" },
          ...{ courierName: "Bosta", courierLink: "https://bosta.example/track/7" },
        },
      };
      const { server, user } = open(courier, { [`POST ${DAY}`]: { status: 200, body: planned } });
      expect(await screen.findByText(soonName)).toBeTruthy();
      expect(screen.getByText("Bosta")).toBeTruthy();
      expect(screen.getByRole<HTMLAnchorElement>("link", { name: "Follow the parcel" }).href).toBe(
        "https://bosta.example/track/7",
      );
      const form = await opened(user, "Change");
      expect(field("Courier's name (optional)").value).toBe("Bosta");
      const link = field("Link to follow the parcel (optional)");
      expect(link.value).toBe("https://bosta.example/track/7");
      // The backend refuses the same ones (delivery-plan.unit.spec.ts).
      for (const wrong of ["http://bosta.example", "https://me:pass@bosta.example", "https://"]) {
        fireEvent.change(link, { target: { value: wrong } });
        expect([wrong, link.validity.valid]).toEqual([wrong, false]);
      }
      for (const right of ["https://bosta.example", "https://bosta.example/me@7?a=b#c"]) {
        fireEvent.change(link, { target: { value: right } });
        expect([right, link.validity.valid]).toEqual([right, true]);
      }
      fireEvent.change(field("Courier's name (optional)"), { target: { value: "Mylerz" } });
      fireEvent.change(link, { target: { value: "https://mylerz.example/7" } });
      await user.click(within(form).getByRole("radio", { name: "A freight partner" }));
      expect(screen.queryByLabelText("Courier's name (optional)")).toBeNull();
      await user.click(within(form).getByRole("button", { name: "Save" }));
      await waitFor(() => {
        expect(server.changes()).toMatchObject([
          { body: { carrier: "freight", courierName: "", courierLink: "" } },
        ]);
      });
    });

    it("refuses hours that end before they start, in the form itself", async () => {
      const { server, user } = open({ ...mona, delivery: { ...plan, carrier: null, note: null } });
      const form = await opened(user, "Change");
      fireEvent.change(field("To (optional)"), { target: { value: "10:00" } });
      await user.click(within(form).getByRole("button", { name: "Save" }));
      expect((await screen.findByRole("alert")).textContent).toBe(
        "The hours must end after they start",
      );
      expect(server.changes()).toEqual([]);
      fireEvent.change(field("To (optional)"), { target: { value: "12:00" } });
      expect(screen.queryByRole("alert")).toBeNull();
      await user.click(within(form).getByRole("button", { name: "Save" }));
      await waitFor(() => {
        expect(server.changes()).toMatchObject([
          { body: { from: "10:00", to: "12:00", carrier: "" } },
        ]);
      });
    });

    it("is removed after a question, and nobody is emailed", async () => {
      const { server, user } = open(planned, { [`POST ${DAY}`]: { status: 200, body: mona } });
      await user.click(await screen.findByRole("button", { name: "Remove the day" }));
      const question = await confirmWindow();
      expect(question.textContent).toContain("They aren't emailed: call them if they expect you.");
      await user.click(within(question).getByRole("button", { name: "Remove the day" }));
      expect(await screen.findByText("No day agreed yet")).toBeTruthy();
      expect(server.changes()).toMatchObject([{ path: DAY, body: { day: null, seen: plan } }]);
      // Its button went with the day.
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Set the day" }));
    });

    it("refused as someone else changed it meanwhile, is filled in again with theirs", async () => {
      const theirs = { ...plan, day: day(33), note: "Gate code 4411" };
      let shown: CasamiaOrder = planned;
      const server = fakeBackend(({ method, path }) => {
        if (method === "GET" && path === PATH) return { status: 200, body: shown };
        shown = { ...planned, delivery: theirs };
        const message = "Someone else changed the delivery while you had it open";
        return { status: 409, body: { code: "changed_meanwhile", message } };
      });
      globalThis.fetch = server.fetch;
      render(
        <QueryClientProvider client={medusaQueries}>
          <Toaster />
          <CasamiaOrderWidget data={{ id: ID, display_id: 1042 } as HttpTypes.AdminOrder} />
        </QueryClientProvider>,
      );
      const user = userEvent.setup({ pointerEventsCheck: 0 });
      const form = await opened(user, "Change");
      await user.type(field("Note for the driver (optional)"), ". Ring twice");
      await user.click(within(form).getByRole("button", { name: "Save" }));
      expect(await screen.findByText(/^Someone else changed the delivery/)).toBeTruthy();
      await waitFor(() => {
        expect(field("Note for the driver (optional)").value).toBe("Gate code 4411");
      });
      expect(field("Day").value).toBe(day(33));
      // Saved now, it replaces theirs, which was seen.
      await user.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() => {
        expect(server.changes()).toMatchObject([
          { body: { note: "Third floor, no lift. Ring twice", seen: plan } },
          { body: { note: "Gate code 4411", seen: theirs } },
        ]);
      });
    });

    it("says when it has passed, and lets a note be added without another day", async () => {
      const { user } = open({ ...mona, delivery: { ...plan, day: "2026-12-20" } });
      expect(
        await screen.findByText("Passed: Sunday 20 December 2026, 10:00 to 14:00"),
      ).toBeTruthy();
      await opened(user, "Change");
      expect(field("Day").min).toBe("2026-12-20");
    });

    it("is over with the order", async () => {
      open({ ...mona, status: "delivered", statusAt: DELIVERED, money: allCash });
      expect(await screen.findByText("Delivered on 2 Feb 2027")).toBeTruthy();
      expect(screen.queryByText("Delivery day")).toBeNull();
    });
  });

  // Feature 005 T036, FR-001 to FR-004, SC-001: where the order stands, the next stage in two
  // presses, "Move back" for a mistake, and who moved it when.
  describe("the stage", () => {
    const MOVE = `/admin/orders/${ID}/stage`;
    const making: CasamiaOrder = {
      ...mona,
      progress: {
        stage: "in_production",
        dueDay: "2027-02-03",
        late: false,
        next: "quality_check",
        back: ["placed"],
        timeline: [
          ...mona.progress.timeline,
          {
            from: "placed",
            to: "in_production",
            // 01:30 on 27 December in Egypt.
            at: "2026-12-26T23:30:00.000Z",
            by: "Hany Fathy",
            told: true,
          },
        ],
      },
    };
    const timeline = () =>
      within(screen.getByRole("list", { name: "Timeline, latest first" }))
        .getAllByRole("listitem")
        .map((line) => line.textContent);
    const button = (name: string) => screen.queryByRole("button", { name });

    it("is moved to the next one in two presses, and the timeline says who and when", async () => {
      const { server, user } = open(mona, { [`POST ${MOVE}`]: { status: 200, body: making } });
      expect(await screen.findByText("Due 3 Feb 2027")).toBeTruthy();
      expect(timeline()).toEqual(["Placed23 Dec 2026, 10:00 · the customer was emailed"]);
      expect(button("Move back")).toBeNull();
      await user.click(screen.getByRole("button", { name: "Start production" }));
      const question = await confirmWindow();
      expect(question.textContent).toContain("Start production · order 1042?");
      expect(question.textContent).toContain("emailed that we are making it, once per order");
      await user.click(within(question).getByRole("button", { name: "Start production" }));

      expect(await screen.findByRole("button", { name: "To quality check" })).toBeTruthy();
      expect(server.changes()).toMatchObject([
        { path: MOVE, body: { from: "placed", to: "in_production" } },
      ]);
      expect(timeline()).toEqual([
        "In production27 Dec 2026, 01:30 · by Hany Fathy · the customer was emailed",
        "Placed23 Dec 2026, 10:00 · the customer was emailed",
      ]);
    });

    it("stays when the question is cancelled", async () => {
      const { server, user } = open(making);
      await user.click(await screen.findByRole("button", { name: "To quality check" }));
      const question = await confirmWindow();
      expect(question.textContent).toContain("still sees “In production”, and isn't emailed");
      await user.click(within(question).getByRole("button", { name: "Cancel" }));
      await waitFor(() => {
        expect(screen.queryByRole("alertdialog")).toBeNull();
      });
      expect(server.changes()).toEqual([]);
      expect(
        screen.getByRole<HTMLButtonElement>("button", { name: "To quality check" }).disabled,
      ).toBe(false);
    });

    it("goes back to an earlier one, the nearest first, and says so in the timeline", async () => {
      const ready: CasamiaOrder = {
        ...mona,
        progress: {
          ...making.progress,
          stage: "ready",
          next: null,
          back: ["placed", "in_production", "quality_check"],
        },
      };
      const moved: CasamiaOrder = {
        ...making,
        progress: {
          ...making.progress,
          timeline: [
            ...making.progress.timeline,
            {
              from: "ready",
              to: "in_production",
              at: "2026-12-28T09:00:00.000Z",
              by: null,
              told: false,
            },
          ],
        },
      };
      const { server, user } = open(ready, { [`POST ${MOVE}`]: { status: 200, body: moved } });
      await user.click(await screen.findByRole("button", { name: "Move back" }));
      const choices = await screen.findAllByRole("menuitem");
      expect(choices.map((choice) => choice.textContent)).toEqual([
        "To Quality check",
        "To In production",
        "To Placed",
      ]);
      await user.click(choices[1] as HTMLElement);
      const question = await confirmWindow();
      expect(question.textContent).toContain("Move order 1042 back to In production?");
      await user.click(within(question).getByRole("button", { name: "Move back" }));
      await waitFor(() => {
        expect(timeline()[0]).toBe("Back to In production28 Dec 2026, 11:00");
      });
      expect(server.changes()[0]?.body).toEqual({ from: "ready", to: "in_production" });
    });

    it("asks again while a payment asked for is unpaid, naming it, and goes on only then", async () => {
      const answers: Answers = {
        [`POST ${MOVE}`]: {
          status: 409,
          body: {
            code: "payment_waiting",
            message: "A payment you asked for is not paid yet",
            amount: 45_947,
          },
        },
      };
      const { server, user } = open(mona, answers);
      const start = async () => {
        await user.click(await screen.findByRole("button", { name: "Start production" }));
        await user.click(
          within(await confirmWindow()).getByRole("button", { name: "Start production" }),
        );
        return screen.findByRole("alertdialog", { name: "EGP 45,947 is not paid yet" });
      };
      await user.click(within(await start()).getByRole("button", { name: "Cancel" }));
      await waitFor(() => {
        expect(screen.queryByRole("alertdialog")).toBeNull();
      });
      expect(server.changes()).toHaveLength(1);

      const question = await start();
      answers[`POST ${MOVE}`] = { status: 200, body: making };
      await user.click(within(question).getByRole("button", { name: "Start anyway" }));
      expect(await screen.findByRole("button", { name: "To quality check" })).toBeTruthy();
      expect(server.changes().at(-1)?.body).toEqual({
        ...{ from: "placed", to: "in_production" },
        confirmUnpaid: true,
      });
    });

    it("says that someone moved it meanwhile, and shows where it stands now", async () => {
      let present = mona;
      const server = fakeBackend(({ method }) => {
        if (method === "GET") return { status: 200, body: present };
        present = making;
        return {
          status: 409,
          body: { code: "moved_meanwhile", message: "This order has moved since you opened it" },
        };
      });
      globalThis.fetch = server.fetch;
      render(
        <QueryClientProvider client={medusaQueries}>
          <Toaster />
          <CasamiaOrderWidget data={{ id: ID, display_id: 1042 } as HttpTypes.AdminOrder} />
        </QueryClientProvider>,
      );
      const user = userEvent.setup({ pointerEventsCheck: 0 });
      await user.click(await screen.findByRole("button", { name: "Start production" }));
      await user.click(
        within(await confirmWindow()).getByRole("button", { name: "Start production" }),
      );
      expect(await screen.findByText("This order has moved since you opened it")).toBeTruthy();
      expect(await screen.findByRole("button", { name: "To quality check" })).toBeTruthy();
    });

    it("can't start while the customer's request to cancel waits, and shows a late one", async () => {
      open({
        ...mona,
        cancelRequest: waiting,
        progress: { ...mona.progress, late: true, dueDay: "2026-12-20" },
      });
      expect(await screen.findByText("Late: due 20 Dec 2026")).toBeTruthy();
      expect(button("Start production")).toBeNull();
      expect(button("Decline")).toBeTruthy();
    });

    it("has nothing to press once it is over, and no due day when none is known", async () => {
      open({
        ...mona,
        status: "delivered",
        statusAt: DELIVERED,
        progress: {
          ...{ stage: "delivered", dueDay: null, late: false, next: null, back: [] },
          timeline: [
            ...mona.progress.timeline,
            { from: "ready", to: "delivered", at: DELIVERED, by: "Sara", told: true },
          ],
        },
      });
      await screen.findByText("Language: Arabic");
      expect(timeline()[0]).toBe("Delivered2 Feb 2027, 00:30 · by Sara · the customer was emailed");
      expect(screen.queryByText(/^Due|^Late/)).toBeNull();
      expect(button("Move back")).toBeNull();
    });
  });
});
