/**
 * @jest-environment jsdom
 */
import { afterEach, beforeAll, describe, expect, it } from "@jest/globals";
import { Toaster } from "@medusajs/ui";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { browserShims, dismissMessages, fakeBackend } from "../../widgets/__tests__/jsdom";
import ShopOrderPage, { config, moved, type ShopOrderRow } from "../shop-order/page";

// T045, data-model D11: the "Shop order" page (option A, a list). The backend's shop-order route
// is played by a stand-in that keeps the order it was sent.
const PATH = "/admin/shop-order";

const row = (id: string, title: string, changes: Partial<ShopOrderRow> = {}): ShopOrderRow => ({
  id,
  title,
  thumbnail: `http://localhost:9000/static/${id}.jpg`,
  status: "published",
  category: "Living",
  rank: null,
  ...changes,
});

const START = [
  row("nile", "Nile sofa"),
  row("zamalek", "Zamalek sofa", { thumbnail: null }),
  row("karnak", "Karnak sideboard", { status: "draft", category: null }),
  row("old", "Old stool", { status: "archived" }),
];

function backend(start: ShopOrderRow[]) {
  const state = { rows: start };
  const server = fakeBackend(({ method, path, body }) => {
    if (path !== PATH) return undefined;
    if (method === "POST") {
      const ids = (body as { product_ids: string[] }).product_ids;
      state.rows = ids.map((id, rank) => ({
        ...(state.rows.find((r) => r.id === id) as ShopOrderRow),
        rank,
      }));
    }
    return { status: 200, body: { products: state.rows } };
  });
  return { ...server, state };
}

async function open(server: ReturnType<typeof backend>) {
  globalThis.fetch = server.fetch;
  const user = userEvent.setup();
  render(
    <>
      <Toaster />
      <ShopOrderPage />
    </>,
  );
  await screen.findByText("Shop order");
  return user;
}

/** The pieces' names, top to bottom. */
const order = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((r) => within(r).getAllByRole("cell")[1]?.textContent);
const button = (name: string) => screen.getByRole("button", { name });

describe("the Shop order page", () => {
  beforeAll(() => {
    browserShims({ create: () => "blob:none", revoke: () => undefined });
  });
  afterEach(dismissMessages);

  it("is in the admin menu as Shop order", () => {
    expect(config.label).toBe("Shop order");
  });

  it("says it is loading, then lists every piece with its place, category and status", async () => {
    globalThis.fetch = backend(START).fetch;
    render(<ShopOrderPage />);
    expect(screen.getByText("Loading the shop order…")).toBeTruthy();

    await screen.findByText("Shop order");
    expect(order()).toEqual(["Nile sofa", "Zamalek sofa", "Karnak sideboard", "Old stool"]);
    const karnak = within(screen.getAllByRole("row")[3] as HTMLElement).getAllByRole("cell");
    expect(karnak.map((cell) => cell.textContent)).toEqual([
      "⠿3",
      "Karnak sideboard",
      "–",
      "Draft",
      "↑ Up↓ Down",
    ]);
    expect(screen.getAllByText("Published")).toHaveLength(2);
    expect(screen.getByText("archived")).toBeTruthy();
    const photos = document.querySelectorAll("img");
    expect([...photos].map((img) => [img.getAttribute("src"), img.getAttribute("alt")])).toEqual([
      ["http://localhost:9000/static/nile.jpg", ""],
      ["http://localhost:9000/static/karnak.jpg", ""],
      ["http://localhost:9000/static/old.jpg", ""],
    ]);
  });

  it("says when the order cannot be loaded", async () => {
    const server = backend(START);
    server.failing.push(`GET ${PATH}`);
    globalThis.fetch = server.fetch;
    render(<ShopOrderPage />);
    await screen.findByText("The shop order could not be loaded. Reload the page to try again.");
  });

  it("says when there are no pieces yet", async () => {
    await open(backend([]));
    expect(screen.getByText("No pieces yet.")).toBeTruthy();
  });

  it("moves pieces with the keyboard, keeping the focus on the moved piece", async () => {
    const user = await open(backend(START));
    expect((button("Move Nile sofa up") as HTMLButtonElement).disabled).toBe(true);
    expect((button("Move Old stool down") as HTMLButtonElement).disabled).toBe(true);

    button("Move Nile sofa down").focus();
    await user.keyboard("{Enter}");
    expect(order()).toEqual(["Zamalek sofa", "Nile sofa", "Karnak sideboard", "Old stool"]);
    expect(document.activeElement).toBe(button("Move Nile sofa down"));
    expect(screen.getByText("Nile sofa moved to place 2")).toBeTruthy();

    await user.keyboard("{Enter}{Enter}");
    expect(order()).toEqual(["Zamalek sofa", "Karnak sideboard", "Old stool", "Nile sofa"]);
    // At the bottom its Down is turned off, so the focus goes to its Up.
    expect(document.activeElement).toBe(button("Move Nile sofa up"));

    await user.keyboard("{Enter}");
    expect(order()).toEqual(["Zamalek sofa", "Karnak sideboard", "Nile sofa", "Old stool"]);
    expect(document.activeElement).toBe(button("Move Nile sofa up"));
    await user.keyboard("{Enter}{Enter}");
    expect(order()).toEqual(["Nile sofa", "Zamalek sofa", "Karnak sideboard", "Old stool"]);
    // At the top its Up is turned off, so the focus goes to its Down.
    expect(document.activeElement).toBe(button("Move Nile sofa down"));
  });

  it("moves a piece by dragging it onto another's place", async () => {
    await open(backend(START));
    const rows = () => screen.getAllByRole("row").slice(1);
    act(() => {
      fireEvent.dragStart(rows()[3] as HTMLElement, { dataTransfer: { effectAllowed: "" } });
    });
    expect(rows()[3]?.hasAttribute("data-dragging")).toBe(true);
    fireEvent.dragOver(rows()[0] as HTMLElement);
    fireEvent.drop(rows()[0] as HTMLElement);
    fireEvent.dragEnd(rows()[0] as HTMLElement);
    expect(order()).toEqual(["Old stool", "Nile sofa", "Zamalek sofa", "Karnak sideboard"]);
    expect(screen.getByText("Old stool moved to place 1")).toBeTruthy();
    expect(rows().some((r) => r.hasAttribute("data-dragging"))).toBe(false);
  });

  it("leaves the order as it is when a piece is dropped on itself or nothing was dragged", async () => {
    await open(backend(START));
    const rows = () => screen.getAllByRole("row").slice(1);
    fireEvent.dragStart(rows()[1] as HTMLElement, { dataTransfer: { effectAllowed: "" } });
    fireEvent.drop(rows()[1] as HTMLElement);
    fireEvent.drop(rows()[2] as HTMLElement);
    expect(order()).toEqual(["Nile sofa", "Zamalek sofa", "Karnak sideboard", "Old stool"]);
    expect((button("Save") as HTMLButtonElement).disabled).toBe(true);
  });

  it("saves the whole order, first to last", async () => {
    const server = backend(START);
    const user = await open(server);
    expect((button("Save") as HTMLButtonElement).disabled).toBe(true);
    await user.click(button("Move Karnak sideboard up"));
    expect(server.changes()).toEqual([]);

    await user.click(button("Save"));
    await screen.findByText("Shop order saved");
    expect(server.changes()).toEqual([
      {
        method: "POST",
        path: PATH,
        search: "",
        body: { product_ids: ["nile", "karnak", "zamalek", "old"] },
      },
    ]);
    expect(server.state.rows.map((r) => r.rank)).toEqual([0, 1, 2, 3]);
    expect((button("Save") as HTMLButtonElement).disabled).toBe(true);
    expect((button("Reset") as HTMLButtonElement).disabled).toBe(true);
  });

  it("goes back to the saved order with Reset", async () => {
    const user = await open(backend(START));
    await user.click(button("Move Zamalek sofa down"));
    await user.click(button("Reset"));
    expect(order()).toEqual(["Nile sofa", "Zamalek sofa", "Karnak sideboard", "Old stool"]);
    expect(screen.getByText("Back to the saved order")).toBeTruthy();
  });

  it("shows the backend's message when a save is refused and keeps the new order", async () => {
    const server = backend(START);
    server.failing.push(`POST ${PATH}`);
    const user = await open(server);
    await user.click(button("Move Nile sofa down"));
    await user.click(button("Save"));
    await screen.findByText(server.refusal.message);
    expect(order()).toEqual(["Zamalek sofa", "Nile sofa", "Karnak sideboard", "Old stool"]);
    expect((button("Save") as HTMLButtonElement).disabled).toBe(false);
  });
});

describe("moved", () => {
  it("moves one item and keeps the rest in order", () => {
    expect(moved(["a", "b", "c", "d"], 3, 1)).toEqual(["a", "d", "b", "c"]);
    expect(moved(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
  });
});
