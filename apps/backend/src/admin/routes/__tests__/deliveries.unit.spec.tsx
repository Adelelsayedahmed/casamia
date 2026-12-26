/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Toaster } from "@medusajs/ui";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { Deliveries, Stop } from "../../../lib/deliveries";
import { browserShims, fakeBackend, InMedusa } from "../../widgets/__tests__/jsdom";
import DeliveriesPage, { config } from "../deliveries/page";

// Feature 005 T056, US2, FR-009, FR-010, SC-010: the orders ready with no day, those whose day passed,
// the coming days in order, and one day on paper for the driver.
const karim: Stop = {
  id: "order_1045",
  number: 1045,
  stage: "ready",
  name: "Karim Fathy",
  mobile: "+20 10 1234 5678",
  governorate: "Alexandria",
  address: {
    ...{ governorate: "eg-alx", city: "Smouha", street: "Fawzy Moaz Street", building: "12" },
    ...{ floor: "3", apartment: "8", landmark: "Opposite Smouha Club" },
  },
  pieces: [
    {
      ...{ photo: null, name: "Nile sofa", quantity: 1 },
      options: [{ name: "Fabric", value: "Linen" }],
      customSize: { lengthCm: 242, widthCm: 100, heightCm: 85 },
    },
    {
      ...{ photo: null, name: "Siwa cushion", quantity: 2 },
      ...{ options: [{ name: "Color", value: "Olive" }], customSize: null },
    },
  ],
  plan: {
    ...{ day: "2027-01-06", from: "10:00", to: "14:00", carrier: "casamia" },
    ...{ note: "Third floor, no lift", courierName: null, courierLink: null },
  },
  ...{ toCollect: 59_611, cancelAsked: false },
};
const byCourier: Stop = {
  ...karim,
  ...{ id: "order_1046", number: 1046, name: "Mona Hassan", stage: "in_production", toCollect: 0 },
  address: { ...karim.address, floor: null, apartment: null, landmark: null },
  pieces: karim.pieces.slice(1),
  plan: {
    ...{ day: "2027-01-06", from: null, to: null, carrier: "courier", note: null },
    ...{ courierName: "Bosta", courierLink: null },
  },
};
const noDay: Stop = { ...byCourier, id: "order_1047", number: 1047, stage: "ready", plan: null };
const missed: Stop = {
  ...karim,
  ...{ id: "order_1040", number: 1040 },
  plan: { ...(karim.plan as NonNullable<Stop["plan"]>), day: "2026-12-20", carrier: null },
};
const all: Deliveries = {
  noDay: [noDay],
  overdue: [missed],
  days: [
    { day: "2027-01-06", stops: [karim, byCourier] },
    {
      day: "2027-01-09",
      stops: [{ ...karim, ...{ id: "order_1050", number: 1050 }, cancelAsked: true }],
    },
  ],
};
const print = jest.fn();
const printed = (times: number) =>
  waitFor(() => {
    expect(print).toHaveBeenCalledTimes(times);
  });

/** The page, with what the backend answers at each reading; the last one from then on. */
function open(...answers: (Deliveries | null)[]) {
  const server = fakeBackend(({ path }) => {
    const answer = answers.length > 1 ? answers.shift() : answers[0];
    return path === "/admin/deliveries" && answer ? { status: 200, body: answer } : undefined;
  });
  globalThis.fetch = server.fetch;
  render(
    <InMedusa>
      <Toaster />
      <MemoryRouter>
        <DeliveriesPage />
      </MemoryRouter>
    </InMedusa>,
  );
  return userEvent.setup({ pointerEventsCheck: 0 });
}
const row = (order: number) =>
  screen.getByRole("link", { name: `Order ${String(order)}` }).closest("li") as HTMLElement;
/** The words of each part of an element, one for each paragraph, link or heading. */
const words = (element: HTMLElement) =>
  [...element.querySelectorAll("p, a, h3, h2, h1")].map((part) => part.textContent);

describe("the Deliveries page", () => {
  beforeEach(() => {
    browserShims({ create: () => "blob:x", revoke: () => undefined });
    print.mockReset();
    window.print = print;
  });

  it("is in the menu for who may see it", () => {
    expect(config).toMatchObject({ label: "Deliveries", permissions: ["casamia_deliveries:read"] });
  });

  it("shows what is ready with no day, what was missed, then the days, each with its cash", async () => {
    open(all);
    expect(screen.getByText("Loading the deliveries…")).toBeTruthy();
    await screen.findByText("Ready, no day yet");
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Ready, no day yet",
      "Day passed",
      "Wednesday 6 January 2027",
      "Saturday 9 January 2027",
    ]);
    expect(screen.getByText("2 deliveries · EGP 59,611 to collect")).toBeTruthy();
    expect(screen.getByText("1 delivery · EGP 59,611 to collect")).toBeTruthy();
    expect(row(1040).textContent).toContain("Was for Sunday 20 December 2026");
    expect(words(row(1045))).toEqual([
      ...["Order 1045", "Order 1045", "10:00 to 14:00", "Casamia's team", "Karim Fathy"],
      ...["+20 10 1234 5678", "Fawzy Moaz Street, building 12, floor 3, apartment 8"],
      ...["Smouha, Alexandria", "Landmark: Opposite Smouha Club"],
      "1 × Nile sofa, Linen, custom size 242 × 100 × 85 cm",
      ...["2 × Siwa cushion, Olive", "Note: Third floor, no lift", "EGP 59,611 to collect"],
    ]);
    // Not ready yet, it says where it stands.
    expect(row(1046).textContent).toContain("BostaIn production");
    expect(row(1046).textContent).toContain("Nothing to collect");
    expect(row(1045).textContent).not.toContain("Ready");
    expect(row(1050).textContent).toContain("The customer asked to cancel: answer that first");
    expect(row(1045).textContent).not.toContain("asked to cancel");
    expect(
      screen.getByRole<HTMLAnchorElement>("link", { name: "Order 1045" }).getAttribute("href"),
    ).toBe("/orders/order_1045");
    expect(within(row(1045)).getByRole("link", { name: /\+20/ }).getAttribute("href")).toBe(
      "tel:+201012345678",
    );
  });

  it("prints one day in one press, with all that the driver needs and nothing else", async () => {
    const user = open(all);
    await user.click(await screen.findByRole("button", { name: "Print Wednesday 6 January 2027" }));
    await printed(1);
    const sheet = document.getElementById("day-sheet") as HTMLElement;
    // Beside the back office, so that printing can leave the rest out.
    expect(sheet.parentElement).toBe(document.body);
    expect(sheet.querySelector("style")?.textContent).toContain("body > :not(#day-sheet)");
    expect(words(sheet)).toEqual([
      "Casamia deliveries · Wednesday 6 January 2027",
      "2 in all · EGP 59,611 to collect",
      ...["10:00 to 14:00 · Order 1045", "Collect EGP 59,611", "Karim Fathy · +20 10 1234 5678"],
      ...["Fawzy Moaz Street, building 12, floor 3, apartment 8", "Smouha, Alexandria"],
      ...["Landmark: Opposite Smouha Club", "1 × Nile sofa, Linen, custom size 242 × 100 × 85 cm"],
      ...["2 × Siwa cushion, Olive", "Note: Third floor, no lift"],
      ...["Order 1046", "Nothing to collect", "Not ready yet: in production"],
      "Mona Hassan · +20 10 1234 5678",
      ...["Fawzy Moaz Street, building 12", "Smouha, Alexandria", "2 × Siwa cushion, Olive"],
      "With: Bosta",
    ]);
    // Pressed again, or another day: printed again.
    await user.click(screen.getByRole("button", { name: "Print Saturday 9 January 2027" }));
    await printed(2);
    expect(document.querySelectorAll("#day-sheet")).toHaveLength(1);
    const saturday = document.getElementById("day-sheet")?.textContent;
    expect(saturday).toContain("Order 1050");
    expect(saturday).toContain("The customer asked to cancel: answer that first");
    await user.click(screen.getByRole("button", { name: "Print Saturday 9 January 2027" }));
    await printed(3);
  });

  it("prints the day as it is now: what was paid since is not collected again", async () => {
    const paid: Deliveries = {
      ...all,
      days: [{ day: "2027-01-06", stops: [{ ...karim, toCollect: 700 }] }],
    };
    let onPaper: string | undefined;
    print.mockImplementation(() => {
      onPaper = document.getElementById("day-sheet")?.textContent;
    });
    const user = open(all, paid);
    await user.click(await screen.findByRole("button", { name: "Print Wednesday 6 January 2027" }));
    await printed(1);
    expect(onPaper).toContain("Collect EGP 700");
    expect(onPaper).toContain("1 in all");
  });

  it("prints nothing when the day is empty by now, or can't be read again", async () => {
    const user = open(all, { ...all, days: [] });
    await user.click(await screen.findByRole("button", { name: "Print Wednesday 6 January 2027" }));
    expect(
      await screen.findByText("Nothing is left to deliver on Wednesday 6 January 2027"),
    ).toBeTruthy();
    cleanup();
    const again = open(all, null);
    await again.click(
      await screen.findByRole("button", { name: "Print Wednesday 6 January 2027" }),
    );
    expect(
      await screen.findByText(/^The day could not be read again/, {}, { timeout: 15_000 }),
    ).toBeTruthy();
    expect(print).not.toHaveBeenCalled();
  }, 30_000);

  it("says so when there is nothing to deliver", async () => {
    open({ noDay: [], overdue: [], days: [] });
    expect(await screen.findByText(/^Nothing to deliver yet\./)).toBeTruthy();
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
  });

  it("says so when it can't be loaded", async () => {
    open(null);
    await waitFor(
      () => {
        expect(screen.getByText(/^The deliveries could not be loaded\./)).toBeTruthy();
      },
      // Asked again a few times first.
      { timeout: 15_000 },
    );
  }, 20_000);
});
