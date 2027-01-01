import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startMeasuring, tell } from "@/lib/measure";
import { renderIn, testRouter } from "@/test/intl";
import { forgetMeasuring, metaImages } from "@/test/measure";
import { ASK_EVERY_MS, WAIT_MS } from "./Confirming";
import { Paying } from "./Paying";

// T035 (feature 004, research R6; docs/homepage-design.md "Paying online", question 3 A): the page
// Paymob sends the shopper back to asks the shop every 2 s for up to 2 minutes. Placed, the order's
// page; failed, checkout says so; still pending, "We'll email you" with "View bag". Only the shop's
// answer counts: nothing Paymob put in the address is read (the handler's test checks it).
const fetchMock = vi.fn<typeof fetch>();
const reply = (status: number, body: unknown) => Promise.resolve(Response.json(body, { status }));
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

/** Draws the page and lets its first question be answered. */
async function draw(locale: "en" | "ar" = "en") {
  const push = vi.fn();
  renderIn(locale, <Paying />, `/${locale}/checkout/paying`, testRouter(push));
  await act(() => vi.advanceTimersByTimeAsync(0));
  return push;
}
const after = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe("Paying", () => {
  it.each([
    [
      "en",
      "Confirming your payment…",
      "This usually takes a few seconds. Please keep this page open.",
    ],
    ["ar", "جارٍ تأكيد الدفع…", "يستغرق ذلك عادةً بضع ثوانٍ. من فضلك اترك هذه الصفحة مفتوحة."],
  ] as const)("says the payment is being confirmed (%s)", async (locale, title, note) => {
    fetchMock.mockImplementation(() => reply(200, { state: "pending" }));
    await draw(locale);
    expect(screen.getByRole("heading", { level: 1, name: title })).toBeTruthy();
    expect(screen.getByText(note)).toBeTruthy();
  });

  // Feature 006 T036, FR-018: an online order is counted here, before its own page opens.
  it("counts the order for a visitor who allowed it, and then opens its page", async () => {
    const images = metaImages();
    vi.stubGlobal("Image", images.Image);
    document.cookie = "casamia_consent=1.01.2027-01-15; Path=/";
    window.history.replaceState(null, "", "/en/checkout/paying");
    document.title = "Confirming your payment";
    startMeasuring({ google: "", meta: "1234567890" });
    await tell({ kind: "page" });
    const pieces = [{ id: "nile-sofa", name: "Nile sofa", price: 68_000, quantity: 1 }];
    fetchMock.mockImplementation(() =>
      reply(200, {
        state: "placed",
        address: "/en/orders/o_1/k_1?placed=1",
        order: { number: "1043", pieces, total: 69_500 },
      }),
    );
    const push = await draw();
    expect(push).toHaveBeenCalledWith("/en/orders/o_1/k_1?placed=1");
    expect(images.names()).toEqual(["PageView", "Purchase"]);
    const sent = images.asked[1]?.searchParams;
    expect([sent?.get("eid"), sent?.get("cd[value]")]).toEqual(["1043", "69500"]);
    forgetMeasuring();
  });

  it("asks every 2 seconds, and opens the order's page once placed", async () => {
    fetchMock
      .mockImplementationOnce(() => reply(200, { state: "pending" }))
      .mockImplementationOnce(() => reply(429, { error: "too_many" }))
      .mockImplementationOnce(() => Promise.reject(new TypeError("offline")))
      .mockImplementation(() =>
        reply(200, { state: "placed", address: "/en/orders/o_1/k_1?placed=1" }),
      );
    const push = await draw();
    expect(fetchMock).toHaveBeenCalledOnce();
    expect((fetchMock.mock.calls[0] as [string])[0]).toBe("/api/checkout/payment?locale=en");
    await after(ASK_EVERY_MS - 1);
    expect(fetchMock).toHaveBeenCalledOnce();
    await after(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await after(2 * ASK_EVERY_MS);
    expect(push).toHaveBeenCalledWith("/en/orders/o_1/k_1?placed=1");
    await after(10 * ASK_EVERY_MS);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it.each([
    ["failed", { status: 200, body: { state: "failed" } }, "/ar/checkout?payment=failed"],
    ["let go of", { status: 200, body: { state: "none" } }, "/ar/checkout"],
    ["gone", { status: 404, body: { error: "no_bag" } }, "/ar/bag"],
  ])("goes back when the payment %s", async (_, answer, address) => {
    fetchMock.mockImplementation(() => reply(answer.status, answer.body));
    const push = await draw("ar");
    expect(push).toHaveBeenCalledWith(address);
    await after(10 * ASK_EVERY_MS);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("does nothing with an answer that comes after the page was left", async () => {
    let answer: (response: Response) => void = () => undefined;
    fetchMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    const push = vi.fn();
    const { unmount } = renderIn("en", <Paying />, "/en/checkout/paying", testRouter(push));
    unmount();
    await act(async () => {
      answer(Response.json({ state: "placed", address: "/en/orders/o_1/k_1?placed=1" }));
      await vi.advanceTimersByTimeAsync(10 * ASK_EVERY_MS);
    });
    expect(push).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("says the email will come once it has waited 2 minutes, and stops asking", async () => {
    fetchMock.mockImplementation(() => reply(200, { state: "pending" }));
    await draw();
    await after(WAIT_MS - ASK_EVERY_MS);
    expect(screen.getByText("Confirming your payment…")).toBeTruthy();
    await after(ASK_EVERY_MS);
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "We'll email you as soon as your payment is confirmed.",
      }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Your bag is kept. If the payment doesn't go through, you'll find it as you left it.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: "View bag" }).getAttribute("href")).toBe("/en/bag");
    const asked = fetchMock.mock.calls.length;
    expect(asked).toBe(WAIT_MS / ASK_EVERY_MS + 1);
    await after(10 * ASK_EVERY_MS);
    expect(fetchMock).toHaveBeenCalledTimes(asked);
  });
});
