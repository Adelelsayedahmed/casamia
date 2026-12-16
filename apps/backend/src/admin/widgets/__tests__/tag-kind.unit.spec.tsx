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
import TagKindWidget, { config, KINDS } from "../tag-kind";
import { browserShims, dismissMessages, fakeBackend } from "./jsdom";

// T018, data-model D10: the shop filter panel on a product tag's page. The backend's tag route is
// played by a stand-in that merges metadata as Medusa does ("" removes a key).
const ID = "ptag_green";
const PATH = `/admin/product-tags/${ID}`;
const SAVED = "Shop filter saved";

function backend(metadata: Record<string, unknown> | null) {
  const state = { metadata };
  const server = fakeBackend(({ method, path, body }) => {
    if (method !== "POST" || path !== PATH) return undefined;
    const sent = (body as { metadata: Record<string, unknown> }).metadata;
    const merged = Object.fromEntries(
      Object.entries({ ...state.metadata, ...sent }).filter(([, value]) => value !== ""),
    );
    state.metadata = merged;
    return { status: 200, body: { product_tag: { id: ID, metadata: merged } } };
  });
  return { ...server, state };
}

let medusaQueries: QueryClient;
const medusaTag = ["tags", "detail", ID];

const tag = (metadata: Record<string, unknown> | null) =>
  ({ id: ID, value: "Green", metadata }) as HttpTypes.AdminProductTag;

function open(server: ReturnType<typeof backend>, panel: ReactNode) {
  globalThis.fetch = server.fetch;
  const user = userEvent.setup();
  const page = render(
    <QueryClientProvider client={medusaQueries}>
      <Toaster />
      {panel}
    </QueryClientProvider>,
  );
  return { user, page };
}

const kind = () => screen.getByRole("combobox", { name: "Shows as" });
const saveButton = () => screen.getByRole("button", { name: "Save" });

describe("the shop filter panel", () => {
  beforeAll(() => {
    browserShims({ create: () => "blob:none", revoke: () => undefined });
  });
  beforeEach(() => {
    medusaQueries = new QueryClient();
  });
  afterEach(dismissMessages);

  it("sits on a product tag's page", () => {
    expect(config.zone).toBe("product_tag.details.after");
  });

  it.each([
    [{ kind: "colour" }, "Colour"],
    [{ kind: "material" }, "Material"],
    [{ kind: "pattern" }, "Not a filter"],
    [null, "Not a filter"],
  ])("shows the tag's kind %j as %s", (metadata, label) => {
    open(backend(metadata), <TagKindWidget data={tag(metadata)} />);
    expect(kind().textContent).toBe(label);
  });

  it("lists Colour, Material and Not a filter", async () => {
    const { user } = open(backend(null), <TagKindWidget data={tag(null)} />);
    await user.click(kind());
    const options = await screen.findAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(KINDS.map((k) => k.label));
  });

  it("saves the kind and keeps the tag's other metadata", async () => {
    medusaQueries.setQueryData(medusaTag, { product_tag: { id: ID } });
    const server = backend({ note: "kept" });
    const { user } = open(server, <TagKindWidget data={tag({ note: "kept" })} />);
    await user.click(kind());
    await user.click(await screen.findByRole("option", { name: "Colour" }));
    await user.click(saveButton());
    await screen.findByText(SAVED);

    expect(server.changes()).toEqual([
      { method: "POST", path: PATH, search: "", body: { metadata: { kind: "colour" } } },
    ]);
    expect(server.state.metadata).toEqual({ note: "kept", kind: "colour" });
    // Medusa's own cards on the page (Metadata among them) read the tag again.
    expect(medusaQueries.getQueryState(medusaTag)?.isInvalidated).toBe(true);
  });

  it("removes the kind for Not a filter", async () => {
    const server = backend({ kind: "material", note: "kept" });
    const { user } = open(server, <TagKindWidget data={tag({ kind: "material", note: "kept" })} />);
    await user.click(kind());
    await user.click(await screen.findByRole("option", { name: "Not a filter" }));
    await user.click(saveButton());
    await screen.findByText(SAVED);

    expect(server.changes()[0]?.body).toEqual({ metadata: { kind: "" } });
    expect(server.state.metadata).toEqual({ note: "kept" });
  });

  it("follows the tag when the page reads it again", () => {
    const server = backend(null);
    const { page } = open(server, <TagKindWidget data={tag(null)} />);
    page.rerender(
      <QueryClientProvider client={medusaQueries}>
        <TagKindWidget data={tag({ kind: "material" })} />
      </QueryClientProvider>,
    );
    expect(kind().textContent).toBe("Material");
  });

  it("shows the server's message when it refuses", async () => {
    const server = backend(null);
    server.failing.push(`POST ${PATH}`);
    const { user } = open(server, <TagKindWidget data={tag(null)} />);
    await user.click(kind());
    await user.click(await screen.findByRole("option", { name: "Colour" }));
    await user.click(saveButton());

    expect(await screen.findByText(server.refusal.message)).toBeTruthy();
    expect(kind().textContent).toBe("Colour");
    expect(saveButton().hasAttribute("disabled")).toBe(false);
  });
});
