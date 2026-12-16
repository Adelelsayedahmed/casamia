/**
 * @jest-environment jsdom
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import type { HttpTypes } from "@medusajs/framework/types";
import { Toaster } from "@medusajs/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PercentOffWidget, { config } from "../percent-off";
import { browserShims, dismissMessages, fakeBackend } from "./jsdom";

// T045, data-model D13: the "% off" panel on a sale price list's page (option A: the pieces are
// chosen in the panel). The backend's product list and percent-off route are played by a stand-in.
const LIST = "plist_winter";
const PATH = `/admin/price-lists/${LIST}/percent-off`;

const PIECES = [
  {
    id: "zamalek",
    title: "Zamalek sofa",
    thumbnail: "http://localhost:9000/static/zamalek.jpg",
    variants: [{ id: "z1" }, { id: "z2" }],
  },
  { id: "nubia", title: "Nubia dinner plates", thumbnail: null, variants: [{ id: "n1" }] },
  { id: "akhmim", title: "Akhmim throw", thumbnail: null, variants: null },
];

function backend() {
  return fakeBackend(({ method, path, search, body }) => {
    if (method === "GET" && path === "/admin/products") {
      expect(new URLSearchParams(search).get("fields")).toBe("id,title,thumbnail,variants.id");
      return { status: 200, body: { products: PIECES } };
    }
    if (method === "POST" && path === PATH) {
      const { percent, variant_ids } = body as { percent: number; variant_ids: string[] };
      if (percent > 90) {
        return {
          status: 400,
          body: { message: "Invalid request: Value for field 'percent' too big" },
        };
      }
      return { status: 200, body: { created: variant_ids.length - 1, updated: 1 } };
    }
    return undefined;
  });
}

let medusaQueries: QueryClient;
const list = (type: string) => ({ id: LIST, type }) as HttpTypes.AdminPriceList;

async function open(server: ReturnType<typeof backend>, type = "sale") {
  globalThis.fetch = server.fetch;
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={medusaQueries}>
      <Toaster />
      <PercentOffWidget data={list(type)} />
    </QueryClientProvider>,
  );
  if (type === "sale") await screen.findByText("% off");
  return user;
}

const percent = () => screen.getByLabelText<HTMLInputElement>("Percent off");
const search = () => screen.getByLabelText<HTMLInputElement>("Find a piece");
const piece = (name: string) => screen.getByRole("checkbox", { name });
const applyButton = () => screen.getByRole("button", { name: /^Apply/ });

describe("the % off panel", () => {
  beforeAll(() => {
    browserShims({ create: () => "blob:none", revoke: () => undefined });
  });
  beforeEach(() => {
    medusaQueries = new QueryClient();
  });
  afterEach(dismissMessages);

  it("sits under a price list's details", () => {
    expect(config.zone).toBe("price_list.details.after");
  });

  it("is shown on sale price lists only", async () => {
    const server = backend();
    await open(server, "override");
    expect(screen.queryByText("% off")).toBeNull();
    expect(server.calls).toEqual([]);
  });

  it("says it is loading, then lists every piece with its number of choices", async () => {
    globalThis.fetch = backend().fetch;
    render(
      <QueryClientProvider client={medusaQueries}>
        <PercentOffWidget data={list("sale")} />
      </QueryClientProvider>,
    );
    expect(screen.getByText("Loading the pieces…")).toBeTruthy();

    await screen.findByText("% off");
    expect(screen.getAllByRole("checkbox").map((box) => box.getAttribute("aria-checked"))).toEqual([
      "false",
      "false",
      "false",
    ]);
    expect(screen.getByText("2 choices")).toBeTruthy();
    expect(screen.getByText("1 choice")).toBeTruthy();
    expect(screen.getByText("0 choices")).toBeTruthy();
    expect([percent().min, percent().max, percent().step]).toEqual(["1", "90", "1"]);
    expect(document.querySelectorAll("img")).toHaveLength(1);
    expect(applyButton().textContent).toBe("Apply …% off to 0 pieces");
    expect((applyButton() as HTMLButtonElement).disabled).toBe(true);
  });

  it("says when the pieces cannot be loaded", async () => {
    const server = backend();
    server.failing.push("GET /admin/products");
    globalThis.fetch = server.fetch;
    render(
      <QueryClientProvider client={medusaQueries}>
        <PercentOffWidget data={list("sale")} />
      </QueryClientProvider>,
    );
    await screen.findByText("The pieces could not be loaded. Reload the page to try again.");
  });

  it("finds pieces by name and keeps the ticks of those hidden", async () => {
    const user = await open(backend());
    await user.click(piece("Zamalek sofa"));
    await user.type(search(), "  THROW ");
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
    expect(piece("Akhmim throw")).toBeTruthy();
    await user.type(search(), "x");
    expect(screen.getByText("No piece matches.")).toBeTruthy();
    expect(applyButton().textContent).toBe("Apply …% off to 1 piece");
  });

  it("applies the percentage to every choice of the ticked pieces", async () => {
    const server = backend();
    const user = await open(server);
    await user.type(percent(), "15");
    await user.click(piece("Zamalek sofa"));
    await user.click(piece("Nubia dinner plates"));
    await user.click(piece("Akhmim throw"));
    await user.click(piece("Akhmim throw"));
    expect(applyButton().textContent).toBe("Apply 15% off to 2 pieces");

    await user.click(applyButton());
    await screen.findByText("Done: 3 sale prices set, 15% off.");
    expect(server.changes()).toEqual([
      {
        method: "POST",
        path: PATH,
        search: "",
        body: { percent: 15, variant_ids: ["z1", "z2", "n1"] },
      },
    ]);
  });

  it("names one sale price in the singular, and sends a piece with no choices as none", async () => {
    const server = backend();
    const user = await open(server);
    await user.type(percent(), "10");
    await user.click(piece("Akhmim throw"));
    await user.click(applyButton());
    await screen.findByText("Done: 0 sale prices set, 10% off.");
    await user.click(piece("Nubia dinner plates"));
    await user.click(piece("Akhmim throw"));
    await user.click(applyButton());
    await screen.findByText("Done: 1 sale price set, 10% off.");
    expect(server.changes().map((c) => c.body)).toEqual([
      { percent: 10, variant_ids: [] },
      { percent: 10, variant_ids: ["n1"] },
    ]);
  });

  it("asks Medusa's pages to read the price list and products again", async () => {
    const user = await open(backend());
    medusaQueries.setQueryData(["price-lists", "detail", LIST], {});
    medusaQueries.setQueryData(["products", "list"], {});
    await user.type(percent(), "15");
    await user.click(piece("Zamalek sofa"));
    await user.click(applyButton());
    await screen.findByText("Done: 2 sale prices set, 15% off.");
    expect(medusaQueries.getQueryState(["price-lists", "detail", LIST])?.isInvalidated).toBe(true);
    expect(medusaQueries.getQueryState(["products", "list"])?.isInvalidated).toBe(true);
  });

  it("shows the backend's message when the percentage is refused", async () => {
    const user = await open(backend());
    await user.type(percent(), "95");
    await user.click(piece("Zamalek sofa"));
    await user.click(applyButton());
    await screen.findByText("Invalid request: Value for field 'percent' too big");
    expect(screen.queryByText(/^Done/)).toBeNull();
    expect((applyButton() as HTMLButtonElement).disabled).toBe(false);
  });
});
