import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { contentSource } from "@/content/source";
import { besideContent } from "@/test/categories";
import { renderIn, testRouter } from "@/test/intl";
import { testFees, testOrder } from "@/test/order";
import { isNotFound, useTestShop } from "@/test/shop-page";
import type { Locale } from "@/i18n/locales";
import OrderPage, { generateMetadata } from "./page";

// T048, contracts/routes.md /orders/{id}/{key}: the order for its link, in the address bar's
// language; `?placed=1` adds the thank-you; a wrong link shows the same not-found page.
// T076: the shop's WhatsApp number for the notes, and "Ask to cancel" sent for the order's link.
const answers = { order: { status: 200, body: testOrder() as unknown }, fees: 200 };
const fetchMock = vi.fn<typeof fetch>((input) => {
  const url = input as string;
  if (url.includes("/store/delivery-fees")) {
    return Promise.resolve(Response.json({ fees: testFees() }, { status: answers.fees }));
  }
  return Promise.resolve(Response.json(answers.order.body, { status: answers.order.status }));
});
useTestShop();
beforeEach(() => {
  answers.order = { status: 200, body: testOrder() };
  answers.fees = 200;
  vi.stubGlobal("fetch", besideContent(fetchMock));
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  fetchMock.mockClear();
});

const props = (locale: Locale, search: Record<string, string> = {}) => ({
  params: Promise.resolve({ locale, id: "order_01", key: "key_01" }),
  searchParams: Promise.resolve(search),
});
const draw = async (locale: Locale, search: Record<string, string> = {}) =>
  renderIn(locale, await OrderPage(props(locale, search)));

describe("an order's page", () => {
  it("is private: never indexed", async () => {
    expect(await generateMetadata(props("en"))).toMatchObject({
      title: "Your order",
      robots: { index: false },
    });
  });

  it("adds the thank-you and what happens next just after placing", async () => {
    await draw("en", { placed: "1" });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Thank you, Mona.");
    expect(screen.getByText("Smouha, Alexandria")).toBeTruthy();
    const [url, init] = fetchMock.mock.calls.find(([u]) =>
      (u as string).includes("order-pages"),
    ) as [string, RequestInit];
    expect(url).toBe("http://localhost:9000/store/order-pages/order_01/key_01");
    expect(new Headers(init.headers).get("x-medusa-locale")).toBe("en-US");
  });

  it("shows the order alone when opened again, in the address bar's language", async () => {
    await draw("ar");
    expect(screen.queryByText(/شكرًا/)).toBeNull();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("طلب 1042");
    expect(screen.getByText("Smouha، الإسكندرية")).toBeTruthy();
    const call = fetchMock.mock.calls.find(([u]) => (u as string).includes("order-pages"));
    expect(new Headers(call?.[1]?.headers).get("x-medusa-locale")).toBe("ar-EG");
  });

  it("shows the not-found page for a wrong link", async () => {
    answers.order = { status: 404, body: { code: "not_found", message: "m" } };
    expect(isNotFound(await OrderPage(props("en")).catch((e: unknown) => e))).toBe(true);
  });

  it("says the order can't be shown when the shop can't answer", async () => {
    answers.order = { status: 503, body: {} };
    await draw("en");
    expect(
      screen.getByText("Your order can't be shown right now. Please try again in a moment."),
    ).toBeTruthy();
  });

  it("shows the governorate's code when its name can't be read", async () => {
    answers.fees = 500;
    await draw("en");
    expect(screen.getByText("Smouha, eg-alx")).toBeTruthy();
  });

  it("gives the notes the shop's WhatsApp number", async () => {
    answers.order.body = testOrder({ status: "delivered", statusAt: "2027-02-01T22:30:00.000Z" });
    await draw("en");
    const { whatsapp } = (await contentSource.getSiteContent()).contact;
    expect(screen.getByRole("link", { name: "message us on WhatsApp" }).getAttribute("href")).toBe(
      `https://wa.me/${whatsapp}`,
    );
  });

  it("sends a request to cancel for the order's own link", async () => {
    const refresh = vi.fn();
    renderIn("en", await OrderPage(props("en")), "/en", { ...testRouter(), refresh });
    await userEvent.click(screen.getByRole("button", { name: "Ask to cancel this order" }));
    await userEvent.click(screen.getByRole("button", { name: "Send request" }));
    expect(fetchMock.mock.calls.at(-1)?.[0]).toBe(
      "/api/orders/order_01/key_01/cancel-request?locale=en",
    );
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("sends a review for the order's own link, and opens the one the email asked for", async () => {
    const delivered = testOrder({
      status: "delivered",
      statusAt: "2027-02-01T22:30:00.000Z",
      lines: testOrder().lines.map((line) => ({ ...line, review: "can_write" as const })),
    });
    answers.order = { status: 200, body: delivered };
    const refresh = vi.fn();
    renderIn("en", await OrderPage(props("en", { review: "prod_sofa" })), "/en", {
      ...testRouter(),
      refresh,
    });
    expect(await screen.findByRole("dialog", { name: "Review the Nile sofa" })).toBeTruthy();
    await userEvent.type(
      screen.getByRole("textbox", { name: "Your review" }),
      "Beautifully made, soft linen.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Send review" }));
    expect(fetchMock.mock.calls.at(-1)?.[0]).toBe("/api/orders/order_01/key_01/reviews?locale=en");
    expect(refresh).toHaveBeenCalledOnce();
  });
});
