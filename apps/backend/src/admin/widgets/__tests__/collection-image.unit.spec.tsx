/**
 * @jest-environment jsdom
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import type { HttpTypes } from "@medusajs/framework/types";
import { Toaster } from "@medusajs/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CollectionImageWidget, { config } from "../collection-image";
import { browserShims, dismissMessages, fakeBackend } from "./jsdom";

// T104, data-model.md D12 and 001 D3: the photo panel on a collection's page: its photo, where the
// homepage shows it, its place in the order, and whether it is hidden. What a category's panel
// does too (uploads, alt text, failures) is tested in category-image.unit.spec.tsx.
const ID = "pcol_outdoor";
const outdoor = { id: ID } as HttpTypes.AdminCollection;
const SAVED = "Photo and homepage settings saved";
const photo = {
  id: "catimg_1",
  url: "http://localhost:9000/static/outdoor.jpg",
  file_id: "outdoor.jpg",
  alt_en: "A teak sofa in the shade",
  alt_ar: "كنبة من التيك في الظل",
};

/** The backend's admin routes, as far as the panel uses them. */
function backend(start: { photo?: typeof photo; metadata?: Record<string, unknown> } = {}) {
  const state = { photo: start.photo ?? null, metadata: start.metadata ?? null };
  const server = fakeBackend(({ method, path, body }) => {
    if (path === `/admin/collections/${ID}`) {
      if (method === "POST") {
        state.metadata = (body as { metadata: Record<string, unknown> }).metadata;
      }
      const collection = { id: ID, metadata: state.metadata, category_image: state.photo };
      return { status: 200, body: { collection } };
    }
    if (method === "POST" && path === "/admin/uploads") {
      return { status: 200, body: { files: [{ id: "new.jpg", url: "http://localhost/new.jpg" }] } };
    }
    if (method === "POST" && path === "/admin/category-images") {
      state.photo = { ...photo, ...(body as Partial<typeof photo>) };
      return { status: 200, body: { category_image: state.photo } };
    }
    return undefined;
  });
  return { ...server, state };
}

let medusaQueries: QueryClient;
const medusaCollection = ["collections", "detail", ID];
async function open(server: ReturnType<typeof backend>) {
  globalThis.fetch = server.fetch;
  render(
    <QueryClientProvider client={medusaQueries}>
      <Toaster />
      <CollectionImageWidget data={outdoor} />
    </QueryClientProvider>,
  );
  await screen.findByText("Photo and homepage");
  return userEvent.setup();
}

const section = () => screen.getByRole("combobox", { name: "Homepage section" });
const place = () => screen.getByLabelText<HTMLInputElement>("Place in the order");
const hidden = () => screen.getByRole("switch", { name: "Hidden from the shop" });
const save = () => screen.getByRole("button", { name: "Save" });

describe("the photo panel on a collection's page", () => {
  beforeAll(() => {
    browserShims({ create: () => "blob:chosen", revoke: () => undefined });
  });
  beforeEach(() => {
    medusaQueries = new QueryClient();
  });
  afterEach(dismissMessages);

  it("sits on the collection's page, after its pieces", () => {
    expect(config.zone).toBe("product_collection.details.after");
  });

  it("shows the photo, the homepage section, the place and whether it is hidden", async () => {
    const server = backend({
      photo,
      metadata: { home_section: "picked_for_you", rank: 2, hidden: true },
    });
    await open(server);
    expect(screen.getByRole<HTMLImageElement>("img", { name: "The collection's photo" }).src).toBe(
      photo.url,
    );
    expect(section().textContent).toBe("Picked for you");
    expect(place().value).toBe("2");
    expect(hidden().getAttribute("aria-checked")).toBe("true");
  });

  it("starts with none of them for a new collection, or values it does not know", async () => {
    await open(backend({ metadata: { home_section: "rooms", rank: "first", hidden: "yes" } }));
    expect(screen.getByText("No photo")).toBeTruthy();
    expect(section().textContent).toBe("None (not on the homepage)");
    expect(place().value).toBe("");
    expect(hidden().getAttribute("aria-checked")).toBe("false");
  });

  it.each([
    ["Picked for you", "picked_for_you", /Its first four pieces/],
    ["Large photo", "large_photo", /once it has a photo and a published piece/],
  ])("marks it for the homepage: %s", async (label, value, hint) => {
    const server = backend({ metadata: { note: "kept" } });
    const user = await open(server);
    await user.click(section());
    const options = await screen.findAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual([
      "None (not on the homepage)",
      "Picked for you",
      "Large photo",
    ]);
    await user.click(screen.getByRole("option", { name: label }));
    expect(screen.getByText(hint)).toBeTruthy();
    await user.click(save());
    await screen.findByText(SAVED);
    expect(server.changes()).toEqual([
      expect.objectContaining({
        path: `/admin/collections/${ID}`,
        body: { metadata: { note: "kept", home_section: value } },
      }),
    ]);
  });

  it("saves its place, whole numbers only, and empties it again", async () => {
    const server = backend({ metadata: { home_section: "large_photo" } });
    const user = await open(server);
    await user.type(place(), "-1.2");
    expect(place().value).toBe("12");
    await user.click(save());
    await screen.findByText(SAVED);
    expect(server.state.metadata).toEqual({ home_section: "large_photo", rank: 12 });

    await user.clear(place());
    await user.click(save());
    await screen.findAllByText(SAVED);
    expect(server.state.metadata).toEqual({ home_section: "large_photo", rank: "" });
  });

  it("hides it from the shop and shows it again", async () => {
    const server = backend({ metadata: { rank: 0 } });
    const user = await open(server);
    await user.click(hidden());
    await user.click(save());
    await screen.findByText(SAVED);
    expect(server.state.metadata).toEqual({ rank: 0, hidden: true });
    await user.click(hidden());
    await user.click(save());
    await screen.findAllByText(SAVED);
    expect(server.state.metadata).toEqual({ rank: 0, hidden: false });
  });

  it("saves the photo as the collection's, and Medusa's own cards read it again", async () => {
    medusaQueries.setQueryData(medusaCollection, { collection: { id: ID } });
    const server = backend();
    const user = await open(server);
    const file = new File(["photo"], "new.jpg", { type: "image/jpeg" });
    await user.upload(screen.getByLabelText("Upload photo"), file);
    await user.type(screen.getByLabelText("Alt text, English"), "A teak sofa");
    await user.click(save());
    await screen.findByText(SAVED);
    expect(server.changes().map((c) => c.path)).toEqual([
      "/admin/uploads",
      "/admin/category-images",
    ]);
    expect(server.changes()[1]?.body).toEqual({
      collection_id: ID,
      url: "http://localhost/new.jpg",
      file_id: "new.jpg",
      alt_en: "A teak sofa",
      alt_ar: "",
    });
    expect(medusaQueries.getQueryState(medusaCollection)?.isInvalidated).toBe(true);
  });

  it("says so when it cannot be loaded", async () => {
    const server = backend();
    server.failing.push(`GET /admin/collections/${ID}`);
    globalThis.fetch = server.fetch;
    render(
      <QueryClientProvider client={medusaQueries}>
        <CollectionImageWidget data={outdoor} />
      </QueryClientProvider>,
    );
    expect(
      await screen.findByText("The photo could not be loaded. Reload the page to try again."),
    ).toBeTruthy();
  });
});
