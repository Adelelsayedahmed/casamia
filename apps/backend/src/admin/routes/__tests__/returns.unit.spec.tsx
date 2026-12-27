/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it } from "@jest/globals";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { egyptDay } from "../../../lib/egypt-days";
import { daysAfter } from "../../../lib/return-rules";
import type { ListedReturn } from "../../../lib/returns-list";
import { browserShims, fakeBackend, InMedusa } from "../../widgets/__tests__/jsdom";
import ReturnsPage, { config } from "../returns/page";

// Feature 005 T103, US6, FR-037, FR-040, contracts/admin-api.md "Returns": the Returns page. The open
// ones by what the team does next, with the day a refund is due; and those closed or declined.
const TODAY = egyptDay(new Date());
const sent: ListedReturn = {
  ...{ id: "casret_1", status: "sent", offered: 2_100, refundDue: null },
  order: { id: "order_1042", number: 1042, name: "Mona Hassan" },
  pieces: [
    {
      ...{ name: "Siwa cushion", photo: null, customSize: null, quantity: 2 },
      ...{ options: [{ name: "Color", value: "Olive" }], reason: "changed_mind" },
    },
    {
      ...{ name: "Nile sofa", photo: null, options: [], quantity: 1, reason: "faulty" },
      customSize: { lengthCm: 242, widthCm: 100, heightCm: 85 },
    },
  ],
  askedAt: "2027-02-03T10:00:00.000Z",
};
const named = (number: number, change: Partial<ListedReturn>): ListedReturn => ({
  ...{ ...sent, id: `casret_${String(number)}` },
  order: { id: `order_${String(number)}`, number, name: "Karim Fathy" },
  pieces: sent.pieces.slice(0, 1),
  ...change,
});
const late = named(1040, { status: "received", refundDue: daysAfter(TODAY, -1) });
const due = named(1041, { status: "received", refundDue: TODAY });
const nothingDue = named(1043, { status: "received", offered: 0 });
const toSend = named(1045, { status: "refunded", refundDue: TODAY });
const coming = named(1044, { status: "accepted" });

type Answer = { status: number; body: unknown };
const open = (answers: Record<string, Answer | undefined>) => {
  const server = fakeBackend(({ path, search }) =>
    path === "/admin/return-requests" ? answers[search] : undefined,
  );
  globalThis.fetch = server.fetch;
  render(
    <InMedusa>
      <MemoryRouter>
        <ReturnsPage />
      </MemoryRouter>
    </InMedusa>,
  );
  return { server, user: userEvent.setup({ pointerEventsCheck: 0 }) };
};
const listed = (...returns: ListedReturn[]): Answer => ({
  status: 200,
  body: { returns, count: returns.length },
});
const OPEN = "?limit=50&offset=0";
const orders = (list: string) =>
  within(screen.getByRole("list", { name: list }))
    .getAllByRole("link")
    .map((link) => link.textContent);

describe("the Returns page", () => {
  beforeEach(() => {
    browserShims({ create: () => "blob:photo", revoke: () => undefined });
  });

  it("is in the menu for the Owner and Sales", () => {
    expect(config).toMatchObject({ label: "Returns", permissions: ["casamia_returns:read"] });
  });

  it("has the open ones by what is to be done, each with its pieces, why and what they were told", async () => {
    open({ [OPEN]: listed(sent, late, due, nothingDue, toSend, coming) });
    expect(screen.getByText("Loading the returns…")).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "Waiting for your answer" })).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 2 }).map((one) => one.textContent)).toEqual([
      "Waiting for your answer",
      "Pieces are back",
      "Refund not sent yet",
      "On their way back",
    ]);
    expect(orders("Waiting for your answer")).toEqual(["Order 1042"]);
    expect(orders("Pieces are back")).toEqual(["Order 1040", "Order 1041", "Order 1043"]);
    expect(orders("Refund not sent yet")).toEqual(["Order 1045"]);
    expect(orders("On their way back")).toEqual(["Order 1044"]);
    const first = screen.getByRole("list", { name: "Waiting for your answer" });
    expect(first.textContent).toBe(
      "Order 1042Mona HassanAsked on 3 Feb 2027" +
        "2 × Siwa cushion, OliveChanged their mind" +
        "1 × Nile sofa, custom size 242 × 100 × 85 cmFaulty or damaged" +
        "They were told EGP 2,100",
    );
    expect(within(first).getByRole("link").getAttribute("href")).toBe("/orders/order_1042");
    const [overdue, today, none] = within(
      screen.getByRole("list", { name: "Pieces are back" }),
    ).getAllByText(/^They were told/);
    expect(overdue?.nextElementSibling?.textContent).toContain("Late: the refund was due by");
    expect(today?.nextElementSibling?.textContent).toContain("Refund due by");
    expect(none?.nextElementSibling).toBeNull();
  });

  it("leaves out the parts with none, and says when there are none at all", async () => {
    open({ [OPEN]: listed() });
    expect(await screen.findByText(/^No open returns\./)).toBeTruthy();
    expect(screen.queryAllByRole("heading", { level: 2 })).toEqual([]);
  });

  it("has those closed, and those declined, a tab away", async () => {
    const { user } = open({
      [OPEN]: listed(sent),
      [`${OPEN}&status=refunded`]: listed(named(1030, { status: "refunded" })),
      [`${OPEN}&status=declined`]: listed(),
    });
    await screen.findByRole("heading", { name: "Waiting for your answer" });
    await user.click(screen.getByRole("tab", { name: "Closed" }));
    await waitFor(() => {
      expect(orders("Closed")).toEqual(["Order 1030"]);
    });
    await user.click(screen.getByRole("tab", { name: "Declined" }));
    expect(await screen.findByText("None yet.")).toBeTruthy();
  });

  it("shows more of them, 50 at a time", async () => {
    const closed = Array.from({ length: 50 }, (_, at) => named(1_100 + at, { status: "declined" }));
    const last = named(1_200, { status: "declined" });
    const { user } = open({
      [OPEN]: listed(),
      [`${OPEN}&status=declined`]: { status: 200, body: { returns: closed, count: 51 } },
      "?limit=50&offset=50&status=declined": { status: 200, body: { returns: [last], count: 51 } },
    });
    await user.click(screen.getByRole("tab", { name: "Declined" }));
    await user.click(await screen.findByRole("button", { name: "Show more" }));
    await waitFor(() => {
      expect(orders("Declined")).toHaveLength(51);
    });
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });

  it("says so when they can't be loaded", async () => {
    open({});
    await waitFor(
      () => {
        expect(screen.getByText(/^The returns could not be loaded\./)).toBeTruthy();
      },
      // Asked again a few times first.
      { timeout: 15_000 },
    );
  }, 20_000);
});
