import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import { renderIn, testRouter } from "@/test/intl";
import { testOrder } from "@/test/order";
import { AskToCancel } from "./AskToCancel";
import { ORDER_NOTE, OrderStatus } from "./OrderStatus";

// T076, FR-024; docs/homepage-design.md "Following an order", question 2 B (Adel, 22 Dec 2026):
// a quiet link opens a window over the page, the reason optional. Sent, the window closes and the
// page is shown again, with the waiting note. Escape and where focus goes on closing are the
// browser's own <dialog>; e2e/order-page.spec.ts checks them in a real one.
const PATH = "/api/orders/order_01/Zm9v_YmFy/cancel-request";
const fetchMock = vi.fn<typeof fetch>();
const refresh = vi.fn();
const reply = (status: number, body: unknown) => Promise.resolve(Response.json(body, { status }));
beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  refresh.mockReset();
});

const show = (locale: Locale = "en") =>
  renderIn(locale, <AskToCancel path={PATH} />, `/${locale}`, { ...testRouter(), refresh });
const window = () => screen.queryByRole("dialog", { name: "Ask to cancel" });
const open = async () => {
  await userEvent.click(screen.getByRole("button", { name: "Ask to cancel this order" }));
};
const sent = (n = 0) => JSON.parse(fetchMock.mock.calls[n]?.[1]?.body as string) as unknown;

describe("AskToCancel", () => {
  it("offers a quiet link that opens the window, the reason optional up to 1,000 characters", async () => {
    show();
    expect(window()).toBeNull();
    await open();
    expect(window()).toBeTruthy();
    expect(
      screen.getByText(
        "Our team will look at your request and reply by email. Nothing is cancelled until they do.",
      ),
    ).toBeTruthy();
    const reason = screen.getByRole("textbox", { name: "Reason, optional" });
    expect(reason.getAttribute("maxlength")).toBe("1000");
    expect(reason.hasAttribute("required")).toBe(false);
    expect(screen.getByRole("button", { name: "Send request" })).toBeTruthy();
  });

  it("closes with Keep my order, sending nothing", async () => {
    show();
    await open();
    await userEvent.click(screen.getByRole("button", { name: "Keep my order" }));
    expect(window()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the reason in the page's language, closes and shows the page again", async () => {
    fetchMock.mockImplementation(() => reply(201, {}));
    show();
    await open();
    await userEvent.type(screen.getByRole("textbox"), "We're moving sooner.");
    await userEvent.click(screen.getByRole("button", { name: "Send request" }));
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${PATH}?locale=en`);
    expect(sent()).toEqual({ reason: "We're moving sooner." });
    expect(window()).toBeNull();
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("shows the page again when the shop refuses, so it says why", async () => {
    fetchMock.mockImplementation(() => reply(409, { error: "already_waiting" }));
    show();
    await open();
    await userEvent.click(screen.getByRole("button", { name: "Send request" }));
    expect(sent()).toEqual({ reason: "" });
    expect(window()).toBeNull();
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("says to try again in the window when the shop can't be reached, and sends again", async () => {
    fetchMock.mockImplementation(() => Promise.reject(new TypeError("offline")));
    show();
    await open();
    await userEvent.click(screen.getByRole("button", { name: "Send request" }));
    expect(screen.getByRole("alert").textContent).toBe(
      "Your request couldn't be sent. Please try again in a moment.",
    );
    expect(window()).toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
    // Closed and opened again, the window starts afresh.
    await userEvent.click(screen.getByRole("button", { name: "Keep my order" }));
    await open();
    expect(screen.queryByRole("alert")).toBeNull();
    fetchMock.mockImplementation(() => reply(201, {}));
    await userEvent.click(screen.getByRole("button", { name: "Send request" }));
    expect(window()).toBeNull();
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("moves focus to the order's note once sent or refused, where the page then says why", async () => {
    for (const status of [201, 409]) {
      fetchMock.mockImplementation(() => reply(status, { error: "already_waiting" }));
      const { unmount } = renderIn(
        "en",
        <>
          <OrderStatus order={testOrder()} whatsApp="" returnPath="/return" />
          <AskToCancel path={PATH} />
        </>,
        "/en",
        { ...testRouter(), refresh },
      );
      await open();
      await userEvent.click(screen.getByRole("button", { name: "Send request" }));
      expect(document.activeElement).toBe(document.getElementById(ORDER_NOTE));
      unmount();
    }
  });

  it("can't send twice while the first is on its way", async () => {
    let answer: (response: Response) => void = () => undefined;
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
    );
    show();
    await open();
    const send = screen.getByRole("button", { name: "Send request" });
    await userEvent.click(send);
    expect(send.hasAttribute("disabled")).toBe(true);
    await userEvent.click(send);
    expect(fetchMock).toHaveBeenCalledOnce();
    await act(async () => {
      answer(Response.json({}, { status: 201 }));
      await Promise.resolve();
    });
    expect(window()).toBeNull();
  });

  it("is in Arabic on an Arabic page", async () => {
    show("ar");
    await userEvent.click(screen.getByRole("button", { name: "طلب إلغاء هذا الطلب" }));
    expect(screen.getByRole("dialog", { name: "طلب الإلغاء" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "السبب، اختياري" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "إرسال الطلب" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "الإبقاء على طلبي" })).toBeTruthy();
  });
});
