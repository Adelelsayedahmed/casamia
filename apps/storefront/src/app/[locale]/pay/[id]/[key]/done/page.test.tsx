import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ASK_EVERY_MS, WAIT_MS } from "@/components/checkout/Confirming";
import { renderIn, testRouter } from "@/test/intl";
import PayDonePage, { generateMetadata } from "./page";

// T071 (feature 004, contracts/routes.md, research R6): the page Paymob sends the customer back to
// after a payment the team asked for. It asks the shop every 2 s for up to 2 minutes, then opens the
// payment's own page in its place: thanked once paid, or told it didn't go through.
const fetchMock = vi.fn<typeof fetch>();
const answers = (status: number, body: unknown) => {
  fetchMock.mockImplementation(() => Promise.resolve(Response.json(body, { status })));
};
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

const params = (locale: string) => ({
  params: Promise.resolve({ locale, id: "preq_1", key: "k_1" }),
});
const after = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
async function draw(locale: "en" | "ar" = "en") {
  const replace = vi.fn();
  renderIn(locale, await PayDonePage(params(locale)), `/${locale}/pay/preq_1/k_1/done`, {
    ...testRouter(),
    replace,
  });
  await after(0);
  return replace;
}

describe("the page Paymob sends the customer back to", () => {
  it("is private: never indexed", async () => {
    expect(await generateMetadata(params("en"))).toMatchObject({
      title: "Confirming your payment",
      robots: { index: false },
    });
  });

  it.each([
    ["paid", 200, { state: "paid" }, "/ar/pay/preq_1/k_1"],
    ["declined", 200, { state: "failed" }, "/ar/pay/preq_1/k_1?payment=failed"],
    ["never started", 200, { state: "none" }, "/ar/pay/preq_1/k_1"],
    ["a wrong link", 404, { error: "not_found" }, "/ar/pay/preq_1/k_1"],
  ])("%s: opens the payment's page in its place", async (_, status, body, address) => {
    answers(status, body);
    const replace = await draw("ar");
    expect(replace.mock.calls).toEqual([[address]]);
    expect((fetchMock.mock.calls[0] as [string])[0]).toBe("/api/pay/preq_1/k_1/payment?locale=ar");
  });

  it("asks again while Paymob has not answered or the shop is busy, for 2 minutes", async () => {
    answers(200, { state: "pending" });
    fetchMock.mockImplementationOnce(() =>
      Promise.resolve(Response.json({ error: "too_many" }, { status: 429 })),
    );
    const replace = await draw();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Confirming your payment…");
    await after(ASK_EVERY_MS);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await after(WAIT_MS);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "We'll email you as soon as your payment is confirmed.",
    );
    expect(
      screen.getByText("If the payment doesn't go through, you can pay again with the same link."),
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to the payment" }).getAttribute("href")).toBe(
      "/en/pay/preq_1/k_1",
    );
    expect(replace).not.toHaveBeenCalled();
  });
});
