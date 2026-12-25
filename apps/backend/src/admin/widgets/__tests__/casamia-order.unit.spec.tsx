/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it } from "@jest/globals";
import type { HttpTypes } from "@medusajs/framework/types";
import { Toaster } from "@medusajs/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CasamiaOrderWidget, { type CasamiaOrder, config } from "../casamia-order";
import { browserShims, dismissMessages, fakeBackend } from "./jsdom";

// T045, T067, T081, D17, D25 (option A, Adel, 22 Dec 2026): the "Casamia order" panel under
// Medusa's order summary. What to collect or paid, the delivery, "Mark delivered", and a waiting
// cancellation request with Decline and "Accept and cancel", each asking to confirm first.
const ID = "order_1042";
const PATH = `/admin/orders/${ID}/casamia`;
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
  paid: false,
  total: 153_158,
  toCollect: 153_158,
  onlinePayments: [],
  cancelRequest: null,
  coupon: null,
  waivedFee: null,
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

  it("shows the whole address, the mobile, the language, the custom sizes and what to collect", async () => {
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
    expect(text()).toContain("Cash on delivery: EGP 153,158 to collect");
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

    it("loads again after Capture payment, Cancel order or a fulfillment", async () => {
      let answer: CasamiaOrder = mona;
      const server = fakeBackend(({ path }) =>
        path === PATH ? { status: 200, body: answer } : undefined,
      );
      globalThis.fetch = server.fetch;
      const { rerender } = render(panel(placedOrder));
      expect(await screen.findByText("Cash on delivery: EGP 153,158 to collect")).toBeTruthy();

      answer = { ...mona, paid: true, toCollect: 0 };
      rerender(panel({ ...placedOrder, payment_status: "captured" }));
      expect(await screen.findByText("Cash on delivery: EGP 153,158, paid")).toBeTruthy();

      answer = { ...mona, status: "cancelled", statusAt: "2026-12-24T09:00:00.000Z", toCollect: 0 };
      rerender(panel({ ...placedOrder, payment_status: "captured", status: "canceled" }));
      expect(await screen.findByText("Cancelled: nothing to collect")).toBeTruthy();

      answer = { ...mona, status: "delivered", statusAt: DELIVERED };
      rerender(panel({ ...placedOrder, fulfillment_status: "delivered" }));
      expect(await screen.findByText("Delivered on 2 Feb 2027")).toBeTruthy();
      expect(server.calls.filter((call) => call.path === PATH)).toHaveLength(4);
    });

    it("keeps the newer details when an older answer comes late", async () => {
      let late: (value: Response) => void = () => undefined;
      const reply = (body: CasamiaOrder) =>
        ({ ok: true, status: 200, json: () => Promise.resolve(body) }) as Response;
      let first = true;
      globalThis.fetch = () => {
        if (!first) return Promise.resolve(reply({ ...mona, paid: true, toCollect: 0 }));
        first = false;
        return new Promise<Response>((resolve) => {
          late = resolve;
        });
      };
      const { rerender } = render(panel(placedOrder));
      rerender(panel({ ...placedOrder, payment_status: "captured" }));
      expect(await screen.findByText("Cash on delivery: EGP 153,158, paid")).toBeTruthy();

      late(reply(mona));
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(text()).toContain("Cash on delivery: EGP 153,158, paid");
      expect(text()).not.toContain("to collect");
    });
  });

  it("says paid once the cash is recorded", async () => {
    open({ ...mona, paid: true, toCollect: 0 });
    await screen.findByText("Language: Arabic");
    expect(text()).toContain("Cash on delivery: EGP 153,158, paid");
    expect(text()).not.toContain("to collect");
  });

  // Feature 004 (quickstart Phase 1 step 1): paid online, with each payment's way and Paymob's
  // reference, so the team can find it in Paymob's dashboard; never "Cash on delivery".
  it("says paid online, with each payment's way and Paymob's reference", async () => {
    open({
      ...mona,
      paid: true,
      toCollect: 0,
      onlinePayments: [
        { method: "card", cardLast4: "4242", amount: 153_158, reference: 31_415_926 },
        { method: "wallet", cardLast4: null, amount: 153_158, reference: 31_415_927 },
      ],
    });
    await screen.findByText("Language: Arabic");
    expect(text()).toContain(
      "Paid online: EGP 153,158, card ending 4242 (Paymob 31415926); EGP 153,158, mobile wallet (Paymob 31415927)",
    );
    expect(text()).not.toContain("Cash on delivery");
  });

  it.each([
    ["apple_pay", "Apple Pay"],
    ["valu", "valU"],
    ["souhoola", "souhoola"],
    ["seven", "seven"],
  ] as const)("names %s by its own name", async (method, name) => {
    open({
      ...mona,
      paid: true,
      toCollect: 0,
      onlinePayments: [{ method, cardLast4: null, amount: 153_158, reference: 1 }],
    });
    await screen.findByText("Language: Arabic");
    expect(text()).toContain(`Paid online: EGP 153,158, ${name} (Paymob 1)`);
  });

  describe("Mark delivered", () => {
    it("asks first, and Cancel changes nothing", async () => {
      const { server, user } = open(mona);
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
      const { server, user } = open(mona, {
        [`POST /admin/orders/${ID}/mark-delivered`]: {
          status: 200,
          body: { ...mona, status: "delivered", statusAt: DELIVERED, paid: true, toCollect: 0 },
        },
      });
      await user.click(await screen.findByRole("button", { name: "Mark delivered" }));
      await user.click(
        within(await confirmWindow()).getByRole("button", { name: "Mark delivered" }),
      );
      expect(await screen.findByText("Delivered on 2 Feb 2027")).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Mark delivered" })).toBeNull();
      expect(server.changes()).toEqual([
        expect.objectContaining({ method: "POST", path: `/admin/orders/${ID}/mark-delivered` }),
      ]);
      expect(medusaQueries.getQueryState(["orders", "detail", ID])?.isInvalidated).toBe(true);
    });

    it("shows the backend's message when it is refused, and keeps the button", async () => {
      const { server, user } = open(mona);
      server.failing.push(`POST /admin/orders/${ID}/mark-delivered`);
      await user.click(await screen.findByRole("button", { name: "Mark delivered" }));
      await user.click(
        within(await confirmWindow()).getByRole("button", { name: "Mark delivered" }),
      );
      expect(await screen.findByText(server.refusal.message)).toBeTruthy();
      expect(screen.getByRole("button", { name: "Mark delivered" })).toBeTruthy();
    });

    it("is gone once the order is delivered", async () => {
      open({ ...mona, status: "delivered", statusAt: DELIVERED, paid: true, toCollect: 0 });
      expect(await screen.findByText("Delivered on 2 Feb 2027")).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Mark delivered" })).toBeNull();
    });

    it("is gone once the order is cancelled, which has nothing to collect", async () => {
      open({ ...mona, status: "cancelled", statusAt: "2026-12-24T09:00:00.000Z", toCollect: 0 });
      expect(await screen.findByText("Not delivered: cancelled on 24 Dec 2026")).toBeTruthy();
      expect(text()).toContain("Cancelled: nothing to collect");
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
});
