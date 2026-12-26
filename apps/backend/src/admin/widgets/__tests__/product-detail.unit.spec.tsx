/**
 * @jest-environment jsdom
 */
import { afterEach, beforeAll, describe, expect, it } from "@jest/globals";
import type { HttpTypes } from "@medusajs/framework/types";
import { Toaster } from "@medusajs/ui";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProductDetailWidget, { config, DELIVERIES } from "../product-detail";
import { browserShims, dismissMessages, fakeBackend, InMedusa } from "./jsdom";

// T018, data-model D7: the Casamia details panel on a product's page. Medusa's product route and
// the backend's detail route are played by a stand-in that keeps what was saved.
const ID = "prod_nile";
const nile = { id: ID } as HttpTypes.AdminProduct;
const PATH = `/admin/products/${ID}/detail`;
/** Medusa's own product route, which gives the linked details. */
const PRODUCT = `/admin/products/${ID}`;

interface Detail {
  sold_as: string;
  lead_time_weeks: number;
  delivery_class: string;
  care_notes: string;
}

function backend(start: Detail | null) {
  const state = { detail: start };
  const server = fakeBackend(({ method, path, body }) => {
    if (method === "GET" && path === PRODUCT) {
      return { status: 200, body: { product: { id: ID, product_detail: state.detail } } };
    }
    if (method !== "POST" || path !== PATH) return undefined;
    const sent = body as Partial<Detail>;
    if (sent.sold_as === "made_to_order" && sent.lead_time_weeks === undefined) {
      return {
        status: 400,
        body: { message: "Invalid request: Field 'lead_time_weeks' is required" },
      };
    }
    state.detail = { ...(state.detail ?? { lead_time_weeks: 0 }), ...sent } as Detail;
    return { status: 200, body: { product_detail: state.detail } };
  });
  return { ...server, state };
}

async function open(server: ReturnType<typeof backend>) {
  globalThis.fetch = server.fetch;
  const user = userEvent.setup();
  render(
    <InMedusa>
      <Toaster />
      <ProductDetailWidget data={nile} />
    </InMedusa>,
  );
  await screen.findByText("Casamia details");
  return user;
}

const soldAs = (name: string) => screen.getByRole("radio", { name });
const leadTime = () => screen.getByLabelText<HTMLInputElement>("Lead time, weeks");
const delivery = () => screen.getByRole("combobox", { name: "Delivery" });
const care = () => screen.getByLabelText<HTMLTextAreaElement>("Care notes, English");
const saveButton = () => screen.getByRole("button", { name: "Save" });

describe("the Casamia details panel", () => {
  beforeAll(() => {
    browserShims({ create: () => "blob:none", revoke: () => undefined });
  });
  afterEach(dismissMessages);

  it("sits in the right column of a product's page (option A)", () => {
    expect(config.zone).toBe("product.details.side.after");
  });

  it("says it is loading, then shows the saved details", async () => {
    globalThis.fetch = backend({
      sold_as: "made_to_order",
      lead_time_weeks: 6,
      delivery_class: "parcel",
      care_notes: "Wipe with a dry cloth.",
    }).fetch;
    render(<ProductDetailWidget data={nile} />, { wrapper: InMedusa });
    expect(await screen.findByText("Loading the details…")).toBeTruthy();

    await screen.findByText("Casamia details");
    expect(soldAs("Made to order").getAttribute("aria-checked")).toBe("true");
    expect(leadTime().value).toBe("6");
    expect([leadTime().min, leadTime().max, leadTime().step]).toEqual(["0", "52", "1"]);
    expect(delivery().textContent).toBe(DELIVERIES[1].label);
    expect(care().value).toBe("Wipe with a dry cloth.");
    expect(screen.getByText("Arabic: in Translations, like the name.")).toBeTruthy();
  });

  it("starts a product without details made to order, empty, delivered by Casamia's team", async () => {
    await open(backend(null));
    expect(soldAs("Made to order").getAttribute("aria-checked")).toBe("true");
    expect(leadTime().value).toBe("");
    expect(delivery().textContent).toBe(DELIVERIES[0].label);
    expect(care().value).toBe("");
  });

  it("lists the two deliveries of data-model D7", async () => {
    const user = await open(backend(null));
    await user.click(delivery());
    const options = await screen.findAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual([
      "Furniture: delivered and installed by Casamia's team",
      "Parcel: delivered by courier",
    ]);
  });

  it("saves the details through the detail route", async () => {
    const server = backend(null);
    const user = await open(server);
    await user.type(leadTime(), "4");
    await user.click(delivery());
    await user.click(await screen.findByRole("option", { name: DELIVERIES[1].label }));
    await user.type(care(), "Keep out of direct sun.");
    expect(server.changes()).toEqual([]);

    await user.click(saveButton());
    await screen.findByText("Casamia details saved");
    expect(server.changes()).toEqual([
      {
        method: "POST",
        path: PATH,
        search: "",
        body: {
          sold_as: "made_to_order",
          lead_time_weeks: 4,
          delivery_class: "parcel",
          care_notes: "Keep out of direct sun.",
        },
      },
    ]);
    expect(leadTime().value).toBe("4");
  });

  it("shows the server's message when it refuses, and keeps what was typed", async () => {
    const server = backend({
      sold_as: "made_to_order",
      lead_time_weeks: 6,
      delivery_class: "team",
      care_notes: "",
    });
    const user = await open(server);
    await user.clear(leadTime());
    await user.type(care(), "Vacuum gently.");
    await user.click(saveButton());

    expect(
      await screen.findByText("Invalid request: Field 'lead_time_weeks' is required"),
    ).toBeTruthy();
    expect(server.changes()[0]?.body).toEqual({
      sold_as: "made_to_order",
      delivery_class: "team",
      care_notes: "Vacuum gently.",
    });
    expect(care().value).toBe("Vacuum gently.");
    expect(server.state.detail?.lead_time_weeks).toBe(6);
    expect(saveButton().hasAttribute("disabled")).toBe(false);
  });

  it("explains the two ways a piece is sold (Adel, 25 Dec 2026)", async () => {
    await open(backend(null));
    const group = screen.getByRole("radiogroup", { name: "How it is sold" });
    const hints = [...group.querySelectorAll("[role=radio]")].map((radio) => [
      radio.getAttribute("value"),
      document.getElementById(radio.getAttribute("aria-describedby") ?? "")?.textContent,
    ]);
    expect(hints).toEqual([
      ["made_to_order", "Can always be ordered; our workshop makes it"],
      ["from_stock", "Shows “Sold out” when the stock reaches 0"],
    ]);
  });

  it("sold from stock hides the lead time, says where to type the stock, and keeps the old one", async () => {
    const server = backend({
      sold_as: "made_to_order",
      lead_time_weeks: 6,
      delivery_class: "parcel",
      care_notes: "",
    });
    const user = await open(server);
    const note = "Type each size's or colour's stock on Medusa's Inventory page.";
    expect(screen.queryByText(note)).toBeNull();
    await user.click(soldAs("Sold from stock"));
    expect(screen.getByText(note)).toBeTruthy();
    expect(screen.queryByLabelText("Lead time, weeks")).toBeNull();

    await user.click(saveButton());
    await screen.findByText("Casamia details saved");
    expect(server.changes()[0]?.body).toEqual({
      sold_as: "from_stock",
      delivery_class: "parcel",
      care_notes: "",
    });
    expect(soldAs("Sold from stock").getAttribute("aria-checked")).toBe("true");

    // Back to made to order: the lead time it had is still there.
    await user.click(soldAs("Made to order"));
    expect(leadTime().value).toBe("6");
  });

  it("asks for the lead time of a piece that never had one", async () => {
    const user = await open(
      backend({
        sold_as: "from_stock",
        lead_time_weeks: 0,
        delivery_class: "parcel",
        care_notes: "",
      }),
    );
    expect(soldAs("Sold from stock").getAttribute("aria-checked")).toBe("true");
    await user.click(soldAs("Made to order"));
    expect(leadTime().value).toBe("");
  });

  it("says so when the details cannot be loaded", async () => {
    const server = backend(null);
    server.failing.push(`GET ${PRODUCT}`);
    globalThis.fetch = server.fetch;
    render(<ProductDetailWidget data={nile} />, { wrapper: InMedusa });
    expect(
      await screen.findByText("The details could not be loaded. Reload the page to try again."),
    ).toBeTruthy();
  });
});
