/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it } from "@jest/globals";
import { Toaster } from "@medusajs/ui";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { Moves } from "../../../lib/order-stages";
import type { WorkshopOrder } from "../../../lib/workshop";
import {
  browserShims,
  dismissMessages,
  fakeBackend,
  InMedusa,
} from "../../widgets/__tests__/jsdom";
import WorkshopPage, { config } from "../workshop/page";
import WorkshopOrderPage from "../workshop/[id]/page";

// Feature 005 T036, US1, FR-002, FR-005, contracts/admin-api.md "Lists": the orders to make with
// their pieces and due days, and one of them, moved on or back by the Workshop.
type Opened = WorkshopOrder & Moves;
const nile: Opened = {
  id: "order_1042",
  number: 1042,
  stage: "placed",
  dueDay: "2027-02-03",
  late: false,
  pieces: [
    {
      photo: "https://files.example/nile.jpg",
      name: "Nile sofa",
      options: [
        { name: "Size", value: "220 cm" },
        { name: "Fabric", value: "Linen" },
      ],
      customSize: { lengthCm: 242, widthCm: 100, heightCm: 85 },
      quantity: 1,
      madeToOrder: true,
    },
    {
      photo: null,
      name: "Siwa cushion",
      options: [{ name: "Color", value: "Olive" }],
      customSize: null,
      quantity: 4,
      madeToOrder: false,
    },
  ],
  next: "in_production",
  back: [],
};
const late: Opened = {
  ...nile,
  id: "order_1040",
  number: 1040,
  stage: "quality_check",
  dueDay: "2026-12-20",
  late: true,
  pieces: [nile.pieces[0] as Opened["pieces"][number]],
};

function open(at: string, handle: Parameters<typeof fakeBackend>[0]) {
  const server = fakeBackend(handle);
  globalThis.fetch = server.fetch;
  render(
    <InMedusa>
      <Toaster />
      <MemoryRouter initialEntries={[at]}>
        <Routes>
          <Route path="/workshop" element={<WorkshopPage />} />
          <Route path="/workshop/:id" element={<WorkshopOrderPage />} />
        </Routes>
      </MemoryRouter>
    </InMedusa>,
  );
  return { server, user: userEvent.setup({ pointerEventsCheck: 0 }) };
}
const backend =
  (order: Opened, moved?: { status: number; body: unknown }): Parameters<typeof fakeBackend>[0] =>
  ({ method, path }) => {
    if (method === "POST" && path === `/admin/orders/${order.id}/stage`) return moved;
    if (path === "/admin/workshop") return { status: 200, body: { orders: [late, nile] } };
    return path === `/admin/workshop/${order.id}` ? { status: 200, body: order } : undefined;
  };
const press = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  await user.click(await screen.findByRole("button", { name }));
  await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name }));
};

describe("the Workshop pages", () => {
  beforeEach(() => {
    browserShims({ create: () => "blob:x", revoke: () => undefined });
    dismissMessages();
  });

  it("are in the menu as Workshop, for who may see the list", () => {
    expect(config).toMatchObject({ label: "Workshop", permissions: ["casamia_workshop:read"] });
  });

  it("list the orders to make in the backend's order, each with its pieces, and open one", async () => {
    const { user } = open("/workshop", backend(nile));
    expect(screen.getByText("Loading the orders to make…")).toBeTruthy();
    const names = (await screen.findAllByRole("heading", { level: 2 })).map(
      (one) => one.textContent,
    );
    expect(names).toEqual(["Order 1040", "Order 1042"]);
    expect(screen.getByText("Late: due 20 Dec 2026")).toBeTruthy();
    expect(screen.getByText("Due 3 Feb 2027")).toBeTruthy();
    const row = within(
      screen.getByRole("link", { name: "Order 1042" }).closest("li") as HTMLElement,
    );
    expect(row.getByText("Placed")).toBeTruthy();
    const [sofa, cushion] = row.getAllByRole("listitem") as [HTMLElement, HTMLElement];
    expect(sofa.textContent).toBe(
      "Nile sofaSize: 220 cmFabric: LinenCustom size: 242 × 100 × 85 cm",
    );
    expect(sofa.querySelector("img")?.src).toBe("https://files.example/nile.jpg");
    expect(cushion.textContent).toBe("Siwa cushion × 4Color: OliveFrom stock, nothing to make");

    await user.click(screen.getByRole("link", { name: "Order 1042" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Order 1042" })).toBeTruthy();
    await user.click(screen.getByRole("link", { name: "← All orders to make" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Workshop" })).toBeTruthy();
  });

  it("say so when there is nothing to make, and when the list can't be loaded", async () => {
    open("/workshop", () => ({ status: 200, body: { orders: [] } }));
    expect(await screen.findByText("Nothing to make right now.")).toBeTruthy();
  });

  it("say so when the list can't be loaded", async () => {
    open("/workshop", () => undefined);
    expect(
      await screen.findByText(
        "The orders to make could not be loaded. Reload the page to try again.",
        undefined,
        // Asked again a few times first.
        { timeout: 15_000 },
      ),
    ).toBeTruthy();
  }, 20_000);

  it("move an order to its next stage in two presses", async () => {
    const after: Opened = { ...nile, stage: "in_production", next: "quality_check" };
    const { server, user } = open(
      "/workshop/order_1042",
      backend(nile, { status: 200, body: after }),
    );
    await press(user, "Start production");
    expect(await screen.findByRole("button", { name: "To quality check" })).toBeTruthy();
    expect(screen.getByText("In production")).toBeTruthy();
    expect(server.changes().map(({ body }) => body)).toEqual([
      { from: "placed", to: "in_production" },
    ]);
  });

  it("say the new stage, and keep the keyboard there once its button is gone", async () => {
    const checked: Opened = { ...nile, stage: "quality_check", next: "ready" };
    const ready: Opened = { ...checked, stage: "ready", next: null, back: ["in_production"] };
    const { user } = open("/workshop/order_1042", backend(checked, { status: 200, body: ready }));
    await press(user, "Mark ready");
    const stage = (await screen.findByText("Ready")).closest("[aria-live]") as HTMLElement;
    expect(stage.getAttribute("aria-live")).toBe("polite");
    await waitFor(() => {
      expect(document.activeElement).toBe(stage);
    });
  });

  it("read the order again when the window is looked at, as someone else may have moved it", async () => {
    let now = nile;
    open("/workshop/order_1042", ({ path }) =>
      path === "/admin/workshop/order_1042" ? { status: 200, body: now } : undefined,
    );
    const button = await screen.findByRole("button", { name: "Start production" });
    button.focus();
    now = { ...nile, stage: "in_production", next: "quality_check" };
    act(() => {
      window.dispatchEvent(new Event("visibilitychange"));
    });
    expect(await screen.findByRole("button", { name: "To quality check" })).toBeTruthy();
    // Whoever is on a button stays on it.
    expect(document.activeElement).toBe(button);
  });

  it("send a payment still waited for to Sales, without its amount, and read the order again", async () => {
    const { server, user } = open(
      "/workshop/order_1042",
      backend(nile, {
        status: 409,
        body: { code: "payment_waiting", message: "Sales or the owner starts this one" },
      }),
    );
    await press(user, "Start production");
    expect(await screen.findByText("Sales or the owner starts this one")).toBeTruthy();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    await waitFor(() => {
      expect(server.calls.filter(({ method }) => method === "GET")).toHaveLength(2);
    });
    // Asked, and thought better of it: nothing is sent.
    await user.click(screen.getByRole("button", { name: "Start production" }));
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Cancel" }),
    );
    expect(server.changes()).toHaveLength(1);
  });

  it("say it when the order isn't the workshop's to make, or was finished meanwhile", async () => {
    open("/workshop/order_1099", () => ({
      status: 404,
      body: { code: "not_found", message: "This order was not found" },
    }));
    expect(screen.getByText("Loading the order…")).toBeTruthy();
    expect(await screen.findByText("This order was not found")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
