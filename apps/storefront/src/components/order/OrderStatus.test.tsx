import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Locale } from "@/i18n/locales";
import type { OrderView } from "@/lib/checkout/schema";
import { renderIn } from "@/test/intl";
import { deliveredOrder, testOrder } from "@/test/order";
import { OrderStatus } from "./OrderStatus";

// T076, FR-024; docs/homepage-design.md "Following an order", question 1 B (Adel, 22 Dec 2026):
// its steps, with their days in Egypt (OrderSteps.test.tsx), and a note under them when there is
// something to say.
const WHATSAPP = "201120324907";
const RETURN = "/orders/order_01/k3y/return";
const show = (order: OrderView, locale: Locale = "en", whatsApp = WHATSAPP) =>
  renderIn(locale, <OrderStatus order={order} whatsApp={whatsApp} returnPath={RETURN} />);
const steps = (name = "Order status") =>
  within(screen.getByRole("list", { name }))
    .getAllByRole("listitem")
    .map((step) => step.textContent);
const current = () => document.querySelector('[aria-current="step"]')?.textContent;
const note = () => document.querySelector("[aria-live='polite']")?.textContent;

const asked = { status: "waiting", at: "2026-12-23T08:00:00.000Z" } as const;
const declined = { status: "declined", at: "2026-12-24T10:00:00.000Z" } as const;
const ended = (status: "delivered" | "cancelled", statusAt: string) =>
  ({
    ...{ status, statusAt },
    steps: [
      { key: "placed", state: "done", on: testOrder().placedAt },
      { key: status, state: "now", on: statusAt },
    ],
  }) satisfies Partial<OrderView>;
const delivered = ended("delivered", "2027-02-01T22:30:00.000Z");
const cancelled = ended("cancelled", "2026-12-24T10:00:00.000Z");

describe("OrderStatus", () => {
  it("shows a placed order on its first step, Delivered still to come, and no note", () => {
    show(testOrder());
    expect(steps()).toEqual([
      "Placed 22 Dec",
      "In production, not yet",
      "Ready, not yet",
      "Delivered, not yet",
    ]);
    expect(current()).toBe("Placed 22 Dec");
    expect(note()).toBe("");
  });

  it("says when the customer asked to cancel, while the team hasn't answered", () => {
    show(testOrder({ cancelRequest: asked }));
    expect(current()).toBe("Placed 22 Dec");
    expect(note()).toBe(
      "You asked to cancel this order on 23 December. Our team will reply by email.",
    );
  });

  it("says a declined request leaves the order going on, with WhatsApp for questions", () => {
    show(testOrder({ cancelRequest: declined }));
    expect(note()).toBe(
      "Your request to cancel was declined on 24 December, so your order goes on. For any question, message us on WhatsApp.",
    );
    expect(screen.getByRole("link", { name: "message us on WhatsApp" }).getAttribute("href")).toBe(
      `https://wa.me/${WHATSAPP}`,
    );
  });

  it("marks a delivered order on its day in Egypt, and points to WhatsApp once returns are over", () => {
    show(testOrder({ ...delivered, cancelRequest: declined }));
    expect(steps()).toEqual(["Placed 22 Dec", "Delivered 2 Feb"]);
    expect(current()).toBe("Delivered 2 Feb");
    expect(note()).toBe("For a return, or anything about your pieces, message us on WhatsApp.");
    expect(screen.getByRole("link", { name: "message us on WhatsApp" }).getAttribute("href")).toBe(
      `https://wa.me/${WHATSAPP}`,
    );
  });

  // T104 (feature 005, FR-034): until when, and the way to ask.
  it("says until when a delivered order's pieces can be returned, with the way to ask", () => {
    show(deliveredOrder());
    expect(note()).toBe(
      "You can return pieces you haven't used until 20 January, and a piece with something wrong until 5 February. Ask to returnRead our returns policy. For anything else about your pieces, message us on WhatsApp.",
    );
    expect(screen.getByRole("link", { name: "Ask to return" }).getAttribute("href")).toBe(
      `/en${RETURN}`,
    );
    expect(screen.getByRole("link", { name: "message us on WhatsApp" })).toBeTruthy();
    // Feature 006, FR-009: the rules themselves are a link away.
    expect(screen.getByRole("link", { name: "returns policy" }).getAttribute("href")).toBe(
      "/en/help/returns",
    );
  });

  it("says only the day for something wrong, when no piece can go back unused", () => {
    const { returns } = deliveredOrder();
    const offer = returns.offer as NonNullable<typeof returns.offer>;
    const wrongOnly = { ...offer, lines: offer.lines.slice(1) };
    const view = show(deliveredOrder({ returns: { offer: wrongOnly, requests: [] } }));
    expect(note()).toContain(
      "If something is wrong with a piece, you can return it until 5 February. Ask to return",
    );
    view.unmount();
    show(deliveredOrder({ returns: { offer: wrongOnly, requests: [] } }), "ar");
    expect(note()).toBe(
      "إذا وجدت مشكلة في قطعة، يمكنك إرجاعها حتى 5 فبراير. طلب إرجاعاقرأ سياسة الإرجاع. لأي شيء آخر يخص قطعك، راسلنا على واتساب.",
    );
  });

  it("ends a cancelled order on Cancelled, whoever cancelled it, with nothing to pay", () => {
    for (const cancelRequest of [null, { status: "accepted", at: cancelled.statusAt } as const]) {
      const { unmount } = show(testOrder({ ...cancelled, cancelRequest }));
      expect(steps()).toEqual(["Placed 22 Dec", "Cancelled 24 Dec"]);
      expect(current()).toBe("Cancelled 24 Dec");
      expect(note()).toBe("This order is cancelled. There is nothing to pay.");
      unmount();
    }
  });

  it("keeps the words without a link when the shop has no WhatsApp number", () => {
    show(testOrder(delivered), "en", "");
    expect(note()).toBe("For a return, or anything about your pieces, message us on WhatsApp.");
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("is in Arabic on an Arabic page", () => {
    show(testOrder({ cancelRequest: asked }), "ar");
    expect(steps("حالة الطلب")).toEqual([
      "تم تسجيله 22 ديسمبر",
      "قيد التصنيع، لم يتم بعد",
      "جاهز، لم يتم بعد",
      "تم التوصيل، لم يتم بعد",
    ]);
    expect(note()).toBe("طلبت إلغاء هذا الطلب في 23 ديسمبر. سيرد عليك فريقنا بالبريد الإلكتروني.");
  });

  it("writes a declined, delivered or cancelled order in Arabic", () => {
    let view = show(testOrder({ cancelRequest: declined }), "ar");
    expect(note()).toBe("رُفض طلب الإلغاء في 24 ديسمبر، وطلبك مستمر. لأي سؤال، راسلنا على واتساب.");
    view.unmount();
    view = show(testOrder(delivered), "ar");
    expect(steps("حالة الطلب")).toEqual(["تم تسجيله 22 ديسمبر", "تم التوصيل 2 فبراير"]);
    expect(note()).toBe("للإرجاع أو لأي شيء يخص قطعك، راسلنا على واتساب.");
    view.unmount();
    show(testOrder(cancelled), "ar");
    expect(steps("حالة الطلب")).toEqual(["تم تسجيله 22 ديسمبر", "تم الإلغاء 24 ديسمبر"]);
    expect(note()).toBe("تم إلغاء هذا الطلب، ولا يوجد ما تدفعه.");
  });
});
