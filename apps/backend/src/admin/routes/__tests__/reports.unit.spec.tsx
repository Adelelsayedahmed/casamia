/**
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import type { Report } from "../../../lib/reports";
import { browserShims, fakeBackend, InMedusa } from "../../widgets/__tests__/jsdom";
import ReportsPage, { config } from "../reports/page";

// Feature 005 T118, US7, FR-042 to FR-044, contracts/admin-api.md "Reports": the figures of this
// month, last month or any days, as the backend worked them out, and the same days as a file.
const report: Report = {
  placed: { count: 12, total: 412_300 },
  cancelled: { count: 1, total: 3_450 },
  collected: [
    { way: "online", amount: 200_000 },
    { way: "cash_showroom", amount: 0 },
    { way: "card_machine", amount: 38_000 },
    { way: "cash_on_delivery", amount: 61_500 },
    { way: "bank_transfer", amount: 500 },
  ],
  refunded: 7_000,
  net: 293_000,
  bestSellers: [
    {
      productId: "prod_nile",
      name: "Nile sofa",
      photo: "https://files.example/nile.jpg",
      pieces: 1_204,
      amount: 230_500,
    },
    { productId: null, name: "Repair of a leg", photo: null, pieces: 1, amount: 400 },
  ],
  stillToPay: {
    orders: [
      { id: "order_7", number: 1007, name: "منى علي", amount: 1_500 },
      { id: "order_9", number: 1009, name: "Omar Said", amount: 12_000 },
    ],
    total: 13_500,
  },
  notCounted: [],
};
const empty: Report = {
  placed: { count: 0, total: 0 },
  cancelled: { count: 0, total: 0 },
  collected: report.collected.map(({ way }) => ({ way, amount: 0 })),
  refunded: 0,
  net: 0,
  bestSellers: [],
  stillToPay: { orders: [], total: 0 },
  notCounted: [],
};

/** So many orders with EGP 100 still to pay. */
const owing = (count: number): Report["stillToPay"]["orders"] =>
  Array.from({ length: count }, (_, i) => {
    return { id: `order_${String(i)}`, number: i + 1, name: "Omar Said", amount: 100 };
  });

/** Only the day is made up; everything waits as it does in the browser. */
const todayIs = (now: string) =>
  jest.useFakeTimers({
    now: new Date(now),
    doNotFake: [
      ...(["setTimeout", "clearTimeout", "setInterval", "clearInterval"] as const),
      ...(["setImmediate", "clearImmediate", "queueMicrotask", "nextTick"] as const),
      ...(["requestAnimationFrame", "cancelAnimationFrame", "performance", "hrtime"] as const),
      ...(["requestIdleCallback", "cancelIdleCallback"] as const),
    ],
  });

const Order = () => {
  const go = useNavigate();
  return <button onClick={() => void go(-1)}>Back from the order</button>;
};
const Address = () => <output>{useLocation().search}</output>;

function open(at = "/reports", answer: () => Report | undefined = () => report) {
  const server = fakeBackend(({ path }) => {
    const body = path === "/admin/reports" ? answer() : undefined;
    return body && { status: 200, body };
  });
  globalThis.fetch = server.fetch;
  render(
    <InMedusa>
      <MemoryRouter initialEntries={[at]}>
        <Routes>
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/orders/:id" element={<Order />} />
        </Routes>
        <Address />
      </MemoryRouter>
    </InMedusa>,
  );
  return {
    user: userEvent.setup({ pointerEventsCheck: 0 }),
    /** The days asked for, in order. */
    asked: () => server.calls.map(({ search }) => search),
  };
}
const button = (name: string) => screen.getByRole("button", { name });
const pressed = (name: string) => button(name).getAttribute("aria-pressed");
const days = () => screen.getByRole("heading", { level: 2, name: /20\d\d/ }).textContent;
const input = (name: string) => screen.getByLabelText<HTMLInputElement>(name);
const type = (name: string, value: string) => fireEvent.change(input(name), { target: { value } });
const file = () => screen.getByRole("link", { name: "Download CSV" }).getAttribute("href");
const address = () => screen.getByRole("status").textContent;
/** A table's lines, each as the texts of its cells. */
const lines = (name: string) =>
  within(screen.getByRole("table", { name }))
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell", { hidden: true }))
    .map((cells) => cells.map((cell) => cell.textContent));

describe("the Reports page", () => {
  beforeEach(() => {
    browserShims({ create: () => "blob:x", revoke: () => undefined });
    todayIs("2027-01-15T10:00:00Z");
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it("is in the menu as Reports, for who may read them", () => {
    expect(config).toMatchObject({ label: "Reports", permissions: ["casamia_reports:read"] });
  });

  it("opens on this month up to today, with the figures as the backend worked them out", async () => {
    const { asked } = open();
    expect(days()).toBe("1 Jan 2027 to 15 Jan 2027");
    expect(screen.getByText("Working out the figures…")).toBeTruthy();
    expect(await screen.findByText("Orders placed")).toBeTruthy();
    expect(screen.queryByText("Working out the figures…")).toBeNull();
    expect(asked()).toEqual(["?from=2027-01-01&to=2027-01-15"]);
    expect([pressed("This month"), pressed("Last month")]).toEqual(["true", "false"]);
    expect([input("From").value, input("To").value]).toEqual(["2027-01-01", "2027-01-15"]);

    const figures = screen
      .getAllByRole("term")
      .map((name) => [...(name.parentElement as HTMLElement).children].map((e) => e.textContent));
    expect(figures).toEqual([
      ["Orders placed", "EGP 412,300", "12 orders"],
      ["Orders cancelled", "EGP 3,450", "1 order"],
      ["Net collected", "EGP 293,000", "EGP 300,000 less EGP 7,000 refunded"],
      ["Still to pay now", "EGP 13,500", "2 cash-on-delivery orders"],
    ]);
    expect(lines("Money collected")).toEqual([
      ["Online", "EGP 200,000"],
      ["Cash at the showroom", "EGP 0"],
      ["Card machine at the showroom", "EGP 38,000"],
      ["Cash on delivery", "EGP 61,500"],
      ["Bank transfer", "EGP 500"],
      ["Collected in all", "EGP 300,000"],
      ["Refunded", "EGP 7,000"],
      ["Net collected", "EGP 293,000"],
    ]);
    expect(lines("Best sellers")).toEqual([
      ["Nile sofa", "1,204", "EGP 230,500"],
      ["Repair of a leg", "1", "EGP 400"],
    ]);
    const photos = screen.getByRole("table", { name: "Best sellers" }).querySelectorAll("img");
    expect([...photos].map(({ src, alt }) => [src, alt])).toEqual([
      ["https://files.example/nile.jpg", ""],
    ]);
    expect(lines("Still to pay")).toEqual([
      ["#1007", "منى علي", "EGP 1,500"],
      ["#1009", "Omar Said", "EGP 12,000"],
      ["In all", "2 orders", "EGP 13,500"],
    ]);
  });

  it("shows last month whole, also over a new year, and goes back to this month", async () => {
    const { user, asked } = open();
    await user.click(button("Last month"));
    expect(days()).toBe("1 Dec 2026 to 31 Dec 2026");
    expect([pressed("This month"), pressed("Last month")]).toEqual(["false", "true"]);
    expect(address()).toBe("?from=2026-12-01&to=2026-12-31");
    expect(file()).toBe("/admin/reports/export?from=2026-12-01&to=2026-12-31");
    await user.click(button("This month"));
    // Nothing kept in the address, so it is still this month tomorrow.
    expect(address()).toBe("");
    expect(days()).toBe("1 Jan 2027 to 15 Jan 2027");
    expect(asked().slice(0, 2)).toEqual([
      "?from=2027-01-01&to=2027-01-15",
      "?from=2026-12-01&to=2026-12-31",
    ]);
  });

  it("knows a February of a leap year, and the first of a month as one day", async () => {
    // Midnight has passed in Egypt, not yet in UTC.
    todayIs("2028-02-29T22:30:00Z");
    const { user } = open();
    expect(days()).toBe("1 Mar 2028");
    await user.click(button("Last month"));
    expect(days()).toBe("1 Feb 2028 to 29 Feb 2028");
  });

  it("shows the days typed once asked, and puts right the wrong way round", async () => {
    const { user, asked } = open();
    type("From", "2026-11-10");
    type("To", "2026-11-20");
    expect(days()).toBe("1 Jan 2027 to 15 Jan 2027");
    await user.click(button("Show"));
    expect(days()).toBe("10 Nov 2026 to 20 Nov 2026");
    expect([pressed("This month"), pressed("Last month")]).toEqual(["false", "false"]);
    expect(file()).toBe("/admin/reports/export?from=2026-11-10&to=2026-11-20");

    type("From", "2026-12-05");
    await user.click(button("Show"));
    expect(days()).toBe("20 Nov 2026 to 5 Dec 2026");
    expect([input("From").value, input("To").value]).toEqual(["2026-11-20", "2026-12-05"]);
    await waitFor(() => {
      expect(asked()).toEqual([
        "?from=2027-01-01&to=2027-01-15",
        "?from=2026-11-10&to=2026-11-20",
        "?from=2026-11-20&to=2026-12-05",
      ]);
    });
  });

  it("finds its days again coming back from an order", async () => {
    const { user } = open("/reports?from=2026-11-01&to=2026-11-30");
    expect(days()).toBe("1 Nov 2026 to 30 Nov 2026");
    await user.click(await screen.findByRole("link", { name: "#1007" }));
    await user.click(button("Back from the order"));
    expect(days()).toBe("1 Nov 2026 to 30 Nov 2026");
    expect(await screen.findByRole("link", { name: "#1007" })).toBeTruthy();
  });

  it.each([
    "?from=2026-11-31&to=2026-12-05",
    "?from=2026-11-30&to=2026-11-01",
    "?from=2026-11-01",
    "?from=1926-11-01&to=2026-11-30",
  ])("opens on this month when its address has no days in order: %s", (search) => {
    open(`/reports${search}`);
    expect(days()).toBe("1 Jan 2027 to 15 Jan 2027");
  });

  it("says so when nothing was sold and nothing is still to pay", async () => {
    open("/reports", () => empty);
    expect(await screen.findByText("No pieces were sold in these days.")).toBeTruthy();
    expect(screen.getByText("No cash-on-delivery order has anything left to pay.")).toBeTruthy();
    expect(screen.getAllByText("0 orders")).toHaveLength(2);
    expect(screen.getByText("0 cash-on-delivery orders")).toBeTruthy();
    expect(lines("Money collected").map(([, amount]) => amount)).toEqual(
      Array.from({ length: 8 }, () => "EGP 0"),
    );
  });

  it("shows the first 20 orders still to pay, and all of them when asked", async () => {
    const orders = owing(1_021);
    const { user } = open("/reports", () => ({
      ...report,
      stillToPay: { orders, total: 102_100 },
    }));
    const all = await screen.findByRole("button", { name: "Show all 1,021 orders" });
    expect(lines("Still to pay")).toHaveLength(21);
    expect(lines("Still to pay").at(-1)).toEqual(["In all", "1,021 orders", "EGP 102,100"]);
    await user.click(all);
    expect(lines("Still to pay")).toHaveLength(1_022);
    expect(screen.queryByRole("button", { name: /^Show all/ })).toBeNull();
    // The button is gone: the keyboard goes on from the first order it brought.
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "#21" }));
  }, 20_000);

  it("shows exactly 20 without a button", async () => {
    const orders = owing(20);
    open("/reports", () => ({ ...report, stillToPay: { orders, total: 2_000 } }));
    expect(await screen.findByText("20 cash-on-delivery orders")).toBeTruthy();
    expect(lines("Still to pay")).toHaveLength(21);
    expect(screen.queryByRole("button", { name: /^Show all/ })).toBeNull();
  });

  it("reads the figures again when the window is looked at", async () => {
    let now = report;
    const { asked } = open("/reports", () => now);
    expect(await screen.findByText("12 orders")).toBeTruthy();
    now = { ...report, placed: { count: 13, total: 415_000 } };
    act(() => {
      window.dispatchEvent(new Event("visibilitychange"));
    });
    expect(await screen.findByText("13 orders")).toBeTruthy();
    expect(asked()).toHaveLength(2);
  });

  it("names the orders that are in none of the figures, each with a link", async () => {
    open("/reports", () => ({
      ...report,
      notCounted: [
        { id: "order_3", number: 1003, name: "كريم سالم" },
        { id: "order_4", number: 1004, name: "Omar Said" },
      ],
    }));
    expect(await screen.findByRole("heading", { name: "2 orders not counted" })).toBeTruthy();
    const list = within(screen.getByRole("list", { name: "Not counted" }));
    expect(list.getAllByRole("listitem").map((one) => one.textContent)).toEqual([
      "#1003 كريم سالم",
      "#1004 Omar Said",
    ]);
    expect(list.getByRole("link", { name: "#1003" }).getAttribute("href")).toBe("/orders/order_3");
  });

  it("says nothing of orders not counted when every one is", async () => {
    open();
    expect(await screen.findByText("12 orders")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: /not counted/ })).toBeNull();
  });

  it("keeps the figures it has when they can't be read again, and says that they may be old", async () => {
    let now: Report | undefined = report;
    open("/reports", () => now);
    expect(await screen.findByText("12 orders")).toBeTruthy();
    now = undefined;
    act(() => {
      window.dispatchEvent(new Event("visibilitychange"));
    });
    expect(
      await screen.findByText(/^These figures could not be read again/, undefined, {
        timeout: 15_000,
      }),
    ).toBeTruthy();
    expect(screen.getByText("12 orders")).toBeTruthy();
  }, 20_000);

  it("says so when the figures can't be worked out", async () => {
    open("/reports", () => undefined);
    expect(
      await screen.findByText(
        "The report could not be worked out. Reload the page to try again.",
        undefined,
        // Asked again a few times first.
        { timeout: 15_000 },
      ),
    ).toBeTruthy();
    expect(screen.queryByText("Orders placed")).toBeNull();
  }, 20_000);
});
