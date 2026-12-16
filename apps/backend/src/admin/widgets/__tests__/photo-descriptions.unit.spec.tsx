/**
 * @jest-environment jsdom
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import type { HttpTypes } from "@medusajs/framework/types";
import { Toaster } from "@medusajs/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import PhotoDescriptionsWidget, { ALT_MAX, config } from "../photo-descriptions";
import { browserShims, dismissMessages, fakeBackend } from "./jsdom";

// T018, data-model D8: the photo descriptions panel on a product's page. The backend's product
// and image-texts routes are played by a stand-in that keeps what was saved.
const ID = "prod_nile";
const PRODUCT = `/admin/products/${ID}`;
const TEXTS = `/admin/products/${ID}/image-texts`;
const SAVED = "Photo descriptions saved";

interface Image {
  id: string;
  url: string;
  rank: number;
  metadata: Record<string, unknown> | null;
}

const front: Image = {
  id: "img_front",
  url: "http://localhost:9000/static/front.jpg",
  rank: 0,
  metadata: { alt_en: "A sage green sofa", alt_ar: "كنبة خضراء", shot: "front" },
};
const side: Image = {
  id: "img_side",
  url: "http://localhost:9000/static/side.jpg",
  rank: 1,
  metadata: null,
};

function backend(start: Image[] | undefined) {
  const state = { images: start };
  const server = fakeBackend(({ method, path, body }) => {
    if (method === "GET" && path === PRODUCT) {
      return { status: 200, body: { product: { id: ID, images: state.images } } };
    }
    if (method === "POST" && path === TEXTS) {
      const texts = body as { image_id: string; alt_en: string; alt_ar: string }[];
      state.images = (state.images ?? []).map((image) => {
        const text = texts.find((t) => t.image_id === image.id);
        const metadata: Record<string, unknown> = { ...image.metadata };
        delete metadata.alt_en;
        delete metadata.alt_ar;
        if (text?.alt_en) metadata.alt_en = text.alt_en;
        if (text?.alt_ar) metadata.alt_ar = text.alt_ar;
        return { ...image, metadata };
      });
      return { status: 200, body: { images: state.images } };
    }
    return undefined;
  });
  return { ...server, state };
}

let medusaQueries: QueryClient;
const medusaProduct = ["products", "detail", ID];

const product = (images?: Image[]) => ({ id: ID, images }) as unknown as HttpTypes.AdminProduct;

const page = (panel: ReactNode) => (
  <QueryClientProvider client={medusaQueries}>
    <Toaster />
    {panel}
  </QueryClientProvider>
);

async function open(server: ReturnType<typeof backend>, images?: Image[]) {
  globalThis.fetch = server.fetch;
  const user = userEvent.setup();
  const view = render(page(<PhotoDescriptionsWidget data={product(images)} />));
  await screen.findByText("Photo descriptions");
  return { user, view };
}

const input = (photo: number, language: string) =>
  screen.getByLabelText<HTMLInputElement>(`Photo ${String(photo)}, ${language}`);
const saveButton = () => screen.getByRole("button", { name: "Save" });

describe("the photo descriptions panel", () => {
  beforeAll(() => {
    browserShims({ create: () => "blob:none", revoke: () => undefined });
  });
  beforeEach(() => {
    medusaQueries = new QueryClient();
  });
  afterEach(dismissMessages);

  it("sits on a product's page, at the end of the main column", () => {
    expect(config.zone).toBe("product.details.after");
  });

  it("says it is loading, then shows one row per photo in the Media order", async () => {
    const server = backend([side, front]);
    globalThis.fetch = server.fetch;
    render(page(<PhotoDescriptionsWidget data={product([side, front])} />));
    expect(screen.getByText("Loading the photos…")).toBeTruthy();

    await screen.findByText("Photo descriptions");
    expect(server.calls[0]?.search).toBe("?fields=id,*images");
    expect(screen.getAllByRole<HTMLImageElement>("img").map((i) => [i.alt, i.src])).toEqual([
      ["Photo 1", front.url],
      ["Photo 2", side.url],
    ]);
    expect([input(1, "English").value, input(1, "Arabic").value]).toEqual([
      "A sage green sofa",
      "كنبة خضراء",
    ]);
    expect([input(2, "English").value, input(2, "Arabic").value]).toEqual(["", ""]);
    expect([input(1, "Arabic").dir, input(1, "Arabic").lang]).toEqual(["rtl", "ar"]);
    expect(input(1, "English").maxLength).toBe(ALT_MAX);
    expect(ALT_MAX).toBe(300);
  });

  it("asks for photos first when the product has none", async () => {
    await open(backend(undefined));
    expect(screen.getByText("Add photos in Media first.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
  });

  it("saves every photo's descriptions through the image-texts route", async () => {
    medusaQueries.setQueryData(medusaProduct, { product: { id: ID } });
    const server = backend([front, side]);
    const { user } = await open(server, [front, side]);
    await user.type(input(2, "English"), "The sofa from the side");
    await user.type(input(2, "Arabic"), "الكنبة من الجنب");
    await user.clear(input(1, "Arabic"));
    expect(server.changes()).toEqual([]);

    await user.click(saveButton());
    await screen.findByText(SAVED);
    expect(server.changes()).toEqual([
      {
        method: "POST",
        path: TEXTS,
        search: "",
        body: [
          { image_id: front.id, alt_en: "A sage green sofa", alt_ar: "" },
          { image_id: side.id, alt_en: "The sofa from the side", alt_ar: "الكنبة من الجنب" },
        ],
      },
    ]);
    expect(server.state.images?.[0]?.metadata).toEqual({
      alt_en: "A sage green sofa",
      shot: "front",
    });
    expect(input(2, "Arabic").value).toBe("الكنبة من الجنب");
    // Medusa's own Media card reads the product again.
    expect(medusaQueries.getQueryState(medusaProduct)?.isInvalidated).toBe(true);
  });

  it("reads the photos again when one is added in Media", async () => {
    const server = backend([front]);
    const { view } = await open(server, [front]);
    server.state.images = [front, side];
    view.rerender(page(<PhotoDescriptionsWidget data={product([front, side])} />));
    expect(await screen.findByLabelText("Photo 2, English")).toBeTruthy();
  });

  it("shows the server's message when it refuses, and keeps what was typed", async () => {
    const server = backend([front]);
    server.failing.push(`POST ${TEXTS}`);
    const { user } = await open(server, [front]);
    await user.type(input(1, "English"), " by a window");
    await user.click(saveButton());

    expect(await screen.findByText(server.refusal.message)).toBeTruthy();
    expect(input(1, "English").value).toBe("A sage green sofa by a window");
    expect(saveButton().hasAttribute("disabled")).toBe(false);
  });

  it("says so when the photos cannot be loaded", async () => {
    const server = backend([front]);
    server.failing.push(`GET ${PRODUCT}`);
    globalThis.fetch = server.fetch;
    render(page(<PhotoDescriptionsWidget data={product([front])} />));
    expect(
      await screen.findByText("The photos could not be loaded. Reload the page to try again."),
    ).toBeTruthy();
  });
});
