/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it } from "@jest/globals";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { StagedOrder } from "../../../lib/orders-by-stage";
import { browserShims, fakeBackend, InMedusa } from "./jsdom";
import OrderStages, { config } from "../order-stages";

// Feature 005 T036, US1, FR-006: above Medusa's list of orders, how many wait at each stage and how
// many are late; pressing one lists them.
const order = (number: number, changes: Partial<StagedOrder> = {}): StagedOrder => ({
  id: `order_${String(number)}`,
  number,
  name: "Mona Hassan",
  stage: "in_production",
  dueDay: "2027-02-03",
  late: false,
  total: 69_500,
  ...changes,
});
const counts = { placed: 3, in_production: 21, quality_check: 0, ready: 4, late: 1 };

const open = (failing = false) => {
  const server = fakeBackend(({ search }) => {
    if (failing) return undefined;
    const asked = new URLSearchParams(search);
    const at = Number(asked.get("offset"));
    const found = asked.has("late")
      ? [order(1040, { late: true, dueDay: "2026-12-20", stage: "quality_check" })]
      : asked.get("stage") === "in_production"
        ? Array.from({ length: 21 }, (_, i) => order(1100 - i))
        : [];
    return {
      status: 200,
      body: {
        orders: found.slice(at, at + Number(asked.get("limit"))),
        count: found.length,
        open: counts,
      },
    };
  });
  globalThis.fetch = server.fetch;
  render(
    <InMedusa>
      <MemoryRouter>
        <OrderStages />
      </MemoryRouter>
    </InMedusa>,
  );
  return { server, user: userEvent.setup({ pointerEventsCheck: 0 }) };
};
const chip = (name: string) => screen.findByRole<HTMLButtonElement>("button", { name });
const numbers = () => screen.getAllByRole("link").map((link) => link.textContent);

describe("orders by stage", () => {
  beforeEach(() => {
    browserShims({ create: () => "blob:x", revoke: () => undefined });
  });

  it("are above Medusa's list of orders", () => {
    expect(config.zone).toBe("order.list.before");
  });

  it("are counted, with no list until one is pressed", async () => {
    open();
    expect(screen.getByText("Loading…")).toBeTruthy();
    await chip("Placed · 3");
    expect(screen.getAllByRole("button").map((one) => one.textContent)).toEqual([
      "Placed · 3",
      "In production · 21",
      "Quality check · 0",
      "Ready · 4",
      "Late · 1",
    ]);
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("list a stage a page at a time, each linked to its order, and close again", async () => {
    const { server, user } = open();
    await user.click(await chip("In production · 21"));
    const table = await screen.findByRole("table", { name: "In production" });
    expect((await chip("In production · 21")).getAttribute("aria-pressed")).toBe("true");
    await waitFor(() => {
      expect(numbers()).toHaveLength(20);
    });
    const [first] = within(table).getAllByRole("link") as [HTMLAnchorElement];
    expect(first.getAttribute("href")).toBe("/orders/order_1100");
    expect(within(table).getAllByRole("row")[1]?.textContent).toBe(
      "#1100Mona HassanIn productionDue 3 Feb 2027EGP 69,500",
    );
    expect(screen.getByText("Page 1 of 2")).toBeTruthy();
    await user.click(await chip("Next"));
    await waitFor(() => {
      expect(numbers()).toEqual(["#1080"]);
    });
    expect((await chip("Next")).disabled).toBe(true);
    await user.click(await chip("Previous"));
    await waitFor(() => {
      expect(numbers()).toHaveLength(20);
    });

    // Another one starts from its first page.
    await user.click(await chip("Next"));
    await user.click(await chip("Late · 1"));
    await waitFor(() => {
      expect(numbers()).toEqual(["#1040"]);
    });
    expect(screen.getByText("Late: due 20 Dec 2026")).toBeTruthy();
    expect(server.calls.at(-1)?.search).toBe("?late=true&limit=20&offset=0");
    await user.click(await chip("Late · 1"));
    await waitFor(() => {
      expect(screen.queryByRole("table")).toBeNull();
    });
  });

  it("say so when there are none, or when they can't be loaded", async () => {
    const { user } = open();
    await user.click(await chip("Quality check · 0"));
    expect(await screen.findByText("No orders here.")).toBeTruthy();
  });

  it("say so when they can't be loaded", async () => {
    open(true);
    expect(
      await screen.findByText(
        "The stages could not be loaded. Reload the page to try again.",
        undefined,
        { timeout: 15_000 },
      ),
    ).toBeTruthy();
  }, 20_000);
});
